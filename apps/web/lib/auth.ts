import crypto from "node:crypto";
import { promisify } from "node:util";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, users, sessions, eq, and, or, sql, type User } from "@site/db";
import { can, type Perm } from "@site/shared";

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
export const COOKIE = "sd_session";
const DAYS = 30;
const MAX_FAILS = 5;
const LOCK_MIN = 15;

export async function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64");
  const got = await scrypt(pw, Buffer.from(salt, "base64"), want.length);
  return crypto.timingSafeEqual(got, want);
}

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export async function createSession(userId: number) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.insert(sessions).values({ id: sha(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt });
}

/** A token for the phone app (sent as "Authorization: Bearer …"). Same table as web sessions, stored as a hash, listed per device in Settings. */
export async function createAppToken(userId: number, deviceName: string | null) {
  const token = crypto.randomBytes(32).toString("base64url");
  await db.insert(sessions).values({ id: sha(token), userId, expiresAt: new Date(Date.now() + DAYS * 864e5), client: "app", deviceName, lastSeenAt: new Date() });
  return token;
}

/** The person behind a raw session token (cookie or bearer). App tokens slide: each use within the last 15 days of life extends them. */
export async function userFromToken(token: string): Promise<User | null> {
  const row = await db.select({ user: users, s: sessions }).from(sessions).innerJoin(users, eq(users.id, sessions.userId)).where(eq(sessions.id, sha(token))).get();
  if (!row || row.s.expiresAt < new Date() || !row.user.active) return null;
  if (row.s.client === "app" && (!row.s.lastSeenAt || Date.now() - row.s.lastSeenAt.getTime() > 36e5)) {
    const expiresAt = row.s.expiresAt.getTime() - Date.now() < 15 * 864e5 ? new Date(Date.now() + DAYS * 864e5) : row.s.expiresAt;
    await db.update(sessions).set({ lastSeenAt: new Date(), expiresAt }).where(eq(sessions.id, row.s.id));
  }
  return row.user;
}

export async function revokeToken(token: string) {
  await db.delete(sessions).where(eq(sessions.id, sha(token)));
}

export async function revokeDevice(userId: number, sessionId: string) {
  await db.delete(sessions).where(and(eq(sessions.userId, userId), eq(sessions.id, sessionId)));
}

/** The signed-in person for this request, or null. Cached per request. */
export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? userFromToken(token) : null;
});

/** Use at the top of every private page and server action. */
export async function requireUser(perm?: Perm): Promise<User> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (perm && !can(user, perm)) redirect("/app/denied");
  return user;
}

export type LoginResult = { ok: true; user: User } | { ok: false; error: string };

/** Checks the password with lockout after 5 wrong tries. Does not start a session. */
export async function checkLogin(identifier: string, password: string): Promise<LoginResult> {
  const id = identifier.trim().toLowerCase();
  const phone = id.replace(/\D/g, "").slice(-10);
  const user = await db.select().from(users).where(or(eq(users.email, id), phone.length === 10 ? eq(users.phone, phone) : undefined)).get();
  const generic = { ok: false as const, error: "Wrong phone/email or password." };
  if (!user || !user.active) { await verifyPassword(password, "scrypt$AAAA$AAAA").catch(() => {}); return generic; }
  if (user.lockedUntil && user.lockedUntil > new Date()) return { ok: false, error: "Too many tries. Wait 15 minutes or ask the owner." };
  if (!(await verifyPassword(password, user.passwordHash))) {
    // Counted in SQL so parallel wrong tries (app + web at once) can't slip past the limit.
    const [r] = await db.update(users).set({ failedLogins: sql`${users.failedLogins} + 1` }).where(eq(users.id, user.id)).returning({ fails: users.failedLogins });
    if (r.fails >= MAX_FAILS) await db.update(users).set({ failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MIN * 6e4) }).where(eq(users.id, user.id));
    return generic;
  }
  await db.update(users).set({ failedLogins: 0, lockedUntil: null }).where(eq(users.id, user.id));
  return { ok: true, user };
}

export async function login(identifier: string, password: string): Promise<LoginResult> {
  const r = await checkLogin(identifier, password);
  if (r.ok) await createSession(r.user.id);
  return r;
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, sha(token)));
  jar.delete(COOKIE);
}

export const normalisePhone = (p: string) => { const d = p.replace(/\D/g, "").slice(-10); return d.length === 10 ? d : null; };

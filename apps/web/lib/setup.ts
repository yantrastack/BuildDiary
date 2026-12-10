import crypto from "node:crypto";
import { db as defaultDb, users, settings, count, eq } from "@site/db";

type DB = typeof defaultDb;

export const noUsers = async (d: DB = defaultDb) => ((await d.select({ n: count() }).from(users).get())?.n ?? 0) === 0;

/** On Vercel the first visitor must know SETUP_CODE, so nobody else can claim owner on a fresh deploy. Locally no code is needed. */
export function setupCodeState(env: Record<string, string | undefined> = process.env): "none" | "required" | "missing" {
  if (env.SETUP_CODE) return "required";
  return env.VERCEL ? "missing" : "none";
}

export function setupCodeOk(given: string, env: Record<string, string | undefined> = process.env) {
  const state = setupCodeState(env);
  if (state === "none") return true;
  if (state === "missing") return false;
  const a = crypto.createHash("sha256").update(given.trim()).digest();
  const b = crypto.createHash("sha256").update(env.SETUP_CODE!).digest();
  return crypto.timingSafeEqual(a, b);
}

type Owner = { name: string; email: string | null; phone: string | null; passwordHash: string };

/** Create the owner exactly once. The settings primary key is the lock, so two requests at the same moment can't both win. */
export async function claimSetup(owner: Owner, d: DB = defaultDb) {
  const lock = await d.insert(settings).values({ key: "setup_done", value: new Date().toISOString() }).onConflictDoNothing().returning();
  if (!lock.length) return null;
  if (!(await noUsers(d))) return null; // older database set up before this lock existed
  try {
    const [u] = await d.insert(users).values({ ...owner, role: "owner" }).returning();
    return u;
  } catch (e) {
    await d.delete(settings).where(eq(settings.key, "setup_done")); // let them try again
    throw e;
  }
}

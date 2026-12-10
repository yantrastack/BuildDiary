import crypto from "node:crypto";
import { headers } from "next/headers";
import { db, designVersions, designAssets, designMessages, plannerVersions, eq, and, desc, gte, sql, type DesignVersion } from "@site/db";
import { ROOMS, room as findRoom } from "./layout";
import { defaultSpec, parseSpec, type Spec } from "./spec";

/** Who is asking, hashed: we only need it to rate-limit the public page, never to identify anyone. */
export async function clientIp() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  return crypto.createHash("sha256").update(`design:${ip}`).digest("hex").slice(0, 16);
}

export class LimitError extends Error {}
/** Throws when this visitor did more than `max` of something in the last `minutes`. */
export async function limit(table: typeof designVersions | typeof designAssets | typeof designMessages | typeof plannerVersions, ip: string, max: number, minutes: number, what: string) {
  const since = new Date(Date.now() - minutes * 60_000);
  const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(table).where(and(eq(table.ip, ip), gte(table.createdAt, since)));
  if (n >= max) throw new LimitError(`Too many ${what} for now. Try again later.`);
}

export const specOf = (v: DesignVersion) => JSON.parse(v.spec) as Spec;

/** The design in use for every room: its latest saved version, or the plan's default (version 0). */
export async function currentSpecs() {
  const rows = await db.select().from(designVersions).where(eq(designVersions.status, "saved")).orderBy(desc(designVersions.version));
  const out: Record<string, { spec: Spec; version: number; at: Date | null; author: string | null }> = {};
  for (const r of ROOMS) {
    const v = rows.find((x) => x.roomId === r.id);
    out[r.id] = v ? { spec: specOf(v), version: v.version, at: v.createdAt, author: v.author } : { spec: defaultSpec(r), version: 0, at: null, author: null };
  }
  return out;
}

export async function currentSpec(roomId: string) {
  const r = findRoom(roomId);
  if (!r) throw new Error(`Unknown room ${roomId}`);
  const v = await db.select().from(designVersions).where(and(eq(designVersions.roomId, roomId), eq(designVersions.status, "saved"))).orderBy(desc(designVersions.version)).get();
  return { spec: v ? specOf(v) : defaultSpec(r), version: v?.version ?? 0 };
}

export const history = (roomId: string) => db.select().from(designVersions).where(eq(designVersions.roomId, roomId)).orderBy(desc(designVersions.version)).limit(100);

/** Add a version. Never overwrites: the number is the next free one, and the database refuses updates and deletes. */
export async function addVersion(v: { roomId: string; spec: unknown; status: "saved" | "proposal"; note?: string | null; author: string; basedOn?: number | null; ip: string | null }) {
  const r = findRoom(v.roomId);
  if (!r) throw new Error(`Unknown room ${v.roomId}`);
  const { spec: base } = await currentSpec(v.roomId);
  const spec = parseSpec(v.spec, base);
  for (let attempt = 0; ; attempt++) {
    const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${designVersions.version}), 0)` }).from(designVersions).where(eq(designVersions.roomId, v.roomId));
    try {
      const [row] = await db.insert(designVersions).values({ roomId: v.roomId, version: max + 1, status: v.status, spec: JSON.stringify(spec), note: v.note?.slice(0, 300) || null, author: v.author.slice(0, 40), basedOn: v.basedOn ?? null, ip: v.ip }).returning();
      return row;
    } catch (e) {
      if (attempt >= 2) throw e; // two people saved the same room at once: take the next number
    }
  }
}

export const assets = () => db.select().from(designAssets).orderBy(desc(designAssets.id)).limit(200);
export const assetUrl = (key: string | null) => (key ? `/api/design/files/${key}` : null);

export const messages = (thread: string, n = 40) =>
  db.select().from(designMessages).where(eq(designMessages.thread, thread)).orderBy(desc(designMessages.id)).limit(n).then((r) => r.reverse());

"use server";
import { revalidatePath } from "next/cache";
import { db, designAssets, designVersions, eq } from "@site/db";
import { getUser } from "@/lib/auth";
import { putFile, newKey } from "@/lib/storage";
import { room as findRoom, ROOMS } from "@/lib/design/layout";
import { HEX, SpecError, type Spec } from "@/lib/design/spec";
import { addVersion, clientIp, currentSpec, limit, LimitError, specOf } from "@/lib/design/store";
import { runDesignAgent } from "@/lib/design/agent";

/* Public actions for /design. Nothing here edits or deletes: every change adds a row, and the database refuses the rest. */

async function who(name: unknown) {
  const user = await getUser();
  const typed = typeof name === "string" ? name.replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 40) : "";
  return { author: user?.name ?? (typed || "Guest"), userId: user?.id ?? null, ip: await clientIp() };
}
const fail = (e: unknown) => {
  if (e instanceof SpecError || e instanceof LimitError) return { error: e.message };
  throw e;
};
const refresh = (roomId?: string) => { revalidatePath("/design"); if (roomId) revalidatePath(`/design/${roomId}`); };

type Res = { error?: string; version?: number; done?: number };

export async function saveDesign(roomId: string, spec: Spec, note: string, name: string): Promise<Res> {
  const w = await who(name);
  try {
    await limit(designVersions, w.ip, 120, 60, "saves");
    const v = await addVersion({ roomId, spec, status: "saved", note, author: w.author, ip: w.ip });
    refresh(roomId);
    return { version: v.version };
  } catch (e) { return fail(e); }
}

/** Bring back an old version, or apply an AI proposal: both add a new saved version copied from it. */
export async function restoreVersion(id: number, name: string): Promise<Res> {
  const w = await who(name);
  const old = await db.select().from(designVersions).where(eq(designVersions.id, id)).get();
  if (!old) return { error: "That version is not there." };
  try {
    await limit(designVersions, w.ip, 120, 60, "saves");
    const note = old.status === "proposal" ? `Applied AI proposal v${old.version}${old.note ? `: ${old.note}` : ""}` : `Restored v${old.version}`;
    const v = await addVersion({ roomId: old.roomId, spec: specOf(old), status: "saved", note, author: w.author, basedOn: old.id, ip: w.ip });
    refresh(old.roomId);
    return { version: v.version };
  } catch (e) { return fail(e); }
}

/** Copy this room's floor and/or wall colours to other rooms; each gets its own new version. */
export async function applyToRooms(fromRoom: string, part: "floor" | "walls" | "both", targets: string[], name: string): Promise<Res> {
  const w = await who(name);
  if (!findRoom(fromRoom)) return { error: "Unknown room" };
  const list = [...new Set(targets)].filter((t) => t !== fromRoom && findRoom(t)).slice(0, ROOMS.length);
  if (!list.length) return { error: "Pick at least one room." };
  const { spec } = await currentSpec(fromRoom);
  const changes = { ...(part !== "walls" ? { floor: spec.floor } : {}), ...(part !== "floor" ? { walls: spec.walls } : {}) };
  try {
    await limit(designVersions, w.ip, 120, 60, "saves");
    for (const t of list) await addVersion({ roomId: t, spec: changes, status: "saved", note: `Same ${part === "both" ? "floor and walls" : part} as ${findRoom(fromRoom)!.name}`, author: w.author, ip: w.ip });
    refresh(fromRoom); list.forEach((t) => refresh(t));
    return { done: list.length };
  } catch (e) { return fail(e); }
}

const KINDS = ["tile", "marble", "paint", "palette", "inspiration"];
const IMAGE: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 4 * 1024 * 1024; // Vercel's request limit is 4.5 MB; the browser shrinks photos first

export async function uploadAsset(_: unknown, fd: FormData) {
  const w = await who(fd.get("author"));
  const kind = String(fd.get("kind") ?? "");
  const name = String(fd.get("name") ?? "").trim().slice(0, 60);
  const color = String(fd.get("color") ?? "");
  const file = fd.get("file");
  if (!KINDS.includes(kind)) return { error: "Pick what this is." };
  if (!name) return { error: "Give it a name, e.g. Kajaria Statuario 2×4." };
  const data: Record<string, unknown> = {};
  if (kind === "palette") {
    const colors = String(fd.get("colors") ?? "").split(/[\s,]+/).filter(Boolean);
    if (colors.length < 2 || colors.length > 6 || !colors.every((c) => HEX.test(c))) return { error: "A palette needs 2–6 colours like #D2DBC6, separated by commas." };
    data.colors = colors.map((c) => c.toUpperCase());
  }
  const size = String(fd.get("size") ?? "");
  if (size) data.size = size.slice(0, 20);
  const notes = String(fd.get("notes") ?? "").trim().slice(0, 300);
  if (notes) data.notes = notes;
  const hasFile = file instanceof File && file.size > 0;
  if (!hasFile && kind !== "paint" && kind !== "palette") return { error: "Add a photo of the tile, marble or design." };
  if (color && !HEX.test(color)) return { error: "Colour must look like #AABBCC." };
  try {
    await limit(designAssets, w.ip, 30, 24 * 60, "uploads");
    let fileKey: string | null = null;
    if (hasFile) {
      const ext = IMAGE[file.type];
      if (!ext) return { error: "Only JPG, PNG or WEBP photos." };
      if (file.size > MAX) return { error: "Photo is over 4 MB. Take it again or pick a smaller one." };
      fileKey = newKey("design", `x.${ext}`);
      await putFile(fileKey, new Uint8Array(await file.arrayBuffer()), file.type);
    }
    const [row] = await db.insert(designAssets).values({ kind, name, color: color ? color.toUpperCase() : (data.colors as string[] | undefined)?.[0] ?? null, fileKey, data: Object.keys(data).length ? JSON.stringify(data) : null, author: w.author, ip: w.ip }).returning();
    refresh();
    return { ok: `Added "${row.name}".`, id: row.id };
  } catch (e) { return fail(e); }
}

export async function askDesigner(thread: string, text: string, name: string) {
  if (thread !== "house" && !findRoom(thread)) return { error: "Unknown room" };
  if (!text.trim()) return { error: "Type a question." };
  const w = await who(name);
  const r = await runDesignAgent("designer", { thread, text, ...w });
  refresh(thread === "house" ? undefined : thread);
  return r;
}

export async function reviewRoom(roomId: string, name: string) {
  const r = findRoom(roomId);
  if (!r) return { error: "Unknown room" };
  const w = await who(name);
  const out = await runDesignAgent("reviewer", { thread: roomId, text: `Review ${r.name} (${r.id}).`, ...w });
  refresh(roomId);
  return out;
}

export async function checkHouse(name: string) {
  const w = await who(name);
  const out = await runDesignAgent("stylist", { thread: "house", text: "Check the whole house: colours, tiles and theme.", ...w });
  refresh();
  return out;
}

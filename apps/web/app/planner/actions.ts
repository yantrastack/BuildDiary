"use server";
import { and, db, designMessages, agentRuns, eq, gte, sql, plannerVersions } from "@site/db";
import { runPlanner, type Scene } from "@site/planner";
import { AIError, type Message } from "@site/ai";
import { getUser } from "@/lib/auth";
import { getAI } from "@/lib/settings";
import { clientIp, limit, LimitError } from "@/lib/design/store";
import { addVersion, ConflictError, current, fromDrawing, layout, parseScene, sceneOf, version, versions } from "@/lib/planner";

/* Public actions for /planner. Nothing here edits or deletes: every change adds a version, and the database refuses the rest. */

const THREAD = "planner";
const HOURLY_PER_VISITOR = 20, DAILY_TOTAL = 200;

async function who(name: unknown) {
  const user = await getUser();
  const typed = typeof name === "string" ? name.replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 40) : "";
  return { author: user?.name ?? (typed || "Guest"), userId: user?.id ?? null, ip: await clientIp() };
}
const fail = (e: unknown) => {
  if (e instanceof LimitError) return { error: e.message };
  if (e instanceof ConflictError) return { error: e.message, version: e.latest };
  throw e;
};

export type Saved = { error?: string; version?: number; scene?: Scene };

/** Saves the editor's scene as a new version, if `base` (the version it was edited from) is still the latest. */
export async function savePlan(raw: unknown, name: string, base: number): Promise<Saved> {
  const scene = parseScene(raw);
  if (!scene) return { error: "That plan could not be read." };
  const w = await who(name);
  try {
    await limit(plannerVersions, w.ip, 120, 60, "saves");
    const v = await addVersion({ scene, source: "editor", note: "Edited in the planner", author: w.author, ip: w.ip, base: Number(base) });
    return { version: v.version };
  } catch (e) { return fail(e); }
}

export async function planHistory() {
  return (await versions()).map((v) => ({ ...v, createdAt: v.createdAt?.toISOString() ?? null }));
}

/** Bring back an old version: it is copied as a new version, so nothing in between is lost. */
export async function restorePlan(id: number, name: string): Promise<Saved> {
  const old = await version(id);
  if (!old) return { error: "That version is not there." };
  const w = await who(name);
  try {
    await limit(plannerVersions, w.ip, 120, 60, "saves");
    const v = await addVersion({ scene: sceneOf(old), source: "restore", note: `Restored version ${old.version}`, author: w.author, ip: w.ip, basedOn: old.version });
    return { version: v.version, scene: sceneOf(v) };
  } catch (e) { return fail(e); }
}

/** Build the house again from docs/house-design.html (after the drawing changed) as a new version. */
export async function rebuildPlan(name: string): Promise<Saved> {
  const w = await who(name);
  try {
    await limit(plannerVersions, w.ip, 10, 60, "rebuilds");
    const v = await addVersion({ ...(await fromDrawing()), source: "drawing", author: w.author, ip: w.ip });
    return { version: v.version, scene: sceneOf(v) };
  } catch (e) { return fail(e); }
}

export type Asked = Saved & { text?: string; tools?: string[] };

/** One question to the planner AI. The conversation comes from the database, not the browser. */
export async function askPlanner(text: string, raw: unknown, name: string, base: number): Promise<Asked> {
  const ask = String(text ?? "").trim().slice(0, 2000);
  if (!ask) return { error: "Type a question first." };
  const ai = await getAI();
  if (!ai.apiKey) return { error: "AI is off: the owner needs to add an OpenRouter key in Settings → AI." };
  const w = await who(name);
  try {
    await limit(designMessages, w.ip, HOURLY_PER_VISITOR, 60, "AI questions");
    const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(designMessages)
      .where(and(eq(designMessages.thread, THREAD), eq(designMessages.role, "user"), gte(designMessages.createdAt, new Date(Date.now() - 864e5))));
    if (n >= DAILY_TOTAL) throw new LimitError("The planner AI has answered enough for today. Try again tomorrow.");
  } catch (e) { return fail(e); }

  // The AI works on what the person sees: their unsaved edits are saved first.
  const sent = raw ? parseScene(raw) : null;
  if (raw && !sent) return { error: "That plan could not be read." };
  let start;
  try {
    start = sent ? await addVersion({ scene: sent, source: "editor", note: "Edited in the planner", author: w.author, ip: w.ip, base: Number(base) }) : await current();
  } catch (e) { return fail(e); }
  const past = (await db.select().from(designMessages).where(eq(designMessages.thread, THREAD)).orderBy(sql`id desc`).limit(12)).reverse()
    .map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }) as Message);
  await db.insert(designMessages).values({ thread: THREAD, role: "user", text: ask, author: w.author, ip: w.ip });

  try {
    const r = await runPlanner({ apiKey: ai.apiKey, model: ai.chat, scene: sceneOf(start), layout, messages: [...past, { role: "user", content: ask }] });
    const v = r.changed
      ? await addVersion({ scene: r.scene, source: "ai", note: `AI: ${ask}`, author: `AI for ${w.author}`, ip: w.ip, tokens: r.tokens, cost: r.cost })
      : null;
    await db.insert(designMessages).values({ thread: THREAD, role: "assistant", text: r.text || "(no answer)", meta: JSON.stringify({ tools: r.toolsUsed, version: v?.version ?? null }), author: "Planner AI", tokens: r.tokens, cost: r.cost });
    await db.insert(agentRuns).values({ userId: w.userId, agent: "planner", input: ask, output: r.text, tools: r.toolsUsed.join(","), tokens: r.tokens, cost: r.cost });
    return { text: r.text, tools: r.toolsUsed, ...(v ? { version: v.version, scene: r.scene } : {}) };
  } catch (e) {
    await db.insert(agentRuns).values({ userId: w.userId, agent: "planner", input: ask, error: e instanceof Error ? e.message : String(e) });
    return { error: e instanceof AIError ? e.message : "The planner AI failed. Try again in a minute." };
  }
}

export async function plannerChat() {
  return (await db.select().from(designMessages).where(eq(designMessages.thread, THREAD)).orderBy(sql`id desc`).limit(40)).reverse()
    .map((m) => ({ id: m.id, role: m.role, text: m.text, author: m.author }));
}

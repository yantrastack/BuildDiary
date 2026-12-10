import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, beforeAll } from "vitest";

// A throwaway in-memory database and a fake OpenRouter, so the agent loop, tools and history run for real without a key.
vi.stubEnv("DATABASE_URL", ":memory:");
vi.stubEnv("OPENROUTER_API_KEY", "test");
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

const { db, designVersions, designMessages, agentRuns } = await import("@site/db");
const { runDesignAgent } = await import("./agent");
const { currentSpec, history } = await import("./store");

beforeAll(async () => {
  const dir = path.join(import.meta.dirname, "../../../../packages/db/drizzle");
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".sql")).sort())
    for (const stmt of fs.readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await db.$client.execute(stmt);
});

function fakeOpenRouter(steps: object[]) {
  const calls: { messages: { role: string; content: string }[] }[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)));
    const message = steps[calls.length - 1] ?? { content: "done" };
    return new Response(JSON.stringify({ choices: [{ message }], usage: { total_tokens: 100, cost: 0.001 } }));
  });
  return calls;
}
const call = (name: string, args: object, id = name) => ({ content: null, tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(args) } }] });

describe("design agents", () => {
  it("designer reads the room, proposes a design, and everything is kept", async () => {
    const calls = fakeOpenRouter([
      call("get_room", { room: "bed1" }),
      call("propose_design", { room: "bed1", changes: { walls: { name: "Sage leaf", color: "#B7C4A8" } }, note: "calmer" }),
      { content: "Try sage leaf; proposal saved." },
    ]);
    const r = await runDesignAgent("designer", { thread: "bed1", text: "Better wall colour?", author: "Amma", ip: "abc", userId: null });
    expect(r.error).toBeUndefined();
    expect(r.message?.text).toMatch(/sage/);
    expect(JSON.parse(r.message!.meta!).proposals).toHaveLength(1);
    // the tool result the model saw had real room data
    const toolMsg = calls[1].messages.find((m) => m.role === "tool")!;
    expect(JSON.parse(toolMsg.content).furniture.join()).toMatch(/King bed/);

    const versions = await history("bed1");
    expect(versions[0]).toMatchObject({ status: "proposal", author: "AI designer", version: 1 });
    expect((await currentSpec("bed1")).version).toBe(0); // a proposal is not applied
    expect(await db.select().from(designMessages)).toHaveLength(2);
    expect((await db.select().from(agentRuns))[0].agent).toBe("design:designer");
  });

  it("rejects a bad colour from the model without saving", async () => {
    fakeOpenRouter([call("propose_design", { room: "liv", changes: { floor: { color: "beige" } }, note: "x" }), { content: "Sorry." }]);
    await runDesignAgent("designer", { thread: "liv", text: "beige floor", author: "Om", ip: "abc", userId: null });
    expect(await db.select().from(designVersions)).toHaveLength(1);
  });

  it("caps how many proposals one answer can make", async () => {
    fakeOpenRouter([call("propose_design", { room: "liv", changes: { walls: { color: "#EEEEEE" } }, note: "a" }, "a"), call("propose_design", { room: "din", changes: { walls: { color: "#EEEEEE" } }, note: "b" }, "b"), { content: "ok" }]);
    await runDesignAgent("reviewer", { thread: "liv", text: "Review", author: "Om", ip: "abc", userId: null });
    expect((await history("din"))).toHaveLength(0); // the reviewer may make only one
  });

  it("rate-limits one visitor", async () => {
    fakeOpenRouter([]);
    for (let i = 0; i < 20; i++) await db.insert(designMessages).values({ thread: "house", role: "user", text: "q", ip: "busy" });
    const r = await runDesignAgent("designer", { thread: "house", text: "one more", author: "x", ip: "busy", userId: null });
    expect(r.error).toMatch(/Too many/);
  });
});

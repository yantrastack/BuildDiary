import { describe, it, expect } from "vitest";
import { runAgent, parseJson, type Tool } from "./index";

const reply = (message: unknown, cost = 0.001) => new Response(JSON.stringify({ choices: [{ message }], usage: { total_tokens: 10, cost } }));

describe("runAgent", () => {
  it("calls a tool, feeds the result back, and returns the final answer with usage", async () => {
    const calls: unknown[] = [];
    const answers = [
      reply({ content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "get_dues", arguments: "{}" } }] }),
      reply({ content: "You owe ₹37,000." }),
    ];
    const fetchImpl = (async (_url: string, init: RequestInit) => { calls.push(JSON.parse(String(init.body))); return answers.shift()!; }) as unknown as typeof fetch;
    const tool: Tool = { name: "get_dues", description: "dues", parameters: { type: "object", properties: {} }, run: async () => ({ total: 37000 }) };
    const r = await runAgent({ apiKey: "k", model: "m", system: "s", messages: [{ role: "user", content: "dues?" }], tools: [tool], fetchImpl });
    expect(r.text).toBe("You owe ₹37,000.");
    expect(r.toolsUsed).toEqual(["get_dues"]);
    expect(r.tokens).toBe(20);
    const second = calls[1] as { messages: { role: string; content: string }[] };
    expect(second.messages.at(-1)).toMatchObject({ role: "tool", content: JSON.stringify({ total: 37000 }) });
  });

  it("turns a tool error into a message for the model instead of crashing", async () => {
    const answers = [
      reply({ content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "boom", arguments: "{}" } }] }),
      reply({ content: "Sorry, that failed." }),
    ];
    const fetchImpl = (async () => answers.shift()!) as unknown as typeof fetch;
    const tool: Tool = { name: "boom", description: "", parameters: {}, run: async () => { throw new Error("db down"); } };
    const r = await runAgent({ apiKey: "k", model: "m", system: "s", messages: [], tools: [tool], fetchImpl });
    expect(r.text).toBe("Sorry, that failed.");
  });

  it("refuses to run without an API key", async () => {
    await expect(runAgent({ apiKey: "", model: "m", system: "s", messages: [], tools: [] })).rejects.toThrow(/API key/);
  });
});

describe("parseJson", () => {
  it("reads JSON wrapped in code fences or text", () => {
    expect(parseJson<{ a: number }>("```json\n{\"a\":1}\n```").a).toBe(1);
    expect(parseJson<{ a: number }>("Here: {\"a\":2} done").a).toBe(2);
  });
});

import { describe, expect, it, vi } from "vitest";
import layout from "../../../apps/web/lib/design/layout.json" with { type: "json" };
import { buildHouse, runPlanner, toPascal, withPascal, type Layout, type Scene } from "./index";

const L = layout as unknown as Layout;
const count = (s: Scene, type: string) => Object.values(s.nodes).filter((n) => (n as { type: string }).type === type).length;

describe("planner", () => {
  it("maps the drawing to Pascal with east to the right and north up", () => {
    expect(toPascal(0, 55)).toEqual([0, 0]); // north-west corner
    expect(toPascal(40, 0)).toEqual([16.764, 12.192]); // south-east corner
  });

  let scene: Scene;
  it("builds the house from the drawing", async () => {
    const out = await withPascal(null, async (s) => ({ report: await buildHouse(s, L), scene: s.scene() }));
    scene = out.scene;
    expect(out.report.walls).toBe(L.walls.length);
    expect(out.report.columns).toBe(L.columns.gx.length * L.columns.gy.length);
    expect(out.report.openings).toBe(L.openings.length);
    expect(out.report.rooms).toBe(L.rooms.length);
    expect(out.report.pipes).toBe(L.pipes.length);
    expect(out.report.items).toBeGreaterThan(20);
    expect(count(scene, "level")).toBe(3);
    // the store is shared by the process: a second build must start empty, not on top of the first
    const again = await withPascal(null, async (s) => s.scene());
    expect(count(again, "level")).toBe(1);
    expect(count(scene, "door") + count(scene, "window")).toBe(L.openings.length);
    const living = Object.values(scene.nodes).find((n) => (n as { name?: string }).name === "Living") as { floor?: { finish?: string } };
    expect(living.floor?.finish).toMatch(/^scene:mat_floor_/);
  });

  it("runs Pascal's tools for the AI and returns the changed scene", async () => {
    const replies = [
      { tool_calls: [
        { id: "1", type: "function", function: { name: "get_zones", arguments: "{}" } },
        { id: "2", type: "function", function: { name: "add_material", arguments: JSON.stringify({ name: "Italian marble", color: "#F2EFE8", kind: "marble" }) } },
      ] },
      { content: "Added Italian marble as a finish." },
    ];
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: null, ...replies.shift() } }], usage: { total_tokens: 10, cost: 0.001 } })));
    vi.stubGlobal("fetch", fetchMock);
    const r = await runPlanner({ apiKey: "test", model: "m", scene, layout: L, messages: [{ role: "user", content: "Add Italian marble" }] });
    vi.unstubAllGlobals();
    expect(r.toolsUsed).toEqual(["get_zones", "add_material"]);
    expect(r.text).toBe("Added Italian marble as a finish.");
    expect(r.changed).toBe(true);
    expect(Object.keys(r.scene.materials ?? {}).some((k) => k.startsWith("mat_marble_"))).toBe(true);
    const sent = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(sent.tools.map((t: { function: { name: string } }) => t.function.name)).toContain("create_room");
  });
});

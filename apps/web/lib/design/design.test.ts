import { describe, it, expect } from "vitest";
import { ROOMS, room, roomWalls, roomItems, roomNeeds, area, roomScene } from "./layout";
import { defaultSpec, parseSpec, SpecError, luminance } from "./spec";
import { checkRoom } from "./checks";

const R = (id: string) => room(id)!;

describe("layout", () => {
  it("knows every designable room and their real area", () => {
    expect(ROOMS.map((r) => r.id)).toContain("bed1");
    expect(area(R("bed1"))).toBe(Math.round(18.8 * 12.95 - 4.5 * 8.1)); // bath 1 is carved out of bedroom 1
    expect(area(R("din"))).toBe(Math.round(11.9 * 12.25 - 7.5 * 4.9)); // the kitchen corner is not drawing-room floor
  });
  it("finds walls on each edge with their doors and windows", () => {
    const sides = roomWalls(R("bed2")).map((w) => w.side).sort();
    expect(sides).toEqual(["E", "N", "S", "W"]);
    const ids = roomWalls(R("bed2")).flatMap((w) => w.openings.map((o) => o.id));
    expect(ids).toContain("W3"); // window on the south wall
    expect(ids).toContain("D2"); // bedroom door from the dining side
  });
  it("puts furniture and fittings in the right room", () => {
    expect(roomItems(R("kit")).furniture.map((f) => f.label).join()).toMatch(/Kitchen platform/);
    expect(roomItems(R("bath1")).fixtures.some((f) => f.type === "WC")).toBe(true);
    expect(roomItems(R("bed1")).fixtures).toHaveLength(0); // the WC belongs to bath 1, not the bedroom around it
  });
  it("builds a 3D scene in room coordinates", () => {
    const s = roomScene(R("liv"));
    expect(s.w).toBeCloseTo(14.4); expect(s.items.length).toBeGreaterThan(3);
    expect(s.items.every((i) => i.x0 >= -0.5 && i.x1 <= s.w + 0.5)).toBe(true);
  });
  it("estimates what to buy", () => {
    const n = roomNeeds(R("bed1"), defaultSpec(R("bed1")));
    expect(n.buySft).toBe(Math.ceil(area(R("bed1")) * 1.1));
    expect(n.tiles).toBeGreaterThan(0); expect(n.paintLitres).toBeGreaterThan(0);
  });
});

describe("spec", () => {
  it("defaults follow the plan's finishes", () => {
    const s = defaultSpec(R("bed1"));
    expect(s.walls.color).toBe("#D2DBC6"); // pale sage
    expect(defaultSpec(R("cbath")).dado?.height).toBe(7);
  });
  it("merges partial changes and keeps the rest", () => {
    const base = defaultSpec(R("liv"));
    const s = parseSpec({ walls: { color: "#aabbcc", name: "Blue" } }, base);
    expect(s.walls).toEqual({ name: "Blue", color: "#AABBCC" });
    expect(s.floor).toEqual(base.floor);
    expect(parseSpec({ feature: { side: "W", color: "#112233" } }, base).feature?.side).toBe("W");
    expect(parseSpec({ feature: null }, { ...base, feature: { side: "N", name: "x", color: "#000000", assetId: null } }).feature).toBeNull();
  });
  it("rejects bad input from the browser or the AI", () => {
    const base = defaultSpec(R("liv"));
    expect(() => parseSpec({ floor: { color: "red" } }, base)).toThrow(SpecError);
    expect(() => parseSpec({ floor: { size: "9x9" } }, base)).toThrow(SpecError);
    expect(() => parseSpec({ dado: { height: 50 } }, base)).toThrow(SpecError);
    expect(() => parseSpec("x", base)).toThrow(SpecError);
    expect(parseSpec({ floor: { name: "a".repeat(500) } }, base).floor.name).toHaveLength(60);
  });
  it("measures brightness", () => { expect(luminance("#FFFFFF")).toBeCloseTo(1); expect(luminance("#000000")).toBe(0); });
});

describe("checks", () => {
  it("warns about slippery wet floors", () => {
    const s = parseSpec({ floor: { finish: "gloss" } }, defaultSpec(R("bath2")));
    expect(checkRoom(R("bath2"), s).some((c) => c.level === "warn" && /slippery/.test(c.text))).toBe(true);
  });
  it("flags small rooms against the building code", () => {
    expect(checkRoom(R("cbath"), defaultSpec(R("cbath"))).some((c) => /NBC/.test(c.text))).toBe(true); // 4.6' × 5.5' with a WC
    expect(checkRoom(R("bed2"), defaultSpec(R("bed2"))).some((c) => /NBC/.test(c.text))).toBe(false);
  });
  it("wants the same floor across an open plan", () => {
    const liv = defaultSpec(R("liv")), din = parseSpec({ floor: { name: "Granite", color: "#333333" } }, defaultSpec(R("din")));
    expect(checkRoom(R("liv"), liv, { liv, din }).some((c) => /same floor/.test(c.text))).toBe(true);
    expect(checkRoom(R("liv"), liv, { liv, din: liv }).some((c) => /same floor/.test(c.text))).toBe(false);
  });
  it("catches a feature wall with no wall behind it", () => {
    const s = parseSpec({ feature: { side: "E", color: "#5B7A99" } }, defaultSpec(R("din")));
    const walls = roomWalls(R("din")).map((w) => w.side);
    if (!walls.includes("E")) expect(checkRoom(R("din"), s).some((c) => /no wall/.test(c.text))).toBe(true);
  });
});

import { describe, it, expect } from "vitest";
import { house } from "./index";
import { HOUSE_TE } from "./te";

describe("house estimate data", () => {
  it("has unique material ids (they are quote codes)", () => {
    const ids = house.materials.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("amount = qty × rate and the total adds up, options excluded", () => {
    for (const m of house.materials) expect(m.amount).toBe(Math.round(m.qty * m.rate));
    expect(house.totals.material).toBe(house.materials.filter((m) => m.in_total).reduce((s, m) => s + m.amount, 0));
  });
  it("room areas match width × depth from the drawing", () => {
    const living = house.rooms.find((r) => r.unit === "2BHK (ours)" && r.room === "Living")!;
    expect(living.area).toBeCloseTo((13 + 8 / 12) * (16 + 4.5 / 12), 0);
  });
  it("every word on House plan, Materials and Quote request has Telugu (masons read Telugu)", () => {
    const { meta, rooms, openings, assumptions, questions } = house;
    const all = [meta.title, meta.drawing, meta.facing, meta.compass,
      ...rooms.flatMap((r) => [r.room, r.direction, r.doors, r.windows, r.note]),
      ...openings.flatMap((o) => [o.type, o.where, o.facing, o.material]), ...assumptions, ...questions,
      ...house.materials.flatMap((m) => [m.category, m.item, m.spec, m.note, m.unit])]; // brands stay English: they are company names
    expect(all.filter((s) => /[A-Za-z]/.test(s) && !HOUSE_TE[s])).toEqual([]);
  });
});

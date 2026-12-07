import { describe, it, expect } from "vitest";
import { house } from "./index";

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
});

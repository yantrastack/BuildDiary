import { describe, it, expect } from "vitest";
import { balance, billState, itemsTotal } from "@site/shared";
import { rupees, fmtDate, addDays } from "@site/shared";

describe("money", () => {
  it("balance = purchases − payments − returns − credit notes", () => {
    expect(balance([
      { kind: "purchase", amount: 117000 }, { kind: "payment", amount: 80000 },
      { kind: "return", amount: 5000 }, { kind: "credit_note", amount: 2000 },
    ])).toBe(30000);
    expect(balance([{ kind: "payment", amount: 10000 }])).toBe(-10000);
  });
  it("labels bills", () => {
    expect(billState({ total: 100, paid: 100, status: "ok" }).label).toBe("Paid");
    expect(billState({ total: 100, paid: 40, status: "ok" }).label).toBe("Part paid");
    expect(billState({ total: 100, paid: 0, status: "ok" }).label).toBe("On credit");
    expect(billState({ total: 100, paid: 0, status: "review" }).label).toBe("In review");
  });
  it("adds item amounts, ignoring unreadable ones", () => {
    expect(itemsTotal([{ amount: 78000 }, { amount: null }, { amount: 39000 }])).toBe(117000);
  });
  it("parses Indian rupee input and formats dates", () => {
    expect(rupees("₹ 1,17,000")).toBe(117000);
    expect(rupees("abc")).toBe(0);
    expect(fmtDate("2026-12-07")).toBe("7 Dec 2026");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

import { emi, preEmi } from "@site/shared";
describe("loan", () => {
  it("matches a known EMI: ₹40L at 8.5% for 20 years ≈ ₹34,713", () => {
    expect(emi(4000000, 8.5, 20)).toBe(34713);
    expect(emi(120000, 0, 1)).toBe(10000);
  });
  it("pre-EMI is interest on released amount", () => {
    expect(preEmi(1200000, 9)).toBe(9000);
  });
});

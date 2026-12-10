import { describe, it, expect } from "vitest";
import { rows, num } from "@site/shared";

describe("rows", () => {
  it("collects numbered rows and skips blank ones", () => {
    const fd = new FormData();
    fd.set("items.0.name", "Cement"); fd.set("items.0.qty", "150");
    fd.set("items.1.name", ""); fd.set("items.1.qty", "9");
    fd.set("items.3.name", "Sand"); fd.set("items.3.qty", "3");
    expect(rows(fd, "items", ["name", "qty"] as const)).toEqual([{ name: "Cement", qty: "150" }, { name: "Sand", qty: "3" }]);
  });
  it("parses numbers with commas and rupee signs", () => {
    expect(num("₹1,17,000")).toBe(117000);
    expect(num("x")).toBe(0);
  });
});

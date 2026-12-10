import { describe, it, expect } from "vitest";
import { can } from "@site/shared";

describe("can", () => {
  it("gives the owner everything, including settings", () => {
    expect(can({ role: "owner", hideMoney: false }, "settings")).toBe(true);
  });
  it("hides money from a family member when hideMoney is on", () => {
    expect(can({ role: "family", hideMoney: false }, "money")).toBe(true);
    expect(can({ role: "family", hideMoney: true }, "money")).toBe(false);
    expect(can({ role: "family", hideMoney: true }, "loan.view")).toBe(false);
  });
  it("lets a watchman upload and mark attendance but not see money or approve", () => {
    const w = { role: "watchman", hideMoney: true };
    expect(can(w, "docs.upload")).toBe(true);
    expect(can(w, "attendance.mark")).toBe(true);
    expect(can(w, "money")).toBe(false);
    expect(can(w, "review")).toBe(false);
  });
  it("denies unknown roles and no user", () => {
    expect(can({ role: "hacker", hideMoney: false }, "docs.view")).toBe(false);
    expect(can(null, "docs.view")).toBe(false);
  });
});

import { canSeeFolder } from "@site/shared";
describe("canSeeFolder", () => {
  it("keeps bills and loan papers from people with Hide money", () => {
    const fam = { role: "family", hideMoney: true };
    expect(canSeeFolder(fam, "bills")).toBe(false);
    expect(canSeeFolder(fam, "loan")).toBe(false);
    expect(canSeeFolder(fam, "permits")).toBe(true);
    expect(canSeeFolder({ role: "family", hideMoney: false }, "bills")).toBe(true);
  });
});

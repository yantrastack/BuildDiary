import { describe, it, expect } from "vitest";
import { users } from "@site/db";
import { claimSetup, setupCodeOk, setupCodeState } from "./setup";
import { memoryDb as freshDb } from "@site/db/testing";

const owner = (name: string) => ({ name, email: `${name}@x.in`, phone: null, passwordHash: "scrypt$a$b" });

describe("setup", () => {
  it("only one of two simultaneous setups creates an owner", async () => {
    const d = await freshDb();
    const [a, b] = await Promise.all([claimSetup(owner("a"), d), claimSetup(owner("b"), d)]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await d.select().from(users)).toHaveLength(1);
    expect(await claimSetup(owner("c"), d)).toBeNull();
  });
  it("needs the setup code on Vercel", () => {
    expect(setupCodeState({})).toBe("none");
    expect(setupCodeState({ VERCEL: "1" })).toBe("missing");
    expect(setupCodeOk("anything", { VERCEL: "1" })).toBe(false);
    expect(setupCodeOk("wrong", { SETUP_CODE: "s3cret" })).toBe(false);
    expect(setupCodeOk(" s3cret ", { SETUP_CODE: "s3cret" })).toBe(true);
    expect(setupCodeOk("", {})).toBe(true);
  });
});

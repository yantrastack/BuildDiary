import { describe, it, expect } from "vitest";
import { bills, contacts, ledger, users, eq, type User } from "@site/db";
import { memoryDb } from "@site/db/testing";
import { addLedgerEntry, SaveError } from "./save";

async function setup() {
  const d = await memoryDb();
  const [u] = await d.insert(users).values({ name: "Owner", email: "o@x.in", passwordHash: "x", role: "owner" }).returning();
  const [c] = await d.insert(contacts).values({ name: "Laxmi Steels" }).returning();
  const [b] = await d.insert(bills).values({ contactId: c.id, billNo: "LS-1", date: "2026-12-01", total: 1000, paid: 0 }).returning();
  return { d, u: u as User, c, b };
}
const pay = (c: number, b: number, amount: number) => ({ contactId: c, kind: "payment" as const, amount, billId: b, date: "2026-12-10", mode: "UPI", source: "own", note: null });

describe("addLedgerEntry", () => {
  it("two payments at once can't take a bill past its total", async () => {
    const { d, u, c, b } = await setup();
    const results = await Promise.allSettled([addLedgerEntry(u, pay(c.id, b.id, 700), d), addLedgerEntry(u, pay(c.id, b.id, 700), d)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")?.reason).toBeInstanceOf(SaveError);
    expect((await d.select().from(bills).where(eq(bills.id, b.id)).get())?.paid).toBe(700);
    expect(await d.select().from(ledger)).toHaveLength(1);
  });
  it("pays exactly the rest, then refuses more", async () => {
    const { d, u, c, b } = await setup();
    await addLedgerEntry(u, pay(c.id, b.id, 400), d);
    await addLedgerEntry(u, pay(c.id, b.id, 600), d);
    await expect(addLedgerEntry(u, pay(c.id, b.id, 1), d)).rejects.toThrow("Only 0 is due");
    expect((await d.select().from(bills).where(eq(bills.id, b.id)).get())?.paid).toBe(1000);
  });
  it("rejects a bill from another dealer and bad amounts", async () => {
    const { d, u, b } = await setup();
    const [other] = await d.insert(contacts).values({ name: "Other" }).returning();
    await expect(addLedgerEntry(u, pay(other.id, b.id, 10), d)).rejects.toThrow("not from this dealer");
    await expect(addLedgerEntry(u, pay(other.id, b.id, 0), d)).rejects.toThrow("more than zero");
  });
  it("records a return without touching the bill", async () => {
    const { d, u, c, b } = await setup();
    await addLedgerEntry(u, { ...pay(c.id, b.id, 50), kind: "return" }, d);
    const [e] = await d.select().from(ledger);
    expect([e.kind, e.mode, e.source]).toEqual(["return", null, null]);
    expect((await d.select().from(bills).where(eq(bills.id, b.id)).get())?.paid).toBe(0);
  });
});

import path from "node:path";
import { describe, it, expect } from "vitest";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";

async function fresh() {
  const db = drizzle(createClient({ url: ":memory:" }), { schema });
  await migrate(db, { migrationsFolder: path.join(import.meta.dirname, "../drizzle") });
  return db;
}

describe("schema", () => {
  it("migrations apply to an empty database", async () => {
    const db = await fresh();
    expect(await db.select().from(schema.users)).toEqual([]);
  });
  it("blocks saving the same dealer bill number twice", async () => {
    const db = await fresh();
    const [c] = await db.insert(schema.contacts).values({ name: "Laxmi Steels" }).returning();
    await db.insert(schema.bills).values({ contactId: c.id, billNo: "LS-221", date: "2026-12-01", total: 117000 });
    await expect(db.insert(schema.bills).values({ contactId: c.id, billNo: "LS-221", date: "2026-12-02", total: 5 })).rejects.toThrow();
  });
  it("allows one attendance row per worker per day", async () => {
    const db = await fresh();
    const [w] = await db.insert(schema.workers).values({ name: "Ramesh", trade: "Mastri" }).returning();
    await db.insert(schema.attendance).values({ workerId: w.id, date: "2026-12-07", inTime: "08:10" });
    await expect(db.insert(schema.attendance).values({ workerId: w.id, date: "2026-12-07" })).rejects.toThrow();
  });
  it("keeps design history append-only: no update, no delete", async () => {
    const db = await fresh();
    await db.insert(schema.designVersions).values({ roomId: "bed1", version: 1, spec: "{}", author: "Om" });
    await expect(db.insert(schema.designVersions).values({ roomId: "bed1", version: 1, spec: "{}", author: "Om" })).rejects.toThrow();
    await expect(db.update(schema.designVersions).set({ note: "x" })).rejects.toThrow();
    await expect(db.delete(schema.designVersions)).rejects.toThrow();
    await db.insert(schema.designAssets).values({ kind: "paint", name: "Sage", color: "#D2DBC6", author: "Om" });
    await expect(db.delete(schema.designAssets)).rejects.toThrow();
    expect(await db.select().from(schema.designVersions)).toHaveLength(1);
  });

  it("keeps planner history append-only", async () => {
    const db = await fresh();
    await db.insert(schema.plannerVersions).values({ version: 1, scene: "{}", source: "drawing", author: "Om" });
    await expect(db.insert(schema.plannerVersions).values({ version: 1, scene: "{}", source: "editor", author: "Om" })).rejects.toThrow();
    await expect(db.update(schema.plannerVersions).set({ note: "x" })).rejects.toThrow();
    await expect(db.delete(schema.plannerVersions)).rejects.toThrow();
  });
});

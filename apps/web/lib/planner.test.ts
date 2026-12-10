import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL = ":memory:";
const { db } = await import("@site/db");
// apps/web has no direct drizzle-orm dependency; use the db package's copy.
const { migrate } = await import("../../../packages/db/node_modules/drizzle-orm/libsql/migrator.js");
const { addVersion, ConflictError, parseScene } = await import("./planner");

const scene = (n: number) => ({ nodes: { [`site_${n}`]: { id: `site_${n}`, type: "site" } }, rootNodeIds: [`site_${n}`] });

describe("planner history", () => {
  beforeAll(() => migrate(db, { migrationsFolder: path.join(import.meta.dirname, "../../../packages/db/drizzle") }));

  it("adds versions, skips an unchanged save, and refuses a save made on an older version", async () => {
    const v1 = await addVersion({ scene: scene(1), source: "drawing", author: "Om" });
    expect(v1.version).toBe(1);
    expect((await addVersion({ scene: scene(1), source: "editor", author: "Om", base: 1 })).version).toBe(1);
    const v2 = await addVersion({ scene: scene(2), source: "ai", author: "AI", base: 1 });
    expect(v2.version).toBe(2);
    // a tab still showing version 1 must not overwrite the AI's version 2
    await expect(addVersion({ scene: scene(3), source: "editor", author: "Amma", base: 1 })).rejects.toBeInstanceOf(ConflictError);
  });

  it("accepts only the scene shape Pascal saves", () => {
    expect(parseScene(scene(1))).not.toBeNull();
    expect(parseScene({ nodes: {}, rootNodeIds: ["missing"] })).toBeNull();
    expect(parseScene({ nodes: [], rootNodeIds: [] })).toBeNull();
    expect(parseScene("x")).toBeNull();
  });
});

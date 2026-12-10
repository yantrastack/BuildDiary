import path from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";
import type { db } from "./index";

/** A fresh in-memory database with every migration applied. Tests only. */
export async function memoryDb() {
  const d = drizzle(createClient({ url: ":memory:" }), { schema });
  await migrate(d, { migrationsFolder: path.join(import.meta.dirname, "../drizzle") });
  return d as unknown as typeof db;
}

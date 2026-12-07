import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { db } from "./index";

await migrate(db, { migrationsFolder: path.join(import.meta.dirname, "../drizzle") });
console.log("Database is up to date.");

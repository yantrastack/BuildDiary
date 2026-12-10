import { db, measurements, users, eq, desc } from "@site/db";
import { MeasurementInput } from "@site/shared";
import { route, body } from "@/lib/api";
import { addMeasurement } from "@/lib/site";

export const GET = route("daily.view", async () =>
  (await db.select({ m: measurements, by: users.name }).from(measurements).leftJoin(users, eq(users.id, measurements.createdBy)).orderBy(desc(measurements.id)).limit(100)).map(({ m, by }) => ({ ...m, by })));

export const POST = route("daily.write", async (user, req) => addMeasurement(user, await body(req, MeasurementInput)));

import { db, permits, asc } from "@site/db";
import { route, noMoney } from "@/lib/api";

export const GET = route("permits.view", async (user) => (await db.select().from(permits).orderBy(asc(permits.id))).map((p) => noMoney(user, p, ["fee"])));

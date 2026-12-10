import { db, purchases, users, eq, desc } from "@site/db";
import { PurchaseInput } from "@site/shared";
import { route, body, noMoney } from "@/lib/api";
import { requestPurchase } from "@/lib/site";

export const GET = route("purchases.view", async (user) =>
  (await db.select({ p: purchases, by: users.name }).from(purchases).leftJoin(users, eq(users.id, purchases.requestedBy)).orderBy(desc(purchases.id)).limit(60))
    .map(({ p, by }) => ({ ...noMoney(user, p, ["rate"]), by })));

export const POST = route("purchases.request", async (user, req) => noMoney(user, await requestPurchase(user, await body(req, PurchaseInput)), ["rate"]));

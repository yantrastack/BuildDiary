import { PurchasePatch } from "@site/shared";
import { route, body, noMoney } from "@/lib/api";
import { advancePurchase } from "@/lib/site";

export const PATCH = route("purchases.view", async (user, req, p) => noMoney(user, await advancePurchase(user, Number(p.id), await body(req, PurchasePatch)), ["rate"]));

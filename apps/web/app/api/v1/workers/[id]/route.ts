import { WorkerPatch } from "@site/shared";
import { route, body, noMoney } from "@/lib/api";
import { updateWorker } from "@/lib/site";

export const PATCH = route("attendance.mark", async (user, req, p) => noMoney(user, await updateWorker(user, Number(p.id), await body(req, WorkerPatch)), ["dailyWage"]));

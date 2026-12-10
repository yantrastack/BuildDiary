import { db, workers, attendance, eq, asc } from "@site/db";
import { WorkerInput, can, isYmd, today } from "@site/shared";
import { route, body, noMoney } from "@/lib/api";
import { addWorker } from "@/lib/site";

/** Everyone on the roster with their attendance for one day. */
export const GET = route("attendance.view", async (user, req) => {
  const q = new URL(req.url).searchParams.get("date") ?? "";
  const date = isYmd(q) ? q : today();
  const [list, marks] = await Promise.all([db.select().from(workers).orderBy(asc(workers.name)), db.select().from(attendance).where(eq(attendance.date, date))]);
  return { date, canMark: can(user, "attendance.mark"), workers: list.map((w) => ({ ...noMoney(user, w, ["dailyWage"]), mark: (() => { const m = marks.find((x) => x.workerId === w.id); return m ? noMoney(user, m, ["wage"]) : null; })() })) };
});

export const POST = route("attendance.mark", async (user, req) => noMoney(user, await addWorker(user, await body(req, WorkerInput)), ["dailyWage"]));

"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, workers, attendance, eq, and } from "@site/db";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { str, opt } from "@/lib/ctx";
import { num } from "@/lib/form";
import { isYmd, today, nowTime } from "@/lib/format";

const time = (s: string | null) => (s && /^\d{2}:\d{2}$/.test(s) ? s : null);

/** in = mark arrival now, out = mark leaving now, set = typed times, absent = remove the day. */
export async function mark(fd: FormData) {
  const user = await requireUser("attendance.mark");
  const workerId = Number(fd.get("workerId"));
  const date = isYmd(str(fd, "date")) ? str(fd, "date") : today();
  const what = str(fd, "what");
  const w = await db.select().from(workers).where(eq(workers.id, workerId)).get();
  if (!w) redirect("/app/workers");
  const where = and(eq(attendance.workerId, workerId), eq(attendance.date, date));
  const row = await db.select().from(attendance).where(where).get();
  if (what === "absent") { await db.delete(attendance).where(where); }
  else {
    const inTime = what === "in" ? nowTime() : what === "set" ? time(opt(fd, "inTime")) : row?.inTime ?? null;
    const outTime = what === "out" ? nowTime() : what === "set" ? time(opt(fd, "outTime")) : row?.outTime ?? null;
    const half = fd.get("half") === "1";
    const wage = can(user, "money") && fd.has("wage") ? Math.round(num(str(fd, "wage"))) : what === "set" ? (half ? Math.round(w.dailyWage / 2) : w.dailyWage) : row?.wage ?? w.dailyWage;
    await db.insert(attendance).values({ workerId, date, inTime, outTime, wage, markedBy: user.id })
      .onConflictDoUpdate({ target: [attendance.workerId, attendance.date], set: { inTime, outTime, wage, markedBy: user.id } });
  }
  revalidatePath("/app/workers");
  redirect(`/app/workers${date !== today() ? `?date=${date}` : ""}`);
}

export async function addWorker(fd: FormData) {
  const user = await requireUser("attendance.mark");
  const name = str(fd, "name");
  if (!name) redirect("/app/workers");
  await db.insert(workers).values({ name, trade: str(fd, "trade") || "Helper", phone: opt(fd, "phone"), dailyWage: can(user, "money") ? Math.round(num(str(fd, "dailyWage"))) : 0 });
  redirect("/app/workers?added=1");
}

export async function updateWorker(fd: FormData) {
  const user = await requireUser("attendance.mark");
  const id = Number(fd.get("workerId"));
  await db.update(workers).set({ trade: str(fd, "trade") || "Helper", phone: opt(fd, "phone"), active: fd.get("active") === "1",
    ...(can(user, "money") ? { dailyWage: Math.round(num(str(fd, "dailyWage"))) } : {}) }).where(eq(workers.id, id));
  redirect("/app/workers");
}

"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { str, opt } from "@/lib/ctx";
import { num, isYmd, today } from "@site/shared";
import { markAttendance, addWorker as add, updateWorker as update } from "@/lib/site";

const time = (s: string | null) => (s && /^\d{2}:\d{2}$/.test(s) ? s : null);

/** in = mark arrival now, out = mark leaving now, set = typed times, absent = remove the day. */
export async function mark(fd: FormData) {
  const user = await requireUser("attendance.mark");
  const date = isYmd(str(fd, "date")) ? str(fd, "date") : today();
  const what = str(fd, "what") as "in" | "out" | "set" | "absent";
  if (!["in", "out", "set", "absent"].includes(what)) redirect("/app/workers");
  await markAttendance(user, { workerId: Number(fd.get("workerId")), date, what, inTime: time(opt(fd, "inTime")), outTime: time(opt(fd, "outTime")),
    half: fd.get("half") === "1", wage: fd.has("wage") ? Math.round(num(str(fd, "wage"))) : null }).catch(() => null);
  revalidatePath("/app/workers");
  redirect(`/app/workers${date !== today() ? `?date=${date}` : ""}`);
}

export async function addWorker(fd: FormData) {
  const user = await requireUser("attendance.mark");
  const name = str(fd, "name");
  if (!name) redirect("/app/workers");
  await add(user, { name, trade: str(fd, "trade") || undefined, phone: opt(fd, "phone"), dailyWage: Math.round(num(str(fd, "dailyWage"))) });
  redirect("/app/workers?added=1");
}

export async function updateWorker(fd: FormData) {
  const user = await requireUser("attendance.mark");
  await update(user, Number(fd.get("workerId")), { trade: str(fd, "trade"), phone: opt(fd, "phone"), active: fd.get("active") === "1",
    ...(fd.has("dailyWage") ? { dailyWage: Math.round(num(str(fd, "dailyWage"))) } : {}) });
  redirect("/app/workers");
}

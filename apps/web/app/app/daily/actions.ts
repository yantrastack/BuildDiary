"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, dailyLogs, stages, eq } from "@site/db";
import { requireUser } from "@/lib/auth";
import { str, opt } from "@/lib/ctx";
import { isYmd, today } from "@/lib/format";
import { saveUpload, UploadError } from "@/lib/upload";
import { getWeather } from "@/lib/weather";
import { audit } from "@/lib/audit";

export async function saveDaily(fd: FormData) {
  const user = await requireUser("daily.write");
  const date = isYmd(str(fd, "date")) ? str(fd, "date") : today();
  const stageId = Number(fd.get("stageId")) || null;
  const w = date === today() ? await getWeather() : null;
  const [log] = await db.insert(dailyLogs).values({
    date, stageId, weather: opt(fd, "weather") ?? (w ? `${w.now.temp}°C ${w.now.label}` : null),
    done: opt(fd, "done"), notDone: opt(fd, "notDone"), planTomorrow: opt(fd, "planTomorrow"), materialsUsed: opt(fd, "materialsUsed"), createdBy: user.id,
  }).returning();
  const progress = Number(fd.get("progress"));
  if (stageId && Number.isFinite(progress) && fd.get("progress") !== "") {
    const p = Math.max(0, Math.min(100, Math.round(progress)));
    await db.update(stages).set({ progress: p, status: p >= 100 ? "done" : "now" }).where(eq(stages.id, stageId));
  }
  const files = fd.getAll("file").filter((x): x is File => x instanceof File && x.size > 0).slice(0, 12);
  try {
    for (const f of files) await saveUpload(user, f, "photos", { title: `Daily ${date}`, linkType: "daily", linkId: log.id });
  } catch (e) {
    if (e instanceof UploadError) redirect(`/app/daily?saved=1&error=${encodeURIComponent("Update saved, but a photo failed: " + e.message)}`);
    throw e;
  }
  await audit(user.id, "create", "daily", log.id);
  revalidatePath("/app", "layout");
  redirect("/app/daily?saved=1");
}

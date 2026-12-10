"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { DailyInput } from "@site/shared";
import { requireUser } from "@/lib/auth";
import { str, opt } from "@/lib/ctx";
import { saveUpload, UploadError } from "@/lib/upload";
import { saveDailyLog } from "@/lib/site";
import { formError } from "@/lib/api";

export async function saveDaily(fd: FormData) {
  const user = await requireUser("daily.write");
  const progress = str(fd, "progress");
  const input = DailyInput.safeParse({ date: str(fd, "date") || undefined, stageId: Number(fd.get("stageId")) || null, weather: opt(fd, "weather"),
    done: opt(fd, "done"), notDone: opt(fd, "notDone"), planTomorrow: opt(fd, "planTomorrow"), materialsUsed: opt(fd, "materialsUsed"),
    progress: progress === "" ? null : Math.max(0, Math.min(100, Math.round(Number(progress)))) });
  if (!input.success) redirect(`/app/daily?error=${encodeURIComponent(formError(input.error))}`);
  const log = await saveDailyLog(user, input.data);
  const files = fd.getAll("file").filter((x): x is File => x instanceof File && x.size > 0).slice(0, 12);
  try {
    for (const f of files) await saveUpload(user, f, "photos", { title: `Daily ${log.date}`, linkType: "daily", linkId: log.id });
  } catch (e) {
    if (e instanceof UploadError) redirect(`/app/daily?saved=1&error=${encodeURIComponent("Update saved, but a photo failed: " + e.message)}`);
    throw e;
  }
  revalidatePath("/app", "layout");
  redirect("/app/daily?saved=1");
}

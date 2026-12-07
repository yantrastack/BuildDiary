import crypto from "node:crypto";
import { db, users, isNotNull, and, eq } from "@site/db";
import { daySummary } from "@/lib/summary";
import { send } from "@/lib/telegram";
import { can } from "@/lib/permissions";

/** Vercel Cron calls this with "Authorization: Bearer $CRON_SECRET". evening = day summary to everyone linked on Telegram who follows daily updates. */
export async function GET(req: Request, { params }: { params: Promise<{ job: string }> }) {
  const want = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  if (!want || got.length !== want.length + 7 || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(`Bearer ${want}`))) return new Response("no", { status: 401 });
  const { job } = await params;
  if (job !== "evening") return new Response("Unknown job", { status: 404 });
  const linked = await db.select().from(users).where(and(isNotNull(users.telegramChatId), eq(users.active, true)));
  let sent = 0;
  for (const u of linked.filter((x) => can(x, "daily.view") && ["owner", "family", "engineer"].includes(x.role))) {
    try { await send(u.telegramChatId!, "🌙 Evening summary\n" + (await daySummary(u))); sent++; } catch { /* one bad chat must not stop the rest */ }
  }
  return Response.json({ sent });
}

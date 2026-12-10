import { db, dailyLogs, documents, users, desc, lt, eq, and, inArray } from "@site/db";
import { DailyInput } from "@site/shared";
import { route, body } from "@/lib/api";
import { saveDailyLog } from "@/lib/site";

export const GET = route("daily.view", async (_user, req) => {
  const before = Number(new URL(req.url).searchParams.get("before")) || null;
  const logs = await db.select({ log: dailyLogs, by: users.name }).from(dailyLogs).leftJoin(users, eq(users.id, dailyLogs.createdBy))
    .where(before ? lt(dailyLogs.id, before) : undefined).orderBy(desc(dailyLogs.id)).limit(20);
  const ids = logs.map((l) => l.log.id);
  const media = ids.length ? await db.select({ id: documents.id, key: documents.fileKey, mime: documents.mime, linkId: documents.linkId }).from(documents)
    .where(and(eq(documents.linkType, "daily"), inArray(documents.linkId, ids))) : [];
  return { items: logs.map(({ log, by }) => ({ ...log, by, media: media.filter((m) => m.linkId === log.id) })), next: logs.length === 20 ? logs.at(-1)!.log.id : null };
});

export const POST = route("daily.write", async (user, req) => saveDailyLog(user, await body(req, DailyInput)));

import { db, contacts, ledger, stages, dailyLogs, attendance, workers, issues, permits, purchases, documents, settings, eq, ne, desc, asc, sql, inArray } from "@site/db";
import { today } from "@site/shared";

/** What we owe each dealer, biggest first. Shared by Money, Home, the AI helper and Telegram. */
export async function getDues() {
  const rows = await db.select({
    id: contacts.id, name: contacts.name, phone: contacts.phone,
    owed: sql<number>`coalesce(sum(case when ${ledger.kind} = 'purchase' then ${ledger.amount} else -${ledger.amount} end), 0)`,
    last: sql<string>`max(${ledger.date})`,
  }).from(contacts).leftJoin(ledger, eq(ledger.contactId, contacts.id)).groupBy(contacts.id);
  return rows.map((r) => ({ ...r, owed: Number(r.owed) })).sort((a, b) => b.owed - a.owed);
}

export const getStages = () => db.select().from(stages).orderBy(asc(stages.position));

export async function getStartDate() {
  return (await db.select().from(settings).where(eq(settings.key, "start_date")).get())?.value ?? null;
}

export async function getToday(date = today()) {
  const [log, present, open] = await Promise.all([
    db.select().from(dailyLogs).where(eq(dailyLogs.date, date)).orderBy(desc(dailyLogs.id)).get(),
    db.select({ id: workers.id, name: workers.name, trade: workers.trade, inTime: attendance.inTime, outTime: attendance.outTime, wage: attendance.wage })
      .from(attendance).innerJoin(workers, eq(workers.id, attendance.workerId)).where(eq(attendance.date, date)).orderBy(asc(attendance.inTime)),
    db.select().from(issues).where(eq(issues.status, "open")).orderBy(desc(issues.id)),
  ]);
  return { date, log: log ?? null, present, openIssues: open };
}

export const pendingPermits = () => db.select().from(permits).where(ne(permits.status, "Approved")).orderBy(asc(permits.id));
export const inboxCount = async () => (await db.select({ n: sql<number>`count(*)` }).from(documents).where(eq(documents.status, "review")).get())?.n ?? 0;
export const purchasesWaiting = () => db.select().from(purchases).where(inArray(purchases.status, ["requested", "approved", "ordered"])).orderBy(asc(purchases.neededBy));

export async function dayNumber(date = today()) {
  const start = await getStartDate();
  if (!start) return null;
  const n = Math.floor((Date.parse(date) - Date.parse(start)) / 864e5) + 1;
  return n >= 1 ? n : null;
}


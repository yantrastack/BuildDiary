import type { Tool } from "@site/ai";
import { db, bills, billItems, contacts, quotes, quoteItems, permits, dailyLogs, purchases, workers, attendance, issues, loan, tranches, ledger, eq, desc, and, gte, lte, like, or, sql } from "@site/db";
import type { User } from "@site/db";
import { can, type Perm } from "@site/shared";
import { getDues, getStages, getToday, dayNumber } from "./queries";
import { getWeather } from "./weather";
import { today, addDays } from "@site/shared";

type Def = Tool & { perm?: Perm };
const obj = (properties: Record<string, unknown> = {}, required: string[] = []) => ({ type: "object", properties, required });
const date = { type: "string", description: "YYYY-MM-DD" };

/** Every feature's AI tools in one list. The agent gets only the tools the person asking is allowed to use. */
function all(user: User): Def[] {
  return [
    { name: "site_today", description: "Today's (or a given day's) site status: daily update, who is on site with in/out times, open problems, current stage and day number.",
      parameters: obj({ date }), perm: "daily.view",
      run: async (a) => { const d = (a.date as string) || today(); const [td, stages, day] = await Promise.all([getToday(d), getStages(), dayNumber(d)]);
        const s = stages.find((x) => x.status === "now"); return { ...td, present: td.present.map((p) => ({ ...p, wage: can(user, "money") ? p.wage : undefined })), day, stage: s && { name: s.name, position: s.position, progress: s.progress, of: stages.length } }; } },
    { name: "daily_logs", description: "Daily updates between two dates (done, not done, plan, materials used).", parameters: obj({ from: date, to: date }), perm: "daily.view",
      run: async (a) => db.select().from(dailyLogs).where(and(gte(dailyLogs.date, (a.from as string) || addDays(today(), -7)), lte(dailyLogs.date, (a.to as string) || today()))).orderBy(desc(dailyLogs.date)).limit(30) },
    { name: "stages", description: "All 12 construction stages with status and progress.", parameters: obj(), run: () => getStages() },
    { name: "weather", description: "Warangal site weather now and for the next 2 days (rain chance matters for concrete, plaster and curing).", parameters: obj(), run: async () => (await getWeather()) ?? { error: "Weather unavailable" } },
    { name: "dealer_dues", description: "What we owe each dealer (khata balance). Positive = we owe.", parameters: obj(), perm: "money", run: () => getDues() },
    { name: "search_bills", description: "Find bills by dealer, item name or date range. Returns bills with their line items.", perm: "money",
      parameters: obj({ text: { type: "string", description: "dealer or item name, e.g. cement" }, from: date, to: date }),
      run: async (a) => {
        const t = a.text ? `%${a.text}%` : null;
        const rows = await db.selectDistinct({ id: bills.id, dealer: contacts.name, billNo: bills.billNo, date: bills.date, total: bills.total, paid: bills.paid })
          .from(bills).innerJoin(contacts, eq(contacts.id, bills.contactId)).leftJoin(billItems, eq(billItems.billId, bills.id))
          .where(and(t ? or(like(contacts.name, t), like(billItems.name, t)) : undefined, a.from ? gte(bills.date, a.from as string) : undefined, a.to ? lte(bills.date, a.to as string) : undefined))
          .orderBy(desc(bills.date)).limit(25);
        const items = rows.length ? await db.select().from(billItems).where(sql`${billItems.billId} in (${sql.join(rows.map((r) => sql`${r.id}`), sql`, `)})`) : [];
        return rows.map((r) => ({ ...r, items: items.filter((i) => i.billId === r.id).map(({ name, qty, unit, rate, amount }) => ({ name, qty, unit, rate, amount })) }));
      } },
    { name: "material_rates_paid", description: "Rates we actually paid per material across all bills (min, max, latest), to compare with market prices.", perm: "money",
      parameters: obj({ text: { type: "string", description: "item name, e.g. TMT 12mm" } }, ["text"]),
      run: async (a) => db.select({ name: billItems.name, unit: billItems.unit, rate: billItems.rate, qty: billItems.qty, date: bills.date, dealer: contacts.name })
        .from(billItems).innerJoin(bills, eq(bills.id, billItems.billId)).innerJoin(contacts, eq(contacts.id, bills.contactId)).where(like(billItems.name, `%${a.text}%`)).orderBy(desc(bills.date)).limit(30) },
    { name: "spend_summary", description: "Total bought, paid, and still owed; payments split by source (own, loan, family); spend per stage.", perm: "money",
      parameters: obj(), run: async () => ({
        bySource: await db.select({ source: ledger.source, paid: sql<number>`sum(${ledger.amount})` }).from(ledger).where(eq(ledger.kind, "payment")).groupBy(ledger.source),
        byStage: await db.select({ stageId: bills.stageId, total: sql<number>`sum(${bills.total})`, paid: sql<number>`sum(${bills.paid})` }).from(bills).groupBy(bills.stageId),
        stages: (await getStages()).map((s) => ({ id: s.id, name: s.name })),
      }) },
    { name: "quotes", description: "Builder quotes with totals, area and every spec line (status inc/part/exc). Use to compare quotes or find gaps.", perm: "quotes.view",
      parameters: obj({ code: { type: "string", description: "optional checklist code to filter" } }),
      run: async (a) => ({ quotes: (await db.select().from(quotes)).map((q) => ({ ...q, total: can(user, "money") ? q.total : undefined })),
        items: await db.select({ quoteId: quoteItems.quoteId, code: quoteItems.code, category: quoteItems.category, item: quoteItems.item, spec: quoteItems.spec, status: quoteItems.status }).from(quoteItems).where(a.code ? eq(quoteItems.code, a.code as string) : undefined) }) },
    { name: "permits", description: "Permission / approval status (GWMC, TS-bPASS, TSNPDCL…).", parameters: obj(), perm: "permits.view",
      run: async () => (await db.select().from(permits)).map((p) => ({ ...p, fee: can(user, "money") ? p.fee : undefined })) },
    { name: "purchases", description: "Material requests and orders with status and delivered quantity.", parameters: obj(), perm: "purchases.view",
      run: async () => (await db.select().from(purchases).orderBy(desc(purchases.id)).limit(40)).map((p) => ({ ...p, rate: can(user, "money") ? p.rate : undefined })) },
    { name: "attendance", description: "Attendance between dates: worker, day, in/out time (and wage when allowed).", parameters: obj({ from: date, to: date }), perm: "attendance.view",
      run: async (a) => (await db.select({ name: workers.name, trade: workers.trade, date: attendance.date, inTime: attendance.inTime, outTime: attendance.outTime, wage: attendance.wage })
        .from(attendance).innerJoin(workers, eq(workers.id, attendance.workerId)).where(and(gte(attendance.date, (a.from as string) || addDays(today(), -6)), lte(attendance.date, (a.to as string) || today()))))
        .map((r) => ({ ...r, wage: can(user, "money") ? r.wage : undefined })) },
    { name: "problems", description: "Open and recently resolved site problems.", parameters: obj(), perm: "issues.view", run: () => db.select().from(issues).orderBy(desc(issues.id)).limit(30) },
    { name: "home_loan", description: "Home loan details and tranche releases.", parameters: obj(), perm: "loan.view", run: async () => ({ loan: await db.select().from(loan).get(), tranches: await db.select().from(tranches) }) },
    { name: "request_material", description: "Create a material request (draft) for the family to approve. Only when the person clearly asks to order something.", perm: "purchases.request",
      parameters: obj({ item: { type: "string" }, qty: { type: "number" }, unit: { type: "string" }, neededBy: date, note: { type: "string" } }, ["item", "qty", "unit"]),
      run: async (a) => { const [p] = await db.insert(purchases).values({ item: String(a.item), qty: Number(a.qty), unit: String(a.unit), neededBy: (a.neededBy as string) || null, note: `Via AI helper. ${a.note ?? ""}`.trim(), requestedBy: user.id, status: "requested" }).returning();
        return { created: p.id, status: "requested", note: "Waiting for family approval in Purchases." }; } },
  ];
}

export function toolsFor(user: User): Tool[] {
  return all(user).filter((t) => !t.perm || can(user, t.perm)).map(({ name, description, parameters, run }) => ({ name, description, parameters, run }));
}

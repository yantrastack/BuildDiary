/**
 * Seeds real project data once: construction stages, the permit checklist, and Quote A / Quote B
 * (46 spec items from exports/Warangal_G1_Building_Quotes_Master.xlsx).
 * `pnpm db:seed -- --demo` also adds sample dealers, bills, workers and a daily log to try the UI.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { db, stages, permits, quotes, quoteItems, contacts, bills, billItems, ledger, workers, attendance, dailyLogs, issues, users, settings, count, eq, lte } from "./index";

type Row = { code: string; category: string; item: string; target: string; a: string; aStatus: string; b: string; bStatus: string; note: string };
const items: Row[] = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../seed/quote-items.json"), "utf8"));
const status = (s: string) => (s.startsWith("Included") ? "inc" : s.startsWith("Partial") ? "part" : "exc");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const isEmpty = async (t: any) => ((await db.select({ n: count() }).from(t).get())?.n ?? 0) === 0;

const STAGES = [
  "Approvals & legal (GWMC / TS-bPASS)", "Site clearing & moram filling", "Excavation, CRS basement & plinth",
  "Ground floor RCC & brickwork", "First floor RCC & brickwork", "Plastering & elevation", "Electrical",
  "Plumbing & sanitary", "Flooring, tiles & granite", "Teak woodwork, doors & UPVC", "False ceiling & painting",
  "Compound wall, MS gate, sump & handover",
];

if (await isEmpty(stages)) {
  await db.insert(stages).values(STAGES.map((name, i) => ({ position: i + 1, name, status: i === 0 ? "now" : "todo" })));
  console.log("Added 12 stages.");
}

if (await isEmpty(permits)) {
  await db.insert(permits).values([
    { name: "Building permission (TS-bPASS)", authority: "GWMC" },
    { name: "Structural drawing sign-off", authority: "Licensed engineer" },
    { name: "Soil test report", authority: "Testing lab" },
    { name: "Temporary power connection", authority: "TSNPDCL" },
    { name: "Water connection", authority: "GWMC" },
    { name: "Occupancy certificate", authority: "GWMC" },
  ]);
  console.log("Added permit checklist.");
}

if (await isEmpty(quotes)) {
  const [a] = await db.insert(quotes).values({ label: "Quote A: All Top Brands", date: "2026-02-09", type: "turnkey", total: 8010000, areaSft: 3650, notes: "GF 2,300 sft × ₹2,250 + FF 1,350 sft × ₹2,100. Omits MS gate & railing." }).returning();
  const [b] = await db.insert(quotes).values({ label: "Quote B: Residential B", date: "2026-02-14", type: "turnkey", total: 7300000, areaSft: 3325, notes: "GF 2,100 sft × ₹2,250 + FF 1,225 sft × ₹2,100 (exact ₹72,97,500). Includes MS gate & railing." }).returning();
  const strip = (c: string) => c.replace(/^\d+\.\s*/, "");
  await db.insert(quoteItems).values(items.flatMap((r) => [
    { quoteId: a.id, code: r.code, category: strip(r.category), item: r.item, target: r.target, spec: r.a, status: status(r.aStatus), note: r.note },
    { quoteId: b.id, code: r.code, category: strip(r.category), item: r.item, target: r.target, spec: r.b, status: status(r.bStatus), note: r.note },
  ]));
  console.log(`Added Quote A and Quote B with ${items.length} items each.`);
}

if (process.argv.includes("--demo") && (await isEmpty(contacts))) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const [steel, cement, sand] = await db.insert(contacts).values([
    { name: "Laxmi Steels", type: "dealer" }, { name: "Sri Sai Cement Traders", type: "dealer" }, { name: "Godavari Sand Supply", type: "dealer" },
  ]).returning();
  const add = async (c: typeof steel, billNo: string, date: string, lines: [string, number, string, number][], paid: number) => {
    const total = lines.reduce((s, [, q, , r]) => s + Math.round(q * r), 0);
    const [bill] = await db.insert(bills).values({ contactId: c.id, billNo, date, total, paid, dueOn: paid < total ? today : null }).returning();
    await db.insert(billItems).values(lines.map(([name, qty, unit, rate]) => ({ billId: bill.id, name, qty, unit, rate, amount: Math.round(qty * rate) })));
    await db.insert(ledger).values({ contactId: c.id, date, kind: "purchase", amount: total, billId: bill.id, note: `Bill ${billNo}` });
    if (paid) await db.insert(ledger).values({ contactId: c.id, date, kind: "payment", amount: paid, billId: bill.id, mode: "UPI", source: "own" });
  };
  await add(steel, "LS-221", today, [["TMT 12mm Fe 500D", 1200, "kg", 65], ["TMT 8mm Fe 500D", 600, "kg", 65]], 80000);
  await add(cement, "SSC-0412", today, [["OPC 53 cement", 150, "bags", 390]], 58500);
  await add(sand, "GS-88", today, [["River sand", 3, "loads", 14000]], 42000);
  const ws = await db.insert(workers).values([
    { name: "Ramesh", trade: "Mastri", dailyWage: 1200 }, { name: "Venkatesh", trade: "Mason", dailyWage: 950 },
    { name: "Srinu", trade: "Mason", dailyWage: 950 }, { name: "Lakshmi", trade: "Helper", dailyWage: 650 },
  ]).returning();
  await db.insert(attendance).values(ws.slice(0, 3).map((w) => ({ workerId: w.id, date: today, inTime: "08:10", wage: w.dailyWage })));
  await db.insert(dailyLogs).values({ date: today, done: "Plinth beam shuttering, south and east sides.", notDone: "Column steel: 8mm stirrups came, drawing needs 10mm.", planTomorrow: "Pump out footing pits, swap stirrups." });
  await db.insert(issues).values({ title: "Wrong stirrup size delivered (8mm, need 10mm)", severity: "high", assignedTo: "Engineer" });
  console.log("Added demo dealers, bills, workers, attendance, a daily log and an issue.");
}

/** Demo sign-ins for trying roles locally (same scrypt format as apps/web/lib/auth.ts). Never used on a real deploy. */
if (process.argv.includes("--demo") && (await isEmpty(users))) {
  const hash = (pw: string) => { const salt = crypto.randomBytes(16); return `scrypt$${salt.toString("base64")}$${crypto.scryptSync(pw, salt, 64).toString("base64")}`; };
  await db.insert(users).values([
    { name: "Demo Owner", email: "owner@site.test", passwordHash: hash("demo-owner-2026"), role: "owner" },
    { name: "Narsimha", phone: "9000000001", passwordHash: hash("4321"), role: "watchman", hideMoney: true, needsReview: true, locale: "te" },
  ]);
  const start = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() - 17 * 864e5));
  await db.insert(settings).values({ key: "start_date", value: start }).onConflictDoNothing();
  await db.update(stages).set({ status: "done", progress: 100 }).where(lte(stages.position, 2));
  await db.update(stages).set({ status: "now", progress: 60 }).where(eq(stages.position, 3));
  console.log("Added demo sign-ins: owner@site.test / demo-owner-2026, watchman 9000000001 / PIN 4321.");
}

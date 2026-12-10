import { db, dailyLogs, stages, workers, attendance, issues, purchases, measurements, eq, and, type User } from "@site/db";
import { can, today, nowTime, type Infer, type DailyInput, type AttendanceInput, type WorkerInput, type WorkerPatch, type IssueInput, type PurchaseInput, type PurchasePatch, type MeasurementInput } from "@site/shared";
import { audit } from "./audit";
import { SaveError } from "./save";
import { getWeather } from "./weather";
import { notifyRole } from "./push";

/** Site commands shared by the web forms (server actions) and the app API. Each checks its own permission. */
function need(user: User, perm: Parameters<typeof can>[1]) {
  if (!can(user, perm)) throw new SaveError("You are not allowed to do this.");
}

export async function saveDailyLog(user: User, d: Infer<typeof DailyInput>) {
  need(user, "daily.write");
  const date = d.date ?? today();
  const w = !d.weather && date === today() ? await getWeather() : null;
  const [log] = await db.insert(dailyLogs).values({
    date, stageId: d.stageId ?? null, weather: d.weather ?? (w ? `${w.now.temp}°C ${w.now.label}` : null),
    done: d.done, notDone: d.notDone, planTomorrow: d.planTomorrow, materialsUsed: d.materialsUsed, createdBy: user.id,
  }).returning();
  if (d.stageId && d.progress != null) await db.update(stages).set({ progress: d.progress, status: d.progress >= 100 ? "done" : "now" }).where(eq(stages.id, d.stageId));
  await audit(user.id, "create", "daily", log.id);
  return log;
}

/** in = arrived, out = left, set = typed times, absent = remove the day. `at` is the time on site for marks queued offline. */
export async function markAttendance(user: User, a: Infer<typeof AttendanceInput>) {
  need(user, "attendance.mark");
  const w = await db.select().from(workers).where(eq(workers.id, a.workerId)).get();
  if (!w) throw new SaveError("That worker was not found.");
  const date = a.date ?? today();
  const where = and(eq(attendance.workerId, a.workerId), eq(attendance.date, date));
  if (a.what === "absent") { await db.delete(attendance).where(where); return null; }
  const row = await db.select().from(attendance).where(where).get();
  const at = a.at ?? nowTime();
  const inTime = a.what === "in" ? at : a.what === "set" ? a.inTime ?? null : row?.inTime ?? null;
  const outTime = a.what === "out" ? at : a.what === "set" ? a.outTime ?? null : row?.outTime ?? null;
  const wage = can(user, "money") && a.wage != null ? a.wage : a.what === "set" ? (a.half ? Math.round(w.dailyWage / 2) : w.dailyWage) : row?.wage ?? w.dailyWage;
  const extra = { method: a.method ?? "tap", lat: a.lat ?? null, lng: a.lng ?? null, onSite: a.onSite ?? null };
  const [saved] = await db.insert(attendance).values({ workerId: a.workerId, date, inTime, outTime, wage, markedBy: user.id, ...extra })
    .onConflictDoUpdate({ target: [attendance.workerId, attendance.date], set: { inTime, outTime, wage, markedBy: user.id, ...extra } }).returning();
  return saved;
}

export async function addWorker(user: User, w: Infer<typeof WorkerInput>) {
  need(user, "attendance.mark");
  const [row] = await db.insert(workers).values({ name: w.name, trade: w.trade || "Helper", phone: w.phone, dailyWage: can(user, "money") ? w.dailyWage ?? 0 : 0 }).returning();
  return row;
}

export async function updateWorker(user: User, id: number, w: Infer<typeof WorkerPatch>) {
  need(user, "attendance.mark");
  const [row] = await db.update(workers).set({
    ...(w.trade !== undefined ? { trade: w.trade || "Helper" } : {}), ...(w.phone !== undefined ? { phone: w.phone } : {}),
    ...(w.active !== undefined ? { active: w.active } : {}), ...(can(user, "money") && w.dailyWage !== undefined ? { dailyWage: w.dailyWage } : {}),
  }).where(eq(workers.id, id)).returning();
  if (!row) throw new SaveError("That worker was not found.");
  return row;
}

export async function reportIssue(user: User, i: Infer<typeof IssueInput>) {
  need(user, "issues.write");
  const [row] = await db.insert(issues).values({ title: i.title, details: i.details, severity: i.severity, assignedTo: i.assignedTo, createdBy: user.id }).returning();
  await audit(user.id, "create", "issue", row.id);
  await notifyRole(["owner", "family", "engineer"], "issue", String(row.id), { title: `${i.severity === "high" ? "⚠️ Urgent problem" : "New problem"}`, body: i.title, url: "/app/issues" }, user.id);
  return row;
}

export async function setIssueStatus(user: User, id: number, status: "open" | "resolved") {
  need(user, "issues.write");
  const [row] = await db.update(issues).set({ status, resolvedAt: status === "resolved" ? new Date() : null }).where(eq(issues.id, id)).returning();
  if (!row) throw new SaveError("That problem was not found.");
  await audit(user.id, status === "open" ? "reopen" : "resolve", "issue", id);
  return row;
}

export async function requestPurchase(user: User, p: Infer<typeof PurchaseInput>) {
  need(user, "purchases.request");
  const approve = can(user, "purchases.approve");
  const [row] = await db.insert(purchases).values({ item: p.item, qty: p.qty, unit: p.unit || "nos", neededBy: p.neededBy ?? null, note: p.note, requestedBy: user.id,
    status: approve ? "approved" : "requested", approvedBy: approve ? user.id : null }).returning();
  await audit(user.id, "create", "purchase", row.id);
  if (!approve) await notifyRole(["owner", "family"], "purchase", String(row.id), { title: "Material request", body: `${p.item}: ${p.qty} ${p.unit}`, url: "/app/purchases" }, user.id);
  return row;
}

/** Only these steps are allowed; anyone else's edit is refused. */
const NEXT: Record<string, string[]> = { requested: ["approved", "cancelled"], approved: ["ordered", "delivered", "cancelled"], ordered: ["delivered", "cancelled"] };

export async function advancePurchase(user: User, id: number, p: Infer<typeof PurchasePatch>) {
  need(user, p.to === "delivered" ? "purchases.receive" : "purchases.approve");
  const row = await db.select().from(purchases).where(eq(purchases.id, id)).get();
  if (!row) throw new SaveError("That request was not found.");
  if (!NEXT[row.status]?.includes(p.to)) throw new SaveError(`A ${row.status} request can't be marked ${p.to}.`);
  const set: Partial<typeof purchases.$inferInsert> = { status: p.to };
  if (p.to === "approved") set.approvedBy = user.id;
  if (p.to === "ordered") { set.dealer = p.dealer; if (can(user, "money")) set.rate = p.rate ?? null; }
  if (p.to === "delivered") set.receivedQty = p.receivedQty || row.qty;
  const [saved] = await db.update(purchases).set(set).where(eq(purchases.id, id)).returning();
  await audit(user.id, p.to, "purchase", id, set);
  return saved;
}

export async function addMeasurement(user: User, m: Infer<typeof MeasurementInput>) {
  need(user, "daily.write");
  const [row] = await db.insert(measurements).values({ ...m, createdBy: user.id }).returning();
  return row;
}

"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, documents, eq } from "@site/db";
import { requireUser } from "@/lib/auth";
import { str, opt } from "@/lib/ctx";
import { rows, num } from "@site/shared";
import { isYmd, today } from "@site/shared";
import { saveBill, savePermit, saveQuote, SaveError } from "@/lib/save";
import { readDocument } from "@/lib/upload";
import { canSeeFolder } from "@/lib/folders";
import { audit } from "@/lib/audit";

const date = (s: string | null) => (s && isYmd(s) ? s : null);

async function doc(fd: FormData) {
  const user = await requireUser("review");
  const d = await db.select().from(documents).where(eq(documents.id, Number(fd.get("docId")))).get();
  if (!d) redirect("/app/inbox");
  if (!canSeeFolder(user, d.folder)) redirect("/app/denied"); // Hide money: no bill review
  return d;
}

function fail(id: number, e: unknown): never {
  if (e instanceof SaveError) redirect(`/app/review/${id}?error=${encodeURIComponent(e.message)}`);
  throw e;
}

export async function saveBillAction(fd: FormData) {
  const user = await requireUser("review");
  const d = await doc(fd);
  const items = rows(fd, "items", ["name", "qty", "unit", "rate", "amount"] as const).map((r) => {
    const qty = num(r.qty), rate = num(r.rate);
    return { name: r.name, qty, unit: r.unit || "nos", rate, amount: Math.round(num(r.amount) || qty * rate) };
  });
  let bill;
  try {
    bill = await saveBill(user, {
      dealer: str(fd, "dealer"), gstin: opt(fd, "gstin"), billNo: str(fd, "billNo"), date: date(opt(fd, "date")) ?? today(),
      stageId: Number(fd.get("stageId")) || null, items, total: Math.round(num(str(fd, "total"))), gst: Math.round(num(str(fd, "gst"))),
      paidNow: Math.round(num(str(fd, "paidNow"))), mode: opt(fd, "mode"), source: str(fd, "source") || "own", dueOn: date(opt(fd, "dueOn")), documentId: d.id,
    });
  } catch (e) { fail(d.id, e); }
  revalidatePath("/app", "layout");
  redirect(`/app/bills/${bill.id}?saved=1`);
}

export async function savePermitAction(fd: FormData) {
  const user = await requireUser("review");
  const d = await doc(fd);
  try {
    await savePermit(user, {
      id: Number(fd.get("permitId")) || null, name: str(fd, "name"), authority: opt(fd, "authority"), refNo: opt(fd, "refNo"), status: str(fd, "status") || "Applied",
      appliedOn: date(opt(fd, "appliedOn")), approvedOn: date(opt(fd, "approvedOn")), expiresOn: date(opt(fd, "expiresOn")), fee: Math.round(num(str(fd, "fee"))), notes: opt(fd, "notes"), documentId: d.id,
    });
  } catch (e) { fail(d.id, e); }
  revalidatePath("/app", "layout");
  redirect("/app/permits?saved=1");
}

export async function saveQuoteAction(fd: FormData) {
  const user = await requireUser("review");
  const d = await doc(fd);
  const items = rows(fd, "items", ["item", "code", "category", "spec", "status"] as const).map((r) => ({
    item: r.item, code: r.code || null, category: r.category || "Other", spec: r.spec, status: ["inc", "part", "exc"].includes(r.status) ? r.status : "inc",
  }));
  let q;
  try {
    q = await saveQuote(user, { label: str(fd, "label"), contactName: opt(fd, "contactName"), date: date(opt(fd, "date")), type: str(fd, "type") === "labour" ? "labour" : "turnkey",
      total: Math.round(num(str(fd, "total"))), areaSft: Math.round(num(str(fd, "areaSft"))), notes: opt(fd, "notes"), documentId: d.id, items });
  } catch (e) { fail(d.id, e); }
  revalidatePath("/app", "layout");
  redirect(`/app/quotes?saved=${q.id}`);
}

export async function rereadAction(fd: FormData) {
  await requireUser("review");
  const d = await doc(fd);
  await readDocument(d);
  redirect(`/app/review/${d.id}`);
}

export async function decideAction(fd: FormData) {
  const user = await requireUser("review");
  const d = await doc(fd);
  const status = fd.get("decision") === "approve" ? "ok" : "rejected";
  await db.update(documents).set({ status }).where(eq(documents.id, d.id));
  await audit(user.id, status === "ok" ? "approve" : "reject", "document", d.id);
  revalidatePath("/app", "layout");
  redirect("/app/inbox");
}

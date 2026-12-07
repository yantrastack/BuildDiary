"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, ledger, bills, contacts, eq, sql } from "@site/db";
import { requireUser } from "@/lib/auth";
import { str, opt } from "@/lib/ctx";
import { num } from "@/lib/form";
import { isYmd, today } from "@/lib/format";
import { LEDGER_KINDS, type LedgerKind } from "@/lib/money";
import { audit } from "@/lib/audit";
import { upsertContact, SaveError } from "@/lib/save";

/** Payment, return (paint, wires…), credit note, or a credit purchase with no bill yet. */
export async function addEntry(fd: FormData) {
  const user = await requireUser("money.write");
  const contactId = Number(fd.get("contactId"));
  const kind = str(fd, "kind") as LedgerKind;
  const amount = Math.round(num(str(fd, "amount")));
  const back = (e: string) => redirect(`/app/money/${contactId}?error=${encodeURIComponent(e)}#pay`);
  if (!LEDGER_KINDS.includes(kind)) back("Pick what this is.");
  if (amount <= 0) back("Enter an amount more than zero.");
  const billId = Number(fd.get("billId")) || null;
  const date = isYmd(str(fd, "date")) ? str(fd, "date") : today();
  if (billId && kind === "payment") {
    const b = await db.select().from(bills).where(eq(bills.id, billId)).get();
    if (!b || b.contactId !== contactId) back("That bill is not from this dealer.");
    if (b!.paid + amount > b!.total) back(`Only ${b!.total - b!.paid} is due on that bill.`);
  }
  const [e] = await db.insert(ledger).values({ contactId, date, kind, amount, billId, mode: kind === "payment" ? opt(fd, "mode") : null,
    source: kind === "payment" ? str(fd, "source") || "own" : null, note: opt(fd, "note"), createdBy: user.id }).returning();
  if (billId && kind === "payment") await db.update(bills).set({ paid: sql`${bills.paid} + ${amount}` }).where(eq(bills.id, billId));
  await audit(user.id, "create", "ledger", e.id, { kind, amount });
  revalidatePath("/app", "layout");
  redirect(`/app/money/${contactId}?ok=${kind}`);
}

export async function addContact(fd: FormData) {
  await requireUser("money.write");
  try {
    const c = await upsertContact(str(fd, "name"), { phone: opt(fd, "phone"), type: str(fd, "type") || "dealer" });
    redirect(`/app/money/${c.id}`);
  } catch (e) {
    if (e instanceof SaveError) redirect(`/app/money?error=${encodeURIComponent(e.message)}`);
    throw e;
  }
}

export async function updateContact(fd: FormData) {
  await requireUser("money.write");
  const id = Number(fd.get("contactId"));
  await db.update(contacts).set({ phone: opt(fd, "phone"), gstin: opt(fd, "gstin"), notes: opt(fd, "notes") }).where(eq(contacts.id, id));
  redirect(`/app/money/${id}`);
}

"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, contacts, eq } from "@site/db";
import { requireUser } from "@/lib/auth";
import { str, opt } from "@/lib/ctx";
import { num } from "@site/shared";
import { isYmd, today } from "@site/shared";
import type { LedgerKind } from "@site/shared";
import { upsertContact, addLedgerEntry, SaveError } from "@/lib/save";

/** Payment, return (paint, wires…), credit note, or a credit purchase with no bill yet. */
export async function addEntry(fd: FormData) {
  const user = await requireUser("money.write");
  const contactId = Number(fd.get("contactId"));
  const kind = str(fd, "kind") as LedgerKind;
  try {
    await addLedgerEntry(user, { contactId, kind, amount: Math.round(num(str(fd, "amount"))), billId: Number(fd.get("billId")) || null,
      date: isYmd(str(fd, "date")) ? str(fd, "date") : today(), mode: opt(fd, "mode"), source: str(fd, "source") || "own", note: opt(fd, "note") });
  } catch (e) {
    if (e instanceof SaveError) redirect(`/app/money/${contactId}?error=${encodeURIComponent(e.message)}#pay`);
    throw e;
  }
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

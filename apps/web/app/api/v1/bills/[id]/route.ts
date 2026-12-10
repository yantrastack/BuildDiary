import { db, bills, billItems, contacts, documents, eq } from "@site/db";
import { route, fail } from "@/lib/api";

export const GET = route("money", async (_u, _req, p) => {
  const b = await db.select().from(bills).where(eq(bills.id, Number(p.id))).get();
  if (!b) return fail(404, "NOT_FOUND", "That bill was not found.");
  const [items, c, doc] = await Promise.all([db.select().from(billItems).where(eq(billItems.billId, b.id)), db.select().from(contacts).where(eq(contacts.id, b.contactId)).get(),
    b.documentId ? db.select({ key: documents.fileKey, mime: documents.mime }).from(documents).where(eq(documents.id, b.documentId)).get() : null]);
  return { ...b, dealer: c?.name, items, file: doc ?? null };
});

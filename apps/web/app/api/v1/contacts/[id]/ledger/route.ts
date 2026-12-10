import { db, contacts, ledger, bills, eq, desc } from "@site/db";
import { balance } from "@site/shared";
import { route, fail } from "@/lib/api";

/** One dealer's khata: every entry, open bills and the running balance. */
export const GET = route("money", async (_u, _req, p) => {
  const id = Number(p.id);
  const c = await db.select().from(contacts).where(eq(contacts.id, id)).get();
  if (!c) return fail(404, "NOT_FOUND", "That dealer was not found.");
  const [entries, list] = await Promise.all([db.select().from(ledger).where(eq(ledger.contactId, id)).orderBy(desc(ledger.date), desc(ledger.id)),
    db.select().from(bills).where(eq(bills.contactId, id)).orderBy(desc(bills.date))]);
  return { contact: c, balance: balance(entries), entries, bills: list };
});

import { db, bills, contacts, eq, desc } from "@site/db";
import { route } from "@/lib/api";

export const GET = route("money", async () =>
  db.select({ id: bills.id, billNo: bills.billNo, date: bills.date, total: bills.total, paid: bills.paid, status: bills.status, dealer: contacts.name, contactId: bills.contactId })
    .from(bills).innerJoin(contacts, eq(contacts.id, bills.contactId)).orderBy(desc(bills.date), desc(bills.id)).limit(100));

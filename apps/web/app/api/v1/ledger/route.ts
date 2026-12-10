import { LedgerInput, today } from "@site/shared";
import { route, body } from "@/lib/api";
import { addLedgerEntry } from "@/lib/save";

/** Payments are online only in the app on purpose: never decided on stale data. */
export const POST = route("money.write", async (user, req) => {
  const e = await body(req, LedgerInput);
  return { id: await addLedgerEntry(user, { ...e, billId: e.billId ?? null, date: e.date ?? today() }) };
});

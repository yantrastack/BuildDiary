export type LedgerKind = "purchase" | "payment" | "return" | "credit_note";
export const LEDGER_KINDS: LedgerKind[] = ["purchase", "payment", "return", "credit_note"];

/** What we owe a dealer: purchases minus payments, returns and credit notes. Negative = dealer owes us (advance). */
export function balance(entries: { kind: string; amount: number }[]) {
  return entries.reduce((s, e) => s + (e.kind === "purchase" ? e.amount : -e.amount), 0);
}

/** Bill status chip from total / paid. */
export function billState(b: { total: number; paid: number; status: string }) {
  if (b.status === "review") return { label: "In review", cls: "c-blue" } as const;
  if (b.paid >= b.total) return { label: "Paid", cls: "c-ok" } as const;
  if (b.paid > 0) return { label: "Part paid", cls: "c-wait" } as const;
  return { label: "On credit", cls: "c-bad" } as const;
}

/** Sum of bill line amounts, for checking an AI-read total. */
export const itemsTotal = (items: { amount: number | null }[]) => items.reduce((s, i) => s + (i.amount ?? 0), 0);

/** Monthly EMI for a loan: P·r·(1+r)^n / ((1+r)^n − 1), r = yearly rate / 12 / 100. */
export function emi(principal: number, ratePct: number, years: number) {
  const r = ratePct / 1200, n = years * 12;
  if (!principal || !n) return 0;
  if (!r) return Math.round(principal / n);
  const f = (1 + r) ** n;
  return Math.round((principal * r * f) / (f - 1));
}

/** Interest-only monthly payment on the amount released so far (pre-EMI during construction). */
export const preEmi = (released: number, ratePct: number) => Math.round((released * ratePct) / 1200);

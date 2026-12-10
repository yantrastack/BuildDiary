const TZ = "Asia/Kolkata";

export const inr = (n: number | null | undefined) => "₹" + Math.round(n ?? 0).toLocaleString("en-IN");
export const lakh = (n: number) => "₹" + +(n / 100000).toFixed(2) + "L";

/** Today as YYYY-MM-DD in India time. */
export const today = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
/** Current time HH:MM in India time. */
export const nowTime = (d = new Date()) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);

export function addDays(ymd: string, n: number) {
  const d = new Date(ymd + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "2026-12-07" → "7 Dec 2026" (or "7 Dec" with short). */
export function fmtDate(ymd: string | null | undefined, short = false) {
  if (!ymd) return "";
  const d = new Date(ymd + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(short ? {} : { year: "numeric" }), timeZone: "UTC" });
}

export const fmtWhen = (d: Date) => d.toLocaleString("en-IN", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s + "T00:00:00Z").getTime());

/** Whole rupees from a form string like "1,17,000" or "₹ 58500.50". */
export function rupees(s: FormDataEntryValue | null | undefined): number {
  const n = Number(String(s ?? "").replace(/[₹,\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n) : 0;
}

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

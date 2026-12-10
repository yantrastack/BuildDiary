/** Read repeated rows named like `items.0.name`, `items.1.name` … from a form. Rows whose first field is blank are skipped. */
export function rows<K extends string>(fd: FormData, prefix: string, fields: readonly K[], max = 120): Record<K, string>[] {
  const out: Record<K, string>[] = [];
  for (let i = 0; i < max; i++) {
    if (!fd.has(`${prefix}.${i}.${fields[0]}`)) continue;
    const row = Object.fromEntries(fields.map((f) => [f, String(fd.get(`${prefix}.${i}.${f}`) ?? "").trim()])) as Record<K, string>;
    if (row[fields[0]]) out.push(row);
  }
  return out;
}

export const num = (s: string | null | undefined) => { const n = Number(String(s ?? "").replace(/[₹,\s]/g, "")); return Number.isFinite(n) ? n : 0; };

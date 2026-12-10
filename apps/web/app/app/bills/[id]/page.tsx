import Link from "next/link";
import { notFound } from "next/navigation";
import { db, bills, billItems, contacts, ledger, documents, stages, eq, asc } from "@site/db";
import { ctx } from "@/lib/ctx";
import { inr, fmtDate } from "@site/shared";
import { billState } from "@site/shared";
import { AppBar } from "@/components/appbar";
import { DocPreview } from "@/components/doc-preview";

export default async function BillPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { t, locale } = await ctx("money");
  const id = Number((await params).id);
  const row = await db.select({ b: bills, c: contacts, stage: stages.name }).from(bills).innerJoin(contacts, eq(contacts.id, bills.contactId)).leftJoin(stages, eq(stages.id, bills.stageId)).where(eq(bills.id, id)).get();
  if (!row) notFound();
  const { b, c } = row;
  const [items, entries, doc] = await Promise.all([
    db.select().from(billItems).where(eq(billItems.billId, id)),
    db.select().from(ledger).where(eq(ledger.billId, id)).orderBy(asc(ledger.date)),
    b.documentId ? db.select().from(documents).where(eq(documents.id, b.documentId)).get() : null,
  ]);
  const s = billState(b);
  return (<>
    <AppBar title={c.name} back="/app/bills" locale={locale} />
    <main className="stack">
      {(await searchParams).saved && <div className="okmsg" role="status">Bill saved and added to {c.name}&apos;s account.</div>}
      <div className="owe"><div style={{ color: "var(--muted)", fontSize: 14 }}>Bill {b.billNo}, {fmtDate(b.date)}</div><div className="big" style={{ color: "var(--ink)" }}>{inr(b.total)}</div>
        <p><span className={`chip ${s.cls}`}>{t(s.label)}</span> Paid {inr(b.paid)}{b.total > b.paid ? `, ${inr(b.total - b.paid)} due${b.dueOn ? ` by ${fmtDate(b.dueOn)}` : ""}` : ""}</p></div>
      <dl className="card kv"><dt>{t("Stage")}</dt><dd>{row.stage ?? "—"}</dd><dt>GST</dt><dd>{inr(b.gst)}</dd><dt>Money from</dt><dd>{b.source}</dd>{c.gstin && <><dt>GSTIN</dt><dd>{c.gstin}</dd></>}</dl>
      {items.length > 0 && <div className="tbl-wrap"><table className="tbl" style={{ minWidth: 0 }}><thead><tr><th>Item</th><th className="n">Qty</th><th className="n">Rate</th><th className="n">Amount</th></tr></thead>
        <tbody>{items.map((i) => <tr key={i.id}><td>{i.name}</td><td className="n">{i.qty} {i.unit}</td><td className="n">{inr(i.rate)}</td><td className="n">{inr(i.amount)}</td></tr>)}</tbody></table></div>}
      <div className="sec-h" style={{ marginTop: 8 }}><h2>Payments</h2><Link href={`/app/money/${c.id}?bill=${b.id}#pay`} className="more-link">Record payment</Link></div>
      <div className="list">{entries.filter((e) => e.kind !== "purchase").map((e) => <div key={e.id} className="row"><div className="main"><div className="t">{e.kind === "payment" ? `Paid by ${e.mode ?? "—"}` : e.kind === "return" ? "Returned goods" : "Credit note"}</div><div className="m">{fmtDate(e.date)}{e.note ? `, ${e.note}` : ""}</div></div><div className="amt">{inr(e.amount)}</div></div>)}
        {entries.every((e) => e.kind === "purchase") && <div className="empty">No payments yet.</div>}</div>
      {doc && <div className="card"><DocPreview doc={doc} /></div>}
    </main>
  </>);
}

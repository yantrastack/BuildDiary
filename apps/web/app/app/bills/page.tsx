import Link from "next/link";
import { db, bills, contacts, eq, desc, like, or, and, gte, lte } from "@site/db";
import { ctx } from "@/lib/ctx";
import { inr, fmtDate } from "@site/shared";
import { billState } from "@site/shared";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";

export default async function Bills({ searchParams }: { searchParams: Promise<{ q?: string; from?: string; to?: string }> }) {
  const { t, locale } = await ctx("money");
  const { q, from, to } = await searchParams;
  const list = await db.select({ b: bills, dealer: contacts.name }).from(bills).innerJoin(contacts, eq(contacts.id, bills.contactId))
    .where(and(q ? or(like(contacts.name, `%${q}%`), like(bills.billNo, `%${q}%`)) : undefined, from ? gte(bills.date, from) : undefined, to ? lte(bills.date, to) : undefined))
    .orderBy(desc(bills.date), desc(bills.id));
  const total = list.reduce((s, r) => s + r.b.total, 0), due = list.reduce((s, r) => s + Math.max(0, r.b.total - r.b.paid), 0);
  return (<>
    <AppBar title={t("Bills")} locale={locale} />
    <main className="stack">
      <Link className="btn go wide" href="/app/add/bills"><Icon name="camera" />Add bill</Link>
      <form className="card form" style={{ gap: 8 }}>
        <input name="q" type="search" defaultValue={q} placeholder="Dealer or bill no." aria-label="Search bills" />
        <div className="two"><div><label htmlFor="from">From</label><input id="from" name="from" type="date" defaultValue={from} /></div><div><label htmlFor="to">To</label><input id="to" name="to" type="date" defaultValue={to} /></div></div>
        <button className="btn sm">Filter</button>
      </form>
      <div className="grid2"><div className="stat"><div className="l">{list.length} bills</div><div className="v">{inr(total)}</div></div><div className="stat"><div className="l">Still to pay</div><div className="v" style={{ color: due ? "var(--alert)" : undefined }}>{inr(due)}</div></div></div>
      <div className="list">
        {list.map(({ b, dealer }) => { const s = billState(b); return (
          <Link key={b.id} className="row" href={`/app/bills/${b.id}`}><span className="ico"><Icon name="bill" /></span>
            <div className="main"><div className="t">{dealer}</div><div className="m">{b.billNo}, {fmtDate(b.date)}</div><span className={`chip ${s.cls}`} style={{ marginTop: 4 }}>{t(s.label)}</span></div>
            <div className="amt">{inr(b.total)}{b.total > b.paid && <small>{inr(b.total - b.paid)} due</small>}</div></Link>); })}
        {!list.length && <div className="empty">No bills{q || from || to ? " match this filter" : " yet. Photograph the next one you get"}.</div>}
      </div>
    </main>
  </>);
}

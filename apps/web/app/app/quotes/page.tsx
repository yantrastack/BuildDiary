import Link from "next/link";
import { db, quotes, quoteItems, asc } from "@site/db";
import { ctx } from "@/lib/ctx";
import { inr, lakh, fmtDate } from "@/lib/format";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";

const ST = { inc: ["Yes", "c-ok"], part: ["Partly", "c-wait"], exc: ["No", "c-bad"] } as Record<string, [string, string]>;

export default async function Quotes({ searchParams }: { searchParams: Promise<{ view?: string; saved?: string }> }) {
  const { t, can, locale } = await ctx("quotes.view");
  const { view = "all", saved } = await searchParams;
  const money = can("money");
  const [qs, items] = await Promise.all([db.select().from(quotes).orderBy(asc(quotes.id)), db.select().from(quoteItems).orderBy(asc(quoteItems.id))]);
  const codes = [...new Map(items.filter((i) => i.code).map((i) => [i.code!, i])).values()];
  const cell = (qid: number, code: string) => items.find((i) => i.quoteId === qid && i.code === code);
  const rows = codes.filter((c) => {
    const cs = qs.map((q) => cell(q.id, c.code!));
    if (view === "diff") return new Set(cs.map((x) => `${x?.status}|${(x?.spec ?? "").toLowerCase()}`)).size > 1;
    if (view === "gaps") return cs.some((x) => !x || x.status !== "inc");
    return true;
  });
  let lastCat = "";
  return (<>
    <AppBar title={t("Quotes")} locale={locale} />
    <main className="stack">
      {saved && <div className="okmsg">Quote saved.</div>}
      {can("docs.upload") && <Link className="btn go wide" href="/app/add/quotes"><Icon name="camera" />Add a quote (photo or PDF)</Link>}
      <div className="grid2">
        {qs.map((q) => {
          const mine = items.filter((i) => i.quoteId === q.id);
          const n = (s: string) => mine.filter((i) => i.status === s).length;
          return (<div key={q.id} className="card stack" style={{ gap: 6 }}>
            <b style={{ fontSize: 16 }}>{q.label}</b>
            <div className="note" style={{ margin: 0 }}>{[q.contactName, fmtDate(q.date), q.type === "labour" ? "Labour only" : "Material + labour"].filter(Boolean).join(", ")}</div>
            {money && <div style={{ fontSize: 26, fontWeight: 800, fontStretch: "80%" }}>{lakh(q.total)}</div>}
            {money && q.areaSft > 0 && <div className="note" style={{ margin: 0 }}>{q.areaSft.toLocaleString("en-IN")} sft, {inr(q.total / q.areaSft)}/sft</div>}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><span className="chip c-ok">{n("inc")} yes</span><span className="chip c-wait">{n("part")} partly</span><span className="chip c-bad">{n("exc")} no</span></div>
            {q.notes && <div className="note" style={{ margin: 0 }}>{q.notes}</div>}
          </div>);
        })}
      </div>
      {qs.length > 1 && <>
        <div className="sec-h" style={{ marginTop: 8 }}><h2>Compare line by line</h2></div>
        <nav className="seg" aria-label="Filter" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
          {[["all", "All"], ["diff", "Different"], ["gaps", "Missing"]].map(([v, l]) => <Link key={v} href={`/app/quotes?view=${v}`} aria-current={view === v ? "page" : undefined}
            style={{ height: 42, borderRadius: 10, display: "grid", placeItems: "center", fontWeight: 600, fontSize: 14.5, background: view === v ? "var(--blue-2)" : undefined, color: view === v ? "#fff" : "var(--muted)" }}>{l}</Link>)}
        </nav>
        <div className="tbl-wrap"><table className="tbl" style={{ minWidth: 300 + qs.length * 220 }}>
          <thead><tr><th>Item</th>{qs.map((q) => <th key={q.id}>{q.label}</th>)}</tr></thead>
          <tbody>{rows.flatMap((c) => {
            const out = [];
            if (c.category !== lastCat) { lastCat = c.category; out.push(<tr key={"h" + c.code}><th colSpan={qs.length + 1} style={{ position: "static" }}>{c.category}</th></tr>); }
            const cs = qs.map((q) => cell(q.id, c.code!));
            const differs = new Set(cs.map((x) => x?.status)).size > 1;
            out.push(<tr key={c.code} className={cs.some((x) => !x || x.status === "exc") ? "gap" : differs ? "diff" : undefined}>
              <td><b>{c.item}</b>{c.target && <div className="note" style={{ margin: 0 }}>Want: {c.target}</div>}</td>
              {cs.map((x, i) => <td key={i}>{x ? <><span className={`chip ${ST[x.status][1]}`}>{ST[x.status][0]}</span> {x.spec}{x.note && <div className="note" style={{ margin: 0 }}>{x.note}</div>}</> : <span className="chip c-mute">Not listed</span>}</td>)}
            </tr>);
            return out;
          })}</tbody>
        </table></div>
        <p className="note">Red rows: at least one quote leaves this out. Yellow: quotes differ. Ask the builder to write missing items into the agreement.</p>
      </>}
    </main>
  </>);
}

import Link from "next/link";
import { ctx } from "@/lib/ctx";
import { house, byCategory } from "@/lib/house";
import { inr, lakh } from "@/lib/format";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";

const qty = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 1 });

export default async function Estimate() {
  const { locale, can } = await ctx("quotes.view");
  const money = can("money");
  const { totals, materials, meta } = house;
  const groups = byCategory(materials);
  return (<>
    <AppBar title="Materials & cost" locale={locale}><a className="pill" href="/api/house/excel">Excel</a></AppBar>
    <main className="stack">
      <div className="grid2 lg4">
        <div className="stat"><div className="l">Cement</div><div className="v">{qty(totals.cement_bags)}</div><div className="l">bags</div></div>
        <div className="stat"><div className="l">Steel (TMT)</div><div className="v">{(totals.steel_kg / 1000).toFixed(1)} t</div><div className="l">{qty(totals.steel_kg)} kg</div></div>
        <div className="stat"><div className="l">Sand</div><div className="v">{qty(totals.sand_cft)}</div><div className="l">cft (≈{Math.round(totals.sand_cft / 22)} tons)</div></div>
        <div className="stat"><div className="l">Red bricks</div><div className="v">{qty(totals.bricks)}</div><div className="l">9″×4″×3″</div></div>
      </div>
      {money && <div className="owe"><div style={{ color: "var(--muted)", fontSize: 14 }}>Materials, approx (labour not included)</div><div className="big" style={{ color: "var(--ink)" }}>{lakh(totals.material)}</div>
        <p>{inr(totals.per_sft)}/sft on {meta.built_up.total} sft built-up. Marble lines are options, not in the total.</p></div>}
      <div className="grid2"><Link className="btn go" href="/app/quotes/request"><Icon name="quote" />New quote request</Link><Link className="btn" href="/app/plan"><Icon name="plan" />House plan</Link></div>
      <nav className="sugs" aria-label="Categories">{groups.map((g) => <a key={g.category} href={`#${g.category.replace(/\W+/g, "-")}`} className="pill">{g.category}</a>)}</nav>
      {groups.map((g) => (
        <section key={g.category} id={g.category.replace(/\W+/g, "-")} className="stack" style={{ gap: 8, scrollMarginTop: 80 }}>
          <div className="sec-h" style={{ margin: "8px 2px 0" }}><h2>{g.category}</h2>{money && <span className="chip c-mute">{inr(g.items.filter((m) => m.in_total).reduce((s, m) => s + m.amount, 0))}</span>}</div>
          <div className="list">
            {g.items.map((m) => (
              <div key={m.id} className="row" style={{ alignItems: "flex-start" }}>
                <div className="main">
                  <div className="t">{m.item} {!m.in_total && <span className="chip c-wait">Option</span>}</div>
                  <div className="m">{[m.spec, m.note].filter(Boolean).join(". ")}</div>
                  <div className="m" style={{ marginTop: 4 }}><b style={{ color: "var(--ink)" }}>Brands:</b> {m.brands}</div>
                </div>
                <div className="amt">{qty(m.qty)} <span style={{ fontWeight: 500, fontSize: 13 }}>{m.unit}</span>{money && <small>@ {inr(m.rate)} = {inr(m.amount)}</small>}</div>
              </div>))}
          </div>
        </section>))}
      <p className="note">Rough thumb-rule estimate (±10–15%) to plan the budget and ask quotes. The structural engineer&apos;s BOQ decides the final steel and concrete. Change rates in the Excel: every amount there is a formula.</p>
    </main>
  </>);
}

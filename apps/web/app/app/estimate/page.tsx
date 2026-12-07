import Link from "next/link";
import { ctx } from "@/lib/ctx";
import { house, byCategory } from "@/lib/house";
import { inr, lakh } from "@/lib/format";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";
import { houseText } from "@/lib/house/te";

const qty = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 1 });

export default async function Estimate() {
  const { locale, can } = await ctx("quotes.view");
  const money = can("money");
  const { totals, materials, meta } = house;
  const groups = byCategory(materials);
  const { t, both } = houseText(locale);
  return (<>
    <AppBar title={t("Materials & cost")} locale={locale}><a className="pill" href="/api/house/excel">Excel</a></AppBar>
    <main className="stack">
      <div className="grid2 lg4">
        <div className="stat"><div className="l">{t("Cement")}</div><div className="v">{qty(totals.cement_bags)}</div><div className="l">{t("bags")}</div></div>
        <div className="stat"><div className="l">{t("Steel (TMT)")}</div><div className="v">{(totals.steel_kg / 1000).toFixed(1)} t</div><div className="l">{qty(totals.steel_kg)} kg</div></div>
        <div className="stat"><div className="l">{t("Sand")}</div><div className="v">{qty(totals.sand_cft)}</div><div className="l">cft (≈{Math.round(totals.sand_cft / 22)} {t("tons")})</div></div>
        <div className="stat"><div className="l">{t("Red bricks")}</div><div className="v">{qty(totals.bricks)}</div><div className="l">9″×4″×3″</div></div>
      </div>
      {money && <div className="owe"><div style={{ color: "var(--muted)", fontSize: 14 }}>{t("Materials, approx (labour not included)")}</div><div className="big" style={{ color: "var(--ink)" }}>{lakh(totals.material)}</div>
        <p>{inr(totals.per_sft)}/sft, {meta.built_up.total} sft {t("built-up")}. {t("Marble lines are options, not in the total.")}</p></div>}
      <div className="grid2"><Link className="btn go" href="/app/quotes/request"><Icon name="quote" />{t("New quote request")}</Link><Link className="btn" href="/app/plan"><Icon name="plan" />{t("House plan")}</Link></div>
      <nav className="sugs" aria-label={t("Categories")}>{groups.map((g) => <a key={g.category} href={`#${g.category.replace(/\W+/g, "-")}`} className="pill">{t(g.category)}</a>)}</nav>
      {groups.map((g) => (
        <section key={g.category} id={g.category.replace(/\W+/g, "-")} className="stack" style={{ gap: 8, scrollMarginTop: 80 }}>
          <div className="sec-h" style={{ margin: "8px 2px 0" }}><h2>{t(g.category)}</h2>{money && <span className="chip c-mute">{inr(g.items.filter((m) => m.in_total).reduce((s, m) => s + m.amount, 0))}</span>}</div>
          <div className="list">
            {g.items.map((m) => (
              <div key={m.id} className="row" style={{ alignItems: "flex-start" }}>
                <div className="main">
                  <div className="t">{both(m.item)} {!m.in_total && <span className="chip c-wait">{t("Option")}</span>}</div>
                  <div className="m">{[m.spec, m.note].filter(Boolean).map(t).join(". ")}</div>
                  <div className="m" style={{ marginTop: 4 }}><b style={{ color: "var(--ink)" }}>{t("Brands")}:</b> {t(m.brands)}</div>
                </div>
                <div className="amt">{qty(m.qty)} <span style={{ fontWeight: 500, fontSize: 13 }}>{t(m.unit)}</span>{money && <small>@ {inr(m.rate)} = {inr(m.amount)}</small>}</div>
              </div>))}
          </div>
        </section>))}
      <p className="note">{t("Rough thumb-rule estimate (±10–15%) to plan the budget and ask quotes. The structural engineer's BOQ decides the final steel and concrete. Change rates in the Excel: every amount there is a formula.")}</p>
    </main>
  </>);
}

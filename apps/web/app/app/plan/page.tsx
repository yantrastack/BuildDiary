import Link from "next/link";
import { ctx } from "@/lib/ctx";
import { house } from "@/lib/house";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";
import { houseT } from "@/lib/house/te";

const SECTIONS = [
  { id: "stilt", title: "Ground floor: stilt parking", chip: "Ground floor", match: (r: { floor: string }) => r.floor === "Stilt (ground)" },
  { id: "ours", title: "First floor: 2BHK (ours)", chip: "2BHK (ours)", match: (r: { unit: string }) => r.unit === "2BHK (ours)" },
  { id: "rent", title: "First floor: 1BHK (rent)", chip: "1BHK (rent)", match: (r: { unit: string }) => r.unit === "1BHK (rent)" },
  { id: "terrace", title: "Terrace", chip: "Terrace", match: (r: { floor: string }) => r.floor === "Terrace" },
];

export default async function Plan() {
  const { locale, can } = await ctx("daily.view");
  const { meta, rooms, openings, totals, assumptions, questions } = house;
  const t = houseT(locale);
  /** Telugu with the English after it (masons know many English site words); English alone when there is no Telugu. */
  const both = (s: string, block = false) => t(s) === s ? s : <>{t(s)}<span className={block ? "en blk" : "en"}>{block ? s : `(${s})`}</span></>;
  const sum = (f: (r: (typeof rooms)[number]) => boolean) => Math.round(rooms.filter(f).reduce((s, r) => s + (r.area ?? 0), 0));
  return (<>
    <AppBar title={t("House plan")} locale={locale}>{can("quotes.view") && <a className="pill" href="/api/house/excel">Excel</a>}</AppBar>
    <main className="stack">
      <section className="hero" style={{ paddingBottom: 18 }}>
        <div className="stage" style={{ marginTop: 0 }}>{t(meta.title)}</div>
        <div className="sub">{t(meta.drawing)}. {t("Facing")}: {t(meta.facing)}.</div>
        <div className="grid2 lg4" style={{ marginTop: 14 }}>
          {[["Plot", `${meta.plot.size}`, `${meta.plot.sft} sft`], ["Slab / floor", meta.slab.size, `${meta.slab.sft} sft`], ["Built-up total", `${meta.built_up.total} sft`, t("stilt + first + headroom")], ["Openings", `${totals.doors} ${t("doors")}`, `${totals.windows} ${t("windows")}, ${totals.ventilators} ${t("vents")}`]].map(([l, v, s]) => (
            <div key={l} style={{ background: "rgba(255,255,255,.1)", borderRadius: 14, padding: 12 }}><div style={{ fontSize: 13, opacity: .75 }}>{t(l)}</div><div style={{ fontSize: 20, fontWeight: 800, fontStretch: "85%" }}>{v}</div><div style={{ fontSize: 12.5, opacity: .75 }}>{s}</div></div>))}
        </div>
      </section>
      <p className="note" style={{ margin: 0 }}>{t(meta.compass)}</p>
      <nav className="sugs" aria-label={t("Floors")}>{SECTIONS.map((s) => <a key={s.id} href={`#${s.id}`} className="pill">{t(s.chip)}</a>)}<a href="#openings" className="pill">{t("Doors & windows")}</a><Link href="/app/docs/plans" className="pill">{t("Drawing (PDF)")}</Link></nav>

      {SECTIONS.map((s) => {
        const list = rooms.filter(s.match);
        return (
          <section key={s.id} id={s.id} className="stack" style={{ gap: 8, scrollMarginTop: 80 }}>
            <div className="sec-h" style={{ margin: "8px 2px 0" }}><h2>{t(s.title)}</h2>{sum(s.match) > 0 && <span className="chip c-mute">{sum(s.match)} sft</span>}</div>
            <div className="list">
              {list.map((r) => (
                <div key={r.room} className="row" style={{ alignItems: "flex-start" }}>
                  <span className="ico"><Icon name={/bath/i.test(r.room) ? "shield" : /parking|gate/i.test(r.room) ? "truck" : /stair|headroom/i.test(r.room) ? "plan" : "home"} /></span>
                  <div className="main">
                    <div className="t">{both(r.room)}</div>
                    <div className="m">{r.width !== "—" ? `${r.width} × ${r.depth}` : t("Size not on drawing")}{r.area ? `, ${r.area} sft` : ""}</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      <span className="chip c-blue">{both(r.direction)}</span>
                      {r.doors !== "—" && <span className="chip c-mute">{t("Door")}: {t(r.doors)}</span>}
                      {r.windows !== "—" && <span className="chip c-mute">{t("Window")}: {t(r.windows)}</span>}
                    </div>
                    {r.note && <div className="m" style={{ marginTop: 6, color: r.note.startsWith("ASK") ? "var(--alert)" : undefined }}>{both(r.note, true)}</div>}
                  </div>
                </div>))}
            </div>
          </section>);
      })}

      <section id="openings" className="stack" style={{ gap: 8, scrollMarginTop: 80 }}>
        <div className="sec-h" style={{ margin: "8px 2px 0" }}><h2>{t("Doors & windows")}</h2></div>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>{t("Mark")}</th><th>{t("Where")}</th><th>{t("Size (W × H)")}</th><th className="n">{t("Count")}</th><th>{t("Facing")}</th><th>{t("Material")}</th></tr></thead>
          <tbody>{openings.map((o) => <tr key={o.id}><td><b>{o.id}</b></td><td>{both(o.where, true)}<div className="note" style={{ margin: 0 }}>{t(o.type)}</div></td><td>{o.size}</td><td className="n">{o.count}</td><td>{t(o.facing)}</td><td>{t(o.material)}</td></tr>)}</tbody>
        </table></div>
        <p className="note" style={{ margin: 0 }}>{t("The drawing doesn't give door and window sizes. These are standard sizes for these rooms. Confirm them with the architect before ordering frames.")}</p>
      </section>

      <div className="grid2" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))" }}>
        <section className="card stack" style={{ gap: 6 }}><b>{t("Ask the architect")}</b>{questions.map((q) => <div key={q} className="check warn" style={{ padding: "8px 10px" }}>{both(q, true)}</div>)}</section>
        <section className="card stack" style={{ gap: 6 }}><b>{t("Assumptions")}</b>{assumptions.map((a) => <p key={a} className="note" style={{ margin: 0 }}>{both(a, true)}</p>)}</section>
      </div>
      {can("quotes.view") && <Link className="btn blue wide" href="/app/estimate"><Icon name="truck" />{t("Materials & cost estimate")}</Link>}
    </main>
  </>);
}

import Link from "next/link";
import { ctx } from "@/lib/ctx";
import { house } from "@/lib/house";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";

const SECTIONS = [
  { id: "stilt", title: "Ground floor: stilt parking", match: (r: { floor: string }) => r.floor === "Stilt (ground)" },
  { id: "ours", title: "First floor: 2BHK (ours)", match: (r: { unit: string }) => r.unit === "2BHK (ours)" },
  { id: "rent", title: "First floor: 1BHK (rent)", match: (r: { unit: string }) => r.unit === "1BHK (rent)" },
  { id: "terrace", title: "Terrace", match: (r: { floor: string }) => r.floor === "Terrace" },
];

export default async function Plan() {
  const { locale, can } = await ctx("daily.view");
  const { meta, rooms, openings, totals, assumptions, questions } = house;
  const sum = (f: (r: (typeof rooms)[number]) => boolean) => Math.round(rooms.filter(f).reduce((s, r) => s + (r.area ?? 0), 0));
  return (<>
    <AppBar title="House plan" locale={locale}>{can("quotes.view") && <a className="pill" href="/api/house/excel">Excel</a>}</AppBar>
    <main className="stack">
      <section className="hero" style={{ paddingBottom: 18 }}>
        <div className="stage" style={{ marginTop: 0 }}>{meta.title}</div>
        <div className="sub">{meta.drawing}. Facing {meta.facing}.</div>
        <div className="grid2 lg4" style={{ marginTop: 14 }}>
          {[["Plot", `${meta.plot.size}`, `${meta.plot.sft} sft`], ["Slab / floor", meta.slab.size, `${meta.slab.sft} sft`], ["Built-up total", `${meta.built_up.total} sft`, "stilt + first + headroom"], ["Openings", `${totals.doors} doors`, `${totals.windows} windows, ${totals.ventilators} vents`]].map(([l, v, s]) => (
            <div key={l} style={{ background: "rgba(255,255,255,.1)", borderRadius: 14, padding: 12 }}><div style={{ fontSize: 13, opacity: .75 }}>{l}</div><div style={{ fontSize: 20, fontWeight: 800, fontStretch: "85%" }}>{v}</div><div style={{ fontSize: 12.5, opacity: .75 }}>{s}</div></div>))}
        </div>
      </section>
      <p className="note" style={{ margin: 0 }}>{meta.compass}</p>
      <nav className="sugs" aria-label="Floors">{SECTIONS.map((s) => <a key={s.id} href={`#${s.id}`} className="pill">{s.title.split(":")[0] === "First floor" ? s.title.split(": ")[1] : s.title.split(":")[0]}</a>)}<a href="#openings" className="pill">Doors & windows</a><Link href="/app/docs/plans" className="pill">Drawing (PDF)</Link></nav>

      {SECTIONS.map((s) => {
        const list = rooms.filter(s.match);
        return (
          <section key={s.id} id={s.id} className="stack" style={{ gap: 8, scrollMarginTop: 80 }}>
            <div className="sec-h" style={{ margin: "8px 2px 0" }}><h2>{s.title}</h2>{sum(s.match) > 0 && <span className="chip c-mute">{sum(s.match)} sft</span>}</div>
            <div className="list">
              {list.map((r) => (
                <div key={r.room} className="row" style={{ alignItems: "flex-start" }}>
                  <span className="ico"><Icon name={/bath/i.test(r.room) ? "shield" : /parking|gate/i.test(r.room) ? "truck" : /stair|headroom/i.test(r.room) ? "plan" : "home"} /></span>
                  <div className="main">
                    <div className="t">{r.room}</div>
                    <div className="m">{r.width !== "—" ? `${r.width} × ${r.depth}` : "Size not on drawing"}{r.area ? `, ${r.area} sft` : ""}</div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                      <span className="chip c-blue">{r.direction}</span>
                      {r.doors !== "—" && <span className="chip c-mute">Door: {r.doors}</span>}
                      {r.windows !== "—" && <span className="chip c-mute">Window: {r.windows}</span>}
                    </div>
                    {r.note && <div className="m" style={{ marginTop: 6, color: r.note.startsWith("ASK") ? "var(--alert)" : undefined }}>{r.note}</div>}
                  </div>
                </div>))}
            </div>
          </section>);
      })}

      <section id="openings" className="stack" style={{ gap: 8, scrollMarginTop: 80 }}>
        <div className="sec-h" style={{ margin: "8px 2px 0" }}><h2>Doors & windows</h2></div>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Mark</th><th>Where</th><th>Size (W × H)</th><th className="n">Count</th><th>Facing</th><th>Material</th></tr></thead>
          <tbody>{openings.map((o) => <tr key={o.id}><td><b>{o.id}</b></td><td>{o.where}<div className="note" style={{ margin: 0 }}>{o.type}</div></td><td>{o.size}</td><td className="n">{o.count}</td><td>{o.facing}</td><td>{o.material}</td></tr>)}</tbody>
        </table></div>
        <p className="note" style={{ margin: 0 }}>The drawing doesn&apos;t give door and window sizes. These are standard sizes for these rooms. Confirm them with the architect before ordering frames.</p>
      </section>

      <div className="grid2" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))" }}>
        <section className="card stack" style={{ gap: 6 }}><b>Ask the architect</b>{questions.map((q) => <div key={q} className="check warn" style={{ padding: "8px 10px" }}>{q}</div>)}</section>
        <section className="card stack" style={{ gap: 6 }}><b>Assumptions</b>{assumptions.map((a) => <p key={a} className="note" style={{ margin: 0 }}>{a}</p>)}</section>
      </div>
      {can("quotes.view") && <Link className="btn blue wide" href="/app/estimate"><Icon name="truck" />Materials & cost estimate</Link>}
    </main>
  </>);
}

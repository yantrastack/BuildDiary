import { db, workers, attendance, eq, asc, and, gte, lte, sql } from "@site/db";
import { ctx } from "@/lib/ctx";
import { today, addDays, fmtDate, inr, isYmd, initials } from "@site/shared";
import { AppBar } from "@/components/appbar";
import { Submit } from "@/components/submit";
import { mark, addWorker, updateWorker } from "./actions";

export default async function Workers({ searchParams }: { searchParams: Promise<{ date?: string; added?: string }> }) {
  const { t, can, locale } = await ctx("attendance.view");
  const sp = await searchParams;
  const date = sp.date && isYmd(sp.date) ? sp.date : today();
  const money = can("money"), canMark = can("attendance.mark");
  const [list, marks, week] = await Promise.all([
    db.select().from(workers).orderBy(asc(workers.trade), asc(workers.name)),
    db.select().from(attendance).where(eq(attendance.date, date)),
    money ? db.select({ workerId: attendance.workerId, days: sql<number>`count(*)`, wages: sql<number>`sum(${attendance.wage})` }).from(attendance)
      .where(and(gte(attendance.date, addDays(date, -6)), lte(attendance.date, date))).groupBy(attendance.workerId) : [],
  ]);
  const active = list.filter((w) => w.active || marks.some((m) => m.workerId === w.id));
  const present = marks.length;
  const wagesToday = marks.reduce((s, m) => s + m.wage, 0);
  const weekTotal = week.reduce((s, r) => s + Number(r.wages), 0);
  const H = ({ w, what, d }: { w: number; what: string; d?: string }) => <><input type="hidden" name="workerId" value={w} /><input type="hidden" name="what" value={what} /><input type="hidden" name="date" value={d ?? date} /></>;
  return (<>
    <AppBar title={t("Workers")} locale={locale} />
    <main className="stack">
      {sp.added && <div className="okmsg">Worker added.</div>}
      <form className="card" style={{ display: "flex", gap: 8, alignItems: "end" }}>
        <div style={{ flex: 1 }}><label htmlFor="date">{t("Date")}</label><input id="date" name="date" type="date" defaultValue={date} max={today()} /></div>
        <button className="btn sm">Show</button>
      </form>
      <div className="grid2 lg4">
        <div className="stat"><div className="l">On site, {fmtDate(date, true)}</div><div className="v">{present}</div></div>
        {money && <div className="stat"><div className="l">Wages for the day</div><div className="v">{inr(wagesToday)}</div></div>}
        {money && <div className="stat"><div className="l">Last 7 days wages</div><div className="v">{inr(weekTotal)}</div></div>}
      </div>
      <div className="list">
        {active.map((w) => {
          const m = marks.find((x) => x.workerId === w.id);
          return (
            <div key={w.id} className="row" style={{ flexWrap: "wrap" }}>
              <span className={`ico ${m ? "ok" : ""}`} style={{ fontWeight: 700 }}>{initials(w.name)}</span>
              <div className="main"><div className="t">{w.name}</div><div className="m">{w.trade}{m ? `, ${t("In")} ${m.inTime ?? "—"}${m.outTime ? `, ${t("Out")} ${m.outTime}` : ""}` : `, ${t("Not here")}`}{money && m ? `, ${inr(m.wage)}` : ""}</div></div>
              {canMark && <div style={{ display: "flex", gap: 6 }}>
                {!m?.inTime && <form action={mark}><H w={w.id} what="in" /><Submit className="btn sm go" pending="…">{t("Mark in")}</Submit></form>}
                {m?.inTime && !m.outTime && <form action={mark}><H w={w.id} what="out" /><Submit className="btn sm blue" pending="…">{t("Mark out")}</Submit></form>}
              </div>}
              {canMark && <details style={{ width: "100%" }}><summary className="note" style={{ margin: "4px 0 0 52px", cursor: "pointer" }}>Edit times</summary>
                <form action={mark} className="form" style={{ marginTop: 8 }}><H w={w.id} what="set" />
                  <div className="two"><div><label htmlFor={`in${w.id}`}>{t("In")}</label><input id={`in${w.id}`} name="inTime" type="time" defaultValue={m?.inTime ?? ""} /></div><div><label htmlFor={`out${w.id}`}>{t("Out")}</label><input id={`out${w.id}`} name="outTime" type="time" defaultValue={m?.outTime ?? ""} /></div></div>
                  {money ? <div><label htmlFor={`wage${w.id}`}>Wage for the day (₹)</label><input id={`wage${w.id}`} name="wage" inputMode="numeric" defaultValue={m?.wage ?? w.dailyWage} /></div>
                    : <label className="check-row"><input type="checkbox" name="half" value="1" /> Half day</label>}
                  <div style={{ display: "flex", gap: 8 }}><Submit className="btn sm blue">{t("Save")}</Submit></div>
                </form>
                {m && <form action={mark} style={{ marginTop: 8 }}><H w={w.id} what="absent" /><Submit className="btn sm danger" pending="…">Remove for this day</Submit></form>}
              </details>}
            </div>);
        })}
        {!active.length && <div className="empty">Add the mastri, masons and helpers below.</div>}
      </div>
      {money && week.length > 0 && <div className="sec"><div className="sec-h"><h2>Last 7 days</h2></div><div className="tbl-wrap"><table className="tbl" style={{ minWidth: 0 }}><thead><tr><th>Name</th><th className="n">Days</th><th className="n">Wages</th></tr></thead>
        <tbody>{week.map((r) => <tr key={r.workerId}><td>{list.find((w) => w.id === r.workerId)?.name}</td><td className="n">{r.days}</td><td className="n">{inr(Number(r.wages))}</td></tr>)}</tbody></table></div></div>}
      {canMark && <details className="card"><summary>Add a worker</summary>
        <form action={addWorker} className="form">
          <div className="two"><div><label htmlFor="name">Name</label><input id="name" name="name" required /></div>
            <div><label htmlFor="trade">Work</label><select id="trade" name="trade">{["Mastri", "Mason", "Helper", "Bar bender", "Carpenter", "Electrician", "Plumber", "Painter", "Tiles", "Watchman"].map((x) => <option key={x}>{x}</option>)}</select></div></div>
          <div className="two"><div><label htmlFor="phone">Phone</label><input id="phone" name="phone" inputMode="tel" /></div>{money && <div><label htmlFor="dailyWage">Daily wage (₹)</label><input id="dailyWage" name="dailyWage" inputMode="numeric" /></div>}</div>
          <Submit className="btn blue">Add</Submit>
        </form></details>}
      {canMark && list.length > 0 && <details className="card"><summary>Edit workers</summary><div className="stack">
        {list.map((w) => <form key={w.id} action={updateWorker} className="form" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 12 }}><input type="hidden" name="workerId" value={w.id} />
          <b>{w.name}</b>
          <div className="two"><div><label htmlFor={`t${w.id}`}>Work</label><input id={`t${w.id}`} name="trade" defaultValue={w.trade} /></div>{money && <div><label htmlFor={`dw${w.id}`}>Daily wage</label><input id={`dw${w.id}`} name="dailyWage" defaultValue={w.dailyWage} inputMode="numeric" /></div>}</div>
          <div className="two"><div><label htmlFor={`ph${w.id}`}>Phone</label><input id={`ph${w.id}`} name="phone" defaultValue={w.phone ?? ""} /></div>
            <div><label htmlFor={`a${w.id}`}>Status</label><select id={`a${w.id}`} name="active" defaultValue={w.active ? "1" : "0"}><option value="1">Working</option><option value="0">Left</option></select></div></div>
          <Submit className="btn sm">{t("Save")}</Submit></form>)}
      </div></details>}
    </main>
  </>);
}

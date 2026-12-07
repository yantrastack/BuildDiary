import Link from "next/link";
import { db, dailyLogs, documents, stages, users, eq, desc, and, inArray, ne } from "@site/db";
import { ctx } from "@/lib/ctx";
import { fmtDate } from "@/lib/format";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";

export default async function Daily({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { t, can, locale } = await ctx("daily.view");
  const sp = await searchParams;
  const logs = await db.select({ l: dailyLogs, stage: stages.name, by: users.name }).from(dailyLogs).leftJoin(stages, eq(stages.id, dailyLogs.stageId)).leftJoin(users, eq(users.id, dailyLogs.createdBy))
    .orderBy(desc(dailyLogs.date), desc(dailyLogs.id)).limit(40);
  const photos = logs.length ? await db.select().from(documents).where(and(eq(documents.linkType, "daily"), inArray(documents.linkId, logs.map((l) => l.l.id)), ne(documents.status, "rejected"))) : [];
  const block = (label: string, text: string | null, icon: "check" | "x" | "clock" | "truck", c: string) => text ? (
    <div className="row" style={{ alignItems: "flex-start" }}><span className={`ico ${c}`}><Icon name={icon} /></span><div className="main"><div className="m">{t(label)}</div><div className="t" style={{ whiteSpace: "pre-line", fontWeight: 500 }}>{text}</div></div></div>) : null;
  return (<>
    <AppBar title={t("Daily updates")} locale={locale} />
    <main className="stack">
      {sp.saved && <div className="okmsg" role="status">Update saved.</div>}
      {sp.error && <div className="err">{sp.error}</div>}
      {can("daily.write") && <Link className="btn go wide" href="/app/daily/new"><Icon name="plus" />{t("Add today's update")}</Link>}
      {logs.map(({ l, stage, by }) => {
        const pics = photos.filter((p) => p.linkId === l.id);
        return (
          <section key={l.id} className="stack" style={{ gap: 8 }}>
            <div className="sec-h" style={{ margin: "8px 2px 0" }}><h2>{fmtDate(l.date)}</h2><span className="chip c-mute">{[l.weather, by].filter(Boolean).join(", ")}</span></div>
            <div className="list">
              {stage && <div className="row"><span className="ico"><Icon name="daily" /></span><div className="main"><div className="m">{t("Stage")}</div><div className="t">{stage}</div></div></div>}
              {block("What was done", l.done, "check", "ok")}
              {block("What was not done", l.notDone, "x", "bad")}
              {block("Plan for tomorrow", l.planTomorrow, "clock", "")}
              {block("Materials used", l.materialsUsed, "truck", "wait")}
            </div>
            {pics.length > 0 && <div className="thumbs">{pics.map((p) => <a key={p.id} href={`/api/files/${p.fileKey}`} target="_blank"><img src={`/api/files/${p.fileKey}`} alt={p.title} loading="lazy" /></a>)}</div>}
          </section>);
      })}
      {!logs.length && <div className="empty">No daily updates yet.</div>}
    </main>
  </>);
}

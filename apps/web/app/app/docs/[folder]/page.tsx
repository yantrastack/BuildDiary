import Link from "next/link";
import { notFound } from "next/navigation";
import { db, documents, bills, contacts, permits, eq, ne, and, desc } from "@site/db";
import { ctx } from "@/lib/ctx";
import { folder, folderPerm, readerFor } from "@/lib/folders";
import { fmtWhen, fmtDate, inr } from "@site/shared";
import { billState } from "@site/shared";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";

export default async function Folder({ params, searchParams }: { params: Promise<{ folder: string }>; searchParams: Promise<{ added?: string }> }) {
  const { t, can, locale } = await ctx("docs.view");
  const f = folder((await params).folder);
  if (!f) notFound();
  const perm = folderPerm(f.id);
  if (perm && !can(perm)) notFound();
  const { added } = await searchParams;
  const docs = await db.select().from(documents).where(and(eq(documents.folder, f.id), ne(documents.status, "rejected"))).orderBy(desc(documents.id));
  const reads = readerFor(f.id);
  const add = f.id === "bills" ? "Add bill" : f.id === "permits" ? "Add permission" : "Upload";

  let summary: React.ReactNode = null;
  if (f.id === "bills" && can("money")) {
    const list = await db.select({ b: bills, dealer: contacts.name }).from(bills).innerJoin(contacts, eq(contacts.id, bills.contactId)).orderBy(desc(bills.date)).limit(30);
    summary = <div className="list">{list.map(({ b, dealer }) => { const s = billState(b); return (
      <Link key={b.id} className="row" href={`/app/bills/${b.id}`}><span className="ico"><Icon name="bill" /></span><div className="main"><div className="t">{dealer}</div><div className="m">{b.billNo}, {fmtDate(b.date)}</div><span className={`chip ${s.cls}`} style={{ marginTop: 4 }}>{t(s.label)}</span></div><div className="amt">{inr(b.total)}{b.total > b.paid && <small>{inr(b.total - b.paid)} due</small>}</div></Link>); })}</div>;
  }
  if (f.id === "permits") {
    const list = await db.select().from(permits);
    summary = <div className="list">{list.map((p) => (
      <Link key={p.id} className="row" href="/app/permits"><span className="ico"><Icon name="permit" /></span><div className="main"><div className="t">{p.name}</div><div className="m">{p.authority}{p.refNo ? `, ${p.refNo}` : ""}</div></div><span className={`chip ${p.status === "Approved" ? "c-ok" : p.status === "Applied" ? "c-wait" : p.status === "Rejected" ? "c-bad" : "c-mute"}`}>{t(p.status)}</span></Link>))}</div>;
  }
  const images = docs.filter((d) => d.mime.startsWith("image/"));
  return (<>
    <AppBar title={t(f.label)} back="/app/docs" locale={locale} />
    <main className="stack">
      {added && <div className="okmsg" role="status">{added} file{added === "1" ? "" : "s"} added.</div>}
      {can("docs.upload") && <div className="addbar" style={{ margin: 0 }}><Link className="btn go wide" href={`/app/add/${f.id}`}><Icon name="camera" />{t(add)}</Link></div>}
      {summary}
      {reads && docs.length > 0 && <div className="sec-h" style={{ marginTop: 8 }}><h2>Scans</h2></div>}
      {f.id === "photos" && images.length > 0 ? (
        <div className="thumbs">{images.map((d) => <a key={d.id} href={`/api/files/${d.fileKey}`} target="_blank" title={d.title}><img src={`/api/files/${d.fileKey}`} alt={d.title} loading="lazy" /></a>)}</div>
      ) : (
        <div className="list">
          {docs.map((d) => (
            <a key={d.id} className="row" href={`/api/files/${d.fileKey}`} target="_blank"><span className="ico"><Icon name={d.mime === "application/pdf" ? "file" : "photo"} /></span>
              <div className="main"><div className="t">{d.title}</div><div className="m">{[d.room, d.tags, fmtWhen(d.createdAt)].filter(Boolean).join(", ")}</div></div>
              {d.status === "review" && <span className="chip c-blue">{t("In review")}</span>}</a>))}
          {!docs.length && <div className="empty">{t("Nothing here yet")}.</div>}
        </div>
      )}
    </main>
  </>);
}

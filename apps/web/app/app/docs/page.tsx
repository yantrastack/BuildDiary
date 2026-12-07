import Link from "next/link";
import { db, documents, ne, desc, sql, like, or, and } from "@site/db";
import { ctx } from "@/lib/ctx";
import { FOLDERS, folder } from "@/lib/folders";
import type { Perm } from "@/lib/permissions";
import { fmtWhen } from "@/lib/format";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";

export default async function Docs({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { t, can, locale } = await ctx("docs.view");
  const { q } = await searchParams;
  const visible = FOLDERS.filter((f) => !("perm" in f) || can(f.perm as Perm));
  const ids = visible.map((f) => f.id);
  const counts = new Map((await db.select({ folder: documents.folder, n: sql<number>`count(*)` }).from(documents).where(ne(documents.status, "rejected")).groupBy(documents.folder)).map((r) => [r.folder, r.n]));
  const term = q?.trim();
  const recent = (await db.select().from(documents).where(and(ne(documents.status, "rejected"),
    term ? or(like(documents.title, `%${term}%`), like(documents.tags, `%${term}%`), like(documents.room, `%${term}%`)) : undefined))
    .orderBy(desc(documents.id)).limit(term ? 50 : 8)).filter((d) => ids.includes(d.folder as never));
  return (<>
    <AppBar title={t("Documents")} locale={locale} />
    <main>
      <form className="search" role="search"><Icon name="search" /><input type="search" name="q" defaultValue={term} placeholder={t("Search documents")} aria-label={t("Search documents")} /></form>
      {!term && <div className="cats">
        {visible.map((f) => (
          <Link key={f.id} className={`cat ${"key" in f && f.key ? "key" : ""}`} href={`/app/docs/${f.id}`}>
            <span className="ico"><Icon name={f.icon} /></span><span className="n">{counts.get(f.id) ?? 0}</span><b>{t(f.label)}</b>{"hint" in f && <span className="hint">{f.hint}</span>}
          </Link>))}
      </div>}
      <div className="sec"><div className="sec-h"><h2>{term ? `Results for “${term}”` : t("Recent")}</h2></div>
        <div className="list">
          {recent.map((d) => (
            <a key={d.id} className="row" href={`/api/files/${d.fileKey}`} target="_blank">
              <span className="ico"><Icon name={folder(d.folder)?.icon ?? "file"} /></span>
              <div className="main"><div className="t">{d.title}</div><div className="m">{t(folder(d.folder)?.label ?? d.folder)}{d.room ? `, ${d.room}` : ""}, {fmtWhen(d.createdAt)}</div></div>
              {d.status === "review" && <span className="chip c-blue">{t("In review")}</span>}
            </a>))}
          {!recent.length && <div className="empty">{t("Nothing here yet")}</div>}
        </div>
      </div>
    </main>
  </>);
}

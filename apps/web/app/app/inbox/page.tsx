import Link from "next/link";
import { db, documents, users, eq, desc } from "@site/db";
import { ctx } from "@/lib/ctx";
import { folder, readerFor, canSeeFolder } from "@/lib/folders";
import { fmtWhen } from "@/lib/format";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";

export default async function Inbox() {
  const { t, locale, user } = await ctx("review");
  const all = await db.select({ d: documents, by: users.name }).from(documents).leftJoin(users, eq(users.id, documents.uploadedBy))
    .where(eq(documents.status, "review")).orderBy(desc(documents.id));
  const list = all.filter(({ d }) => canSeeFolder(user, d.folder));
  return (<>
    <AppBar title={t("Inbox")} locale={locale} />
    <main>
      <p className="note" style={{ marginTop: 0 }}>Uploads from site and anything the AI read wait here until someone in the family checks them.</p>
      <div className="list" style={{ marginTop: 12 }}>
        {list.map(({ d, by }) => {
          const f = folder(d.folder);
          return (
            <Link key={d.id} className="row" href={`/app/review/${d.id}`}>
              {d.mime.startsWith("image/") ? <img src={`/api/files/${d.fileKey}`} alt="" width={40} height={40} style={{ borderRadius: 12, objectFit: "cover" }} /> : <span className="ico"><Icon name={f?.icon ?? "file"} /></span>}
              <div className="main"><div className="t">{d.title}</div><div className="m">{t(f?.label ?? d.folder)}, {by ?? "someone"}, {fmtWhen(d.createdAt)}</div>
                {readerFor(d.folder) && <span className={`chip ${d.extractError ? "c-wait" : d.extracted ? "c-ok" : "c-mute"}`} style={{ marginTop: 4 }}>{d.extractError ? "Type details" : d.extracted ? "AI read it" : "Not read"}</span>}</div>
              <span className="chip c-blue">{t("Open")}</span>
            </Link>
          );
        })}
        {!list.length && <div className="empty">All checked. Nothing waiting.</div>}
      </div>
    </main>
  </>);
}

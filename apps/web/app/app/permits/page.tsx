import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, permits, documents, eq, asc } from "@site/db";
import { ctx, str, opt } from "@/lib/ctx";
import { requireUser } from "@/lib/auth";
import { savePermit } from "@/lib/save";
import { num } from "@site/shared";
import { isYmd, fmtDate, inr } from "@site/shared";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";
import { Submit } from "@/components/submit";

const STATUSES = ["Not started", "Applied", "Approved", "Rejected"];
const cls = (s: string) => (s === "Approved" ? "c-ok" : s === "Applied" ? "c-wait" : s === "Rejected" ? "c-bad" : "c-mute");
const d = (v: string | null) => (v && isYmd(v) ? v : null);

async function save(fd: FormData) {
  "use server";
  const user = await requireUser("review");
  await savePermit(user, { id: Number(fd.get("id")) || null, name: str(fd, "name"), authority: opt(fd, "authority"), refNo: opt(fd, "refNo"), status: STATUSES.includes(str(fd, "status")) ? str(fd, "status") : "Not started",
    appliedOn: d(opt(fd, "appliedOn")), approvedOn: d(opt(fd, "approvedOn")), expiresOn: d(opt(fd, "expiresOn")), fee: Math.round(num(str(fd, "fee"))), notes: opt(fd, "notes"), documentId: null });
  revalidatePath("/app", "layout");
  redirect("/app/permits?saved=1");
}

export default async function Permits({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { t, can, locale } = await ctx("permits.view");
  const list = await db.select({ p: permits, fileKey: documents.fileKey }).from(permits).leftJoin(documents, eq(documents.id, permits.documentId)).orderBy(asc(permits.id));
  const approved = list.filter((r) => r.p.status === "Approved").length;
  const edit = can("review");
  const fields = (p?: typeof permits.$inferSelect) => { const fid = (n: string) => `p${p?.id ?? "new"}-${n}`; return (<>
    <input type="hidden" name="id" value={p?.id ?? ""} />
    {!p && <div><label htmlFor={fid("name")}>Name</label><input id={fid("name")} name="name" required placeholder="e.g. Plinth level inspection" /></div>}
    {p && <input type="hidden" name="name" value={p.name} />}
    <div className="two"><div><label htmlFor={fid("status")}>Status</label><select id={fid("status")} name="status" defaultValue={p?.status ?? "Not started"}>{STATUSES.map((s) => <option key={s} value={s}>{t(s)}</option>)}</select></div>
      <div><label htmlFor={fid("authority")}>Issued by</label><input id={fid("authority")} name="authority" defaultValue={p?.authority ?? ""} /></div></div>
    <div className="two"><div><label htmlFor={fid("refNo")}>Ref no.</label><input id={fid("refNo")} name="refNo" defaultValue={p?.refNo ?? ""} /></div><div><label htmlFor={fid("fee")}>Fee (₹)</label><input id={fid("fee")} name="fee" inputMode="numeric" defaultValue={p?.fee || ""} /></div></div>
    <div className="two"><div><label htmlFor={fid("appliedOn")}>Applied on</label><input id={fid("appliedOn")} type="date" name="appliedOn" defaultValue={p?.appliedOn ?? ""} /></div><div><label htmlFor={fid("approvedOn")}>Approved on</label><input id={fid("approvedOn")} type="date" name="approvedOn" defaultValue={p?.approvedOn ?? ""} /></div></div>
    <div><label htmlFor={fid("expiresOn")}>Valid until</label><input id={fid("expiresOn")} type="date" name="expiresOn" defaultValue={p?.expiresOn ?? ""} /></div>
    <div><label htmlFor={fid("notes")}>Notes</label><textarea id={fid("notes")} name="notes" rows={2} defaultValue={p?.notes ?? ""} /></div>
  </>); };
  return (<>
    <AppBar title={t("Permissions")} locale={locale} />
    <main className="stack">
      {(await searchParams).saved && <div className="okmsg" role="status">Permission saved.</div>}
      <div className="grid2"><div className="stat"><div className="l">{t("Approved")}</div><div className="v">{approved} / {list.length}</div></div>
        {can("docs.upload") && <Link className="btn go" href="/app/add/permits" style={{ height: "auto" }}><Icon name="camera" />Scan a paper</Link>}</div>
      <div className="stack" style={{ gap: 8 }}>
        {list.map(({ p, fileKey }) => (
          <details key={p.id} className="card">
            <summary><span style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}><span className="ico"><Icon name="permit" /></span>
              <span style={{ minWidth: 0 }}><span style={{ display: "block" }}>{p.name}</span><span className="chip c-mute" style={{ fontWeight: 500 }}>{p.authority ?? "—"}</span> <span className={`chip ${cls(p.status)}`}>{t(p.status)}</span></span></span></summary>
            <dl className="kv" style={{ marginBottom: 12 }}>
              {p.refNo && <><dt>Ref no.</dt><dd>{p.refNo}</dd></>}
              {p.appliedOn && <><dt>Applied</dt><dd>{fmtDate(p.appliedOn)}</dd></>}
              {p.approvedOn && <><dt>Approved</dt><dd>{fmtDate(p.approvedOn)}</dd></>}
              {p.expiresOn && <><dt>Valid until</dt><dd>{fmtDate(p.expiresOn)}</dd></>}
              {p.fee > 0 && can("money") && <><dt>Fee</dt><dd>{inr(p.fee)}</dd></>}
              {p.notes && <><dt>Notes</dt><dd style={{ fontWeight: 400 }}>{p.notes}</dd></>}
            </dl>
            {fileKey && <a className="btn sm" href={`/api/files/${fileKey}`} target="_blank" style={{ marginBottom: 12 }}>Open the paper</a>}
            {edit && <form action={save} className="form">{fields(p)}<Submit className="btn blue">{t("Save")}</Submit></form>}
          </details>))}
      </div>
      {edit && <details className="card"><summary>Add a permission to track</summary><form action={save} className="form">{fields()}<Submit className="btn blue">{t("Save")}</Submit></form></details>}
    </main>
  </>);
}

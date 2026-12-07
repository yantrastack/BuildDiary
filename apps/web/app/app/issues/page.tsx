import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, issues, users, eq, desc } from "@site/db";
import { ctx, str, opt } from "@/lib/ctx";
import { requireUser } from "@/lib/auth";
import { saveUpload } from "@/lib/upload";
import { audit } from "@/lib/audit";
import { fmtWhen } from "@/lib/format";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";
import { Submit } from "@/components/submit";
import { FileInput } from "@/components/file-input";

async function report(fd: FormData) {
  "use server";
  const user = await requireUser("issues.write");
  const title = str(fd, "title");
  if (!title) redirect("/app/issues");
  const sev = ["high", "medium", "low"].includes(str(fd, "severity")) ? str(fd, "severity") : "medium";
  const [i] = await db.insert(issues).values({ title, details: opt(fd, "details"), severity: sev, assignedTo: opt(fd, "assignedTo"), createdBy: user.id }).returning();
  const photo = fd.get("file");
  if (photo instanceof File && photo.size > 0) await saveUpload(user, photo, "photos", { title: `Problem: ${title}`, linkType: "issue", linkId: i.id }).catch(() => null);
  await audit(user.id, "create", "issue", i.id);
  revalidatePath("/app", "layout");
  redirect("/app/issues?saved=1");
}

async function resolve(fd: FormData) {
  "use server";
  const user = await requireUser("issues.write");
  const id = Number(fd.get("id"));
  const open = fd.get("reopen") === "1";
  await db.update(issues).set({ status: open ? "open" : "resolved", resolvedAt: open ? null : new Date() }).where(eq(issues.id, id));
  await audit(user.id, open ? "reopen" : "resolve", "issue", id);
  revalidatePath("/app", "layout");
  redirect("/app/issues");
}

export default async function Issues({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { t, can, locale } = await ctx("issues.view");
  const list = await db.select({ i: issues, by: users.name }).from(issues).leftJoin(users, eq(users.id, issues.createdBy)).orderBy(desc(issues.id)).limit(100);
  const open = list.filter((r) => r.i.status === "open"), closed = list.filter((r) => r.i.status !== "open");
  const sev = { high: "c-bad", medium: "c-wait", low: "c-mute" } as Record<string, string>;
  const item = ({ i, by }: (typeof list)[number]) => (
    <div key={i.id} className="row" style={{ alignItems: "flex-start" }}>
      <span className={`ico ${i.status === "open" ? (i.severity === "high" ? "bad" : "wait") : "ok"}`}><Icon name={i.status === "open" ? "alert" : "check"} /></span>
      <div className="main"><div className="t">{i.title}</div>{i.details && <div className="m" style={{ whiteSpace: "pre-line" }}>{i.details}</div>}
        <div className="m">{[by, i.assignedTo && `with ${i.assignedTo}`, fmtWhen(i.createdAt)].filter(Boolean).join(", ")}</div>
        <span className={`chip ${sev[i.severity]}`} style={{ marginTop: 4 }}>{i.severity}</span></div>
      {can("issues.write") && <form action={resolve}><input type="hidden" name="id" value={i.id} />{i.status !== "open" && <input type="hidden" name="reopen" value="1" />}<Submit className="btn sm" pending="…">{i.status === "open" ? t("Resolved") : t("Open")}</Submit></form>}
    </div>);
  return (<>
    <AppBar title={t("Problems")} locale={locale} />
    <main className="stack">
      {(await searchParams).saved && <div className="okmsg">Problem reported.</div>}
      {can("issues.write") && <details className="card" id="new" open={!open.length}><summary>{t("Report a problem")}</summary>
        <form action={report} className="form">
          <div><label htmlFor="title">What is wrong?</label><input id="title" name="title" required placeholder="e.g. Cracks in plinth beam, north side" /></div>
          <div><label htmlFor="details">Details</label><textarea id="details" name="details" rows={2} /></div>
          <div className="two"><div><label htmlFor="severity">How serious?</label><select id="severity" name="severity" defaultValue="medium"><option value="high">Stop work / urgent</option><option value="medium">Fix this week</option><option value="low">Small</option></select></div>
            <div><label htmlFor="assignedTo">Who should fix it?</label><input id="assignedTo" name="assignedTo" placeholder="Mastri, engineer…" /></div></div>
          <FileInput accept="image/*" labels={{ photo: t("Take photo"), file: t("Choose file") }} />
          <Submit>{t("Save")}</Submit>
        </form></details>}
      <div className="sec-h"><h2>{t("Open")} ({open.length})</h2></div>
      <div className="list">{open.map(item)}{!open.length && <div className="empty">No open problems.</div>}</div>
      {closed.length > 0 && <><div className="sec-h" style={{ marginTop: 12 }}><h2>{t("Resolved")}</h2></div><div className="list">{closed.slice(0, 20).map(item)}</div></>}
    </main>
  </>);
}

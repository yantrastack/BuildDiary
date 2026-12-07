import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, stages, eq } from "@site/db";
import { ctx, str } from "@/lib/ctx";
import { requireUser } from "@/lib/auth";
import { getStages } from "@/lib/queries";
import { audit } from "@/lib/audit";
import { AppBar } from "@/components/appbar";
import { Submit } from "@/components/submit";

async function save(fd: FormData) {
  "use server";
  const user = await requireUser("stages.edit");
  for (const s of await getStages()) {
    const status = str(fd, `s${s.id}`);
    if (!["todo", "now", "done"].includes(status)) continue;
    const progress = status === "done" ? 100 : status === "todo" ? 0 : Math.max(0, Math.min(99, Math.round(Number(fd.get(`p${s.id}`)) || 0)));
    const name = str(fd, `n${s.id}`) || s.name;
    if (status !== s.status || progress !== s.progress || name !== s.name) await db.update(stages).set({ status, progress, name }).where(eq(stages.id, s.id));
  }
  await audit(user.id, "update", "stages", null);
  revalidatePath("/app", "layout");
  redirect("/app/stages?ok=1");
}

export default async function Stages({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { t, locale } = await ctx("stages.edit");
  const list = await getStages();
  return (<>
    <AppBar title="Stages" back="/app" locale={locale} />
    <main className="stack">
      {(await searchParams).ok && <div className="okmsg">Stages saved. The house drawing on Home follows these.</div>}
      <form action={save} className="stack">
        {list.map((s) => (
          <div key={s.id} className="card form" style={{ gap: 8 }}>
            <div><label htmlFor={`n${s.id}`}>Stage {s.position}</label><input id={`n${s.id}`} name={`n${s.id}`} defaultValue={s.name} /></div>
            <div className="two"><div><label htmlFor={`s${s.id}`}>Status</label><select id={`s${s.id}`} name={`s${s.id}`} defaultValue={s.status}><option value="todo">{t("Next")}</option><option value="now">{t("Now")}</option><option value="done">{t("Built")}</option></select></div>
              <div><label htmlFor={`p${s.id}`}>% done (if now)</label><input id={`p${s.id}`} name={`p${s.id}`} type="number" min={0} max={99} defaultValue={s.progress} /></div></div>
          </div>))}
        <Submit>{t("Save")}</Submit>
      </form>
    </main>
  </>);
}

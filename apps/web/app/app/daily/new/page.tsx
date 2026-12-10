import { ctx } from "@/lib/ctx";
import { getStages } from "@/lib/queries";
import { today } from "@site/shared";
import { AppBar } from "@/components/appbar";
import { FileInput } from "@/components/file-input";
import { Submit } from "@/components/submit";
import { saveDaily } from "../actions";

export default async function NewDaily() {
  const { t, locale } = await ctx("daily.write");
  const stages = await getStages();
  const now = stages.find((s) => s.status === "now");
  return (<>
    <AppBar title={t("Add today's update")} back="/app/daily" locale={locale} />
    <main>
      <form action={saveDaily} className="form">
        <div className="two">
          <div><label htmlFor="date">{t("Date")}</label><input id="date" name="date" type="date" defaultValue={today()} /></div>
          <div><label htmlFor="progress">Stage done %</label><input id="progress" name="progress" type="number" min={0} max={100} step={5} defaultValue={now?.progress ?? ""} /></div>
        </div>
        <div><label htmlFor="stageId">{t("Stage")}</label><select id="stageId" name="stageId" defaultValue={now?.id ?? ""}><option value="">—</option>{stages.map((s) => <option key={s.id} value={s.id}>{s.position}. {s.name}</option>)}</select></div>
        <div><label htmlFor="done">{t("What was done")}</label><textarea id="done" name="done" rows={3} placeholder="One line per job" /></div>
        <div><label htmlFor="notDone">{t("What was not done")}</label><textarea id="notDone" name="notDone" rows={2} placeholder="And why" /></div>
        <div><label htmlFor="planTomorrow">{t("Plan for tomorrow")}</label><textarea id="planTomorrow" name="planTomorrow" rows={2} /></div>
        <div><label htmlFor="materialsUsed">{t("Materials used")}</label><textarea id="materialsUsed" name="materialsUsed" rows={2} placeholder="e.g. Cement 40 bags, sand 1 load" /></div>
        <div><label>{t("Photos")}</label><FileInput multiple accept="image/*" labels={{ photo: t("Take photo"), file: t("Choose file") }} /></div>
        <Submit>{t("Save")}</Submit>
      </form>
    </main>
  </>);
}

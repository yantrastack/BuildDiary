import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ctx, str, opt } from "@/lib/ctx";
import { requireUser } from "@/lib/auth";
import { saveQuote, SaveError } from "@/lib/save";
import { num } from "@site/shared";
import { isYmd, today, inr } from "@site/shared";
import { house, byCategory } from "@/lib/house";
import { AppBar } from "@/components/appbar";
import { Submit } from "@/components/submit";
import { PrintButton } from "@/components/print-button";
import { houseText } from "@/lib/house/te";

/** Builder answers per estimate line: brand + rate. Saved as a quote whose item codes are the estimate ids, so it compares with our estimate. */
async function save(fd: FormData) {
  "use server";
  const user = await requireUser("review");
  let total = 0;
  const items = house.materials.map((m) => {
    const brand = str(fd, `b.${m.id}`), rate = num(str(fd, `r.${m.id}`));
    if (rate > 0) total += Math.round(rate * m.qty);
    return { code: m.id, category: m.category, item: m.item, target: `${m.spec} (${m.qty.toLocaleString("en-IN")} ${m.unit})`,
      spec: brand || (rate ? "Brand not given" : "Not quoted"), note: rate ? `₹${rate.toLocaleString("en-IN")}/${m.unit}` : null, status: brand || rate ? "inc" : "exc" };
  });
  const builder = str(fd, "builder");
  const entered = Math.round(num(str(fd, "total")));
  try {
    if (!items.some((i) => i.status === "inc")) throw new SaveError("Fill a brand or rate for at least one line.");
    const q = await saveQuote(user, { label: `Rates: ${builder || "builder"}`, contactName: builder || null, date: isYmd(str(fd, "date")) ? str(fd, "date") : today(),
      type: str(fd, "type") === "labour" ? "labour" : "turnkey", total: entered || total, areaSft: house.meta.built_up.total, notes: opt(fd, "notes"), documentId: null, items });
    revalidatePath("/app/quotes");
    redirect(`/app/quotes?saved=${q.id}#rates`);
  } catch (e) {
    if (e instanceof SaveError) redirect(`/app/quotes/request?error=${encodeURIComponent(e.message)}`);
    throw e;
  }
}

export default async function QuoteRequest({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { locale, can } = await ctx("quotes.view");
  const { error } = await searchParams;
  const edit = can("review");
  const { t, both } = houseText(locale);
  const groups = byCategory(house.materials.filter((m) => m.in_total || m.category === "Flooring & tiles"));
  return (<>
    <AppBar title={t("Quote request")} back="/app/quotes" locale={locale}><PrintButton label={t("Print form")} /></AppBar>
    <main>
      <form action={save} className="stack">
        <p className="note" style={{ margin: 0 }}>{t("Take this to a builder or shop. For each line they write the brand and rate. Print it, or fill it here on the phone while you talk. Saving adds it to Quotes next to our estimate.")}</p>
        {error && <div className="err" role="alert">{error}</div>}
        <div className="card form">
          <b style={{ fontSize: 17 }}>{t(house.meta.title)}</b>
          <div className="note" style={{ margin: 0 }}>{t("Stilt + first floor (2BHK + 1BHK)")}, {house.meta.built_up.total} sft {t("built-up")}, {t("plot")} {house.meta.plot.size}, {t("facing")} {t(house.meta.facing.split(" ")[0])}.</div>
          <div className="two"><div><label htmlFor="builder">{t("Builder / shop")}</label><input id="builder" name="builder" required={edit} /></div><div><label htmlFor="phone">{t("Phone")}</label><input id="phone" name="phone" inputMode="tel" /></div></div>
          <div className="two"><div><label htmlFor="date">{t("Date")}</label><input id="date" name="date" type="date" defaultValue={today()} /></div>
            <div><label htmlFor="type">{t("Quote type")}</label><select id="type" name="type"><option value="turnkey">{t("Material + labour")}</option><option value="labour">{t("Material only / rates")}</option></select></div></div>
        </div>
        {groups.map((g) => (
          <section key={g.category} className="stack" style={{ gap: 8 }}>
            <div className="sec-h" style={{ margin: "8px 2px 0" }}><h2>{t(g.category)}</h2></div>
            <div className="list">
              {g.items.map((m) => (
                <div key={m.id} className="row" style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
                  <div className="main" style={{ minWidth: 220 }}>
                    <div className="t">{m.id}. {both(m.item)}</div>
                    <div className="m">{t(m.spec)}. {t("Qty")} {m.qty.toLocaleString("en-IN")} {t(m.unit)}</div>
                    <div className="m" style={{ fontSize: 12.5 }}>{t("e.g.")} {t(m.brands)}</div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 8, flex: "1 1 260px" }}>
                    <div><label htmlFor={`b.${m.id}`} style={{ fontSize: 12.5 }}>{both("Brand")}</label><input id={`b.${m.id}`} name={`b.${m.id}`} /></div>
                    <div><label htmlFor={`r.${m.id}`} style={{ fontSize: 12.5 }}>{t("Rate")} ₹/{t(m.unit)}</label><input id={`r.${m.id}`} name={`r.${m.id}`} inputMode="decimal" /></div>
                  </div>
                </div>))}
            </div>
          </section>))}
        <div className="card form">
          <div><label htmlFor="total">{t("Total quoted (₹, if they give one)")}</label><input id="total" name="total" inputMode="numeric" placeholder={`${t("Left empty: rate × qty is added up. Our estimate")} ${inr(house.totals.material)}`} /></div>
          <div><label htmlFor="notes">{t("Notes (labour rate/sft, payment terms, delivery…)")}</label><textarea id="notes" name="notes" rows={3} /></div>
          {edit ? <Submit pending={t("Saving…")}>{t("Save quote")}</Submit> : <p className="note" style={{ margin: 0 }}>{t("Only family can save quotes. You can still print this form.")}</p>}
        </div>
      </form>
    </main>
  </>);
}

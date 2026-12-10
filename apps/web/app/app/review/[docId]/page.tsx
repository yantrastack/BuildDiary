import { notFound, redirect } from "next/navigation";
import { db, documents, contacts, permits, bills, users, eq, and, sql, asc } from "@site/db";
import type { BillData, PermitData, QuoteData } from "@site/ai";
import { ctx } from "@/lib/ctx";
import { readerFor, folder, canSeeFolder } from "@/lib/folders";
import { getStages } from "@/lib/queries";
import { inr, today, fmtWhen } from "@site/shared";
import { itemsTotal } from "@site/shared";
import { AppBar } from "@/components/appbar";
import { DocPreview } from "@/components/doc-preview";
import { Submit } from "@/components/submit";
import { saveBillAction, savePermitAction, saveQuoteAction, rereadAction, decideAction } from "./actions";

const Low = ({ on }: { on?: boolean }) => (on ? <span className="chip c-wait conf">Check</span> : null);
const parse = <T,>(s: string | null): T | null => { try { return s ? (JSON.parse(s) as T) : null; } catch { return null; } };

export default async function Review({ params, searchParams }: { params: Promise<{ docId: string }>; searchParams: Promise<{ error?: string }> }) {
  const { t, locale, user } = await ctx("review");
  const id = Number((await params).docId);
  const { error } = await searchParams;
  const doc = await db.select().from(documents).where(eq(documents.id, id)).get();
  if (!doc) notFound();
  if (!canSeeFolder(user, doc.folder)) redirect("/app/denied");
  const by = doc.uploadedBy ? (await db.select({ name: users.name }).from(users).where(eq(users.id, doc.uploadedBy)).get())?.name : null;
  const kind = readerFor(doc.folder);
  const hidden = <input type="hidden" name="docId" value={doc.id} />;
  const done = doc.status !== "review";

  return (<>
    <AppBar title={kind ? t("Check and save") : doc.title} back="/app/inbox" locale={locale} />
    <main className="stack">
      <div className="card stack" style={{ gap: 8 }}>
        <div className="m" style={{ color: "var(--muted)", fontSize: 14 }}>{t(folder(doc.folder)?.label ?? doc.folder)}{by ? `, sent by ${by}` : ""}, {fmtWhen(doc.createdAt)}</div>
        <DocPreview doc={doc} />
      </div>
      {done && <div className="okmsg">This upload is already {doc.status === "ok" ? "saved" : "rejected"}.</div>}
      {error && <div className="err" role="alert">{error}</div>}
      {kind && doc.extractError && <div className="check warn"><div><b>AI could not read this</b>{doc.extractError}</div></div>}
      {kind && doc.extracted && <div className="check ok"><div><b>AI read it.</b>Check each field against the photo before saving.</div></div>}

      {kind === "bill" && <BillForm data={parse<BillData>(doc.extracted)} hidden={hidden} t={t} />}
      {kind === "permit" && <PermitForm data={parse<PermitData>(doc.extracted)} hidden={hidden} t={t} />}
      {kind === "quote" && <QuoteForm data={parse<QuoteData>(doc.extracted)} hidden={hidden} />}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {kind && <form action={rereadAction}>{hidden}<Submit className="btn" pending="Reading…">Read again with AI</Submit></form>}
        {!kind && !done && <form action={decideAction}>{hidden}<input type="hidden" name="decision" value="approve" /><Submit className="btn go">Approve</Submit></form>}
        {!done && <form action={decideAction}>{hidden}<input type="hidden" name="decision" value="reject" /><Submit className="btn danger" pending="…">Reject</Submit></form>}
      </div>
    </main>
  </>);
}

async function BillForm({ data, hidden, t }: { data: BillData | null; hidden: React.ReactNode; t: (s: string) => string }) {
  const [dealers, stages] = await Promise.all([db.select({ name: contacts.name }).from(contacts).orderBy(asc(contacts.name)), getStages()]);
  const items = [...(data?.items ?? []), ...Array(3).fill({ name: "", qty: null, unit: null, rate: null, amount: null })];
  const sum = itemsTotal(data?.items ?? []);
  const c = data?.confidence;
  const dup = data?.dealer && data.bill_no ? await db.select({ id: bills.id }).from(bills).innerJoin(contacts, eq(contacts.id, bills.contactId))
    .where(and(sql`lower(${contacts.name}) = ${data.dealer.toLowerCase()}`, eq(bills.billNo, data.bill_no))).get() : null;
  const now = stages.find((s) => s.status === "now");
  return (
    <form action={saveBillAction} className="form">
      {hidden}
      {dup && <div className="check warn"><div><b>This bill may already be saved</b>Same dealer and bill number. Saving will be blocked.</div></div>}
      {data?.total != null && sum > 0 && Math.abs(sum - data.total) > 1 && <div className="check warn"><div><b>Items add up to {inr(sum)}, bill total says {inr(data.total)}</b>GST, transport or a misread line can explain it. Check the photo.</div></div>}
      <div className="fld"><label htmlFor="dealer">{t("Dealer")}</label><Low on={c?.dealer === "low"} /><input id="dealer" name="dealer" list="dealers" defaultValue={data?.dealer ?? ""} required /></div>
      <datalist id="dealers">{dealers.map((d) => <option key={d.name} value={d.name} />)}</datalist>
      <div className="two">
        <div className="fld"><label htmlFor="billNo">{t("Bill no.")}</label><Low on={c?.bill_no === "low"} /><input id="billNo" name="billNo" defaultValue={data?.bill_no ?? ""} required /></div>
        <div className="fld"><label htmlFor="date">{t("Date")}</label><Low on={c?.date === "low"} /><input id="date" name="date" type="date" defaultValue={data?.date ?? today()} required /></div>
      </div>
      <input type="hidden" name="gstin" defaultValue={data?.gstin ?? ""} />
      <div>
        <label>{t("Items")}</label>
        <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Item</th><th className="n">Qty</th><th>Unit</th><th className="n">Rate</th><th className="n">Amount</th></tr></thead><tbody>
          {items.map((it, i) => (
            <tr key={i}>
              <td><input name={`items.${i}.name`} defaultValue={it.name} aria-label="Item" /></td>
              <td><input name={`items.${i}.qty`} defaultValue={it.qty ?? ""} inputMode="decimal" aria-label="Quantity" style={{ width: 80 }} /></td>
              <td><input name={`items.${i}.unit`} defaultValue={it.unit ?? ""} aria-label="Unit" style={{ width: 80 }} /></td>
              <td><input name={`items.${i}.rate`} defaultValue={it.rate ?? ""} inputMode="decimal" aria-label="Rate" style={{ width: 90 }} /></td>
              <td><input name={`items.${i}.amount`} defaultValue={it.amount ?? ""} inputMode="numeric" aria-label="Amount" style={{ width: 110 }} /></td>
            </tr>))}
        </tbody></table></div>
        <p className="note">Leave amount empty to use qty × rate. Empty rows are ignored.</p>
      </div>
      <div className="two">
        <div className="fld"><label htmlFor="total">{t("Total")} (₹)</label><Low on={c?.total === "low"} /><input id="total" name="total" inputMode="numeric" defaultValue={data?.total ?? ""} required /></div>
        <div><label htmlFor="gst">GST (₹)</label><input id="gst" name="gst" inputMode="numeric" defaultValue={data?.gst_amount ?? ""} /></div>
      </div>
      <div className="two">
        <div><label htmlFor="paidNow">{t("Amount paid")} (₹)</label><input id="paidNow" name="paidNow" inputMode="numeric" defaultValue="0" /></div>
        <div><label htmlFor="mode">Paid by</label><select id="mode" name="mode" defaultValue="UPI"><option>UPI</option><option>Cash</option><option>Bank</option><option>Cheque</option></select></div>
      </div>
      <div className="two">
        <div><label htmlFor="source">Money from</label><select id="source" name="source" defaultValue="own"><option value="own">Own savings</option><option value="loan">Home loan</option><option value="family">Family</option></select></div>
        <div><label htmlFor="dueOn">{t("Due date")}</label><input id="dueOn" name="dueOn" type="date" /></div>
      </div>
      <div><label htmlFor="stageId">{t("Stage")}</label><select id="stageId" name="stageId" defaultValue={now?.id ?? ""}><option value="">—</option>{stages.map((s) => <option key={s.id} value={s.id}>{s.position}. {s.name}</option>)}</select></div>
      {data?.notes && <p className="note">AI note: {data.notes}</p>}
      <Submit>{t("Save bill")}</Submit>
    </form>
  );
}

async function PermitForm({ data, hidden, t }: { data: PermitData | null; hidden: React.ReactNode; t: (s: string) => string }) {
  const list = await db.select().from(permits).orderBy(asc(permits.id));
  const words = (data?.name ?? "").toLowerCase().split(/\W+/).filter((w) => w.length > 3);
  const match = list.find((p) => words.some((w) => p.name.toLowerCase().includes(w)));
  return (
    <form action={savePermitAction} className="form">
      {hidden}
      <div><label htmlFor="permitId">Which permission is this?</label>
        <select id="permitId" name="permitId" defaultValue={match?.id ?? ""}><option value="">A new one</option>{list.map((p) => <option key={p.id} value={p.id}>{p.name} ({t(p.status)})</option>)}</select></div>
      <div><label htmlFor="name">Name</label><input id="name" name="name" defaultValue={data?.name ?? match?.name ?? ""} required /></div>
      <div className="two">
        <div><label htmlFor="authority">Issued by</label><input id="authority" name="authority" defaultValue={data?.authority ?? match?.authority ?? ""} /></div>
        <div><label htmlFor="refNo">Ref / permit no.</label><input id="refNo" name="refNo" defaultValue={data?.ref_no ?? ""} /></div>
      </div>
      <div className="two">
        <div><label htmlFor="status">Status</label><select id="status" name="status" defaultValue={data?.status ?? "Applied"}>{["Not started", "Applied", "Approved", "Rejected"].map((s) => <option key={s} value={s}>{t(s)}</option>)}</select></div>
        <div><label htmlFor="fee">Fee paid (₹)</label><input id="fee" name="fee" inputMode="numeric" defaultValue={data?.fee ?? ""} /></div>
      </div>
      <div className="two">
        <div><label htmlFor="appliedOn">Applied on</label><input id="appliedOn" name="appliedOn" type="date" defaultValue={data?.applied_on ?? ""} /></div>
        <div><label htmlFor="approvedOn">Approved on</label><input id="approvedOn" name="approvedOn" type="date" defaultValue={data?.approved_on ?? ""} /></div>
      </div>
      <div><label htmlFor="expiresOn">Valid until</label><input id="expiresOn" name="expiresOn" type="date" defaultValue={data?.expires_on ?? ""} /></div>
      <div><label htmlFor="notes">Conditions / notes</label><textarea id="notes" name="notes" rows={2} defaultValue={data?.notes ?? ""} /></div>
      <Submit>{t("Save permission")}</Submit>
    </form>
  );
}

function QuoteForm({ data, hidden }: { data: QuoteData | null; hidden: React.ReactNode }) {
  const items = [...(data?.items ?? []), ...Array(4).fill({ code: null, category: "", item: "", spec: "", status: "inc", unclear: false })];
  return (
    <form action={saveQuoteAction} className="form">
      {hidden}
      <div className="two">
        <div><label htmlFor="label">Quote name</label><input id="label" name="label" defaultValue={data?.builder ? `Quote: ${data.builder}` : ""} required /></div>
        <div><label htmlFor="contactName">Builder / mastri</label><input id="contactName" name="contactName" defaultValue={data?.builder ?? ""} /></div>
      </div>
      <div className="two">
        <div><label htmlFor="date">Date</label><input id="date" name="date" type="date" defaultValue={data?.date ?? ""} /></div>
        <div><label htmlFor="type">Type</label><select id="type" name="type" defaultValue={data?.type ?? "turnkey"}><option value="turnkey">Material + labour</option><option value="labour">Labour only</option></select></div>
      </div>
      <div className="two">
        <div><label htmlFor="total">Total (₹)</label><input id="total" name="total" inputMode="numeric" defaultValue={data?.total ?? ""} /></div>
        <div><label htmlFor="areaSft">Built-up area (sft)</label><input id="areaSft" name="areaSft" inputMode="numeric" defaultValue={data?.area_sft ?? ""} /></div>
      </div>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Item</th><th>Spec / brand</th><th>Code</th><th>Category</th><th>Included?</th></tr></thead><tbody>
        {items.map((it, i) => (
          <tr key={i} className={it.unclear ? "diff" : undefined}>
            <td><input name={`items.${i}.item`} defaultValue={it.item} aria-label="Item" /></td>
            <td><input name={`items.${i}.spec`} defaultValue={it.spec} aria-label="Spec" /></td>
            <td><input name={`items.${i}.code`} defaultValue={it.code ?? ""} aria-label="Code" style={{ width: 70 }} /></td>
            <td><input name={`items.${i}.category`} defaultValue={it.category} aria-label="Category" style={{ width: 120 }} /></td>
            <td><select name={`items.${i}.status`} defaultValue={it.status} aria-label="Included"><option value="inc">Yes</option><option value="part">Partly</option><option value="exc">No</option></select></td>
          </tr>))}
      </tbody></table></div>
      <p className="note">Yellow rows were hard to read. Codes match the Quote A / B checklist so quotes can be compared line by line.</p>
      <div><label htmlFor="notes">Notes</label><textarea id="notes" name="notes" rows={2} defaultValue={data?.notes ?? ""} /></div>
      <Submit>Save quote</Submit>
    </form>
  );
}

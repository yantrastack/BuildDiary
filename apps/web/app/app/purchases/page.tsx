import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, purchases, users, eq, desc } from "@site/db";
import { ctx, str, opt } from "@/lib/ctx";
import { requireUser } from "@/lib/auth";
import { can as canDo } from "@/lib/permissions";
import { num } from "@/lib/form";
import { isYmd, fmtDate, inr } from "@/lib/format";
import { audit } from "@/lib/audit";
import { AppBar } from "@/components/appbar";
import { Icon } from "@/components/icons";
import { Submit } from "@/components/submit";

const FLOW = ["requested", "approved", "ordered", "delivered"] as const;
const LABEL = { requested: "Requested", approved: "Approved", ordered: "Ordered", delivered: "Delivered", cancelled: "Cancelled" } as Record<string, string>;
const CLS = { requested: "c-wait", approved: "c-blue", ordered: "c-blue", delivered: "c-ok", cancelled: "c-mute" } as Record<string, string>;

async function request(fd: FormData) {
  "use server";
  const user = await requireUser("purchases.request");
  const item = str(fd, "item"), qty = num(str(fd, "qty"));
  if (!item || qty <= 0) redirect("/app/purchases?error=" + encodeURIComponent("Add the item and how much."));
  const [p] = await db.insert(purchases).values({ item, qty, unit: str(fd, "unit") || "nos", neededBy: isYmd(str(fd, "neededBy")) ? str(fd, "neededBy") : null, note: opt(fd, "note"), requestedBy: user.id,
    status: canDo(user, "purchases.approve") ? "approved" : "requested", approvedBy: canDo(user, "purchases.approve") ? user.id : null }).returning();
  await audit(user.id, "create", "purchase", p.id);
  revalidatePath("/app", "layout");
  redirect("/app/purchases");
}

async function advance(fd: FormData) {
  "use server";
  const user = await requireUser("purchases.view");
  const id = Number(fd.get("id")), to = str(fd, "to");
  const p = await db.select().from(purchases).where(eq(purchases.id, id)).get();
  if (!p) redirect("/app/purchases");
  const need = to === "delivered" ? "purchases.receive" : "purchases.approve";
  if (!canDo(user, need)) redirect("/app/denied");
  const set: Partial<typeof purchases.$inferInsert> = { status: to };
  if (to === "approved") set.approvedBy = user.id;
  if (to === "ordered") { set.dealer = opt(fd, "dealer"); set.rate = num(str(fd, "rate")) || null; }
  if (to === "delivered") set.receivedQty = num(str(fd, "receivedQty")) || p.qty;
  await db.update(purchases).set(set).where(eq(purchases.id, id));
  await audit(user.id, to, "purchase", id, set);
  revalidatePath("/app", "layout");
  redirect("/app/purchases");
}

export default async function Purchases({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { t, can, locale } = await ctx("purchases.view");
  const { error } = await searchParams;
  const list = await db.select({ p: purchases, by: users.name }).from(purchases).leftJoin(users, eq(users.id, purchases.requestedBy)).orderBy(desc(purchases.id)).limit(100);
  const live = list.filter((r) => r.p.status !== "delivered" && r.p.status !== "cancelled");
  const done = list.filter((r) => !live.includes(r));
  const Card = ({ p, by }: (typeof list)[number]) => {
    const short = p.status === "delivered" && p.receivedQty != null && p.receivedQty < p.qty;
    const next = FLOW[FLOW.indexOf(p.status as never) + 1];
    return (
      <div className="card stack" style={{ gap: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><b>{p.item}, {p.qty} {p.unit}</b><span className={`chip ${CLS[p.status]}`}>{LABEL[p.status]}</span></div>
        <div className="note" style={{ margin: 0 }}>{[by && `Asked by ${by}`, p.neededBy && `needed by ${fmtDate(p.neededBy, true)}`, p.dealer, can("money") && p.rate ? `${inr(p.rate)}/${p.unit}` : null].filter(Boolean).join(", ")}</div>
        {p.note && <div className="note" style={{ margin: 0 }}>{p.note}</div>}
        {short && <div className="check warn"><div><b>Short delivery: {p.receivedQty} of {p.qty} {p.unit}</b>Check the bill says {p.receivedQty}, or ask the dealer for a credit note.</div></div>}
        {next === "approved" && can("purchases.approve") && <form action={advance} style={{ display: "flex", gap: 8 }}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value="approved" /><Submit className="btn sm go" pending="…">Approve</Submit></form>}
        {next === "ordered" && can("purchases.approve") && <form action={advance} className="form"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value="ordered" />
          <div className="two"><div><label htmlFor={`d${p.id}`}>Dealer</label><input id={`d${p.id}`} name="dealer" /></div>{can("money") && <div><label htmlFor={`r${p.id}`}>Rate per {p.unit} (₹)</label><input id={`r${p.id}`} name="rate" inputMode="decimal" /></div>}</div>
          <Submit className="btn sm blue" pending="…">Mark ordered</Submit></form>}
        {(next === "delivered" || next === "ordered") && can("purchases.receive") && <form action={advance} className="form"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value="delivered" />
          <div><label htmlFor={`q${p.id}`}>How much arrived? ({p.unit})</label><input id={`q${p.id}`} name="receivedQty" inputMode="decimal" defaultValue={p.qty} /></div>
          <Submit className="btn sm go" pending="…">Delivered</Submit></form>}
        {live.some((r) => r.p.id === p.id) && can("purchases.approve") && <form action={advance}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="to" value="cancelled" /><Submit className="btn sm danger" pending="…">Cancel</Submit></form>}
      </div>);
  };
  return (<>
    <AppBar title={t("Purchases")} locale={locale} />
    <main className="stack">
      {can("purchases.request") && <details className="card" id="new" open={!!error}><summary>{t("Request material")}</summary>
        <form action={request} className="form">
          {error && <div className="err">{error}</div>}
          <div><label htmlFor="item">What</label><input id="item" name="item" required list="materials" placeholder="Cement OPC 53, TMT 10mm…" /></div>
          <datalist id="materials">{["Cement OPC 53", "Cement PPC", "TMT 8mm", "TMT 10mm", "TMT 12mm", "TMT 16mm", "River sand", "M-sand", "20mm jelly", "40mm jelly", "Red bricks", "Fly ash bricks", "Binding wire"].map((m) => <option key={m} value={m} />)}</datalist>
          <div className="two"><div><label htmlFor="qty">How much</label><input id="qty" name="qty" inputMode="decimal" required /></div>
            <div><label htmlFor="unit">Unit</label><select id="unit" name="unit">{["bags", "kg", "tons", "loads", "nos", "sqft", "rft", "ltr"].map((u) => <option key={u}>{u}</option>)}</select></div></div>
          <div><label htmlFor="neededBy">Needed by</label><input id="neededBy" name="neededBy" type="date" /></div>
          <div><label htmlFor="note">Note</label><input id="note" name="note" /></div>
          <Submit>{can("purchases.approve") ? "Add (approved)" : t("Send for review")}</Submit>
        </form></details>}
      <div className="sec-h"><h2>In progress ({live.length})</h2></div>
      {live.map((r) => <Card key={r.p.id} {...r} />)}
      {!live.length && <div className="list"><div className="empty"><Icon name="cart" /> Nothing on order.</div></div>}
      {done.length > 0 && <><div className="sec-h" style={{ marginTop: 12 }}><h2>Done</h2></div>{done.slice(0, 20).map((r) => <Card key={r.p.id} {...r} />)}</>}
    </main>
  </>);
}

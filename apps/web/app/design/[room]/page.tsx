import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getUser } from "@/lib/auth";
import { ROOMS, room as findRoom, roomItems, area, size, L } from "@/lib/design/layout";
import { currentSpecs, history, assets, assetUrl, messages, specOf } from "@/lib/design/store";
import { ThemeToggle } from "@/components/theme-toggle";
import { Studio, type AssetView } from "../studio";
import { NameField } from "../name";
import { DesignChat } from "../chat";

type Props = { params: Promise<{ room: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `${findRoom((await params).room)?.name ?? "Room"} · Design studio` };
}

const PT = L.pointTypes as Record<string, string[]>;

export default async function RoomPage({ params }: Props) {
  const r = findRoom((await params).room);
  if (!r) notFound();
  const [user, cur, versions, lib, chat] = await Promise.all([getUser(), currentSpecs(), history(r.id), assets(), messages(r.id)]);
  const items = roomItems(r), sz = size(r);
  const i = ROOMS.indexOf(r), prev = ROOMS[i - 1], next = ROOMS[i + 1];
  const specs = Object.fromEntries(Object.entries(cur).map(([k, v]) => [k, v.spec]));
  const assetViews: AssetView[] = lib.map((a) => ({ id: a.id, kind: a.kind, name: a.name, color: a.color, url: assetUrl(a.fileKey), data: a.data ? JSON.parse(a.data) : null }));

  // "Is it needed in other rooms too?" — the same point or fitting elsewhere, so it can be bought together.
  const pointTypes = [...new Set(items.points.map((p) => p.t))];
  const alsoIn = (t: string) => ROOMS.filter((o) => o.id !== r.id && L.points.some((p) => p.room === o.id && p.t === t)).map((o) => o.name);
  const fixTypes = [...new Set(items.fixtures.map((f) => f.type))];
  const fixAlso = (t: string) => ROOMS.filter((o) => o.id !== r.id && roomItems(o).fixtures.some((f) => f.type === t)).map((o) => o.name);

  return (
    <>
      <header className="dz-head">
        <div>
          <Link href="/design" className="note">← All rooms</Link>
          <h1>{r.name} <small className="chip c-mute">{r.unit === "1BHK" ? "1BHK (rent)" : r.unit === "2BHK" ? "Our 2BHK" : "Common"}</small></h1>
          <p className="note">{sz.ns}′ north–south × {sz.ew}′ east–west · {area(r)} sft{r.dims ? ` · drawing: ${r.dims}` : ""}{r.te ? ` · ${r.te}` : ""}</p>
        </div>
        <div className="dz-acts"><NameField signedIn={user?.name ?? null} />{prev && <Link className="pill" href={`/design/${prev.id}`}>← {prev.name}</Link>}{next && <Link className="pill" href={`/design/${next.id}`}>{next.name} →</Link>}<ThemeToggle /></div>
      </header>

      <Studio roomId={r.id} current={{ spec: cur[r.id].spec, version: cur[r.id].version }} all={specs} assets={assetViews}
        versions={versions.map((v) => ({ id: v.id, version: v.version, status: v.status, note: v.note, author: v.author, at: v.createdAt.toISOString(), spec: specOf(v) }))} />

      <div className="dz-cols">
        <section className="card stack">
          <h2>What this room has</h2>
          {items.openings.length > 0 && <div><b>Doors &amp; windows</b><ul className="dz-list">{items.openings.map((o, k) => <li key={k}>{o.id} · {o.name}, {o.w}′ × {o.h}′{o.sill ? ` at ${o.sill}′ sill` : ""} — {o.spec}</li>)}</ul></div>}
          {items.furniture.length > 0 && <div><b>Furniture</b><ul className="dz-list">{items.furniture.map((f, k) => <li key={k}><i className="dot" style={{ background: f.color }} />{f.label} <small>({Math.round((f.x1 - f.x0) * 10) / 10}′ × {Math.round((f.y1 - f.y0) * 10) / 10}′)</small></li>)}</ul></div>}
          {items.fixtures.length > 0 && <div><b>Fittings</b><ul className="dz-list">{items.fixtures.map((f, k) => <li key={k}>{f.label}</li>)}</ul></div>}
          {items.points.length > 0 && <div><b>Electrical points ({items.points.length})</b><ul className="dz-list">{items.points.map((p, k) => <li key={k}>{p.label} <small>{Math.round((p.z - L.levels[r.lv as keyof typeof L.levels]) * 10) / 10}′ high</small></li>)}</ul></div>}
          {items.pipes.length > 0 && <div><b>Pipes</b><ul className="dz-list">{items.pipes.map((p, k) => <li key={k}>{p.label}</li>)}</ul></div>}
          {!items.openings.length && !items.furniture.length && !items.points.length && <p className="note">Nothing drawn for this space yet.</p>}
        </section>
        <section className="card stack">
          <h2>Also needed in other rooms</h2>
          {pointTypes.length + fixTypes.length === 0 ? <p className="note">Nothing shared.</p> : <ul className="dz-list">
            {fixTypes.map((t) => <li key={t}><b>{items.fixtures.find((f) => f.type === t)!.label.split(" (")[0]}</b>: {fixAlso(t).join(", ") || "only here"}</li>)}
            {pointTypes.map((t) => <li key={t}><b>{PT[t]?.[0] ?? t}</b>: {alsoIn(t).join(", ") || "only here"}</li>)}
          </ul>}
          <p className="note">Buy matching fittings together: same brand and finish across rooms looks better and costs less.</p>
        </section>
      </div>

      <section className="card stack">
        <h2>Ask about {r.name}</h2>
        <DesignChat thread={r.id} roomName={r.name} initial={chat}
          suggestions={[`Is ${r.name} big enough? Any size improvement?`, "Which tile and colour suit this room?", "Will the furniture fit well?"]} />
      </section>
    </>
  );
}

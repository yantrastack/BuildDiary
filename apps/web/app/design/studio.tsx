"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RoomView } from "./room-view";
import { saveDesign, restoreVersion, applyToRooms } from "./actions";
import { useName } from "./name";
import { L, ROOMS, room as findRoom, roomScene, roomNeeds, area } from "@/lib/design/layout";
import { TILE_SIZES, FINISHES, PATTERNS, SIDES, PALETTES, describe, shade, type Spec, type Side } from "@/lib/design/spec";
import { checkRoom } from "@/lib/design/checks";

export type AssetView = { id: number; kind: string; name: string; color: string | null; url: string | null; data: { colors?: string[]; size?: string; notes?: string } | null };
export type VersionView = { id: number; version: number; status: string; note: string | null; author: string; at: string; spec: Spec };

const guessPattern = (n: string): Spec["floor"]["pattern"] => (/marble|botticino|statuario|makrana|katni/i.test(n) ? "marble" : /wood|plank|oak|walnut/i.test(n) ? "wood" : /granite|stone|slate|kota/i.test(n) ? "stone" : /terrazzo/i.test(n) ? "terrazzo" : "plain");
const when = (s: string) => new Date(s).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** The room editor: 3D view, finishes, live checks and buy list, history with preview/restore, and copy-to-other-rooms. */
export function Studio({ roomId, current, versions, assets, all }: { roomId: string; current: { spec: Spec; version: number }; versions: VersionView[]; assets: AssetView[]; all: Record<string, Spec> }) {
  const r = findRoom(roomId)!;
  const scene = useMemo(() => roomScene(r), [r]);
  const urls = useMemo(() => Object.fromEntries(assets.filter((a) => a.url).map((a) => [a.id, a.url!])), [assets]);
  const [draft, setDraft] = useState(current.spec);
  const [viewing, setViewing] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [wanted, setWanted] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const [name] = useName();
  const router = useRouter();

  useEffect(() => { setDraft(current.spec); setViewing(null); }, [current.version, current.spec]);
  // A proposal from the chat: show it here (it may arrive a moment before the refreshed history does).
  useEffect(() => { const on = (e: Event) => setWanted((e as CustomEvent<number>).detail); window.addEventListener("design:preview", on); return () => window.removeEventListener("design:preview", on); }, []);
  useEffect(() => {
    const v = wanted && versions.find((x) => x.id === wanted);
    if (v) { setDraft(v.spec); setViewing(`${v.status === "proposal" ? "AI proposal" : "version"} v${v.version}`); setWanted(null); document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" }); }
  }, [wanted, versions]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(current.spec);
  const set = (f: (s: Spec) => Spec) => { setDraft((s) => f(structuredClone(s))); setMsg(null); };
  const checks = checkRoom(r, draft, { ...all, [roomId]: draft });
  const needs = roomNeeds(r, draft);
  const tiles = assets.filter((a) => a.kind === "tile" || a.kind === "marble");
  const paints = assets.filter((a) => a.kind === "paint" && a.color);
  const palettes = [...PALETTES.map((p) => ({ name: p.name, colors: [p.walls[1], p.feature[1], p.floor[1]], p })),
    ...assets.filter((a) => a.kind === "palette" && a.data?.colors).map((a) => ({ name: a.name, colors: a.data!.colors!, p: null }))];
  const materials = [
    ...Object.entries(L.floors).flatMap(([scheme, m]) => Object.entries(m as Record<string, string[]>).map(([kind, [n, c]]) => ({ key: `${scheme}:${kind}`, name: n, color: c, assetId: null as number | null }))),
    ...tiles.map((a) => ({ key: `a:${a.id}`, name: a.name, color: a.color ?? "#CCCCCC", assetId: a.id })),
  ].filter((m, i, list) => list.findIndex((x) => x.name === m.name) === i);

  const save = () => start(async () => {
    const res = await saveDesign(roomId, draft, note || (viewing ? `From ${viewing}` : ""), name);
    setMsg(res.error ? { error: res.error } : { ok: `Saved as v${res.version}. The old version stays in history.` });
    if (!res.error) { setNote(""); router.refresh(); }
  });
  const restore = (v: VersionView) => start(async () => {
    const res = await restoreVersion(v.id, name);
    setMsg(res.error ? { error: res.error } : { ok: `${v.status === "proposal" ? "Applied" : "Restored"} as v${res.version}.` });
    router.refresh();
  });
  const [targets, setTargets] = useState<string[]>([]);
  const [part, setPart] = useState<"floor" | "walls" | "both">("floor");
  const copy = () => start(async () => {
    const res = await applyToRooms(roomId, part, targets, name);
    setMsg(res.error ? { error: res.error } : { ok: `Copied to ${res.done} room(s). Each got a new version.` });
    if (!res.error) { setTargets([]); router.refresh(); }
  });

  const f = draft.floor;
  return (
    <div className="stack" id="studio">
      <div className="dz-cols">
        <div className="stack" style={{ gap: 8 }}>
          <RoomView scene={scene} spec={draft} assets={urls} />
          <div className="dz-legend">
            <span><i style={{ background: f.color }} />Floor: {f.name}</span>
            <span><i style={{ background: draft.walls.color }} />Walls: {draft.walls.name}</span>
            {draft.feature && <span><i style={{ background: draft.feature.color }} />Feature ({draft.feature.side}): {draft.feature.name}</span>}
            {draft.dado && <span><i style={{ background: draft.dado.color }} />Wall tiles to {draft.dado.height}′</span>}
          </div>
          {viewing && <div className="okmsg">Previewing {viewing}. Save to use it, or <button type="button" className="linkbtn" onClick={() => { setDraft(current.spec); setViewing(null); }}>go back to v{current.version}</button>.</div>}
        </div>

        <div className="card stack dz-editor">
          <div className="sec-h"><h2>Finishes</h2><span className={`chip ${dirty ? "c-wait" : "c-mute"}`}>{dirty ? "Not saved" : `v${current.version}`}</span></div>

          <fieldset><legend>Colour themes</legend>
            <div className="dz-pals">{palettes.map((p) => (
              <button key={p.name} type="button" title={p.name} onClick={() => set((s) => {
                if (p.p) { s.walls = { name: p.p.walls[0], color: p.p.walls[1] }; if (s.feature) s.feature = { ...s.feature, name: p.p.feature[0], color: p.p.feature[1] }; if (!["bath", "utility", "kitchen"].includes(r.kind)) s.floor = { ...s.floor, name: p.p.floor[0], color: p.p.floor[1], grout: shade(p.p.floor[1], -0.18), assetId: null, pattern: guessPattern(p.p.floor[0]) }; }
                else { s.walls = { name: p.name, color: p.colors[0] }; if (s.feature) s.feature = { ...s.feature, name: p.name, color: p.colors[1] }; }
                return s;
              })}>{p.colors.map((c) => <i key={c} style={{ background: c }} />)}<span>{p.name}</span></button>
            ))}</div>
          </fieldset>

          <fieldset><legend>Floor</legend>
            <label>Material<select value="" onChange={(e) => { const m = materials.find((x) => x.key === e.target.value); if (m) set((s) => { s.floor = { ...s.floor, name: m.name, color: m.color, grout: shade(m.color, -0.18), assetId: m.assetId, pattern: guessPattern(m.name) }; return s; }); }}>
              <option value="">{f.name} — pick another…</option>
              {materials.map((m) => <option key={m.key} value={m.key}>{m.assetId ? "📷 " : ""}{m.name}</option>)}
            </select></label>
            <div className="dz-row">
              <label>Colour<input type="color" value={f.color} onChange={(e) => set((s) => { s.floor.color = e.target.value.toUpperCase(); s.floor.assetId = null; return s; })} /></label>
              <label>Grout<input type="color" value={f.grout} onChange={(e) => set((s) => { s.floor.grout = e.target.value.toUpperCase(); return s; })} /></label>
              <label>Size (mm)<select value={f.size} onChange={(e) => set((s) => { s.floor.size = e.target.value as Spec["floor"]["size"]; return s; })}>{Object.keys(TILE_SIZES).map((k) => <option key={k}>{k}</option>)}</select></label>
            </div>
            <div className="dz-row">
              <label>Finish<select value={f.finish} onChange={(e) => set((s) => { s.floor.finish = e.target.value as Spec["floor"]["finish"]; return s; })}>{FINISHES.map((k) => <option key={k}>{k}</option>)}</select></label>
              <label>Look<select value={f.pattern} onChange={(e) => set((s) => { s.floor.pattern = e.target.value as Spec["floor"]["pattern"]; return s; })}>{PATTERNS.map((k) => <option key={k}>{k}</option>)}</select></label>
            </div>
          </fieldset>

          <fieldset><legend>Walls</legend>
            <div className="dz-row">
              <label>Paint<input type="color" value={draft.walls.color} onChange={(e) => set((s) => { s.walls = { name: "Custom", color: e.target.value.toUpperCase() }; return s; })} /></label>
              <label>Name<input value={draft.walls.name} maxLength={60} onChange={(e) => set((s) => { s.walls.name = e.target.value; return s; })} /></label>
            </div>
            {paints.length > 0 && <div className="dz-chips">{paints.map((p) => <button key={p.id} type="button" onClick={() => set((s) => { s.walls = { name: p.name, color: p.color! }; return s; })}><i style={{ background: p.color! }} />{p.name}</button>)}</div>}
            <div className="dz-row">
              <label>Feature wall<select value={draft.feature?.side ?? ""} onChange={(e) => set((s) => { s.feature = e.target.value ? { side: e.target.value as Side, name: s.feature?.name ?? "Feature wall", color: s.feature?.color ?? shade(s.walls.color, -0.3), assetId: s.feature?.assetId ?? null } : null; return s; })}>
                <option value="">None</option>{SIDES.map((k) => <option key={k} value={k}>{{ N: "North", S: "South", E: "East", W: "West (road side)" }[k]}{scene.walls.some((w) => w.side === k) ? "" : " (no wall)"}</option>)}
              </select></label>
              {draft.feature && <label>Colour<input type="color" value={draft.feature.color} onChange={(e) => set((s) => { s.feature!.color = e.target.value.toUpperCase(); s.feature!.assetId = null; return s; })} /></label>}
              {draft.feature && <label>Photo<select value={draft.feature.assetId ?? ""} onChange={(e) => set((s) => { s.feature!.assetId = e.target.value ? Number(e.target.value) : null; return s; })}><option value="">Paint only</option>{assets.filter((a) => a.url).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
            </div>
            <div className="dz-row">
              <label>Wall tiles<select value={draft.dado ? "on" : ""} onChange={(e) => set((s) => { s.dado = e.target.value ? { name: "Wall tiles", color: "#EFE9DD", height: r.kind === "bath" ? 7 : 2, size: "300x600", assetId: null } : null; return s; })}><option value="">None</option><option value="on">Yes</option></select></label>
              {draft.dado && <label>Height (ft)<input type="number" min={0.5} max={9.5} step={0.25} value={draft.dado.height} onChange={(e) => set((s) => { s.dado!.height = Math.min(9.5, Math.max(0.5, Number(e.target.value) || 7)); return s; })} /></label>}
              {draft.dado && <label>Colour<input type="color" value={draft.dado.color} onChange={(e) => set((s) => { s.dado!.color = e.target.value.toUpperCase(); s.dado!.assetId = null; return s; })} /></label>}
              {draft.dado && tiles.length > 0 && <label>Photo<select value={draft.dado.assetId ?? ""} onChange={(e) => set((s) => { s.dado!.assetId = e.target.value ? Number(e.target.value) : null; return s; })}><option value="">Colour only</option>{tiles.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
            </div>
            <label>Ceiling<input type="color" value={draft.ceiling.color} onChange={(e) => set((s) => { s.ceiling = { name: "Custom", color: e.target.value.toUpperCase() }; return s; })} /></label>
          </fieldset>

          <label>Note for history (optional)<input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Amma liked the sage green" /></label>
          <div className="dz-row">
            <button type="button" className="btn blue" disabled={pending || !dirty} onClick={save}>Save as v{versions.length ? Math.max(...versions.map((v) => v.version)) + 1 : 1}</button>
            <button type="button" className="btn" disabled={pending || !dirty} onClick={() => { setDraft(current.spec); setViewing(null); }}>Undo changes</button>
          </div>
          {msg?.ok && <div className="okmsg">{msg.ok}</div>}
          {msg?.error && <div className="err">{msg.error}</div>}
        </div>
      </div>

      <div className="dz-cols">
        <section className="card stack">
          <h2>Checks {dirty && <span className="chip c-wait">for your changes</span>}</h2>
          {checks.length ? <ul className="dz-list">{checks.map((c, i) => <li key={i} className={c.level}>{c.level === "warn" ? "⚠" : "💡"} {c.text}</li>)}</ul> : <p className="note">No problems found by the rule checks. Ask the AI for a full review.</p>}
        </section>
        <section className="card stack">
          <h2>To buy for this room</h2>
          <ul className="dz-list">
            <li>Floor: <b>{needs.buySft} sft</b> of {f.name} ({area(r)} sft + 10% cutting){needs.tiles ? ` ≈ ${needs.tiles} tiles of ${f.size}` : ""}</li>
            {needs.paintSft > 0 && <li>Paint: <b>{needs.paintSft} sft</b> of wall, about <b>{needs.paintLitres} L</b> for 2 coats ({draft.walls.name})</li>}
            {needs.dadoSft > 0 && <li>Wall tiles: <b>{Math.ceil(needs.dadoSft * 1.1)} sft</b> to {draft.dado!.height}′ high</li>}
            {needs.skirtingFt > 0 && <li>Skirting: <b>{needs.skirtingFt} ft</b></li>}
            <li>Electrical: {needs.points.length ? needs.points.map((p) => `${p.n}× ${p.label}`).join(", ") : "none drawn"}</li>
          </ul>
          <p className="note">Room {needs.perimeter}′ of wall, {needs.height}′ high. Quantities are estimates; check with the tile dealer.</p>
        </section>
      </div>

      <section className="card stack" id="history">
        <h2>History <span className="chip c-mute">{versions.length} version{versions.length === 1 ? "" : "s"}, nothing is ever deleted</span></h2>
        <ol className="dz-hist">
          {versions.map((v) => (
            <li key={v.id} className={v.status === "proposal" ? "prop" : v.version === current.version ? "cur" : ""}>
              <div><b>v{v.version}</b> {v.status === "proposal" ? <span className="chip c-wait">AI proposal</span> : v.version === current.version ? <span className="chip c-ok">in use</span> : null} <small>{v.author} · {when(v.at)}</small></div>
              {v.note && <div>{v.note}</div>}
              <div className="dz-sw">{[v.spec.floor.color, v.spec.walls.color, v.spec.feature?.color].filter(Boolean).map((c, i) => <i key={i} style={{ background: c! }} />)}<small>{describe(v.spec)}</small></div>
              <div className="dz-row">
                <button type="button" className="pill" onClick={() => { setDraft(v.spec); setViewing(`${v.status === "proposal" ? "AI proposal" : "version"} v${v.version}`); document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" }); }}>Preview</button>
                {v.version !== current.version && <button type="button" className="pill" disabled={pending} onClick={() => restore(v)}>{v.status === "proposal" ? "Apply" : "Restore"}</button>}
              </div>
            </li>
          ))}
          <li><div><b>v0</b> <small>the architect&apos;s plan</small></div></li>
        </ol>
      </section>

      <section className="card stack">
        <h2>Same in other rooms</h2>
        <ul className="dz-list">
          <li>Same floor: {ROOMS.filter((o) => o.id !== roomId && all[o.id]?.floor.name === current.spec.floor.name && all[o.id]?.floor.color === current.spec.floor.color).map((o) => o.name).join(", ") || "no other room"}</li>
          <li>Same wall colour: {ROOMS.filter((o) => o.id !== roomId && all[o.id]?.walls.color === current.spec.walls.color).map((o) => o.name).join(", ") || "no other room"}</li>
        </ul>
        <div className="dz-row">
          <label>Copy this room&apos;s<select value={part} onChange={(e) => setPart(e.target.value as typeof part)}><option value="floor">floor</option><option value="walls">wall colour</option><option value="both">floor + walls</option></select></label>
        </div>
        <div className="dz-chips">{ROOMS.filter((o) => o.id !== roomId).map((o) => (
          <label key={o.id} className={targets.includes(o.id) ? "on" : ""}><input type="checkbox" checked={targets.includes(o.id)} onChange={(e) => setTargets((t) => (e.target.checked ? [...t, o.id] : t.filter((x) => x !== o.id)))} />{o.name}{o.unit === "1BHK" ? " (rent)" : ""}</label>
        ))}</div>
        <button type="button" className="btn" disabled={pending || !targets.length || dirty} onClick={copy}>{dirty ? "Save first, then copy" : `Copy to ${targets.length || "…"} room(s)`}</button>
      </section>
    </div>
  );
}

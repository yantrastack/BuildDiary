import type { Session } from "./pascal";

/** The house data from docs/house-design.html (apps/web/lib/design/layout.json). Feet; plan x runs north → south,
 *  y runs east → west (road on the west), z is up from the road. */
export type Layout = {
  levels: Record<string, number>;
  wallZ: Record<string, [number, number]>;
  levelNames: Record<string, string>;
  rooms: { id: string; lv: string; unit: string; name: string; te: string; kind: string; x0: number; y0: number; x1: number; y1: number; dims: string }[];
  walls: { lv: string; x1: number; y1: number; x2: number; y2: number; t: number }[];
  openings: { id: string; lv: string; x: number; y: number; w: number; h: number; sill: number; t: string; sw: number; name: string; spec: string }[];
  furniture: { lv: string; x0: number; y0: number; x1: number; y1: number; label: string }[];
  fixtures: { lv: string; type: string; x0: number; y0: number; x1: number; y1: number; label: string }[];
  floors: Record<string, Record<string, [string, string]>>;
  paintByKind: Record<string, [string, string]>;
  paintByRoom: Record<string, [string, string]>;
  pipeTypes: Record<string, [string, string, number]>;
  pipes: { t: string; pts: number[][]; label: string }[];
  points: { lv: string; t: string; x: number; y: number; label: string; room: string | null }[];
  /** Stilt column grid: centres at every gx × gy, w along x, d along y. */
  columns: { gx: number[]; gy: number[]; w: number; d: number; label: string };
};

export const FT = 0.3048;
const DEPTH = 55; // plot east → west, feet
const m = (ft: number) => Math.round(ft * FT * 1000) / 1000;
/** Plan (x, y) in feet → Pascal [X, Z] in metres, east to the right and north up as on the drawing. */
export const toPascal = (x: number, y: number): [number, number] => [m(DEPTH - y), m(x)];

const LEVELS = ["stilt", "ff", "roof"] as const;

/** Catalog pieces (Pascal's built-in list) for the furniture and fixtures on the drawing. First match wins. */
const PIECES: [RegExp, string][] = [
  [/king bed|queen bed/i, "double-bed"], [/side table/i, "bedside-table"], [/wardrobe/i, "closet"], [/dresser|crockery/i, "dresser"],
  [/sofa/i, "sofa"], [/lounge chair/i, "livingroom-chair"], [/coffee table/i, "coffee-table"], [/tv unit/i, "tv-stand"],
  [/dining table|breakfast table|study desk/i, "dining-table"], [/kitchen platform/i, "kitchen"], [/^hob/i, "stove"],
  [/fridge/i, "fridge"], [/washing machine/i, "washing-machine"], [/wash sink/i, "bathroom-sink"],
];
const FIXTURE: Record<string, string> = { WC: "toilet", WB: "bathroom-sink", SH: "shower-square" };
/** Catalog footprints [width along X, depth along Z], metres. */
const SIZE: Record<string, [number, number]> = {
  "double-bed": [2, 2.5], "bedside-table": [0.5, 0.5], closet: [2, 1], dresser: [1.5, 1], sofa: [2.5, 1.5], "livingroom-chair": [1.5, 1.5],
  "coffee-table": [2, 1.5], "tv-stand": [2, 0.5], "dining-table": [2.5, 1], kitchen: [2.5, 1], stove: [1, 1], fridge: [1, 1],
  "washing-machine": [1, 1], "bathroom-sink": [2, 1.5], toilet: [1, 1], "shower-square": [1, 1],
};

export type BuildReport = { levels: Record<string, string>; walls: number; columns: number; rooms: number; openings: number; items: number; pipes: number; skipped: string[] };

/** Builds the house in an empty Pascal scene with Pascal's own tools, so everything is editable in the editor. */
export async function buildHouse(s: Session, L: Layout): Promise<BuildReport> {
  const skipped: string[] = [];
  const must = async (name: string, args: Record<string, unknown>) => {
    const out = await s.call(name, args);
    if (out.error || out.ok === false) throw new Error(`${name}: ${JSON.stringify(out).slice(0, 300)}`);
    return out;
  };
  const tryCall = async (what: string, name: string, args: Record<string, unknown>) => {
    const out = await s.call(name, args);
    if (out.error || out.ok === false || out.code) { skipped.push(`${what}: ${String(out.message ?? out.error ?? out.code).slice(0, 120)}`); return null; }
    return out;
  };

  // Levels: the stilt is the ground floor; storeys are floor-to-floor heights from the drawing.
  const listed = (await must("list_levels", {})) as { levels: { id: string; parentId: string }[] };
  const ground = listed.levels[0]!;
  const storey = (lv: string, next?: string) => m((next ? L.levels[next]! : L.wallZ[lv]![1] + 0.5) - L.levels[lv]!);
  const levelIds: Record<string, string> = { stilt: ground.id };
  await must("apply_patch", { patches: [{ op: "update", id: ground.id, data: { name: L.levelNames.stilt, height: storey("stilt", "ff") } }] });
  levelIds.ff = String((await must("add_level", { name: L.levelNames.ff, height: storey("ff", "roof") })).levelId);
  levelIds.roof = String((await must("add_level", { name: L.levelNames.roof, height: storey("roof") })).levelId);

  // Walls, kept with their plan lines so doors and windows can find their wall.
  const walls: { id: string; lv: string; x1: number; y1: number; x2: number; y2: number }[] = [];
  for (const w of L.walls) {
    const levelId = levelIds[w.lv]!;
    const out = await tryCall(`wall ${w.lv} ${w.x1},${w.y1}`, "add_wall", {
      levelId, start: toPascal(w.x1, w.y1), end: toPascal(w.x2, w.y2), thickness: m(w.t), height: m(L.wallZ[w.lv]![1] - L.wallZ[w.lv]![0]),
    });
    if (out?.wallId) walls.push({ id: String(out.wallId), ...w });
  }

  // Finishes from the drawing's scheme A: one scene material per floor finish and wall paint.
  const mats = new Map<string, { id: string; name: string; material: Record<string, unknown> }>();
  const mat = ([name, color]: [string, string], kind: "floor" | "wall") => {
    const preset = kind === "wall" ? "plaster" : /marble|granite/i.test(name) ? "marble" : /wood/i.test(name) ? "wood" : "tile";
    const id = `mat_${kind}_${color.slice(1).toLowerCase()}`;
    if (!mats.has(id)) mats.set(id, { id, name: `${name}`, material: { preset, properties: { color, roughness: kind === "wall" ? 0.9 : preset === "marble" ? 0.25 : 0.45, metalness: 0, opacity: 1, transparent: false, side: "front" } } });
    return `scene:${id}`;
  };
  const OUTSIDE = new Set(["balcony", "stair", "terrace", "parking"]);
  const finishOf = (r: Layout["rooms"][number]) => ({
    floor: L.floors.A?.[r.kind] ? mat(L.floors.A[r.kind]!, "floor") : null,
    wall: OUTSIDE.has(r.kind) ? null : (L.paintByRoom[r.id] ?? L.paintByKind[r.kind]) ? mat((L.paintByRoom[r.id] ?? L.paintByKind[r.kind])!, "wall") : null,
  });
  const finishes = L.rooms.map(finishOf);
  s.addMaterials([...mats.values()]);

  // Stilt columns on the drawing's grid, carrying the first floor.
  let columns = 0;
  for (const x of L.columns.gx) for (const y of L.columns.gy) {
    const [X, Z] = toPascal(x, y);
    const out = await tryCall(`column ${x},${y}`, "add_column", {
      level: levelIds.stilt, x: X, z: Z, crossSection: "rectangular", width: m(L.columns.d), depth: m(L.columns.w), height: storey("stilt", "ff"), name: L.columns.label,
    });
    if (out) columns++;
  }

  // Rooms as zones, carrying the drawing's id, unit and Telugu name, with their floor and wall finish.
  let rooms = 0;
  for (const [i, r] of L.rooms.entries()) {
    const polygon = [toPascal(r.x0, r.y0), toPascal(r.x0, r.y1), toPascal(r.x1, r.y1), toPascal(r.x1, r.y0)];
    const out = await tryCall(`room ${r.name}`, "set_zone", {
      levelId: levelIds[r.lv], polygon, label: r.name, properties: { roomId: r.id, unit: r.unit, telugu: r.te, kind: r.kind, size: r.dims },
    });
    if (out) rooms++;
  }
  // Pascal re-derives rooms as later ones go in, so finishes go on by name once every room is placed.
  for (const lv of LEVELS) {
    const { zones = [] } = (await s.call("get_zones", { levelId: levelIds[lv] })) as { zones?: { id: string; name: string }[] };
    for (const [i, r] of L.rooms.entries()) {
      const f = finishes[i]!, z = zones.find((z) => z.name === r.name);
      if (r.lv !== lv || !(f.floor || f.wall)) continue;
      if (!z) { skipped.push(`finish ${r.name}: room not in the scene`); continue; }
      const patch = { ...(f.floor ? { floor: { finish: f.floor } } : {}), ...(f.wall ? { wallMaterial: f.wall } : {}) };
      const out = await s.call("set_zone_intent", { zoneId: z.id, patch });
      // Open-plan areas (living into dining, balconies) are zones, not walled rooms: set their finish on the zone itself.
      if (out.error) await tryCall(`finish ${r.name}`, "apply_patch", { patches: [{ op: "update", id: z.id, data: patch }] });
    }
  }

  // Doors, windows and openings on the wall whose line they sit on.
  let openings = 0;
  for (const o of L.openings) {
    const w = walls.find((w) => w.lv === o.lv && (w.x1 === w.x2
      ? Math.abs(o.x - w.x1) < 0.05 && o.y >= Math.min(w.y1, w.y2) - 0.01 && o.y <= Math.max(w.y1, w.y2) + 0.01
      : Math.abs(o.y - w.y1) < 0.05 && o.x >= Math.min(w.x1, w.x2) - 0.01 && o.x <= Math.max(w.x1, w.x2) + 0.01));
    if (!w) { skipped.push(`${o.id} ${o.name}: no wall at ${o.x},${o.y}`); continue; }
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
    const t = Math.min(1, Math.max(0, Math.hypot(o.x - w.x1, o.y - w.y1) / len));
    const base = { wallId: w.id, t, width: m(o.w), height: m(o.h), name: `${o.id} · ${o.name}`, description: o.spec.slice(0, 200) };
    const out = o.t === "D" ? await tryCall(o.id, "add_door", { ...base, hingesSide: o.sw > 0 ? "left" : "right" })
      : o.t === "S" ? await tryCall(o.id, "add_door", { ...base, doorType: "sliding", leafCount: 2 })
      : o.t === "O" ? await tryCall(o.id, "add_door", { ...base, openingKind: "opening" })
      : await tryCall(o.id, "add_window", { ...base, sillHeight: m(o.sill), windowType: o.t === "W" ? "sliding" : o.t === "V" ? "louvered" : "fixed" });
    if (out) openings++;
  }

  // Furniture and bathroom fixtures from Pascal's catalog, turned to fit the drawn footprint.
  let items = 0;
  const pieces = [
    ...L.furniture.map((f) => ({ ...f, asset: PIECES.find(([re]) => re.test(f.label))?.[1] })),
    ...L.fixtures.map((f) => ({ ...f, asset: FIXTURE[f.type] })),
  ];
  for (const lv of LEVELS) {
    const here = pieces.filter((p) => p.lv === lv);
    for (const p of here) if (!p.asset) skipped.push(`${p.label}: no catalog piece`);
    const placed = here.filter((p) => p.asset);
    const list = placed.map((p) => {
      const [x, z] = toPascal((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2);
      const [w, d] = SIZE[p.asset!]!;
      const wide = (p.y1 - p.y0) >= (p.x1 - p.x0); // drawn footprint runs along X
      return { assetId: p.asset!, x, z, rotation: wide === w >= d ? 0 : 90 };
    });
    if (!list.length) continue;
    const out = (await s.call("place_items", { levelId: levelIds[lv], items: list })) as { items?: { ok: boolean; message?: string; error?: string; code?: string }[]; error?: string };
    if (!out.items) { skipped.push(`furniture on ${lv}: ${out.error}`); continue; }
    out.items.forEach((r, i) => r.ok ? items++ : skipped.push(`${placed[i]!.label}: ${String(r.message ?? r.error ?? r.code).slice(0, 120)}`));
  }

  // Plumbing: Pascal draws drain pipes (pipe-segment); supply lines use the same part at its smallest size.
  const DIA: Record<string, number> = { SOIL: 4, WASTE: 2.5, RAIN: 3, PM: 1.25, CW: 1.25, HW: 1.25 };
  const patches = L.pipes.map((p) => ({
    op: "create",
    parentId: levelIds.stilt,
    node: {
      type: "pipe-segment", name: `${L.pipeTypes[p.t]?.[1] ?? p.t} · ${p.label}`, diameter: DIA[p.t] ?? 1.25, pipeMaterial: "pvc", system: "waste",
      path: p.pts.map(([x, y, z]) => { const [X, Z] = toPascal(x!, y!); return [X, m(z! - L.levels.stilt!), Z]; }),
      metadata: { pipe: p.t },
    },
  }));
  const piped = patches.length ? await tryCall("pipes", "apply_patch", { patches }) : null;

  return { levels: levelIds, walls: walls.length, columns, rooms, openings, items, pipes: piped ? patches.length : 0, skipped };
}

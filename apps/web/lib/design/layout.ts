import data from "./layout.json";
import { TILE_SIZES } from "./spec";

/** House data copied from docs/house-design.html by scripts/design_layout.mjs. Edit the HTML, then rerun the script.
 *  Feet. Plan x runs north → south, y runs east → west (road on the west), z is up from the ground. */
export const L = data;
export type Room = (typeof data.rooms)[number];
export type Level = keyof typeof data.levels;

/** Rooms people can design (not the parking, stair or front fins). */
export const ROOMS = data.rooms.filter((r) => !["stair"].includes(r.kind) && r.id !== "fins");
export const room = (id: string) => ROOMS.find((r) => r.id === id) ?? null;

/** Rooms overlap (a bath sits inside a bedroom's box): the last match wins, as in the drawing. */
export function roomAt(x: number, y: number, lv: string) {
  let found: Room | null = null;
  for (const r of data.rooms) if (r.lv === lv && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) found = r;
  return found;
}
const inside = (r: Room, x: number, y: number) => roomAt(x, y, r.lv)?.id === r.id;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Parts of a room's box that belong to a room drawn after it (bath 1 inside bedroom 1, the kitchen corner of dining). */
export function carved(r: Room) {
  const i = data.rooms.indexOf(r);
  return data.rooms.slice(i + 1).filter((o) => o.lv === r.lv).map((o) => ({ name: o.name, x0: Math.max(r.x0, o.x0), x1: Math.min(r.x1, o.x1), y0: Math.max(r.y0, o.y0), y1: Math.min(r.y1, o.y1) }))
    .filter((c) => c.x1 - c.x0 > 0.3 && c.y1 - c.y0 > 0.3);
}
/** Real usable area: the room's box minus what is carved out of it. */
export function area(r: Room) {
  return Math.round((r.x1 - r.x0) * (r.y1 - r.y0) - carved(r).reduce((t, c) => t + (c.x1 - c.x0) * (c.y1 - c.y0), 0));
}
export const size = (r: Room) => ({ ns: r1(r.x1 - r.x0), ew: r1(r.y1 - r.y0), short: r1(Math.min(r.x1 - r.x0, r.y1 - r.y0)) });
export const wallHeight = (r: Room) => { const [a, b] = data.wallZ[r.lv as Level]; return b - a; };

type Opening = (typeof data.openings)[number];
export type WallSeg = { side: "N" | "S" | "E" | "W"; from: number; to: number; t: number; openings: (Opening & { at: number })[] };

/** Wall pieces along the room's four edges (clipped to the room), with the doors and windows in them.
 *  Edge x = x0 is the north side, x1 south, y0 east, y1 west. An edge with no wall (open plan) has no piece. */
export function roomWalls(r: Room): WallSeg[] {
  const edges = [
    { side: "N" as const, hz: false, line: r.x0, a: r.y0, b: r.y1 }, { side: "S" as const, hz: false, line: r.x1, a: r.y0, b: r.y1 },
    { side: "E" as const, hz: true, line: r.y0, a: r.x0, b: r.x1 }, { side: "W" as const, hz: true, line: r.y1, a: r.x0, b: r.x1 },
  ];
  const out: WallSeg[] = [];
  for (const e of edges) for (const w of data.walls) {
    if (w.lv !== r.lv) continue;
    const hz = w.y1 === w.y2;
    if (hz !== e.hz || Math.abs((hz ? w.y1 : w.x1) - e.line) > 0.05) continue;
    const from = Math.max(e.a, Math.min(hz ? w.x1 : w.y1, hz ? w.x2 : w.y2)), to = Math.min(e.b, Math.max(hz ? w.x1 : w.y1, hz ? w.x2 : w.y2));
    if (to - from < 0.3) continue;
    const openings = data.openings.filter((o) => o.lv === r.lv && Math.abs((hz ? o.y : o.x) - e.line) < 0.05 && (hz ? o.x : o.y) > from && (hz ? o.x : o.y) < to)
      .map((o) => ({ ...o, at: hz ? o.x : o.y }));
    out.push({ side: e.side, from, to, t: w.t, openings });
  }
  return out;
}

/** Everything that sits in or serves a room: furniture, bath fittings, electrical points, pipes ending here, doors/windows. */
export function roomItems(r: Room) {
  const mid = (o: { x0: number; x1: number; y0: number; y1: number }) => [(o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2] as const;
  const [fz0, fz1] = [data.levels[r.lv as Level], data.levels[r.lv as Level] + 10];
  return {
    furniture: data.furniture.filter((f) => f.lv === r.lv && inside(r, ...mid(f))),
    fixtures: data.fixtures.filter((f) => f.lv === r.lv && inside(r, ...mid(f))),
    points: data.points.filter((p) => p.room === r.id),
    pipes: data.pipes.filter((p) => { const e = p.pts[p.pts.length - 1]; return e[2] >= fz0 - 1 && e[2] < fz1 && inside(r, e[0], e[1]); }),
    openings: roomWalls(r).flatMap((w) => w.openings),
  };
}

/** What to buy and fit for this room: floor tiles with 10% cutting waste, paint, skirting, wall tiles and the point list. */
export function roomNeeds(r: Room, s: { floor: { size: string }; dado: { height: number } | null }) {
  const walls = roomWalls(r), h = wallHeight(r), items = roomItems(r);
  const floor = area(r);
  const [ta, tb] = (TILE_SIZES as Record<string, readonly [number, number]>)[s.floor.size] ?? [2, 2];
  const perimeter = r1(walls.reduce((t, w) => t + (w.to - w.from), 0));
  const openArea = (top: number) => walls.flatMap((w) => w.openings).reduce((t, o) => t + o.w * Math.max(0, Math.min(o.h, top - o.sill)), 0);
  const dadoH = s.dado?.height ?? 0;
  const dado = Math.max(0, Math.round(perimeter * dadoH - openArea(dadoH)));
  const paint = Math.max(0, Math.round(perimeter * h - openArea(h) - dado));
  const doors = walls.flatMap((w) => w.openings).filter((o) => o.t === "D" || o.t === "S" || o.t === "O").reduce((t, o) => t + o.w, 0);
  const count = <T,>(list: T[], key: (x: T) => string) => Object.entries(list.reduce<Record<string, number>>((m, x) => { const k = key(x); m[k] = (m[k] ?? 0) + 1; return m; }, {})).map(([label, n]) => ({ label, n }));
  return {
    floorSft: floor, buySft: Math.ceil(floor * 1.1), tiles: s.floor.size === "slab" ? null : Math.ceil((floor * 1.1) / (ta * tb)),
    paintSft: paint, paintLitres: Math.ceil(paint * 2 / 120), // 2 coats, ~120 sft per litre per coat
    skirtingFt: dadoH ? 0 : Math.max(0, Math.round(perimeter - doors)), dadoSft: dado, perimeter, height: h,
    points: count(items.points, (p) => (data.pointTypes as Record<string, string[]>)[p.t]?.[0] ?? p.t),
    items,
  };
}

/** Room geometry for the 3D view, in feet, with the room's north-east corner at 0,0. */
export function roomScene(r: Room) {
  const z0 = data.levels[r.lv as Level];
  const items = roomItems(r);
  const box = (o: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; color: string; label: string }) =>
    ({ x0: r1(o.x0 - r.x0), x1: r1(o.x1 - r.x0), y0: r1(o.y0 - r.y0), y1: r1(o.y1 - r.y0), z0: o.z0, z1: o.z1, color: o.color, label: o.label });
  return {
    w: r1(r.x1 - r.x0), d: r1(r.y1 - r.y0), h: wallHeight(r),
    walls: roomWalls(r).map((w) => ({ side: w.side, from: r1(w.from - (w.side === "N" || w.side === "S" ? r.y0 : r.x0)), to: r1(w.to - (w.side === "N" || w.side === "S" ? r.y0 : r.x0)), t: w.t,
      openings: w.openings.map((o) => ({ id: o.id, t: o.t, at: r1(o.at - (w.side === "N" || w.side === "S" ? r.y0 : r.x0)), w: o.w, h: o.h, sill: o.sill, color: o.color, label: `${o.id} · ${o.name}` })) })),
    items: [...items.furniture.map(box), ...items.fixtures.map((f) => box({ ...f, label: f.label }))],
    carved: carved(r).map((c) => ({ x0: r1(c.x0 - r.x0), x1: r1(c.x1 - r.x0), y0: r1(c.y0 - r.y0), y1: r1(c.y1 - r.y0), label: `${c.name} (separate room)` })),
    // walls standing inside the room's box, e.g. the walls of bath 1 inside bedroom 1
    inner: data.walls.filter((w) => w.lv === r.lv).flatMap((w) => {
      const hz = w.y1 === w.y2, line = hz ? w.y1 : w.x1, [lo, hi] = hz ? [r.y0, r.y1] : [r.x0, r.x1];
      if (line <= lo + 0.05 || line >= hi - 0.05) return [];
      const a = Math.max(hz ? r.x0 : r.y0, Math.min(hz ? w.x1 : w.y1, hz ? w.x2 : w.y2)), b = Math.min(hz ? r.x1 : r.y1, Math.max(hz ? w.x1 : w.y1, hz ? w.x2 : w.y2));
      if (b - a < 0.3) return [];
      return [hz ? { x0: r1(a - r.x0), x1: r1(b - r.x0), y0: r1(line - w.t / 2 - r.y0), y1: r1(line + w.t / 2 - r.y0) } : { x0: r1(line - w.t / 2 - r.x0), x1: r1(line + w.t / 2 - r.x0), y0: r1(a - r.y0), y1: r1(b - r.y0) }];
    }),
    floorZ: z0,
  };
}
export type Scene = ReturnType<typeof roomScene>;

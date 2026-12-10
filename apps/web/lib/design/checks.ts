import { area, size, roomItems, roomWalls, room as findRoom, type Room } from "./layout";
import { luminance, TILE_SIZES, type Spec } from "./spec";

export type Finding = { level: "warn" | "tip"; text: string };

const WET = ["bath", "utility", "balcony", "terrace", "parking"];
/** Minimum room sizes, National Building Code 2016 (Part 3). Local bye-laws (GWMC / TS-bPASS) have the final say. */
const MIN: Record<string, { sft: number; width: number; what: string }> = {
  living: { sft: 102, width: 7.9, what: "a habitable room (9.5 m², 2.4 m wide)" },
  bed: { sft: 81, width: 6.9, what: "a bedroom (7.5 m², 2.1 m wide)" },
  kitchen: { sft: 54, width: 5.9, what: "a kitchen (5 m², 1.8 m wide)" },
  bath: { sft: 30, width: 3.9, what: "a bath with WC (2.8 m², 1.2 m wide)" },
};
/** Rooms with no wall between them read as one space, so they should share a floor. */
export const OPEN_PLAN = [["liv", "din"], ["liv1", "lob1"]];

/** Plain rules a site engineer would check. The AI reviewer reads these too and adds taste on top. */
export function checkRoom(r: Room, s: Spec, all: Record<string, Spec> = {}): Finding[] {
  const out: Finding[] = [];
  const sz = size(r), sft = area(r);
  const f = s.floor;

  if (WET.includes(r.kind) && ["gloss", "polished", "satin"].includes(f.finish)) out.push({ level: "warn", text: `${f.finish} floor in a wet area is slippery. Use anti-skid or matt (R10+).` });
  if (r.kind === "kitchen" && ["gloss", "polished"].includes(f.finish)) out.push({ level: "tip", text: "Gloss floor in a kitchen gets slippery with oil. Matt or satin is safer." });
  if (r.kind === "bath" && f.pattern === "wood") out.push({ level: "tip", text: "Wood-look tiles in a bath are fine only if they are anti-skid and have tight grout." });

  const min = MIN[r.kind];
  if (min && r.id !== "lob1" && (sft < min.sft || sz.short < min.width))
    out.push({ level: "warn", text: `${sft} sft, ${sz.short}' wide: below the NBC minimum for ${min.what}. Check with the architect.` });

  const [ta, tb] = TILE_SIZES[f.size];
  if (f.size !== "slab" && Math.max(ta, tb) > sz.short * 0.6) out.push({ level: "tip", text: `${f.size} tiles are big for a ${sz.short}' wide room: many cuts and more waste. A smaller size fits better.` });
  if (["kitchen", "utility", "bath", "parking"].includes(r.kind) && luminance(f.grout) > 0.55) out.push({ level: "tip", text: "Light grout stains here. Use epoxy grout or a darker shade." });

  const lf = luminance(f.color), lw = luminance(s.walls.color);
  if (Math.abs(lf - lw) < 0.05 && !s.dado) out.push({ level: "tip", text: "Floor and walls are almost the same brightness, so the room looks flat. Add contrast with a darker floor or skirting." });
  if (lw < 0.25 && sft < 120) out.push({ level: "warn", text: "Dark walls in a small room make it feel smaller. Keep dark colours to one feature wall." });

  const walls = roomWalls(r);
  if (s.feature) {
    const side = walls.filter((w) => w.side === s.feature!.side);
    const len = side.reduce((t, w) => t + w.to - w.from, 0);
    const open = side.flatMap((w) => w.openings).reduce((t, o) => t + o.w, 0);
    if (!len) out.push({ level: "warn", text: `There is no wall on the ${s.feature.side} side for the feature wall.` });
    else if (open / len > 0.4) out.push({ level: "tip", text: `The ${s.feature.side} wall is mostly doors/windows. A feature wall works best behind the bed or TV.` });
  }
  if (r.kind === "bath" && (!s.dado || s.dado.height < 7)) out.push({ level: "tip", text: "Tile bath walls to 7' at least, so the shower splash stays on tiles." });

  const items = roomItems(r);
  const onFloor = [...items.furniture.filter((x) => x.z0 <= 0.5), ...items.fixtures.filter((x) => x.z0 <= 0.5 && x.type !== "SH")];
  const used = onFloor.reduce((t, x) => t + (x.x1 - x.x0) * (x.y1 - x.y0), 0);
  if (sft > 0 && used / sft > 0.6) out.push({ level: "warn", text: `Furniture covers ${Math.round((used / sft) * 100)}% of the floor. Keep at least 40% free to walk.` });

  for (const w of walls) for (const o of w.openings) {
    if (o.t !== "D") continue;
    const d = o.w; // a door needs a square of its own width to swing
    const zone = w.side === "N" ? { x0: r.x0, x1: r.x0 + d, y0: o.at - d / 2, y1: o.at + d / 2 } : w.side === "S" ? { x0: r.x1 - d, x1: r.x1, y0: o.at - d / 2, y1: o.at + d / 2 }
      : w.side === "E" ? { x0: o.at - d / 2, x1: o.at + d / 2, y0: r.y0, y1: r.y0 + d } : { x0: o.at - d / 2, x1: o.at + d / 2, y0: r.y1 - d, y1: r.y1 };
    const hit = onFloor.find((x) => x.x0 < zone.x1 && x.x1 > zone.x0 && x.y0 < zone.y1 && x.y1 > zone.y0);
    if (hit) out.push({ level: "tip", text: `${hit.label} sits in the swing of door ${o.id}. Check the door opens fully, or use a sliding door.` });
  }

  for (const pair of OPEN_PLAN) if (pair.includes(r.id)) {
    const other = pair.find((x) => x !== r.id)!;
    const o = all[other];
    if (o && (o.floor.color !== f.color || o.floor.name !== f.name)) out.push({ level: "warn", text: `No wall between this room and ${findRoom(other)?.name ?? other}: use the same floor in both (now ${f.name} vs ${o.floor.name}).` });
  }
  return out;
}

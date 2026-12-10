import { L, type Room } from "./layout";

/** Tile sizes in mm and their size in feet (along the room's length, across it). */
export const TILE_SIZES = {
  "300x300": [1, 1], "300x600": [1, 2], "600x600": [2, 2], "800x800": [2.62, 2.62],
  "600x1200": [2, 4], "200x1200": [0.66, 4], "800x1600": [2.62, 5.25], "slab": [6, 9],
} as const satisfies Record<string, readonly [number, number]>;
export type TileSize = keyof typeof TILE_SIZES;
export const FINISHES = ["matt", "satin", "gloss", "polished", "anti-skid", "flamed"] as const;
export const PATTERNS = ["plain", "marble", "wood", "stone", "terrazzo"] as const;
export const SIDES = ["N", "S", "E", "W"] as const;
export type Side = (typeof SIDES)[number];

export type Spec = {
  floor: { name: string; color: string; size: TileSize; finish: (typeof FINISHES)[number]; pattern: (typeof PATTERNS)[number]; grout: string; assetId: number | null };
  walls: { name: string; color: string };
  feature: { side: Side; name: string; color: string; assetId: number | null } | null;
  dado: { name: string; color: string; height: number; size: TileSize; assetId: number | null } | null; // wall tiles (baths)
  ceiling: { name: string; color: string };
};

/* ---------- colour helpers ---------- */
export const HEX = /^#[0-9a-fA-F]{6}$/;
export const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
/** Relative luminance 0 (black) … 1 (white). */
export function luminance(h: string) {
  const [r, g, b] = rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const shade = (h: string, k: number) => toHex(rgb(h).map((v) => (k < 0 ? v * (1 + k) : v + (255 - v) * k)));

/* ---------- defaults from the house plan ---------- */
const FLOOR_LOOK: Record<string, [TileSize, Spec["floor"]["finish"], Spec["floor"]["pattern"]]> = {
  living: ["600x1200", "satin", "marble"], bed: ["200x1200", "matt", "wood"], kitchen: ["600x600", "matt", "plain"],
  utility: ["300x300", "anti-skid", "plain"], bath: ["300x300", "anti-skid", "stone"], pooja: ["slab", "polished", "marble"],
  balcony: ["200x1200", "anti-skid", "wood"], stair: ["slab", "flamed", "stone"], parking: ["300x300", "anti-skid", "plain"], terrace: ["300x300", "matt", "plain"],
};
const OFF_WHITE = { name: "Off-white", color: "#F3F0EA" };

/** What the plan says today for a room, before anyone changes it (version 0). */
export function defaultSpec(r: Room): Spec {
  const [name, color] = (L.floors.A as Record<string, string[]>)[r.kind] ?? ["Vitrified 2'×2'", "#C9C1B6"];
  const [size, finish, pattern] = FLOOR_LOOK[r.kind] ?? ["600x600", "matt", "plain"];
  const outside = L.outside.includes(r.kind);
  const paint = outside ? L.exterior : (L.paintByRoom as Record<string, string[]>)[r.id] ?? (L.paintByKind as Record<string, string[]>)[r.kind];
  const bath = r.kind === "bath";
  return {
    floor: { name, color, size, finish, pattern, grout: shade(color, -0.18), assetId: null },
    walls: bath ? OFF_WHITE : { name: paint?.[0] ?? OFF_WHITE.name, color: paint?.[1] ?? OFF_WHITE.color },
    feature: null,
    dado: bath ? { name: "Ivory gloss wall tiles", color: "#EFE9DD", height: 7, size: "300x600", assetId: null } : null,
    ceiling: { name: "Ceiling white", color: "#F7F6F2" },
  };
}

/* ---------- validation: every spec from a browser or the AI passes through here ---------- */
export class SpecError extends Error {}
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const name = (v: unknown, d: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 60) : d);
function color(v: unknown, d: string, field: string) {
  if (v === undefined) return d;
  if (typeof v === "string" && HEX.test(v)) return v.toUpperCase();
  throw new SpecError(`${field} must be a colour like #AABBCC`);
}
function pick<T extends string>(v: unknown, list: readonly T[], d: T, field: string): T {
  if (v === undefined) return d;
  if (list.includes(v as T)) return v as T;
  throw new SpecError(`${field} must be one of: ${list.join(", ")}`);
}
const asset = (v: unknown, d: number | null) => (v === undefined ? d : Number.isInteger(v) && (v as number) > 0 ? (v as number) : null);
const SIZES = Object.keys(TILE_SIZES) as TileSize[];

/** Merge a full or partial spec onto `base`. Unknown keys are ignored; bad values throw SpecError with a readable reason. */
export function parseSpec(input: unknown, base: Spec): Spec {
  if (!isObj(input)) throw new SpecError("Design must be an object");
  const f = isObj(input.floor) ? input.floor : {};
  const w = isObj(input.walls) ? input.walls : {};
  const c = isObj(input.ceiling) ? input.ceiling : {};
  const floorColor = color(f.color, base.floor.color, "floor.color");
  const out: Spec = {
    floor: {
      name: name(f.name, base.floor.name), color: floorColor,
      size: pick(f.size, SIZES, base.floor.size, "floor.size"), finish: pick(f.finish, FINISHES, base.floor.finish, "floor.finish"),
      pattern: pick(f.pattern, PATTERNS, base.floor.pattern, "floor.pattern"),
      grout: color(f.grout, f.color !== undefined && f.grout === undefined ? shade(floorColor, -0.18) : base.floor.grout, "floor.grout"),
      assetId: asset(f.assetId, base.floor.assetId),
    },
    walls: { name: name(w.name, base.walls.name), color: color(w.color, base.walls.color, "walls.color") },
    feature: base.feature,
    dado: base.dado,
    ceiling: { name: name(c.name, base.ceiling.name), color: color(c.color, base.ceiling.color, "ceiling.color") },
  };
  if (input.feature === null) out.feature = null;
  else if (isObj(input.feature)) {
    const x = input.feature, b = base.feature;
    if (!b && (x.side === undefined || x.color === undefined)) throw new SpecError("feature needs side and color");
    out.feature = { side: pick(x.side, SIDES, b?.side ?? "N", "feature.side"), name: name(x.name, b?.name ?? "Feature wall"), color: color(x.color, b?.color ?? "#FFFFFF", "feature.color"), assetId: asset(x.assetId, b?.assetId ?? null) };
  }
  if (input.dado === null) out.dado = null;
  else if (isObj(input.dado)) {
    const x = input.dado, b = base.dado;
    const height = x.height === undefined ? b?.height ?? 7 : Number(x.height);
    if (!Number.isFinite(height) || height < 0.5 || height > 9.5) throw new SpecError("dado.height must be 0.5 to 9.5 feet");
    out.dado = { name: name(x.name, b?.name ?? "Wall tiles"), color: color(x.color, b?.color ?? "#EFE9DD", "dado.color"), height: Math.round(height * 4) / 4, size: pick(x.size, SIZES, b?.size ?? "300x600", "dado.size"), assetId: asset(x.assetId, b?.assetId ?? null) };
  }
  return out;
}

/** One line a person (or the AI) can read: "Floor: Vitrified … #E4D9C6 600x1200 satin · Walls: Warm white #F2EDE4". */
export function describe(s: Spec) {
  return [
    `Floor: ${s.floor.name} ${s.floor.color} ${s.floor.size} ${s.floor.finish} ${s.floor.pattern}${s.floor.assetId ? ` (asset ${s.floor.assetId})` : ""}`,
    `Walls: ${s.walls.name} ${s.walls.color}`,
    s.feature && `Feature wall ${s.feature.side}: ${s.feature.name} ${s.feature.color}`,
    s.dado && `Wall tiles to ${s.dado.height}': ${s.dado.name} ${s.dado.color}`,
    `Ceiling: ${s.ceiling.color}`,
  ].filter(Boolean).join(" · ");
}

/** Ready-made colour themes. Applying one changes walls, feature wall and floor colour; tiles stay as chosen. */
export const PALETTES = [
  { id: "warm", name: "Warm neutral", walls: ["Warm white", "#F2EDE4"], feature: ["Sandstone beige", "#D8C3A5"], floor: ["Light beige marble look", "#E4D9C6"] },
  { id: "sage", name: "Sage & oak", walls: ["Pale sage", "#D2DBC6"], feature: ["Deep sage", "#8DA47E"], floor: ["Oak wood look", "#B58E68"] },
  { id: "coast", name: "Mist blue", walls: ["Mist blue-grey", "#C9D4DD"], feature: ["Denim blue", "#5B7A99"], floor: ["Ash grey wood look", "#A89F94"] },
  { id: "earth", name: "Terracotta earth", walls: ["Soft clay", "#EAD9C8"], feature: ["Terracotta", "#B5654A"], floor: ["Walnut wood look", "#7E5A3C"] },
  { id: "mono", name: "Soft grey", walls: ["Dove grey", "#DEDCD8"], feature: ["Charcoal", "#4B4F54"], floor: ["Concrete grey", "#9A9792"] },
  { id: "classic", name: "Classic marble", walls: ["Ivory", "#F4EFE3"], feature: ["Champagne gold", "#CBB283"], floor: ["Statuario white marble", "#EEEBE6"] },
  { id: "temple", name: "Turmeric & teak", walls: ["Soft turmeric", "#F1DC9C"], feature: ["Kumkum red", "#9E3B2F"], floor: ["White Makrana marble", "#F2EFE8"] },
] as const;

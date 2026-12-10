import { runAgent, type Message, type Tool } from "@site/ai";
import { withPascal, type Scene } from "./pascal";
import { FT, toPascal, type Layout } from "./house";

/** Pascal tools the planner AI gets. The rest (scripted objects, photo analysis, project files, exports) need
 *  hosted services or cost many tokens per step for little use here. */
export const PLANNER_TOOLS = [
  "list_levels", "get_level_summary", "get_walls", "get_zones", "get_node", "find_by_type", "measure", "verify_scene",
  "add_wall", "add_door", "add_window", "delete_node", "move_node", "duplicate_node", "create_room", "set_zone_intent",
  "search_assets", "place_items", "place_in_room", "furnish_room", "paint", "search_materials", "create_stair", "run_batch",
];

const system = (L: Layout) => `You are the house planner for our G+1 house in Warangal (stilt parking, first floor 2BHK for us + 1BHK to rent, terrace).
You work in Pascal, a 3D building editor, through its tools. The family sees every change live in the 3D and plan view.

Units and directions:
- Pascal uses metres. The family thinks in feet and inches: 1 ft = ${FT} m. Always answer in feet and inches (and metres in brackets when useful).
- Pascal plan point [X, Z]: X grows from west to east, Z grows from north to south. The road is on the west.
- To convert a point from the architect's drawing (feet, x north→south, y east→west) use house_details' "convert" topic.
- Levels: ${Object.entries(L.levelNames).map(([k, v]) => `${v} (${k})`).join(", ")}. Read their ids with list_levels.

How to work:
- Look before you change: get_level_summary / get_zones / get_node first.
- Change only what was asked. Never delete or clear rooms unless the person asked; every change is saved as a new version and old versions are kept.
- Tiles, marble and paint: add_material gives a scene:<id> finish; use it as a room's floor finish or wallMaterial with set_zone_intent, or with paint.
- Electrical points, pipe sizes, door/window specs and the finish schedule are in house_details: Pascal has no electrical parts, so answer those from there.
- Indian context: vastu matters to the family (pooja facing, kitchen in south-east, entrance), Telangana climate (hot summers, monsoon), costs in ₹.
- Reply in the person's language (Telugu or English), short and clear, in plain text (no markdown: the chat shows it as typed). End with what you changed, or say nothing was changed.`;

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });

/** Our own tools beside Pascal's: the drawing's details, and new finishes. */
function houseTools(L: Layout, addMaterial: (m: { name: string; color: string; kind: string }) => string): Tool[] {
  const byRoom = <T extends { lv: string }>(list: T[], room?: string, at?: (t: T) => [number, number]) => {
    const r = room ? L.rooms.find((r) => r.id === room || r.name.toLowerCase() === room.toLowerCase()) : null;
    if (!r || !at) return list;
    return list.filter((t) => { const [x, y] = at(t); return t.lv === r.lv && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1; });
  };
  return [
    {
      name: "house_details",
      description: "Details from the architect's drawing and our house-design page that Pascal does not hold: rooms (id, Telugu name, unit, size), openings (door/window specs), electrical points, plumbing pipes, finishes (floor tiles/marble and wall paint per room kind), furniture list, or convert (a drawing point in feet to Pascal [X, Z] metres). Filter by room id or name.",
      parameters: obj({
        topic: { type: "string", enum: ["rooms", "openings", "electrical", "plumbing", "finishes", "furniture", "convert"] },
        room: { type: "string", description: "room id (liv, kit, bed1, cbath…) or name; optional" },
        x: { type: "number", description: "convert: drawing x in feet (north→south)" },
        y: { type: "number", description: "convert: drawing y in feet (east→west)" },
      }, ["topic"]),
      run: async (a) => {
        const room = a.room ? String(a.room) : undefined;
        switch (a.topic) {
          case "rooms": return byRoom(L.rooms, room, (r) => [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2]);
          case "openings": return byRoom(L.openings, room, (o) => [o.x, o.y]).map(({ id, lv, name, spec, w, h, sill }) => ({ id, lv, name, spec, size: `${w}' × ${h}'`, sill: `${sill}'` }));
          case "electrical": return byRoom(L.points, room, (p) => [p.x, p.y]).map(({ lv, label, room }) => ({ lv, label, room }));
          case "plumbing": return L.pipes.map((p) => ({ type: L.pipeTypes[p.t]?.[1] ?? p.t, label: p.label }));
          case "finishes": return { floors: L.floors, wallPaintByKind: L.paintByKind, wallPaintByRoom: L.paintByRoom };
          case "furniture": return byRoom([...L.furniture, ...L.fixtures], room, (f) => [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2]).map((f) => ({ lv: f.lv, label: f.label }));
          case "convert": return { pascal: toPascal(Number(a.x), Number(a.y)) };
          default: return { error: "Unknown topic." };
        }
      },
    },
    {
      name: "add_material",
      description: "Create a finish (floor tile, marble, granite, wood, wall paint) from a colour, and get its ref scene:<id> to use as a room's floor finish or wallMaterial (set_zone_intent) or with paint's material.",
      parameters: obj({
        name: { type: "string", description: "e.g. 'Kajaria 2x4 satin beige' or 'Asian Paints Pale Sage'" },
        color: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
        kind: { type: "string", enum: ["tile", "marble", "wood", "paint", "concrete"] },
      }, ["name", "color", "kind"]),
      run: async (a) => ({ ref: addMaterial({ name: String(a.name), color: String(a.color), kind: String(a.kind) }) }),
    },
  ];
}

export type PlannerResult = { text: string; scene: Scene; changed: boolean; toolsUsed: string[]; tokens: number; cost: number };

/** One turn of the planner AI on a scene. Pascal's tools run on a copy; the caller saves the returned scene as a new version. */
export function runPlanner(opts: { apiKey: string; model: string; scene: Scene; messages: Message[]; layout: Layout; maxSteps?: number }): Promise<PlannerResult> {
  return withPascal(opts.scene, async (s) => {
    const before = JSON.stringify(s.scene());
    const pascal: Tool[] = s.tools.filter((t) => PLANNER_TOOLS.includes(t.name)).map((t) => ({
      name: t.name, description: t.description, parameters: t.inputSchema, run: (args) => s.call(t.name, args),
    }));
    const addMaterial = ({ name, color, kind }: { name: string; color: string; kind: string }) => {
      const id = `mat_${kind}_${color.slice(1).toLowerCase()}_${Date.now().toString(36)}`;
      const preset = kind === "paint" ? "plaster" : kind;
      s.addMaterials([{ id, name, material: { preset, properties: { color, roughness: kind === "marble" ? 0.25 : kind === "paint" ? 0.9 : 0.45, metalness: 0, opacity: 1, transparent: false, side: "front" } } }]);
      return `scene:${id}`;
    };
    const r = await runAgent({
      apiKey: opts.apiKey, model: opts.model, system: system(opts.layout), messages: opts.messages,
      tools: [...pascal, ...houseTools(opts.layout, addMaterial)], maxSteps: opts.maxSteps ?? 12,
    });
    const scene = s.scene();
    return { ...r, scene, changed: JSON.stringify(scene) !== before };
  });
}

// Copies the house data (rooms, walls, openings, furniture, fixtures, electrical points, pipes, default finishes)
// out of docs/house-design.html into apps/web/lib/design/layout.json, so the app and the review page never drift.
// Run: node scripts/design_layout.mjs   (after editing the data in docs/house-design.html)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = path.join(import.meta.dirname, "..");
const html = fs.readFileSync(path.join(root, "docs/house-design.html"), "utf8");
const start = html.indexOf("const LVZ=");
const end = html.indexOf("function faceColors");
if (start < 0 || end < start) throw new Error("Could not find the data block in docs/house-design.html");

const code = `const ft=v=>{let f=Math.floor(Math.abs(v)+1e-6),i=Math.round((Math.abs(v)-f)*12);if(i===12){f++;i=0}return (v<0?'-':'')+f+"'"+(i?i+'"':'')};
${html.slice(start, end)}
({LVZ,WALLZ,LVNAME,ROOMS,WALLS,OPENS,DW,DOORC,FURN,FIX,FXC,TANKS,FLOOR,EXT,PAINT_K,PAINT_ID,OUTSIDE,PT,CAT,PTS,PIPE,PIPES})`;
const d = vm.runInNewContext(code, {});

const out = {
  levels: d.LVZ, wallZ: d.WALLZ, levelNames: d.LVNAME,
  rooms: d.ROOMS.map(({ id, lv, unit, name, te, kind, x0, y0, x1, y1, dims }) => ({ id, lv, unit, name, te, kind, x0, y0, x1, y1, dims })),
  walls: d.WALLS.map(([lv, x1, y1, x2, y2, t]) => ({ lv, x1, y1, x2, y2, t })),
  openings: d.OPENS.map(({ id, lv, x, y, w, h, sill, t, sw }) => ({ id, lv, x, y, w, h, sill, t, sw, name: d.DW[id]?.[0] ?? id, spec: d.DW[id]?.[1] ?? "", color: d.DOORC[id] ?? null })),
  furniture: d.FURN.map(([lv, x0, y0, x1, y1, z0, z1, color, label]) => ({ lv, x0, y0, x1, y1, z0, z1, color, label })),
  fixtures: d.FIX.map(([lv, type, x0, y0, x1, y1, z0, z1, label]) => ({ lv, type, x0, y0, x1, y1, z0, z1, color: d.FXC[type], label })),
  floors: d.FLOOR, exterior: d.EXT, paintByKind: d.PAINT_K, paintByRoom: d.PAINT_ID, outside: d.OUTSIDE,
  pointTypes: d.PT, pointCats: d.CAT,
  points: d.PTS.map(({ lv, t, x, y, z, label, room, cat }) => ({ lv, t, x, y, z, label, cat, room: room?.id ?? null })),
  pipeTypes: d.PIPE,
  pipes: d.PIPES.map(({ t, pts, label }) => ({ t, pts, label })),
};
// Stilt columns live inside buildBoxes in the page: read their grid (feet) from there.
const grid = /const GX=(\[[^\]]*\]),GY=(\[[^\]]*\]);/.exec(html);
if (!grid) throw new Error("Could not find the column grid (const GX=…,GY=…) in docs/house-design.html");
out.columns = { gx: JSON.parse(grid[1]), gy: JSON.parse(grid[2]), w: 0.75, d: 1.25, label: 'Column 9"×15", grey granite cladding (size by structural engineer)' };

const file = path.join(root, "apps/web/lib/design/layout.json");
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(out) + "\n");
console.log(`Wrote ${path.relative(root, file)}: ${out.rooms.length} rooms, ${out.walls.length} walls, ${out.openings.length} openings, ${out.furniture.length} furniture, ${out.points.length} points, ${out.pipes.length} pipes`);

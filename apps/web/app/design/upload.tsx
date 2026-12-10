"use client";
import { useActionState, useRef, useState } from "react";
import { uploadAsset } from "./actions";
import { useName } from "./name";
import { shrink } from "@/components/file-input";
import { TILE_SIZES } from "@/lib/design/spec";

/** Average colour of a photo, so an uploaded tile also has a colour for swatches and checks. */
async function averageColor(file: File) {
  const bmp = await createImageBitmap(file);
  const c = document.createElement("canvas");
  c.width = c.height = 24;
  const g = c.getContext("2d")!;
  g.drawImage(bmp, 0, 0, 24, 24);
  const d = g.getImageData(0, 0, 24, 24).data;
  const sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
  return "#" + sum.map((v) => Math.round(v / (d.length / 4)).toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function AssetForm() {
  const [state, action, pending] = useActionState(uploadAsset, null);
  const [kind, setKind] = useState("tile");
  const [color, setColor] = useState("#D8C3A5");
  const [busy, setBusy] = useState(false);
  const [name] = useName();
  const file = useRef<HTMLInputElement>(null);

  async function picked(input: HTMLInputElement) {
    const f = input.files?.[0];
    if (!f) return;
    setBusy(true);
    const small = await shrink(f);
    if (small !== f) { const dt = new DataTransfer(); dt.items.add(small); input.files = dt.files; }
    try { setColor(await averageColor(small)); } catch { /* HEIC and odd files: keep the picked colour */ }
    setBusy(false);
  }

  return (
    <form action={action} className="stack">
      <input type="hidden" name="author" value={name} />
      <div className="dz-row">
        <label>What is it<select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="tile">Tile</option><option value="marble">Marble / granite</option><option value="paint">Paint colour</option><option value="palette">Colour palette</option><option value="inspiration">Inspiration photo</option>
        </select></label>
        <label>Name<input name="name" required maxLength={60} placeholder={kind === "paint" ? "Asian Paints Sage Leaf 7861" : "Kajaria Statuario 2×4"} /></label>
      </div>
      {kind === "palette"
        ? <label>Colours (2–6)<input name="colors" placeholder="#F2EDE4, #D8C3A5, #7E5A3C" /></label>
        : <div className="dz-row">
            <label>Colour<input type="color" name="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} /></label>
            {(kind === "tile" || kind === "marble") && <label>Size (mm)<select name="size" defaultValue="600x1200">{Object.keys(TILE_SIZES).map((k) => <option key={k}>{k}</option>)}</select></label>}
          </div>}
      {kind !== "paint" && kind !== "palette" && (
        <label>Photo (JPG/PNG/WEBP; for tiles, one tile, straight on)<input ref={file} type="file" name="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => picked(e.currentTarget)} /></label>
      )}
      <label>Notes (dealer, price, where you saw it)<input name="notes" maxLength={300} /></label>
      <button className="btn blue" disabled={pending || busy}>{busy ? "Preparing photo…" : pending ? "Adding…" : "Add to library"}</button>
      {state && "error" in state && state.error && <div className="err">{state.error}</div>}
      {state && "ok" in state && <div className="okmsg">{state.ok} Pick it in any room&apos;s Floor or Walls.</div>}
    </form>
  );
}

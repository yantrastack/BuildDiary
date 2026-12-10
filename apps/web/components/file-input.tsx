"use client";
import { useRef, useState } from "react";
import { Icon } from "./icons";

const MAX_SIDE = 2200;

/** Phone photos are 4–12 MB. Shrink big images in the browser before upload so they fit and send fast on site data. */
export async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/heic" || file.size < 1.2e6) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

export function FileInput({ name = "file", multiple, accept = "image/*,application/pdf", labels }: {
  name?: string; multiple?: boolean; accept?: string; labels: { photo: string; file: string };
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function onChange(input: HTMLInputElement) {
    if (!input.files?.length) return;
    setBusy(true);
    const dt = new DataTransfer();
    for (const f of Array.from(input.files)) dt.items.add(await shrink(f));
    if (ref.current) ref.current.files = dt.files;
    setPicked(Array.from(dt.files).map((f) => `${f.name} (${Math.round(f.size / 1024)} KB)`));
    setBusy(false);
  }

  return (
    <div className="stack">
      <input ref={ref} type="file" name={name} multiple={multiple} accept={accept} hidden />
      <div className="srcs">
        <label className="src" style={{ position: "relative" }}><Icon name="camera" />{labels.photo}
          <input type="file" accept="image/*" capture="environment" multiple={multiple} onChange={(e) => onChange(e.currentTarget)} />
        </label>
        <label className="src" style={{ position: "relative" }}><Icon name="file" />{labels.file}
          <input type="file" accept={accept} multiple={multiple} onChange={(e) => onChange(e.currentTarget)} />
        </label>
      </div>
      {busy && <p className="note">Preparing photo…</p>}
      {picked.length > 0 && <div className="okmsg">{picked.join(", ")}</div>}
    </div>
  );
}

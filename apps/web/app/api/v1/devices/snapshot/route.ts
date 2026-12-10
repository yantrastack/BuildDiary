import { deviceFrom, saveSnapshot } from "@/lib/devices";
import { SaveError } from "@/lib/save";

/** ESP32 site watcher posts a camera JPEG (body = image bytes, under 3 MB). */
export async function POST(req: Request) {
  const d = await deviceFrom(req);
  if (!d) return new Response("Unknown device", { status: 401 });
  try {
    const doc = await saveSnapshot(d, new Uint8Array(await req.arrayBuffer()));
    return Response.json({ id: doc.id });
  } catch (e) {
    if (e instanceof SaveError) return new Response(e.message, { status: 400 });
    throw e;
  }
}

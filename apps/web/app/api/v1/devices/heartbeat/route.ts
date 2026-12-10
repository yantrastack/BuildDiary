import { Heartbeat } from "@site/shared";
import { deviceFrom, heartbeat } from "@/lib/devices";

/** ESP32 site watcher, every minute: "Authorization: Device <key>", body { uptimeS, camera, rssi }. */
export async function POST(req: Request) {
  const d = await deviceFrom(req);
  if (!d) return new Response("Unknown device", { status: 401 });
  const hb = Heartbeat.safeParse(await req.json().catch(() => null));
  if (!hb.success) return new Response("Bad heartbeat", { status: 400 });
  await heartbeat(d, hb.data);
  return Response.json({ ok: true, at: Date.now() });
}

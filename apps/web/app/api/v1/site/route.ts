import { db, siteDevices, deviceEvents, documents, eq, desc, and, gte } from "@site/db";
import { DeviceInput, today } from "@site/shared";
import { route, body } from "@/lib/api";
import { createDevice } from "@/lib/devices";

/** Power, internet and camera status from the site boards, recent events, and today's camera snapshots. */
export const GET = route("daily.view", async (_u, req) => {
  const date = new URL(req.url).searchParams.get("date") ?? today();
  const from = new Date(`${date}T00:00:00+05:30`), to = new Date(from.getTime() + 864e5);
  const [devices, events, snaps] = await Promise.all([
    db.select({ id: siteDevices.id, kind: siteDevices.kind, name: siteDevices.name, status: siteDevices.status, camera: siteDevices.camera, lastSeenAt: siteDevices.lastSeenAt, meta: siteDevices.meta }).from(siteDevices),
    db.select({ e: deviceEvents, name: siteDevices.name }).from(deviceEvents).innerJoin(siteDevices, eq(siteDevices.id, deviceEvents.deviceId)).orderBy(desc(deviceEvents.id)).limit(30),
    db.select({ id: documents.id, key: documents.fileKey, takenAt: documents.takenAt }).from(documents).where(and(eq(documents.folder, "camera"), gte(documents.takenAt, from))).orderBy(desc(documents.id)).limit(96),
  ]);
  return { devices, events: events.map(({ e, name }) => ({ ...e, name })), snapshots: snaps.filter((s) => s.takenAt && s.takenAt < to) };
});

/** Owner adds a board; the key is returned once, to put on the ESP32. */
export const POST = route("settings", async (user, req) => {
  const { device, key } = await createDevice(user, await body(req, DeviceInput));
  return { id: device.id, name: device.name, kind: device.kind, key };
});

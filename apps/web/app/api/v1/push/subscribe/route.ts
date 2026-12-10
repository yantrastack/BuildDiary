import { db, pushSubscriptions, eq, and } from "@site/db";
import { PushSubscribe, z } from "@site/shared";
import { route, body } from "@/lib/api";
import { vapid } from "@/lib/push";

/** Web Push public key for the browser. */
export const GET = route(null, async () => ({ publicKey: (await vapid()).publicKey }));

/** Register this phone (Expo token) or browser (Web Push) for alerts. Re-registering moves it to the person signed in now. */
export const POST = route(null, async (user, req) => {
  const s = await body(req, PushSubscribe);
  const endpoint = s.kind === "expo" ? s.token : s.endpoint;
  const keys = s.kind === "webpush" ? JSON.stringify(s.keys) : null;
  await db.insert(pushSubscriptions).values({ userId: user.id, kind: s.kind, endpoint, keys, deviceName: s.deviceName })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId: user.id, keys, deviceName: s.deviceName } });
  return { ok: true };
});

export const DELETE = route(null, async (user, req) => {
  const { endpoint } = await body(req, z.object({ endpoint: z.string().max(1000) }));
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.userId, user.id), eq(pushSubscriptions.endpoint, endpoint)));
  return { ok: true };
});

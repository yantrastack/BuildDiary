import { db, sessions, eq, and, desc } from "@site/db";
import { route } from "@/lib/api";

/** This person's signed-in phones, so a lost phone can be signed out. Ids are hashes, never tokens. */
export const GET = route(null, async (user) => db.select({ id: sessions.id, deviceName: sessions.deviceName, lastSeenAt: sessions.lastSeenAt, createdAt: sessions.createdAt })
  .from(sessions).where(and(eq(sessions.userId, user.id), eq(sessions.client, "app"))).orderBy(desc(sessions.lastSeenAt)));

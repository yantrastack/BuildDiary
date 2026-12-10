import { db, users, eq } from "@site/db";
import { PERMS, can, z } from "@site/shared";
import { route, body } from "@/lib/api";

const me = (u: { id: number; name: string; role: string; locale: string; hideMoney: boolean }) =>
  ({ id: u.id, name: u.name, role: u.role, locale: u.locale, hideMoney: u.hideMoney, perms: PERMS.filter((p) => can(u, p)) });

export const GET = route(null, async (user) => me(user));

export const PATCH = route(null, async (user, req) => {
  const { locale } = await body(req, z.object({ locale: z.enum(["en", "te"]) }));
  const [u] = await db.update(users).set({ locale }).where(eq(users.id, user.id)).returning();
  return me(u);
});

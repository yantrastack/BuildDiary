import { LoginInput, PERMS, can } from "@site/shared";
import { checkLogin, createAppToken } from "@/lib/auth";
import { fail, formError } from "@/lib/api";

/** Phone app sign-in: phone/email + PIN/password → a device token. Same lockout as the web (5 wrong tries = 15 minutes). */
export async function POST(req: Request) {
  const r = LoginInput.safeParse(await req.json().catch(() => null));
  if (!r.success) return fail(400, "INVALID", formError(r.error));
  const res = await checkLogin(r.data.identifier, r.data.password);
  if (!res.ok) return fail(401, "LOGIN_FAILED", res.error);
  const u = res.user;
  const token = await createAppToken(u.id, r.data.deviceName ?? null);
  return Response.json({ token, user: { id: u.id, name: u.name, role: u.role, locale: u.locale, hideMoney: u.hideMoney, perms: PERMS.filter((p) => can(u, p)) } });
}

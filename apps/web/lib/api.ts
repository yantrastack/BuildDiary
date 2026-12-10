import { headers, cookies } from "next/headers";
import { db, idempotencyKeys, and, eq, lt, type User } from "@site/db";
import { can, z, type Perm } from "@site/shared";
import { COOKIE, userFromToken } from "./auth";
import { SaveError } from "./save";
import { UploadError } from "./upload";

/** The signed-in person for an API call: the app's "Authorization: Bearer <token>", or the web's session cookie. */
export async function authenticate(): Promise<User | null> {
  const h = (await headers()).get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : (await cookies()).get(COOKIE)?.value;
  return token ? userFromToken(token) : null;
}

export const fail = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });

/** First problem in a zod error, as one sentence. */
export const formError = (e: z.ZodError) => { const i = e.issues[0]; return i ? `${i.path.join(".") || "input"}: ${i.message}` : "Check the details."; };

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const raw = await req.json().catch(() => { throw new SaveError("Send JSON."); });
  const r = schema.safeParse(raw);
  if (!r.success) throw new SaveError(formError(r.error));
  return r.data;
}

type Handler = (user: User, req: Request, params: Record<string, string>) => Promise<unknown>;

/**
 * Wraps every /api/v1 route: sign-in, permission, errors as { error: { code, message } }, and Idempotency-Key for writes,
 * so an offline retry from the app gets the first answer instead of creating a second row.
 */
export function route(perm: Perm | null, fn: Handler) {
  return async (req: Request, ctx?: { params?: Promise<Record<string, string | string[]>> }) => {
    const user = await authenticate();
    if (!user) return fail(401, "SIGNED_OUT", "Sign in again.");
    if (perm && !can(user, perm)) return fail(403, "NOT_ALLOWED", "You are not allowed to do this.");
    const key = req.method !== "GET" ? req.headers.get("idempotency-key")?.slice(0, 100) : null;
    if (key) {
      const seen = await db.select().from(idempotencyKeys).where(and(eq(idempotencyKeys.userId, user.id), eq(idempotencyKeys.key, key))).get();
      if (seen) return new Response(seen.response, { status: seen.status, headers: { "Content-Type": "application/json", "Idempotent-Replay": "true" } });
    }
    let status = 200, out: unknown;
    try {
      const p = Object.fromEntries(Object.entries((await ctx?.params) ?? {}).map(([k, v]) => [k, Array.isArray(v) ? v.join("/") : v]));
      out = await fn(user, req, p);
      if (out instanceof Response) return out;
    } catch (e) {
      if (e instanceof SaveError || e instanceof UploadError) { status = 400; out = { error: { code: "INVALID", message: e.message } }; }
      else { console.error(e); return fail(500, "SERVER", "Something went wrong. Try again."); }
    }
    const json = JSON.stringify(out ?? { ok: true });
    if (key) {
      await db.insert(idempotencyKeys).values({ key, userId: user.id, status, response: json }).onConflictDoNothing();
      if (Math.random() < 0.02) await db.delete(idempotencyKeys).where(lt(idempotencyKeys.createdAt, new Date(Date.now() - 7 * 864e5)));
    }
    return new Response(json, { status, headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" } });
  };
}

/** Hide money: drop these fields for people who may not see ₹. */
export function noMoney<T extends Record<string, unknown>>(user: User, row: T, fields: (keyof T)[]): T {
  if (can(user, "money")) return row;
  const copy = { ...row };
  for (const f of fields) delete copy[f];
  return copy;
}

import { revokeToken } from "@/lib/auth";

export async function POST(req: Request) {
  const h = req.headers.get("authorization") ?? "";
  if (h.startsWith("Bearer ")) await revokeToken(h.slice(7).trim());
  return Response.json({ ok: true });
}

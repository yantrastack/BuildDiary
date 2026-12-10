import { localSigOk, putFile, getFile } from "@/lib/storage";

/** Development only (no B2): the signed upload/download URLs point here. The signature in the URL is the permission. */
async function check(req: Request, params: Promise<{ key: string[] }>, method: string) {
  if (process.env.VERCEL) return null;
  const key = (await params).key.join("/"), q = new URL(req.url).searchParams;
  return q.get("m") === method && localSigOk(key, method, q.get("e") ?? "", q.get("s") ?? "") ? key : null;
}

export async function PUT(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = await check(req, params, "PUT");
  if (!key) return new Response("Link expired", { status: 403 });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > 200 * 1048576) return new Response("Too big", { status: 413 });
  await putFile(key, bytes, req.headers.get("content-type") ?? "application/octet-stream");
  return new Response(null, { status: 200 });
}

export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = await check(req, params, "GET");
  if (!key) return new Response("Link expired", { status: 403 });
  const bytes = await getFile(key);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]), { headers: { "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" } });
}

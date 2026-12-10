import { db, designAssets, eq } from "@site/db";
import { getFile, validKey } from "@/lib/storage";

const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** Public, like /design: only photos uploaded to the design studio (design/… keys that have an asset row). Never other documents. */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  if (!key.startsWith("design/") || !validKey(key)) return new Response("Not found", { status: 404 });
  const asset = await db.select({ id: designAssets.id }).from(designAssets).where(eq(designAssets.fileKey, key)).get();
  const mime = MIME[key.split(".").pop() ?? ""];
  if (!asset || !mime) return new Response("Not found", { status: 404 });
  const bytes = await getFile(key);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]), { headers: { "Content-Type": mime, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}

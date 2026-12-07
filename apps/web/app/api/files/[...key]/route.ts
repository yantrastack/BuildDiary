import { db, documents, eq } from "@site/db";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { folderPerm } from "@/lib/folders";
import { getFile, validKey } from "@/lib/storage";

/** Files are never public. Bills and loan papers also need the money permission; anyone may open their own upload. */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const user = await getUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  const key = (await params).key.join("/");
  if (!validKey(key)) return new Response("Not found", { status: 404 });
  const doc = await db.select().from(documents).where(eq(documents.fileKey, key)).get();
  if (!doc) return new Response("Not found", { status: 404 });
  const perm = folderPerm(doc.folder);
  const own = doc.uploadedBy === user.id;
  if (!own && (!can(user, "docs.view") && !can(user, "review") || (perm && !can(user, perm)))) return new Response("Not allowed", { status: 403 });
  const bytes = await getFile(key);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]), { headers: {
    "Content-Type": doc.mime, "Cache-Control": "private, max-age=86400", "Vary": "Cookie", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `inline; filename="${doc.title.replace(/[^\w .-]/g, "_")}"`,
  } });
}

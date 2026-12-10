import { db, documents, eq } from "@site/db";
import { can, canSeeFolder } from "@site/shared";
import { route, fail } from "@/lib/api";
import { signedUrl, validKey } from "@/lib/storage";

/** Permission check, then a 5-minute signed URL (redirect, or JSON with ?json), so the file downloads straight from storage. */
export const GET = route(null, async (user, req, p) => {
  if (!validKey(p.key)) return fail(404, "NOT_FOUND", "Not found.");
  const doc = await db.select().from(documents).where(eq(documents.fileKey, p.key)).get();
  if (!doc) return fail(404, "NOT_FOUND", "Not found.");
  const own = doc.uploadedBy === user.id;
  if (!own && ((!can(user, "docs.view") && !can(user, "review") && !can(user, "daily.view")) || !canSeeFolder(user, doc.folder))) return fail(403, "NOT_ALLOWED", "You can't open this file.");
  const signed = await signedUrl(doc.fileKey, "GET", 300);
  const url = signed.startsWith("/") ? new URL(signed, req.url).toString() : signed;
  // The app asks for JSON: a redirect would carry its Bearer header on to storage, which S3 refuses next to a signed query.
  return new URL(req.url).searchParams.has("json") ? { url, mime: doc.mime, title: doc.title } : Response.redirect(url, 302);
});

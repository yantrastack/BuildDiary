import { db, documents, users, eq, and, desc, lt, ne } from "@site/db";
import { FOLDERS, canSeeFolder } from "@site/shared";
import { route, fail } from "@/lib/api";

/** Folders with counts, or one folder's files (newest first, 40 at a time). */
export const GET = route("docs.view", async (user, req) => {
  const q = new URL(req.url).searchParams;
  const f = q.get("folder");
  if (!f) return FOLDERS.filter((x) => canSeeFolder(user, x.id)).map((x) => ({ id: x.id, label: x.label, hint: "hint" in x ? x.hint : null }));
  if (!canSeeFolder(user, f)) return fail(403, "NOT_ALLOWED", "You can't open this folder.");
  const before = Number(q.get("before")) || null;
  const rows = await db.select({ d: documents, by: users.name }).from(documents).leftJoin(users, eq(users.id, documents.uploadedBy))
    .where(and(eq(documents.folder, f), ne(documents.status, "rejected"), before ? lt(documents.id, before) : undefined)).orderBy(desc(documents.id)).limit(40);
  return { items: rows.map(({ d, by }) => ({ id: d.id, title: d.title, key: d.fileKey, mime: d.mime, size: d.size, status: d.status, by, createdAt: d.createdAt, takenAt: d.takenAt, lat: d.lat, lng: d.lng, durationS: d.durationS })),
    next: rows.length === 40 ? rows.at(-1)!.d.id : null };
});

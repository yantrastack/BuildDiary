import { db, documents, users, eq, desc } from "@site/db";
import { canSeeFolder } from "@site/shared";
import { route } from "@/lib/api";

export const GET = route("review", async (user) =>
  (await db.select({ d: documents, by: users.name }).from(documents).leftJoin(users, eq(users.id, documents.uploadedBy)).where(eq(documents.status, "review")).orderBy(desc(documents.id)))
    .filter(({ d }) => canSeeFolder(user, d.folder))
    .map(({ d, by }) => ({ id: d.id, title: d.title, folder: d.folder, key: d.fileKey, mime: d.mime, by, createdAt: d.createdAt, read: !!d.extracted, readError: d.extractError })));

import { db, issues, users, documents, eq, desc, and, inArray } from "@site/db";
import { IssueInput } from "@site/shared";
import { route, body } from "@/lib/api";
import { reportIssue } from "@/lib/site";

export const GET = route("issues.view", async () => {
  const list = await db.select({ i: issues, by: users.name }).from(issues).leftJoin(users, eq(users.id, issues.createdBy)).orderBy(desc(issues.id)).limit(60);
  const ids = list.map((x) => x.i.id);
  const media = ids.length ? await db.select({ id: documents.id, key: documents.fileKey, mime: documents.mime, linkId: documents.linkId }).from(documents)
    .where(and(eq(documents.linkType, "issue"), inArray(documents.linkId, ids))) : [];
  return list.map(({ i, by }) => ({ ...i, by, media: media.filter((m) => m.linkId === i.id) }));
});

export const POST = route("issues.write", async (user, req) => reportIssue(user, await body(req, IssueInput)));

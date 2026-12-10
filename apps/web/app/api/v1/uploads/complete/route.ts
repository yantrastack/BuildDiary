import { after } from "next/server";
import { UploadComplete, readerFor } from "@site/shared";
import { route, body } from "@/lib/api";
import { finishUpload, readDocument } from "@/lib/upload";
import { notifyRole } from "@/lib/push";

/** Step 2: the file is stored; create the document. Bills, permits and quotes are read by the AI after the answer is sent. */
export const POST = route("docs.upload", async (user, req) => {
  const doc = await finishUpload(user, await body(req, UploadComplete));
  if (doc.status === "review") after(async () => {
    if (readerFor(doc.folder) && !doc.extracted) await readDocument(doc).catch(() => null);
    await notifyRole(["owner", "family"], "review", String(doc.id), { title: "📥 Waiting for review", body: `${doc.title} from ${user.name}`, url: `/app/review/${doc.id}` }, user.id);
  });
  return { id: doc.id, key: doc.fileKey, status: doc.status };
});

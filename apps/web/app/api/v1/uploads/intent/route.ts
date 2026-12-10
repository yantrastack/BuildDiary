import { UploadIntent } from "@site/shared";
import { route, body } from "@/lib/api";
import { startUpload } from "@/lib/upload";

/** Step 1: ask for a signed URL, then PUT the file straight to storage. Local URLs come back absolute. */
export const POST = route("docs.upload", async (user, req) => {
  const r = await startUpload(user, await body(req, UploadIntent));
  return { ...r, url: r.url.startsWith("/") ? new URL(r.url, req.url).toString() : r.url };
});

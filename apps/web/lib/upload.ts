import { db, documents, quoteItems, eq, isNotNull, type User, type Doc } from "@site/db";
import { extractDocument } from "@site/ai";
import { putFile, newKey, ALLOWED_MIME, MAX_BYTES, getFile } from "./storage";
import { getAI } from "./settings";
import { readerFor } from "./folders";
import { audit } from "./audit";

export class UploadError extends Error {}

/** Store one file and its document row. Uploads from people marked "needs review", and anything the AI must read, wait in the inbox. */
export async function saveUpload(user: User, file: File, folder: string, opts: { title?: string; room?: string | null; tags?: string | null; linkType?: string; linkId?: number } = {}) {
  if (!(file instanceof File) || file.size === 0) throw new UploadError("Choose a photo or PDF first.");
  if (file.size > MAX_BYTES) throw new UploadError("That file is over 10 MB. Take the photo again or choose a smaller PDF.");
  const mime = file.type || "application/octet-stream";
  if (!ALLOWED_MIME.includes(mime)) throw new UploadError("Only photos (JPG, PNG, WEBP, HEIC) and PDFs can be added.");
  const key = newKey(folder, file.name);
  await putFile(key, new Uint8Array(await file.arrayBuffer()), mime);
  const status = readerFor(folder) || user.needsReview ? "review" : "ok";
  const [doc] = await db.insert(documents).values({
    folder, title: opts.title || file.name.replace(/\.\w+$/, "").slice(0, 120) || "Upload", fileKey: key, mime, size: file.size,
    room: opts.room ?? null, tags: opts.tags ?? null, status, linkType: opts.linkType ?? null, linkId: opts.linkId ?? null, uploadedBy: user.id,
  }).returning();
  await audit(user.id, "upload", "document", doc.id, { folder });
  return doc;
}

/** Run the AI reader for bills, permission papers and quotes. Saves the result (or the error) on the document; never touches bills/permits itself. */
export async function readDocument(doc: Doc) {
  const kind = readerFor(doc.folder);
  if (!kind) return doc;
  const ai = await getAI();
  let extracted: string | null = null, extractError: string | null = null;
  try {
    if (!ai.apiKey) throw new Error("AI reading is off: add an OpenRouter key in Settings. You can still type the details.");
    const bytes = await getFile(doc.fileKey);
    if (!bytes) throw new Error("The file could not be found.");
    let extraContext: string | undefined;
    if (kind === "quote") {
      const codes = await db.selectDistinct({ code: quoteItems.code, item: quoteItems.item }).from(quoteItems).where(isNotNull(quoteItems.code));
      extraContext = "Checklist codes:\n" + [...new Map(codes.map((c) => [c.code, `${c.code}: ${c.item}`])).values()].join("\n");
    }
    const { data, usage } = await extractDocument({ apiKey: ai.apiKey, model: ai.vision, kind, file: { name: doc.title, mime: doc.mime, base64: Buffer.from(bytes).toString("base64") }, extraContext });
    extracted = JSON.stringify(data);
    await audit(doc.uploadedBy, "ai_read", "document", doc.id, { kind, model: ai.vision, ...usage });
  } catch (e) {
    extractError = e instanceof Error ? e.message : String(e);
  }
  const [updated] = await db.update(documents).set({ extracted, extractError }).where(eq(documents.id, doc.id)).returning();
  return updated;
}

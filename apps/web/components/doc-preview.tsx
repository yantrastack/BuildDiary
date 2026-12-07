import type { Doc } from "@site/db";

export function DocPreview({ doc }: { doc: Pick<Doc, "fileKey" | "mime" | "title"> }) {
  const src = `/api/files/${doc.fileKey}`;
  if (doc.mime.startsWith("image/")) return <a href={src} target="_blank" className="paper" style={{ display: "block", padding: 8 }}><img src={src} alt={doc.title} /></a>;
  return <a className="btn wide" href={src} target="_blank">Open PDF: {doc.title}</a>;
}

import { notFound, redirect } from "next/navigation";
import { ctx, str, opt } from "@/lib/ctx";
import { folder, readerFor } from "@/lib/folders";
import { saveUpload, readDocument, UploadError } from "@/lib/upload";
import { can } from "@/lib/permissions";
import { requireUser } from "@/lib/auth";
import { AppBar } from "@/components/appbar";
import { FileInput } from "@/components/file-input";
import { Submit } from "@/components/submit";

async function upload(fd: FormData) {
  "use server";
  const user = await requireUser("docs.upload");
  const f = folder(str(fd, "folder"));
  if (!f) redirect("/app/add");
  const files = fd.getAll("file").filter((x): x is File => x instanceof File && x.size > 0);
  const back = (e: string) => redirect(`/app/add/${f.id}?error=${encodeURIComponent(e)}`);
  if (!files.length) back("Choose a photo or PDF first.");
  let docs;
  try {
    const reader = readerFor(f.id);
    docs = [];
    for (const file of reader ? files.slice(0, 1) : files.slice(0, 12)) {
      docs.push(await saveUpload(user, file, f.id, { title: files.length === 1 ? opt(fd, "title") ?? undefined : undefined, room: opt(fd, "room"), tags: opt(fd, "tags") }));
    }
    if (reader) await readDocument(docs[0]);
  } catch (e) {
    if (e instanceof UploadError) back(e.message);
    throw e;
  }
  if (readerFor(f.id) && can(user, "review")) redirect(`/app/review/${docs![0].id}`);
  if (docs!.some((d) => d.status === "review")) redirect("/app/add?sent=1");
  redirect(`/app/docs/${f.id}?added=${docs!.length}`);
}

export default async function AddKind({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<{ error?: string }> }) {
  const { t, locale } = await ctx("docs.upload");
  const { kind } = await params;
  const { error } = await searchParams;
  const f = folder(kind);
  if (!f) notFound();
  const reads = readerFor(f.id);
  return (<>
    <AppBar title={t(f.label)} back="/app/add" locale={locale} />
    <main>
      <form action={upload} className="form">
        <input type="hidden" name="folder" value={f.id} />
        {reads && <p className="note" style={{ marginTop: 0 }}>Take a clear photo of the whole {reads === "bill" ? "bill" : reads === "permit" ? "paper" : "quote page"} in good light. AI reads it, then you check before anything is saved.</p>}
        {error && <div className="err" role="alert">{error}</div>}
        <FileInput multiple={!reads} labels={{ photo: t("Take photo"), file: t("Choose file") }} />
        {!reads && <>
          <div><label htmlFor="title">Name (optional)</label><input id="title" name="title" placeholder={f.id === "photos" ? "e.g. Plinth beam, south side" : "e.g. Ground floor plan R2"} /></div>
          <div className="two form" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div><label htmlFor="room">Room / area</label><input id="room" name="room" placeholder="Kitchen, GF…" /></div>
            <div><label htmlFor="tags">Tags</label><input id="tags" name="tags" placeholder="steel, slab" /></div>
          </div>
        </>}
        <Submit pending={reads ? "Reading… (10–30 s)" : "Uploading…"}>{reads ? t("Check and save") : t("Upload")}</Submit>
      </form>
    </main>
  </>);
}


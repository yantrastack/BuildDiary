import { chat, AIError, type Part, type Usage } from "./openrouter";

const str = { type: ["string", "null"] };
const num = { type: ["number", "null"] };
const conf = { type: "string", enum: ["high", "low"] };
const obj = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });

export type BillData = {
  dealer: string | null; gstin: string | null; bill_no: string | null; date: string | null;
  items: { name: string; qty: number | null; unit: string | null; rate: number | null; amount: number | null }[];
  total: number | null; gst_amount: number | null;
  confidence: { dealer: "high" | "low"; bill_no: "high" | "low"; date: "high" | "low"; total: "high" | "low" };
  notes: string | null;
};
export type PermitData = {
  name: string | null; authority: string | null; ref_no: string | null; status: "Applied" | "Approved" | "Rejected" | null;
  applied_on: string | null; approved_on: string | null; expires_on: string | null; fee: number | null; notes: string | null;
};
export type QuoteData = {
  builder: string | null; date: string | null; type: "turnkey" | "labour" | null; total: number | null; area_sft: number | null;
  items: { code: string | null; category: string; item: string; spec: string; status: "inc" | "part" | "exc"; unclear: boolean }[];
  notes: string | null;
};

const KINDS = {
  bill: {
    schema: obj({
      dealer: str, gstin: str, bill_no: str, date: str,
      items: { type: "array", items: obj({ name: { type: "string" }, qty: num, unit: str, rate: num, amount: num }) },
      total: num, gst_amount: num,
      confidence: obj({ dealer: conf, bill_no: conf, date: conf, total: conf }),
      notes: str,
    }),
    prompt: `Read this Indian shop bill / invoice / receipt for a house construction (cement, steel, sand, bricks, electrical, plumbing, paint, tiles…).
It may be handwritten and may contain Telugu. Return:
- dealer: shop name. gstin if printed. bill_no as written. date as YYYY-MM-DD (Indian bills are DD-MM-YYYY).
- items: each line with qty, unit (bags, kg, loads, nos, sqft, rft, ltr…), rate and amount in rupees as plain numbers.
- total: final amount payable in rupees. gst_amount if shown.
- confidence: "low" for any field you had to guess or could not read clearly.
Use null when something is not on the bill. Never invent values.`,
  },
  permit: {
    schema: obj({
      name: str, authority: str, ref_no: str, status: { type: ["string", "null"], enum: ["Applied", "Approved", "Rejected", null] },
      applied_on: str, approved_on: str, expires_on: str, fee: num, notes: str,
    }),
    prompt: `Read this permission / approval / sanction paper for a house construction in Telangana (GWMC, TS-bPASS, TSNPDCL, water board, engineer certificates).
Return what it is (name), who issued it (authority), reference / permit number, status, dates as YYYY-MM-DD, fee paid in rupees, and a one-line note of any conditions.
Use null when not present. Never invent values.`,
  },
  quote: {
    schema: obj({
      builder: str, date: str, type: { type: ["string", "null"], enum: ["turnkey", "labour", null] }, total: num, area_sft: num,
      items: { type: "array", items: obj({ code: str, category: { type: "string" }, item: { type: "string" }, spec: { type: "string" }, status: { type: "string", enum: ["inc", "part", "exc"] }, unclear: { type: "boolean" } }) },
      notes: str,
    }),
    prompt: `Read this builder / mastri quotation for a G+1 house (often handwritten, may contain Telugu).
Return builder name, date (YYYY-MM-DD), type (turnkey = material + labour, labour = labour only), total in rupees, built-up area in sft.
items: one per specification line (brand, size, material, scope). Map each to the closest code from the checklist below when it fits, else code null.
status: inc if clearly included, part if partial or conditional, exc if explicitly excluded. unclear = true when handwriting was hard to read.
Use null when not present. Never invent values.`,
  },
} as const;

export type ExtractKind = keyof typeof KINDS;

export function parseJson<T>(text: string): T {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end < start) throw new AIError("The model did not return JSON.");
  return JSON.parse(cleaned.slice(start, end + 1)) as T;
}

/** Reads a photo or PDF with a vision model and returns structured fields. Saves nothing. */
export async function extractDocument<K extends ExtractKind>(opts: {
  apiKey: string; model: string; kind: K;
  file: { name: string; mime: string; base64: string };
  extraContext?: string; fetchImpl?: typeof fetch;
}): Promise<{ data: K extends "bill" ? BillData : K extends "permit" ? PermitData : QuoteData; usage: Usage }> {
  const k = KINDS[opts.kind];
  const dataUrl = `data:${opts.file.mime};base64,${opts.file.base64}`;
  const filePart: Part = opts.file.mime === "application/pdf"
    ? { type: "file", file: { filename: opts.file.name, file_data: dataUrl } }
    : { type: "image_url", image_url: { url: dataUrl } };
  const { message, usage } = await chat(opts.apiKey, {
    model: opts.model,
    messages: [{ role: "user", content: [{ type: "text", text: k.prompt + (opts.extraContext ? `\n\n${opts.extraContext}` : "") }, filePart] }],
    response_format: { type: "json_schema", json_schema: { name: opts.kind, strict: true, schema: k.schema } },
  }, opts.fetchImpl);
  return { data: parseJson(message.content ?? ""), usage };
}

/** Telugu / English voice note → text, using an audio-capable model. */
export async function transcribe(opts: { apiKey: string; model: string; base64: string; format: string; fetchImpl?: typeof fetch }) {
  const { message, usage } = await chat(opts.apiKey, {
    model: opts.model,
    messages: [{ role: "user", content: [
      { type: "text", text: "Transcribe this voice note from a house construction site. It may be Telugu, English or mixed. Return only the transcript in the spoken language." },
      { type: "input_audio", input_audio: { data: opts.base64, format: opts.format } },
    ] }],
  }, opts.fetchImpl);
  return { text: (message.content ?? "").trim(), usage };
}

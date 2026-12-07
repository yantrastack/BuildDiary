import crypto from "node:crypto";
import { after } from "next/server";
import { db, users, eq, like } from "@site/db";
import { transcribe } from "@site/ai";
import { getSetting, getAI } from "@/lib/settings";
import { send, download, tg } from "@/lib/telegram";
import { ask } from "@/lib/agent";
import { daySummary, duesText } from "@/lib/summary";
import { saveUpload, readDocument } from "@/lib/upload";
import { can } from "@/lib/permissions";

type Msg = { chat: { id: number }; text?: string; caption?: string; photo?: { file_id: string; file_size?: number }[]; voice?: { file_id: string; mime_type?: string };
  document?: { file_id: string; file_name?: string; mime_type?: string } };

const HELP = `Site Diary bot
/today: today's status
/dues: what we owe dealers
Send a photo: saved to site photos. Write "bill" in the caption to read it as a bill.
Send a voice note or any question (Telugu or English): the AI helper answers from our records.`;

const same = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function POST(req: Request) {
  const secret = await getSetting("telegram_secret");
  if (!secret || !same(req.headers.get("x-telegram-bot-api-secret-token") ?? "", secret)) return new Response("no", { status: 401 });
  const update = (await req.json()) as { message?: Msg };
  const m = update.message;
  if (m) after(() => handle(m).catch((e) => send(m.chat.id, `Something went wrong: ${e instanceof Error ? e.message : e}`).catch(() => {})));
  return Response.json({ ok: true }); // answer Telegram at once; the work runs after
}

async function handle(m: Msg) {
  const chatId = String(m.chat.id);
  const text = (m.text ?? "").trim();
  const link = text.match(/^\/(?:link|start)\s+(\d{6})$/);
  if (link) {
    const u = await db.select().from(users).where(like(users.telegramLinkCode, `${link[1]}@%`)).get();
    const expires = Number(u?.telegramLinkCode?.split("@")[1] ?? 0);
    if (!u || !u.active || expires < Date.now()) return send(chatId, "That code is not valid. Make a new one in the app: More → Connect Telegram.");
    await db.update(users).set({ telegramChatId: chatId, telegramLinkCode: null }).where(eq(users.id, u.id));
    return send(chatId, `Linked to ${u.name}. ${HELP}`);
  }
  const user = await db.select().from(users).where(eq(users.telegramChatId, chatId)).get();
  if (!user || !user.active) return send(chatId, "This chat is not linked yet. In the app open More → Connect Telegram, then send /link with the 6-digit code.");

  if (text === "/today") return send(chatId, await daySummary(user));
  if (text === "/dues") return send(chatId, await duesText(user));
  if (text === "/help" || text === "/start") return send(chatId, HELP);

  const photo = m.photo?.at(-1);
  const pdf = m.document?.mime_type === "application/pdf" || m.document?.mime_type?.startsWith("image/") ? m.document : null;
  if (photo || pdf) {
    if (!can(user, "docs.upload")) return send(chatId, "You can't upload files. Ask the owner.");
    const isBill = /bill|బిల్లు|receipt|invoice/i.test(m.caption ?? "") && can(user, "docs.upload");
    const { bytes } = await download((photo ?? pdf)!.file_id);
    const mime = photo ? "image/jpeg" : pdf!.mime_type!;
    const file = new File([bytes], photo ? `telegram-${Date.now()}.jpg` : pdf!.file_name ?? "document.pdf", { type: mime });
    const doc = await saveUpload(user, file, isBill ? "bills" : "photos", { title: m.caption?.slice(0, 120) || undefined });
    if (!isBill) return send(chatId, doc.status === "review" ? "📷 Saved. The family will check it." : "📷 Saved to site photos.");
    const read = await readDocument(doc);
    if (read.extractError) return send(chatId, `🧾 Bill saved for review. AI could not read it: ${read.extractError}`);
    const d = JSON.parse(read.extracted ?? "{}") as { dealer?: string; bill_no?: string; total?: number };
    return send(chatId, `🧾 Bill read: ${d.dealer ?? "?"}, no. ${d.bill_no ?? "?"}${can(user, "money") && d.total ? `, ₹${d.total.toLocaleString("en-IN")}` : ""}.\nOpen the app Inbox to check and save it.`);
  }

  let question = text;
  if (m.voice) {
    const ai = await getAI();
    const { bytes } = await download(m.voice.file_id);
    const r = await transcribe({ apiKey: ai.apiKey, model: ai.speech, base64: Buffer.from(bytes).toString("base64"), format: "ogg" });
    question = r.text;
    if (!question) return send(chatId, "I couldn't hear that. Try again or type it.");
    await send(chatId, `🎙 "${question}"`);
  }
  if (!question) return send(chatId, HELP);
  if (!can(user, "agent")) return send(chatId, "The AI helper is not on for your role. Try /today.");
  await tg("sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => {});
  const r = await ask(user, [{ role: "user", content: question }], "telegram");
  return send(chatId, r.text);
}

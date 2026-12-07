import { getSetting } from "./settings";

async function token() {
  const t = await getSetting("telegram_token");
  if (!t) throw new Error("Telegram bot token is not set.");
  return t;
}

export async function tg<T = unknown>(method: string, body: Record<string, unknown>, tok?: string): Promise<T> {
  const res = await fetch(`https://api.telegram.org/bot${tok ?? (await token())}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const j = (await res.json()) as { ok: boolean; result: T; description?: string };
  if (!j.ok) throw new Error(`Telegram: ${j.description ?? res.status}`);
  return j.result;
}

/** Plain text, split under Telegram's 4096-character limit. */
export async function send(chatId: string | number, text: string) {
  for (let i = 0; i < text.length; i += 3900) await tg("sendMessage", { chat_id: chatId, text: text.slice(i, i + 3900) });
}

export async function download(fileId: string) {
  const tok = await token();
  const f = await tg<{ file_path: string; file_size?: number }>("getFile", { file_id: fileId }, tok);
  const res = await fetch(`https://api.telegram.org/file/bot${tok}/${f.file_path}`, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error("Could not download the file from Telegram.");
  return { bytes: new Uint8Array(await res.arrayBuffer()), path: f.file_path };
}

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { db, settings, eq, dataDir } from "@site/db";

const SECRET_KEYS = new Set(["openrouter_key", "telegram_token", "telegram_secret", "vapid_private"]);

function appKey() {
  let secret = process.env.APP_SECRET;
  if (!secret) {
    if (process.env.VERCEL) throw new Error("APP_SECRET is not set. Add a long random string in Vercel project settings.");
    const f = path.join(dataDir(), "app-secret"); // dev only: a random secret kept next to the local database
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString("hex"), { mode: 0o600 });
    secret = fs.readFileSync(f, "utf8");
  }
  return crypto.createHash("sha256").update(secret).digest();
}

/** Short signature for URLs this server hands out (local uploads in development). */
export const hmac = (text: string) => crypto.createHmac("sha256", appKey()).update(text).digest("base64url").slice(0, 32);

export function encrypt(text: string) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", appKey(), iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return `v1:${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${enc.toString("base64")}`;
}

export function decrypt(blob: string) {
  const [v, iv, tag, enc] = blob.split(":");
  if (v !== "v1") throw new Error("Unknown secret format");
  const d = crypto.createDecipheriv("aes-256-gcm", appKey(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(enc, "base64")), d.final()]).toString("utf8");
}

export async function getSetting(key: string): Promise<string | null> {
  const row = await db.select().from(settings).where(eq(settings.key, key)).get();
  if (!row) return null;
  if (!SECRET_KEYS.has(key)) return row.value;
  try { return decrypt(row.value); } catch { return null; }
}

export async function setSetting(key: string, value: string | null) {
  if (value === null || value === "") { await db.delete(settings).where(eq(settings.key, key)); return; }
  const v = SECRET_KEYS.has(key) ? encrypt(value) : value;
  await db.insert(settings).values({ key, value: v }).onConflictDoUpdate({ target: settings.key, set: { value: v } });
}

export const DEFAULT_MODELS = {
  chat: "anthropic/claude-haiku-5.5",
  vision: "anthropic/claude-sonnet-5.5",
  speech: "google/gemini-3.8-flash",
};

export async function getAI() {
  const [key, chat, vision, speech] = await Promise.all(["openrouter_key", "model_chat", "model_vision", "model_speech"].map(getSetting));
  return {
    apiKey: key || process.env.OPENROUTER_API_KEY || "",
    chat: chat || DEFAULT_MODELS.chat,
    vision: vision || DEFAULT_MODELS.vision,
    speech: speech || DEFAULT_MODELS.speech,
  };
}

export const mask = (s: string | null) => (s ? `••••${s.slice(-4)}` : "");

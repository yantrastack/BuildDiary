import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { AwsClient } from "aws4fetch";
import { dataDir } from "@site/db";

const KEY_RE = /^[a-z]+\/\d{4}-\d{2}\/[A-Za-z0-9._-]+$/;
export const validKey = (k: string) => KEY_RE.test(k) && !k.includes("..");

export function newKey(folder: string, filename: string) {
  const ext = (path.extname(filename).toLowerCase().match(/^\.[a-z0-9]{1,5}$/)?.[0]) ?? "";
  return `${folder.replace(/[^a-z]/g, "") || "misc"}/${new Date().toISOString().slice(0, 7)}/${crypto.randomBytes(9).toString("base64url")}${ext}`;
}

// Backblaze B2 over its S3 API. Needs a bucket-scoped application key: the master key is refused by S3.
function b2() {
  const { B2_REGION: region, B2_KEY_ID: id, B2_APP_KEY: secret, B2_BUCKET: bucket } = process.env;
  if (!region || !id || !secret || !bucket) return null;
  return { client: new AwsClient({ accessKeyId: id, secretAccessKey: secret, service: "s3", region }), base: `https://s3.${region}.backblazeb2.com/${bucket}` };
}

const localPath = (key: string) => path.join(dataDir(), "uploads", key);

export async function putFile(key: string, bytes: Uint8Array<ArrayBuffer>, mime: string) {
  if (!validKey(key)) throw new Error("Bad file key");
  const remote = b2();
  if (remote) {
    const res = await remote.client.fetch(`${remote.base}/${key}`, { method: "PUT", body: bytes, headers: { "Content-Type": mime } });
    if (!res.ok) throw new Error(`Upload failed (${res.status})`);
    return;
  }
  if (process.env.VERCEL) throw new Error("File storage is not set up. Add the B2_* settings in Vercel.");
  await fs.mkdir(path.dirname(localPath(key)), { recursive: true });
  await fs.writeFile(localPath(key), bytes);
}

export async function getFile(key: string): Promise<Uint8Array | null> {
  if (!validKey(key)) return null;
  const remote = b2();
  if (remote) {
    const res = await remote.client.fetch(`${remote.base}/${key}`);
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  }
  try { return new Uint8Array(await fs.readFile(localPath(key))); } catch { return null; }
}

export async function deleteFile(key: string) {
  if (!validKey(key)) return;
  const remote = b2();
  if (remote) { await remote.client.fetch(`${remote.base}/${key}`, { method: "DELETE" }); return; }
  await fs.rm(localPath(key), { force: true });
}

export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];
export const MAX_BYTES = 10 * 1024 * 1024;

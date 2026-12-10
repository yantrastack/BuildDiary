import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL = ":memory:";
const hdrs = new Map<string, string>();
vi.mock("next/headers", () => ({ headers: async () => ({ get: (k: string) => hdrs.get(k) ?? null }), cookies: async () => ({ get: () => undefined }) }));
vi.mock("./push", () => ({ notifyRole: vi.fn(async () => 0), notify: vi.fn(async () => 0) }));

const { db, users, siteDevices, deviceEvents, documents, eq } = await import("@site/db");
const { migrate } = await import("../../../packages/db/node_modules/drizzle-orm/libsql/migrator.js");
const { route, noMoney } = await import("./api");
const { createAppToken } = await import("./auth");
const { createDevice, deviceFrom, heartbeat, watchDevices } = await import("./devices");
const { sniff, localSigOk, signedUrl, putFile, deleteFile, newKey } = await import("./storage");
const { startUpload, finishUpload, UploadError } = await import("./upload");
const { SaveError } = await import("./save");

let owner: typeof users.$inferSelect, mason: typeof users.$inferSelect;
beforeAll(async () => {
  await migrate(db, { migrationsFolder: path.join(import.meta.dirname, "../../../packages/db/drizzle") });
  [owner] = await db.insert(users).values({ name: "Owner", email: "o@x.in", passwordHash: "x", role: "owner" }).returning();
  [mason] = await db.insert(users).values({ name: "Mastri", phone: "9000000001", passwordHash: "x", role: "mason" }).returning();
});
const call = (h: ReturnType<typeof route>, init: RequestInit & { token?: string; key?: string } = {}) => {
  hdrs.clear();
  if (init.token) hdrs.set("authorization", `Bearer ${init.token}`);
  const r = new Request("http://x/api/v1/t", { method: init.method ?? "GET", body: init.body, headers: init.key ? { "idempotency-key": init.key } : {} });
  return h(r); // routes without [params] get no context params, like Next does
};

describe("api route wrapper", () => {
  it("needs a token, checks permission, and replays a retried write", async () => {
    const tOwner = await createAppToken(owner.id, "Pixel"), tMason = await createAppToken(mason.id, null);
    let n = 0;
    const h = route("money", async () => ({ n: ++n }));
    expect((await call(h)).status).toBe(401);
    expect((await call(h, { token: tMason })).status).toBe(403);
    const a = await (await call(h, { token: tOwner, method: "POST", key: "k1" })).json();
    const b = await call(h, { token: tOwner, method: "POST", key: "k1" });
    expect(b.headers.get("idempotent-replay")).toBe("true");
    expect(await b.json()).toEqual(a);
    expect(n).toBe(1);
  });
  it("turns a SaveError into a 400 with a message", async () => {
    const t = await createAppToken(owner.id, null);
    const r = await call(route(null, async () => { throw new SaveError("Only ₹10 is due."); }), { token: t });
    expect(r.status).toBe(400);
    expect((await r.json()).error.message).toBe("Only ₹10 is due.");
  });
  it("hides money fields from people who may not see ₹", () => {
    expect(noMoney(mason, { item: "Cement", rate: 380 }, ["rate"])).toEqual({ item: "Cement" });
    expect(noMoney(owner, { item: "Cement", rate: 380 }, ["rate"])).toEqual({ item: "Cement", rate: 380 });
  });
});

describe("site devices", () => {
  it("knows its key, logs a boot, and is marked down once when quiet", async () => {
    const { device, key } = await createDevice(owner, { kind: "esp32", name: "Watcher" });
    await expect(createDevice(mason, { kind: "esp32", name: "X" })).rejects.toBeInstanceOf(SaveError);
    const req = (k: string) => new Request("http://x", { headers: { authorization: `Device ${k}` } });
    expect(await deviceFrom(req("sd_wrong"))).toBeNull();
    const d = (await deviceFrom(req(key)))!;
    await heartbeat(d, { uptimeS: 10, camera: "up" });
    await db.update(siteDevices).set({ lastSeenAt: new Date(Date.now() - 10 * 6e4) }).where(eq(siteDevices.id, device.id));
    expect(await watchDevices()).toBe(1);
    expect(await watchDevices()).toBe(0);
    const kinds = (await db.select().from(deviceEvents).where(eq(deviceEvents.deviceId, device.id))).map((e) => e.kind);
    expect(kinds).toEqual(["boot", "down"]);
    await heartbeat((await deviceFrom(req(key)))!, { uptimeS: 900, camera: "up" });
    expect((await db.select().from(siteDevices).where(eq(siteDevices.id, device.id)).get())!.status).toBe("up");
  });
});

const stored: string[] = [];
const done = (key: string, more = {}) => ({ key, title: null, room: null, tags: null, ...more });
afterAll(() => Promise.all(stored.map(deleteFile)));

describe("direct uploads", () => {
  it("checks file type by its first bytes", () => {
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg")).toBe(true);
    expect(sniff(new TextEncoder().encode("MZ......"), "image/jpeg")).toBe(false);
    expect(sniff(new TextEncoder().encode("%PDF-1.7"), "application/pdf")).toBe(true);
    expect(sniff(new TextEncoder().encode("\0\0\0\x18ftypmp42"), "video/mp4")).toBe(true);
  });
  it("signs local URLs and refuses a changed method or key", async () => {
    const key = newKey("photos", "a.jpg"), other = newKey("photos", "a.jpg");
    const u = new URL(await signedUrl(key, "PUT", 60), "http://x");
    const [e, s] = [u.searchParams.get("e")!, u.searchParams.get("s")!];
    expect(localSigOk(key, "PUT", e, s)).toBe(true);
    expect(localSigOk(key, "GET", e, s)).toBe(false);
    expect(localSigOk(other, "PUT", e, s)).toBe(false);
    expect(localSigOk(key, "PUT", String(Date.now() - 1), s)).toBe(false);
  });
  it("creates the document once, only after a real file arrived", async () => {
    await expect(startUpload(owner, { folder: "photos", name: "a.exe", mime: "application/x-msdownload", size: 10 })).rejects.toBeInstanceOf(UploadError);
    await expect(startUpload(owner, { folder: "photos", name: "v.mp4", mime: "video/mp4", size: 300 * 1048576 })).rejects.toBeInstanceOf(UploadError);
    const it1 = await startUpload(owner, { folder: "photos", name: "slab.jpg", mime: "image/jpeg", size: 4 });
    await expect(finishUpload(owner, done(it1.key))).rejects.toBeInstanceOf(UploadError); // nothing PUT yet
    await putFile(it1.key, new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "image/jpeg");
    await expect(finishUpload(mason, done(it1.key))).rejects.toBeInstanceOf(UploadError); // someone else's upload
    const doc = await finishUpload(owner, done(it1.key, { lat: 17.97, lng: 79.59 }));
    const again = await finishUpload(owner, done(it1.key));
    expect(again.id).toBe(doc.id);
    expect(doc.lat).toBe(17.97);
    expect((await db.select().from(documents).where(eq(documents.fileKey, it1.key))).length).toBe(1);
    stored.push(it1.key);
  });
});

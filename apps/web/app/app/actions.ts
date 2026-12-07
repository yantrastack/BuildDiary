"use server";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, users, eq } from "@site/db";
import { requireUser, logout } from "@/lib/auth";

export async function setLocale(fd: FormData) {
  const user = await requireUser();
  const locale = fd.get("locale") === "te" ? "te" : "en";
  await db.update(users).set({ locale }).where(eq(users.id, user.id));
  revalidatePath("/", "layout");
}

export async function setTheme(fd: FormData) {
  await requireUser();
  const v = String(fd.get("theme"));
  const jar = await cookies();
  if (v === "dark" || v === "light") jar.set("theme", v, { path: "/", maxAge: 31536000, sameSite: "lax" });
  else jar.delete("theme");
  revalidatePath("/", "layout");
}

export async function signOut() {
  await logout();
  redirect("/login");
}

/** A 6-digit code, valid 15 minutes, that links this person's Telegram chat. Stored as "code@expiryMs". */
export async function telegramCode() {
  const user = await requireUser();
  const code = String(crypto.randomInt(100000, 1000000));
  await db.update(users).set({ telegramLinkCode: `${code}@${Date.now() + 15 * 6e4}` }).where(eq(users.id, user.id));
  revalidatePath("/app/more");
}

export async function telegramUnlink() {
  const user = await requireUser();
  await db.update(users).set({ telegramChatId: null, telegramLinkCode: null }).where(eq(users.id, user.id));
  revalidatePath("/app/more");
}

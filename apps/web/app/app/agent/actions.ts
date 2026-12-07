"use server";
import type { Message } from "@site/ai";
import { requireUser } from "@/lib/auth";
import { ask } from "@/lib/agent";

export type Turn = { role: "user" | "assistant"; text: string };

export async function askHelper(history: Turn[]) {
  const user = await requireUser("agent");
  const messages: Message[] = history.slice(-12).map((t) => ({ role: t.role, content: String(t.text).slice(0, 4000) }) as Message);
  return ask(user, messages, "web");
}

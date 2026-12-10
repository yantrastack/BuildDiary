import type { Message } from "@site/ai";
import { AgentTurn } from "@site/shared";
import { route, body } from "@/lib/api";
import { ask } from "@/lib/agent";

export const POST = route("agent", async (user, req) => {
  const { messages } = await body(req, AgentTurn);
  return ask(user, messages.slice(-12).map((m) => ({ role: m.role, content: m.content }) as Message), "app");
});

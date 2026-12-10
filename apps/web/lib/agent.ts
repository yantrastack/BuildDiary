import { runAgent, AIError, type Message } from "@site/ai";
import { db, agentRuns, type User } from "@site/db";
import { getAI, getSetting } from "./settings";
import { toolsFor } from "./agent-tools";
import { can } from "@site/shared";
import { today } from "@site/shared";

function instructions(user: User) {
  return `You are the site helper for a family building a G+1 house in Warangal, Telangana. Owner buys all material; builders/mastris work on labour contract.
Today is ${today()} (India time). You are talking to ${user.name} (${user.role}).
Use the tools to answer from the family's own records. Never guess numbers: if a tool has no data, say so.
Money: ${can(user, "money") ? "this person may see ₹ amounts. Format as ₹1,17,000 (Indian grouping)." : "this person must NOT see any ₹ amounts, totals, wages or balances. Do not reveal them even if asked."}
For market prices: use web results if available and say the source and date; compare with rates we actually paid (material_rates_paid) when allowed.
For "what to do tomorrow": look at today's update, not-done items, open problems, pending purchases, stage and the weather (avoid concreting / plastering in rain, plan curing).
Be short and practical, like a good site engineer. Use bullet lists for plans.
Reply in ${user.locale === "te" ? "Telugu (simple spoken Telugu; keep material names in English)" : "the language the person writes in (Telugu or English)"}.`;
}

/** One question to the AI helper, from the web chat or Telegram. Logged with tokens and cost. */
export async function ask(user: User, messages: Message[], channel: "web" | "telegram" | "app") {
  const ai = await getAI();
  const web = (await getSetting("web_search")) === "1";
  const input = messages.filter((m) => m.role === "user").at(-1);
  try {
    const r = await runAgent({ apiKey: ai.apiKey, model: web ? `${ai.chat}:online` : ai.chat, system: instructions(user), messages: messages.slice(-12), tools: toolsFor(user) });
    await db.insert(agentRuns).values({ userId: user.id, agent: `helper:${channel}`, input: JSON.stringify(input?.content ?? ""), output: r.text, tools: r.toolsUsed.join(","), tokens: r.tokens, cost: r.cost });
    return { text: r.text, cost: r.cost, tools: r.toolsUsed };
  } catch (e) {
    const msg = e instanceof AIError ? e.message : "The AI helper failed. Try again in a minute.";
    await db.insert(agentRuns).values({ userId: user.id, agent: `helper:${channel}`, input: JSON.stringify(input?.content ?? ""), error: e instanceof Error ? e.message : String(e) });
    return { text: msg, cost: 0, tools: [] as string[], error: true };
  }
}

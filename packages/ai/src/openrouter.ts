export type Part =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "file"; file: { filename: string; file_data: string } }
  | { type: "input_audio"; input_audio: { data: string; format: string } };

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
export type Message =
  | { role: "system" | "user"; content: string | Part[] }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export type Usage = { tokens: number; cost: number };

export class AIError extends Error {}

const URL_BASE = "https://openrouter.ai/api/v1";

/** OpenAI-compatible chat call to OpenRouter. Asks OpenRouter to include token usage and cost. */
export async function chat(apiKey: string, body: Record<string, unknown>, fetchImpl: typeof fetch = fetch) {
  if (!apiKey) throw new AIError("No OpenRouter API key. Add one in Settings → AI.");
  const res = await fetchImpl(`${URL_BASE}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "X-Title": "BuildDiary" },
    body: JSON.stringify({ ...body, usage: { include: true } }),
  });
  if (!res.ok) throw new AIError(`OpenRouter ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as {
    choices?: { message: { content: string | null; tool_calls?: ToolCall[] } }[];
    usage?: { total_tokens?: number; cost?: number };
    error?: { message: string };
  };
  if (data.error) throw new AIError(data.error.message);
  const message = data.choices?.[0]?.message;
  if (!message) throw new AIError("The model returned no answer.");
  return { message, usage: { tokens: data.usage?.total_tokens ?? 0, cost: data.usage?.cost ?? 0 } };
}

export type ModelInfo = { id: string; name: string; inputs: string[] };

export async function listModels(fetchImpl: typeof fetch = fetch): Promise<ModelInfo[]> {
  const res = await fetchImpl(`${URL_BASE}/models`);
  if (!res.ok) throw new AIError(`Could not load models (${res.status}).`);
  const { data } = (await res.json()) as { data: { id: string; name: string; architecture?: { input_modalities?: string[] } }[] };
  return data.filter((m) => !m.id.endsWith(":batch")).map((m) => ({ id: m.id, name: m.name, inputs: m.architecture?.input_modalities ?? ["text"] }));
}

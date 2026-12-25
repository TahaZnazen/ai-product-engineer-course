/** Calls a real model from the page, with the reader's own key. There is no server in between: the key goes only to its provider. */
export type Provider = "claude" | "gemini";
export type Answer = { text: string; model: string; tokensIn: number; tokensOut: number; ms: number; /** The answer was cut off, or the model refused. */ note?: string };
export type Ask = { prompt: string; system?: string; maxTokens?: number; signal?: AbortSignal };
export const providers: Record<Provider, { name: string; keys: string; host: string; start: string }> = {
  claude: { name: "Claude", keys: "https://platform.claude.com/settings/keys", host: "api.anthropic.com", start: "sk-ant-" },
  gemini: { name: "Gemini", keys: "https://aistudio.google.com/apikey", host: "generativelanguage.googleapis.com", start: "" },
};

/** An error with a sentence that helps the reader. It never contains the key. */
export class AiError extends Error {}
const say = (provider: Provider, status: number | undefined, detail = "") => {
  const { name, host } = providers[provider];
  return new AiError(status === undefined ? `This page can't reach ${host}. Either you are offline, or the site that shows this page blocks calls to other addresses. Then run the course on your own computer.`
    : status === 401 && /cors/i.test(detail) ? `The settings of your ${name} organization don't allow calls from a browser. Use a key of another organization.`
    : status === 401 || (status === 400 && /api key/i.test(detail)) ? `${name} doesn't accept this key. Check that you copied all of it and that it wasn't deleted.`
    : status === 403 ? `${name} refuses this key for this request. It may be limited to other sites or services.`
    : status === 404 ? `${name} doesn't know this model any more. Choose another one.`
    : status === 429 ? `${name} says that a limit is reached: too many requests, or no credit left.`
    : status >= 500 ? `${name} has a problem at the moment (${status}). Try again in a minute.`
    : `${name} answered with ${status}. ${detail.slice(0, 200)}`);
};

/** The official SDK is loaded only when somebody uses a key. */
async function claude<T>(key: string, work: (client: InstanceType<typeof import("@anthropic-ai/sdk").default>) => Promise<T>): Promise<T> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  // Allowed here because it is the reader's own key in the reader's own browser. Never do this with the key of a company.
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1 });
  try { return await work(client); } catch (e) {
    if (e instanceof Anthropic.APIUserAbortError) throw e;
    if (e instanceof Anthropic.APIConnectionError) throw say("claude", undefined);
    if (e instanceof Anthropic.APIError) throw say("claude", e.status, e.message.replaceAll(key, "[key]"));
    throw e;
  }
}
async function gemini(key: string, path: string, body?: object, signal?: AbortSignal) {
  let r: Response;
  try {
    r = await fetch(`https://${providers.gemini.host}/v1beta/${path}`, { method: body ? "POST" : "GET", headers: { "x-goog-api-key": key, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body), signal });
  } catch (e) { if (signal?.aborted) throw e; throw say("gemini", undefined); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw say("gemini", r.status, String(data?.error?.message ?? "").replaceAll(key, "[key]"));
  return data;
}

/** The models that this key can use. This call costs nothing, so it is also the test of the key. */
export async function models(provider: Provider, key: string): Promise<string[]> {
  if (provider === "claude") return claude(key, async (c) => { const ids: string[] = []; for await (const m of c.models.list({ limit: 100 })) ids.push(m.id); return ids; });
  const data = await gemini(key, "models?pageSize=1000");
  return ((data.models ?? []) as { name: string; supportedGenerationMethods?: string[] }[]).filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => m.name.replace(/^models\//, "")).filter((id) => /^gemini-/.test(id) && !/image|tts|audio|live|embedding|robotics|computer/.test(id));
}
/** The model that is chosen at first. The list comes from the provider, so no name here can get old silently. */
export function suggest(provider: Provider, ids: string[]) {
  if (provider === "claude") return ids.find((id) => id === "claude-opus-5-6") ?? ids[0];
  const flash = ids.filter((id) => /^gemini-[\d.]+-flash$/.test(id)).sort((a, b) => parseFloat(b.slice(7)) - parseFloat(a.slice(7)));
  return flash[0] ?? ids[0];
}

export async function ask(provider: Provider, key: string, model: string, { prompt, system, maxTokens = 4000, signal }: Ask): Promise<Answer> {
  const t = performance.now();
  if (provider === "claude") return claude(key, async (c) => {
    const r = await c.messages.create({ model, max_tokens: maxTokens, ...(system ? { system } : {}), messages: [{ role: "user", content: prompt }] }, { signal });
    const text = r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const u = r.usage;
    return { text, model: r.model, tokensIn: u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), tokensOut: u.output_tokens, ms: performance.now() - t, note: r.stop_reason === "max_tokens" ? `Cut off at the limit of ${maxTokens} tokens.` : r.stop_reason === "refusal" ? "The model refused this request." : undefined };
  });
  const r = await gemini(key, `models/${encodeURIComponent(model)}:generateContent`, { contents: [{ role: "user", parts: [{ text: prompt }] }], ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}), generationConfig: { maxOutputTokens: maxTokens } }, signal);
  const c = r.candidates?.[0], u = r.usageMetadata ?? {};
  const text = ((c?.content?.parts ?? []) as { text?: string; thought?: boolean }[]).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
  return { text, model: r.modelVersion ?? model, tokensIn: u.promptTokenCount ?? 0, tokensOut: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0), ms: performance.now() - t, note: c?.finishReason === "MAX_TOKENS" ? `Cut off at the limit of ${maxTokens} tokens.` : c?.finishReason === "STOP" ? undefined : `No complete answer: ${c?.finishReason ?? r.promptFeedback?.blockReason ?? "unknown reason"}.` };
}

/** The key and the chosen model. Kept until the tab closes, or in this browser if the reader wants that. Separate from the progress. */
export type Saved = { key: string; models: string[]; model: string; keep: boolean };
export type Keys = Partial<Record<Provider, Saved>>;
const NAME = "course-keys";
const none: Keys = {};
let state: Keys | undefined;
const listeners = new Set<() => void>();
const from = (s: () => Storage): Keys => { try { return JSON.parse(s().getItem(NAME) ?? "{}"); } catch { return {}; } };
export function readKeys(): Keys { return (state ??= { ...from(() => localStorage), ...from(() => sessionStorage) }); }
export const noKeys = () => none;
export const onKeys = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export function saveKey(provider: Provider, value: Saved | undefined) {
  state = { ...readKeys(), [provider]: value };
  if (!value) delete state[provider];
  const part = (keep: boolean) => JSON.stringify(Object.fromEntries(Object.entries(state!).filter(([, v]) => v!.keep === keep)));
  try { for (const [store, keep] of [[localStorage, true], [sessionStorage, false]] as const) { const text = part(keep); if (text === "{}") store.removeItem(NAME); else store.setItem(NAME, text); } } catch { /* private mode: the key lasts until the page closes */ }
  listeners.forEach((f) => f());
}

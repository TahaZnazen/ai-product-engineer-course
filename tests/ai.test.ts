import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AiError, ask, models, readKeys, saveKey, suggest } from "../lib/ai.ts";

/** Calls to the providers, with a stand-in for the network. No real key and no real request. */
const KEY = "test-key-that-is-not-real";
type Call = { url: string; headers: Headers; body: any };
let calls: Call[];
const reply = (status: number, body: unknown) => vi.stubGlobal("fetch", async (url: string | URL | Request, o: RequestInit = {}) => {
  calls.push({ url: String(url instanceof Request ? url.url : url), headers: new Headers(o.headers), body: o.body ? JSON.parse(String(o.body)) : undefined });
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "x-should-retry": "false" } });
});
beforeEach(() => { calls = []; });
afterEach(() => vi.unstubAllGlobals());

test("Claude: the question, the answer and the usage", async () => {
  reply(200, { id: "m", type: "message", role: "assistant", model: "claude-x", content: [{ type: "thinking", thinking: "", signature: "s" }, { type: "text", text: "Hello" }], stop_reason: "end_turn", usage: { input_tokens: 10, cache_read_input_tokens: 5, output_tokens: 3 } });
  const a = await ask("claude", KEY, "claude-x", { prompt: "Hi", system: "Be kind" });
  expect([a.text, a.tokensIn, a.tokensOut, a.note]).toEqual(["Hello", 15, 3, undefined]);
  expect(new URL(calls[0]!.url).host).toBe("api.anthropic.com");
  expect(calls[0]!.headers.get("authorization")).toBe(`Bearer ${KEY}`);
  expect(calls[0]!.url).not.toContain(KEY);
  expect(calls[0]!.body).toMatchObject({ model: "claude-x", system: "Be kind", messages: [{ role: "user", content: "Hi" }] });
});
test("Gemini: the question, the answer without thoughts, and the usage", async () => {
  reply(200, { candidates: [{ content: { parts: [{ text: "hmm", thought: true }, { text: "Hello" }] }, finishReason: "MAX_TOKENS" }], usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 2, thoughtsTokenCount: 4 }, modelVersion: "gemini-x-001" });
  const a = await ask("gemini", KEY, "gemini-x", { prompt: "Hi", maxTokens: 50 });
  expect([a.text, a.model, a.tokensIn, a.tokensOut]).toEqual(["Hello", "gemini-x-001", 7, 6]);
  expect(a.note).toContain("50 tokens");
  expect(new URL(calls[0]!.url).host).toBe("generativelanguage.googleapis.com");
  expect(calls[0]!.url).not.toContain(KEY);
  expect(calls[0]!.headers.get("x-goog-api-key")).toBe(KEY);
});
test("the list of models: only those that answer with text", async () => {
  reply(200, { models: [{ name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] }, { name: "models/gemini-9.1-flash", supportedGenerationMethods: ["generateContent"] }, { name: "models/gemini-9.1-flash-image", supportedGenerationMethods: ["generateContent"] }, { name: "models/text-embedding", supportedGenerationMethods: ["embedContent"] }] });
  const list = await models("gemini", KEY);
  expect(list).toEqual(["gemini-2.5-flash", "gemini-9.1-flash"]);
  expect(suggest("gemini", list)).toBe("gemini-9.1-flash");
  expect(suggest("claude", ["a", "claude-opus-5-6"])).toBe("claude-opus-5-6");
  expect(suggest("claude", ["a"])).toBe("a");
});
test.each([[400, "answered with 400"], [401, "doesn't accept"], [404, "doesn't know this model"], [429, "limit"], [503, "problem at the moment"]])("status %i gives a helpful sentence without the key", async (status, words) => {
  for (const p of ["claude", "gemini"] as const) {
    reply(status, { error: { message: `bad ${KEY}` } });
    const e = await ask(p, KEY, "m", { prompt: "Hi" }).catch((x) => x);
    expect(e).toBeInstanceOf(AiError);
    expect(e.message).toContain(words);
    expect(e.message).not.toContain(KEY);
  }
});
test("Gemini reports a wrong key with 400", async () => {
  reply(400, { error: { message: "API key not valid. Please pass a valid API key." } });
  await expect(models("gemini", KEY)).rejects.toThrow("doesn't accept this key");
});
test("an organization that forbids calls from a browser", async () => {
  reply(401, { error: { message: "CORS requests are not allowed for this Organization" } });
  await expect(models("claude", KEY)).rejects.toThrow("don't allow calls from a browser");
});
test("a blocked connection is explained", async () => {
  vi.stubGlobal("fetch", async () => { throw new TypeError("Failed to fetch"); });
  for (const p of ["claude", "gemini"] as const) await expect(models(p, KEY)).rejects.toThrow("can't reach");
});
test("a key is kept in the tab, and in the browser only if the reader wants it", () => {
  const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  const [local, session] = [store(), store()];
  vi.stubGlobal("localStorage", local); vi.stubGlobal("sessionStorage", session);
  const value = { key: KEY, models: ["m"], model: "m", keep: false };
  saveKey("claude", value);
  expect([local.getItem("course-keys"), session.getItem("course-keys")?.includes(KEY)]).toEqual([null, true]);
  saveKey("claude", { ...value, keep: true });
  expect([local.getItem("course-keys")?.includes(KEY), session.getItem("course-keys")]).toEqual([true, null]);
  saveKey("claude", undefined);
  expect([local.getItem("course-keys"), session.getItem("course-keys"), readKeys()]).toEqual([null, null, {}]);
});

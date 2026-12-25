/* The experiments of the sections "Go deeper". tests/deep.test.ts checks the numbers in the text. All data is invented, except where the text names a source. */

/** A quality problem hits a share of the requests, and the worst case is that all of these fail. How far does a test result fall? */
export const falls = (share: number, base = 0.9) => base * share * 100;
/** Chance alone moves the result of n cases by about this many points, up or down (95%). */
export const noise = (n: number, base = 0.9) => 1.96 * Math.sqrt((base * (1 - base)) / n) * 100;

export type Try = "pass" | "fail" | "crash";
export type Case = { input: string; kind: string; tries: Try[] };
const many = (n: number, kind: string, tries: Try[], from = 0): Case[] => Array.from({ length: n }, (_, i) => ({ input: `${kind} ${from + i}`, kind, tries }));
const p: Try = "pass", f: Try = "fail", c: Try = "crash";
/** 60 easy cases (20 of them are copies), 24 with a table, 12 refunds. */
export const cases: Case[] = [
  ...many(38, "simple", [p, p, p]), ...many(2, "simple", [f, f, f], 38), ...many(20, "simple", [p, p, p]),
  ...many(12, "table", [p, p, p]), ...many(6, "table", [f, p, p], 12), ...many(6, "table", [c, c, c], 18),
  ...many(5, "refund", [p, p, p]), ...many(4, "refund", [f, f, p], 5), ...many(3, "refund", [f, f, f], 9),
];
/** The report of the team: crashes are left out, one good try is enough, and there is one number for everything. */
export function nice(list: Case[]) {
  const ran = list.filter((x) => !x.tries.includes("crash"));
  return { right: ran.filter((x) => x.tries.includes("pass")).length, all: ran.length };
}
/** The honest one: each input once, a crash is a failure, and all tries have to pass. */
export function honest(list: Case[], only?: string) {
  const seen = new Set<string>();
  const once = list.filter((x) => !seen.has(x.input) && seen.add(x.input)).filter((x) => !only || x.kind === only);
  return { right: once.filter((x) => x.tries.every((t) => t === "pass")).length, all: once.length };
}

export type Call = { tool: string; args: string };
export type Say = { done: string } | { calls: Call[] };
export type Model = (results: string[]) => Say;
export type Tools = Record<string, (args: string) => Promise<string>>;
const later = <T,>(ms: number, v: T) => new Promise<T>((r) => setTimeout(() => r(v), ms));
/** Works in the demonstration, and has four mistakes. */
export async function brokenLoop(model: Model, tools: Tools) {
  const results: string[] = [];
  for (;;) {
    const say = model(results);
    if ("done" in say) return say.done;
    await Promise.all(say.calls.map(async (x) => { results.push(await tools[x.tool]!(x.args)); }));
  }
}
export async function goodLoop(model: Model, tools: Tools, max = 20) {
  const results: string[] = [];
  let last = "", same = 0;
  for (let step = 0; step < max; step++) {
    const say = model([...results]);
    if ("done" in say) return say.done;
    const now = JSON.stringify(say.calls);
    same = now === last ? same + 1 : 1; last = now;
    if (same === 3) return `stopped: the same call three times, after ${step} steps`;
    results.push(...await Promise.all(say.calls.map(async (x) => { try { return await tools[x.tool]!(x.args); } catch (e) { return `error: ${(e as Error).message}`; } })));
  }
  return `stopped: limit of ${max} steps`;
}
/** Three situations for both loops. The model is a script. */
export const situations: Record<string, () => [Model, Tools]> = {
  "A tool fails once": () => { let n = 0; return [
    (r) => (r.some((x) => x.startsWith("total")) ? { done: "right answer" } : { calls: [{ tool: "read", args: "204" }] }),
    { read: async () => { if (!n++) throw new Error("timeout"); return "total 1,327"; } }]; },
  "Two tools at once, one is slow": () => [
    // The model believes that the first result belongs to its first question.
    (r) => (r.length < 2 ? { calls: [{ tool: "invoice", args: "204" }, { tool: "payment", args: "204" }] } : { done: r[0] === "invoice 1,327" ? "right answer" : `wrong answer: takes "${r[0]}" for the invoice` }),
    { invoice: () => later(30, "invoice 1,327"), payment: () => later(1, "payment 1,014") }],
  "The search finds nothing": () => { let n = 0; return [
    () => { if (++n > 1000) throw new Error("switched off after 1,000 steps"); return { calls: [{ tool: "search", args: "INV-204" }] }; },
    { search: async () => "no results" }]; },
};
export async function tryLoop(loop: (m: Model, t: Tools) => Promise<string>, name: string) {
  const [model, tools] = situations[name]!();
  try { return await loop(model, tools); } catch (e) { return `crashed: ${(e as Error).message}`; }
}

/** Two data centres accepted writes after the connection broke. Both gave out the next numbers. */
const orders = (from: number, n: number, place: string) => Array.from({ length: n }, (_, i) => ({ id: from + i, text: `${place} order ${i}` }));
export const east = orders(5001, 40, "east"), west = orders(5001, 2400, "west");
export const both = () => { const ids = new Set(west.map((o) => o.id)); return east.filter((o) => ids.has(o.id)).length; };

/** A new configuration with a mistake goes to 1,000 machines. How many stop? */
export function rollout({ stages, look, keep }: { stages: number[]; look?: boolean; keep?: boolean }) {
  let down = 0, done = 0;
  for (const upTo of stages) {
    for (; done < upTo; done++) if (!keep) down++;
    if (look && down) break;
  }
  return { down, reached: done };
}

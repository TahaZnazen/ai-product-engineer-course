import type { Lab } from "./index.ts";
import { fn, near, ok, same } from "../../lib/runner/run-tests.ts";

type Message = { role: string; content: string };
type Built = { tools: { name: string }[]; system: string; messages: Message[] };
const input = (over = {}) => ({ tools: [{ name: "save_proposal", description: "Saves." }, { name: "read_invoice", description: "Reads." }], rules: "Explain differences.", history: [] as Message[], now: "14:03", user: "Dana", question: "Why is INV-204 short?", ...over });
const price = { input: 4, write: 5, read: 0.2 };

type Entry = { id: string; kind: "text" | "call" | "result"; call?: string; tokens: number };
const t = (id: string, tokens: number): Entry => ({ id, kind: "text", tokens });
const pair = (n: number, a: number, b: number): Entry[] => [{ id: `call ${n}`, kind: "call", call: `${n}`, tokens: a }, { id: `result ${n}`, kind: "result", call: `${n}`, tokens: b }];
const ids = (x: unknown) => (x as Entry[]).map((m) => m.id);
const chat = [t("task", 100), ...pair(1, 20, 500), ...pair(2, 20, 300), t("answer", 50), t("question", 30)];

export const lesson5: Record<string, Lab> = {
  "l5-build": {
    title: "a request that the cache can reuse",
    start: `type Tool = { name: string; description: string };
type Message = { role: "user" | "assistant"; content: string };
type Input = { tools: Tool[]; rules: string; history: Message[]; now: string; user: string; question: string };

// Builds a request. What stays the same comes first, what changes comes last.
// - tools: sorted by name, because the database returns them in any order.
//   Don't change the array that you were given.
// - system: only the rules.
// - messages: the history exactly as it was sent, then one new user message:
//   "Time: 14:03\\nUser: Dana\\n\\nWhy is INV-204 short?"
export function buildRequest({ tools, rules, history, now, user, question }: Input) {
  return {
    tools,
    system: "It is " + now + ". You talk to " + user + ". " + rules,
    messages: [...history, { role: "user", content: question }],
  };
}

console.log(buildRequest({ tools: [{ name: "b", description: "" }, { name: "a", description: "" }], rules: "Explain differences.", history: [], now: "14:03", user: "Dana", question: "Why?" }));
`,
    hints: ["The time and the name move from system into the last message.", "sort changes the array. Copy it first: [...tools].sort(...), or use toSorted.", "Compare names with a.name < b.name ? -1 : 1. It gives the same order on every machine, which localeCompare doesn't promise."],
    solution: `type Tool = { name: string; description: string };
type Message = { role: "user" | "assistant"; content: string };
type Input = { tools: Tool[]; rules: string; history: Message[]; now: string; user: string; question: string };

export function buildRequest({ tools, rules, history, now, user, question }: Input) {
  return {
    tools: [...tools].sort((a, b) => (a.name < b.name ? -1 : 1)),
    system: rules,
    messages: [...history, { role: "user", content: "Time: " + now + "\\nUser: " + user + "\\n\\n" + question }],
  };
}`,
    tests: [
      { name: "the rules stand alone in the system prompt", run: (m) => same((fn(m, "buildRequest")(input()) as Built).system, "Explain differences.", "system") },
      { name: "time and user are in the last message", run: (m) => same((fn(m, "buildRequest")(input()) as Built).messages, [{ role: "user", content: "Time: 14:03\nUser: Dana\n\nWhy is INV-204 short?" }], "messages") },
      { name: "the order of the tools is always the same", run: (m) => { const build = fn(m, "buildRequest"), a = input(); same((build({ ...a, tools: [...a.tools].reverse() }) as Built).tools, (build(a) as Built).tools, "Tools in the other order"); same((build(a) as Built).tools.map((x) => x.name), ["read_invoice", "save_proposal"], "Names"); } },
      { name: "the array of tools isn't changed", run: (m) => { const a = input(); fn(m, "buildRequest")(a); same(a.tools.map((x) => x.name), ["save_proposal", "read_invoice"], "The given array"); } },
      { name: "the next request begins with the last one", run: (m) => {
        const build = fn(m, "buildRequest"), one = build(input()) as Built;
        const two = build(input({ now: "14:09", question: "And INV-205?", history: [...one.messages, { role: "assistant", content: "A discount." }] })) as Built;
        same([two.tools, two.system, two.messages.slice(0, 1)], [one.tools, one.system, one.messages], "The beginning of the second request");
        same(two.messages.length, 3, "Number of messages");
      } },
    ],
  },
  "l5-run": {
    title: "the input cost of a whole run",
    start: `type Step = { at: number; tokens: number };   // minute, and size of the whole request
type Price = { input: number; write: number; read: number }; // dollars per 1,000,000 tokens

// What does the input of a run cost, with a cache? Each request begins with the
// complete last request and adds something at the end.
// - The first request is written.
// - If the last request started LESS than \`life\` minutes ago, its tokens are read,
//   and only the new ones are written.
// - Otherwise the cache is empty again, and everything is written.
// - If a request is smaller than the last one, the history was changed: everything is written.
export function costOfRun(steps: Step[], price: Price, life = 5): number {
  return steps.reduce((sum, s) => sum + s.tokens * price.input, 0) / 1_000_000;
}

const price = { input: 4, write: 5, read: 0.2 };
console.log(costOfRun([{ at: 0, tokens: 6000 }, { at: 1, tokens: 8000 }], price)); // 0.0412
`,
    hints: ["Go through the steps with the last one in a variable. The first step has no last one.", "Decide for each step how many tokens are read: last.tokens or 0. The rest is written.", "read = last && s.at - last.at < life && s.tokens >= last.tokens ? last.tokens : 0"],
    solution: `type Step = { at: number; tokens: number };
type Price = { input: number; write: number; read: number };

export function costOfRun(steps: Step[], price: Price, life = 5): number {
  let sum = 0;
  let last: Step | undefined;
  for (const s of steps) {
    const read = last && s.at - last.at < life && s.tokens >= last.tokens ? last.tokens : 0;
    sum += read * price.read + (s.tokens - read) * price.write;
    last = s;
  }
  return sum / 1_000_000;
}`,
    tests: [
      { name: "the second request reads the first one", run: (m) => near(fn(m, "costOfRun")([{ at: 0, tokens: 6000 }, { at: 1, tokens: 8000 }], price), 0.0412) },
      { name: "20 steps cost 31 cents", run: (m) => near(Math.round((fn(m, "costOfRun")(Array.from({ length: 20 }, (_, i) => ({ at: i / 3, tokens: 6000 + 2000 * i })), price) as number) * 1000) / 1000, 0.311) },
      { name: "after a pause, everything is written again", run: (m) => near(fn(m, "costOfRun")([{ at: 0, tokens: 6000 }, { at: 5, tokens: 8000 }], price), 0.07) },
      { name: "each request makes the cache live longer", run: (m) => near(fn(m, "costOfRun")([{ at: 0, tokens: 1000 }, { at: 4, tokens: 1000 }, { at: 8, tokens: 1000 }], price), 0.0054) },
      { name: "the life of the cache can be changed", run: (m) => near(fn(m, "costOfRun")([{ at: 0, tokens: 1000 }, { at: 30, tokens: 1000 }], { ...price, write: 8 }, 60), 0.0082) },
      { name: "a shorter request is written completely", run: (m) => near(fn(m, "costOfRun")([{ at: 0, tokens: 9000 }, { at: 1, tokens: 4000 }], price), 0.065) },
      { name: "no steps cost nothing", run: (m) => near(fn(m, "costOfRun")([], price), 0) },
    ],
  },
  "l5-fit": {
    title: "a history that fits the budget",
    start: `type Entry = { id: string; kind: "text" | "call" | "result"; call?: string; tokens: number };

// Shortens a history to at most \`budget\` tokens.
// - The first entry (the task) and the last one always stay.
// - Then add entries from the newest to the oldest. Stop at the first that doesn't fit,
//   so that there is no hole in the middle.
// - A tool call and its result stay together, or both go. The result always comes
//   directly after its call. This is also true if the last entry is a result.
// - The order stays the same.
// - If even the first and the last don't fit, throw an Error.
export function fitContext(history: Entry[], budget: number): Entry[] {
  let sum = 0;
  return history.filter((e) => (sum += e.tokens) <= budget);
}

const history: Entry[] = [
  { id: "task", kind: "text", tokens: 100 },
  { id: "call 1", kind: "call", call: "1", tokens: 20 },
  { id: "result 1", kind: "result", call: "1", tokens: 500 },
  { id: "question", kind: "text", tokens: 30 },
];
console.log(fitContext(history, 200).map((e) => e.id)); // task, question
`,
    hints: ["First make groups: a result joins the group of its call, everything else is a group of its own.", "Begin with the first and the last group. If their sum is over the budget, throw new Error(\"...\").", "Then go backwards from the group before the last one, add each at the front of the kept ones, and break when it doesn't fit."],
    solution: `type Entry = { id: string; kind: "text" | "call" | "result"; call?: string; tokens: number };

export function fitContext(history: Entry[], budget: number): Entry[] {
  const groups: Entry[][] = [];
  for (const e of history) {
    if (e.kind === "result") groups.at(-1)!.push(e);
    else groups.push([e]);
  }
  const size = (g: Entry[]) => g.reduce((n, e) => n + e.tokens, 0);
  const [first, ...rest] = groups;
  if (!first) return [];
  const last = rest.pop();
  const kept = last ? [last] : [];
  let sum = size(first) + (last ? size(last) : 0);
  if (sum > budget) throw new Error("The task and the last entry need " + sum + " tokens.");
  for (const g of rest.reverse()) {
    if (sum + size(g) > budget) break;
    sum += size(g);
    kept.unshift(g);
  }
  return [first, ...kept].flat();
}`,
    tests: [
      { name: "everything stays if it fits", run: (m) => same(ids(fn(m, "fitContext")(chat, 1020)), chat.map((x) => x.id), "Ids") },
      { name: "the oldest pair goes first, the task stays", run: (m) => same(ids(fn(m, "fitContext")(chat, 600)), ["task", "call 2", "result 2", "answer", "question"], "Ids") },
      { name: "a call never stays without its result", run: (m) => { for (let b = 130; b <= 1100; b += 10) { const got = ids(fn(m, "fitContext")(chat, b)); for (const n of [1, 2]) ok(got.includes(`call ${n}`) === got.includes(`result ${n}`), `With a budget of ${b}, call ${n} and its result are separated.`); } } },
      { name: "never more than the budget", run: (m) => { for (let b = 130; b <= 1100; b += 10) { const sum = (fn(m, "fitContext")(chat, b) as Entry[]).reduce((n, e) => n + e.tokens, 0); ok(sum <= b, `The budget is ${b}, and the result has ${sum} tokens.`); } } },
      { name: "no hole: it stops at the first that doesn't fit", run: (m) => same(ids(fn(m, "fitContext")([t("task", 10), t("small", 5), t("huge", 900), t("new", 10), t("last", 10)], 100)), ["task", "new", "last"], "Ids") },
      { name: "a result at the end keeps its call", run: (m) => same(ids(fn(m, "fitContext")([t("task", 10), t("old", 50), ...pair(1, 5, 30)], 60)), ["task", "call 1", "result 1"], "Ids") },
      { name: "says when even the minimum doesn't fit", run: (m) => { let threw = false; try { fn(m, "fitContext")(chat, 100); } catch { threw = true; } ok(threw, "The task and the question need 130 tokens and the budget is 100, but no error was thrown."); } },
    ],
  },
};

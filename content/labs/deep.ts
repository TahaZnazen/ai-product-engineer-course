import type { Lab } from "./index.ts";
import { fn, same } from "../../lib/runner/run-tests.ts";

const runs = [
  { input: "a", kind: "simple", tries: ["pass", "pass", "pass"] }, { input: "a", kind: "simple", tries: ["fail", "fail", "fail"] },
  { input: "b", kind: "simple", tries: ["pass", "fail", "pass"] }, { input: "c", kind: "refund", tries: ["crash", "pass", "pass"] },
  { input: "d", kind: "refund", tries: ["fail", "fail", "fail"] }, { input: "e", kind: "refund", tries: ["pass", "pass", "pass"] },
];
const wait = <T,>(ms: number, v: T) => new Promise<T>((r) => setTimeout(() => r(v), ms));
type End = { end: string; answer?: string; steps: number };
const call = (tool: string, args = "") => ({ tool, args });

export const deep: Record<string, Lab> = {
  "gd-report": {
    title: "repair a report that is too friendly",
    start: `type Case = { input: string; kind: string; tries: ("pass" | "fail" | "crash")[] };
type Row = { kind: string; right: number; all: number; unstable: string[] };

// This is the code of the team. It has four mistakes. The report should be:
// - One row per kind, in the order in which the kinds appear.
// - The same input counts once: the first one.
// - A crash is a failure. No case is left out.
// - right: cases in which ALL tries passed.
// - unstable: inputs that passed in some tries and not in others.
// - A case without any try isn't right.
export function report(cases: Case[]): Row[] {
  const ran = cases.filter((c) => !c.tries.includes("crash"));
  const right = ran.filter((c) => c.tries.includes("pass")).length;
  return [{ kind: "all", right, all: ran.length, unstable: [] }];
}

console.log(report([
  { input: "refund for a lamp", kind: "refund", tries: ["pass", "fail", "pass"] },
  { input: "refund for a lamp", kind: "refund", tries: ["pass", "pass", "pass"] },
  { input: "opening hours", kind: "simple", tries: ["crash", "crash", "crash"] },
]));
`,
    hints: ["Remove repeated inputs first, with a Set of the inputs you have seen.", "every() on an empty list is true. Check that there is at least one try.", "unstable: some tries passed, and not all. const passed = c.tries.filter((t) => t === \"pass\").length; passed > 0 && passed < c.tries.length."],
    solution: `type Case = { input: string; kind: string; tries: ("pass" | "fail" | "crash")[] };
type Row = { kind: string; right: number; all: number; unstable: string[] };

export function report(cases: Case[]): Row[] {
  const seen = new Set<string>();
  const rows = new Map<string, Row>();
  for (const c of cases) {
    if (seen.has(c.input)) continue;
    seen.add(c.input);
    const row = rows.get(c.kind) ?? { kind: c.kind, right: 0, all: 0, unstable: [] };
    rows.set(c.kind, row);
    const passed = c.tries.filter((t) => t === "pass").length;
    row.all++;
    if (passed > 0 && passed === c.tries.length) row.right++;
    else if (passed > 0) row.unstable.push(c.input);
  }
  return [...rows.values()];
}`,
    tests: [
      { name: "one row per kind, in order", run: (m) => same((fn(m, "report")(runs) as { kind: string }[]).map((r) => r.kind), ["simple", "refund"], "Kinds") },
      { name: "the same input counts once", run: (m) => same((fn(m, "report")(runs) as { all: number }[]).map((r) => r.all), [2, 3], "Number of cases") },
      { name: "all tries have to pass, and a crash is a failure", run: (m) => same((fn(m, "report")(runs) as { right: number }[]).map((r) => r.right), [1, 1], "Right") },
      { name: "unstable cases are listed", run: (m) => same((fn(m, "report")(runs) as { unstable: string[] }[]).map((r) => r.unstable), [["b"], ["c"]], "Unstable") },
      { name: "a case that never ran isn't right", run: (m) => same(fn(m, "report")([{ input: "x", kind: "k", tries: [] }]), [{ kind: "k", right: 0, all: 1, unstable: [] }], "Rows") },
      { name: "no cases, no rows", run: (m) => same(fn(m, "report")([]), [], "Rows") },
    ],
  },
  "gd-agent": {
    title: "repair an agent loop",
    start: `type Call = { tool: string; args: string };
type Say = { done: string } | { calls: Call[] };
type Tools = Record<string, (args: string) => Promise<string>>;
type End = { end: "done" | "stuck" | "limit"; answer?: string; steps: number };

// This loop works in the demonstration. Repair it:
// - A step is: ask the model, run its calls. \`steps\` counts the steps whose calls were run.
// - The calls of one step run at the same time, and their results are added IN THE ORDER of the calls.
// - If a tool fails, the result is "error: " and the message. An unknown tool: "error: unknown tool x".
// - If the model asks for exactly the same calls for the third time in a row,
//   don't run them again: { end: "stuck", steps }.
// - After \`max\` steps, ask no more: { end: "limit", steps }.
// - Done: { end: "done", answer, steps }.
export async function runAgent(model: (results: string[]) => Say, tools: Tools, max: number): Promise<End> {
  const results: string[] = [];
  let steps = 0;
  while (steps < 1000) {
    const say = model(results);
    if ("done" in say) return { end: "done", answer: say.done, steps };
    await Promise.all(say.calls.map(async (c) => { results.push(await tools[c.tool](c.args)); }));
    steps++;
  }
  throw new Error("still running after 1,000 steps");
}

let n = 0;
const flaky = async () => { if (n++ === 0) throw new Error("timeout"); return "total 1327"; };
runAgent((r) => (r.at(-1)?.startsWith("total") ? { done: "1327" } : { calls: [{ tool: "read", args: "" }] }), { read: flaky }, 10)
  .then((x) => console.log(x), (e) => console.log("crashed:", e.message));
`,
    hints: ["Promise.all returns the values in the order of the calls, whatever finishes first. Push them after the await, not inside.", "Put try and catch around the call of each tool, inside the map. Check Object.hasOwn(tools, name) first.", "Compare JSON.stringify(say.calls) with the one of the last step and count. Return \"stuck\" before you run the third one."],
    solution: `type Call = { tool: string; args: string };
type Say = { done: string } | { calls: Call[] };
type Tools = Record<string, (args: string) => Promise<string>>;
type End = { end: "done" | "stuck" | "limit"; answer?: string; steps: number };

export async function runAgent(model: (results: string[]) => Say, tools: Tools, max: number): Promise<End> {
  const results: string[] = [];
  let steps = 0, last = "", same = 0;
  const run = async (c: Call) => {
    if (!Object.hasOwn(tools, c.tool)) return "error: unknown tool " + c.tool;
    try { return await tools[c.tool]!(c.args); }
    catch (e) { return "error: " + (e as Error).message; }
  };
  while (steps < max) {
    const say = model([...results]);
    if ("done" in say) return { end: "done", answer: say.done, steps };
    const now = JSON.stringify(say.calls);
    same = now === last ? same + 1 : 1;
    last = now;
    if (same === 3) return { end: "stuck", steps };
    results.push(...await Promise.all(say.calls.map(run)));
    steps++;
  }
  return { end: "limit", steps };
}`,
    tests: [
      { name: "an error becomes a result, and the agent goes on", run: async (m) => { let n = 0; const got: string[][] = []; same(await fn(m, "runAgent")((r: string[]) => { got.push([...r]); return r.at(-1) === "ok" ? { done: "yes" } : { calls: [call("t")] }; }, { t: async () => { if (!n++) throw new Error("timeout"); return "ok"; } }, 9), { end: "done", answer: "yes", steps: 2 }, "End"); same(got[1], ["error: timeout"], "Results after the first step"); } },
      { name: "results are in the order of the calls", run: async (m) => { let seen: string[] = []; await fn(m, "runAgent")((r: string[]) => { seen = [...r]; return r.length ? { done: "" } : { calls: [call("slow"), call("quick")] }; }, { slow: () => wait(25, "slow"), quick: () => wait(1, "quick") }, 9); same(seen, ["slow", "quick"], "Results"); } },
      { name: "the calls of one step run at the same time", run: async (m) => { let now = 0, most = 0; const t = async () => { most = Math.max(most, ++now); await wait(5, ""); now--; return "x"; }; await fn(m, "runAgent")((r: string[]) => (r.length ? { done: "" } : { calls: [call("t", "1"), call("t", "2"), call("t", "3")] }), { t }, 9); same(most, 3, "Calls at the same time"); } },
      { name: "the third identical step isn't run", run: async (m) => { let n = 0; const r = await fn(m, "runAgent")(() => ({ calls: [call("search", "INV-204")] }), { search: async () => { n++; return "nothing"; } }, 50) as End; same([r.end, r.steps, n], ["stuck", 2, 2], "End, steps, and calls of the tool"); } },
      { name: "the same calls with a different one between them are fine", run: async (m) => { let i = 0; const plan = ["a", "a", "b", "a", "a"]; const r = await fn(m, "runAgent")(() => (i < 5 ? { calls: [call("t", plan[i++])] } : { done: "ok" }), { t: async () => "" }, 50) as End; same([r.end, r.steps], ["done", 5], "End and steps"); } },
      { name: "it stops at the limit", run: async (m) => { let i = 0; const r = await fn(m, "runAgent")(() => ({ calls: [call("t", String(i++))] }), { t: async () => "" }, 7) as End; same([r.end, r.steps, i], ["limit", 7, 7], "End, steps, and questions to the model"); } },
      { name: "an unknown tool is an error for the model", run: async (m) => { let seen: string[] = []; await fn(m, "runAgent")((r: string[]) => { seen = [...r]; return r.length ? { done: "" } : { calls: [call("toString")] }; }, {}, 9); same(seen, ["error: unknown tool toString"], "Results"); } },
    ],
  },
  "sd-deepconfig": {
    title: "a configuration that can't take the server down",
    start: `type Loader<T> = { get(): T; offer(next: unknown): "used" | "refused"; alarm(): boolean };

// Holds the configuration of a running server.
// - \`first\` was checked before the start. get() returns the configuration in use.
// - offer(next): \`check(next)\` returns the valid configuration, or throws.
//   If it's valid, use it. If it throws, keep the last good one. offer itself never throws.
// - alarm() is true after three refused offers in a row, and false again after a good one.
// - Nobody can change the configuration in use from outside: not through the object
//   that was offered, and not through the object that get() returned.
//   Configurations are plain JSON.
export function makeLoader<T>(first: T, check: (next: unknown) => T): Loader<T> {
  let now = first;
  return {
    get: () => now,
    offer(next) { now = check(next); return "used"; },
    alarm: () => false,
  };
}

const check = (x: any) => { if (!Array.isArray(x?.rules) || x.rules.length > 3) throw new Error("bad file"); return x; };
const loader = makeLoader({ rules: ["a"] }, check);
console.log(loader.offer({ rules: ["a", "b"] }), loader.get());
`,
    hints: ["Call check inside try. Only after it has returned, replace the configuration.", "Copy when it comes in and when it goes out: structuredClone(x), or JSON.parse(JSON.stringify(x)).", "Count refusals in a variable: plus one in catch, zero after a good one. alarm: () => refused >= 3."],
    solution: `type Loader<T> = { get(): T; offer(next: unknown): "used" | "refused"; alarm(): boolean };

export function makeLoader<T>(first: T, check: (next: unknown) => T): Loader<T> {
  const copy = <X,>(x: X): X => JSON.parse(JSON.stringify(x));
  let now = copy(first);
  let refused = 0;
  return {
    get: () => copy(now),
    offer(next) {
      try {
        now = copy(check(next));
        refused = 0;
        return "used";
      } catch {
        refused++;
        return "refused";
      }
    },
    alarm: () => refused >= 3,
  };
}`,
    tests: (() => {
      const check = (x: any) => { if (!Array.isArray(x?.rules) || x.rules.length > 3) throw new Error("bad file"); return x; };
      const bad = { rules: ["a", "a", "b", "b"] };
      return [
        { name: "a good configuration is used", run: (m: any) => { const l = fn(m, "makeLoader")({ rules: ["a"] }, check); same([l.offer({ rules: ["b"] }), l.get()], ["used", { rules: ["b"] }], "Answer and configuration"); } },
        { name: "a bad one changes nothing, and nothing crashes", run: (m: any) => { const l = fn(m, "makeLoader")({ rules: ["a"] }, check); same([l.offer(bad), l.offer(null), l.get()], ["refused", "refused", { rules: ["a"] }], "Answers and configuration"); } },
        { name: "after a bad one, a good one still works", run: (m: any) => { const l = fn(m, "makeLoader")({ rules: ["a"] }, check); l.offer(bad); same([l.offer({ rules: [] }), l.get()], ["used", { rules: [] }], "Answer and configuration"); } },
        { name: "three refusals in a row raise the alarm", run: (m: any) => { const l = fn(m, "makeLoader")({ rules: [] }, check); const seen = [l.alarm()]; for (let i = 0; i < 3; i++) { l.offer(bad); seen.push(l.alarm()); } l.offer({ rules: [] }); seen.push(l.alarm()); same(seen, [false, false, false, true, false], "alarm() after each offer"); } },
        { name: "nobody changes it through the offered object", run: (m: any) => { const l = fn(m, "makeLoader")({ rules: ["a"] }, check); const mine = { rules: ["b"] }; l.offer(mine); mine.rules.push("c", "d", "e"); same(l.get(), { rules: ["b"] }, "Configuration"); } },
        { name: "nobody changes it through get", run: (m: any) => { const l = fn(m, "makeLoader")({ rules: ["a"] }, check); l.get().rules.push("x"); same(l.get(), { rules: ["a"] }, "Configuration"); } },
      ];
    })(),
  },
};

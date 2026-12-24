import type { Lab } from "./index.ts";
import { fn, near, ok, same } from "../../lib/runner/run-tests.ts";

const edit = (file: string) => ({ type: "edit", file });
const ran = (command: string, exit: number) => ({ type: "run", command, exit });
const long = (n: number, word: string) => Array.from({ length: n }, (_, i) => `${word} ${i + 1}`);

/** Exercises of the track "Working with agents". The ids start with wa-, so they never meet the ids of the lessons. */
export const agents: Record<string, Lab> = {
  "wa-trim": {
    title: "a log that an agent can read",
    start: `// Keep every line that contains "FAIL" or "Error", and the 2 lines after it.
// Replace each group of dropped lines with one line: "[12 lines hidden]".
// If nothing matches, keep the last 5 lines, so that the agent still sees how the run ended.
export function forAgent(log: string): string {
  return log;
}

console.log(forAgent(["ok 1", "ok 2", "FAIL cart total", "expected 20", "got 18", "ok 4", "ok 5"].join("\\n")));
`,
    hints: [
      "Work in two steps. First decide for every line whether you keep it. Then build the text.",
      "Step one: a list of booleans. For each line that matches, set its own place and the next two to true.",
      "Step two: walk through the lines and count the dropped ones. When you meet a kept line, or the end, write the count if it is above 0 and set it back to 0.",
    ],
    solution: `export function forAgent(log: string): string {
  const lines = log.split("\\n");
  const keep = lines.map(() => false);
  lines.forEach((line, i) => {
    if (/FAIL|Error/.test(line)) for (let j = i; j <= i + 2 && j < lines.length; j++) keep[j] = true;
  });
  if (!keep.includes(true)) keep.fill(true, Math.max(0, lines.length - 5));

  const out: string[] = [];
  let hidden = 0;
  const note = () => { if (hidden > 0) out.push(\`[\${hidden} lines hidden]\`); hidden = 0; };
  lines.forEach((line, i) => {
    if (!keep[i]) { hidden++; return; }
    note();
    out.push(line);
  });
  note();
  return out.join("\\n");
}`,
    tests: [
      { name: "keeps the failure and the 2 lines after it", run: (m) => same(fn(m, "forAgent")([...long(12, "ok"), "FAIL cart total", "expected 20", "got 18", ...long(4, "ok")].join("\n")).split("\n"), ["[12 lines hidden]", "FAIL cart total", "expected 20", "got 18", "[4 lines hidden]"], "The lines") },
      { name: "two failures close together are kept once", run: (m) => same(fn(m, "forAgent")(["ok", "ok", "FAIL a", "TypeError: x", "at a.ts", "at b.ts"].join("\n")).split("\n"), ["[2 lines hidden]", "FAIL a", "TypeError: x", "at a.ts", "at b.ts"], "The lines") },
      { name: "nothing failed: the last 5 lines stay", run: (m) => same(fn(m, "forAgent")(long(20, "ok").join("\n")).split("\n"), ["[15 lines hidden]", "ok 16", "ok 17", "ok 18", "ok 19", "ok 20"], "The lines") },
      { name: "a short log without failures comes back unchanged", run: (m) => same(fn(m, "forAgent")("ok 1\nok 2"), "ok 1\nok 2", "The text") },
      { name: "8,000 lines with one failure become fewer than 10", run: (m) => { const n = fn(m, "forAgent")([...long(5000, "ok"), "Error: timeout", ...long(3000, "ok")].join("\n")).split("\n").length; ok(n < 10, `The result has ${n} lines. It should have fewer than 10.`); } },
    ],
  },
  "wa-proof": {
    title: "is it really done?",
    start: `type Event =
  | { type: "edit"; file: string }
  | { type: "run"; command: string; exit: number }; // exit 0 means success

// The agent says "done". This list shows what it did, in order.
// Return the required commands that are NOT proven: never run, or the last run failed,
// or the last run was before the last edit.
export function unproven(events: Event[], required: string[]): string[] {
  return [];
}

console.log(unproven([{ type: "run", command: "npm test", exit: 0 }, { type: "edit", file: "cart.ts" }], ["npm test"]));
`,
    hints: [
      "Only what happened after the last edit can prove anything. Find the place of the last edit first.",
      "events.findLastIndex((e) => e.type === \"edit\") gives that place, or -1. Then events.slice(place + 1) is the part that counts.",
      "In that part, find the last run of each required command with findLast. It is proven only if it exists and its exit is 0.",
    ],
    solution: `type Event =
  | { type: "edit"; file: string }
  | { type: "run"; command: string; exit: number };

export function unproven(events: Event[], required: string[]): string[] {
  const after = events.slice(events.findLastIndex((e) => e.type === "edit") + 1);
  return required.filter((command) => {
    const last = after.findLast((e) => e.type === "run" && e.command === command);
    return !(last?.type === "run" && last.exit === 0);
  });
}`,
    tests: [
      { name: "edited, then tested, all green: nothing is missing", run: (m) => same(fn(m, "unproven")([edit("a.ts"), ran("npm test", 0)], ["npm test"]), [], "The result") },
      { name: "the tests passed, and then the agent changed one more file", run: (m) => same(fn(m, "unproven")([edit("a.ts"), ran("npm test", 0), edit("a.ts")], ["npm test"]), ["npm test"], "The result") },
      { name: "a command that never ran is not proven", run: (m) => same(fn(m, "unproven")([edit("a.ts"), ran("npm test", 0)], ["npm test", "tsc --noEmit"]), ["tsc --noEmit"], "The result") },
      { name: "it passed once, then failed: not proven", run: (m) => same(fn(m, "unproven")([edit("a.ts"), ran("npm test", 0), ran("npm test", 1)], ["npm test"]), ["npm test"], "The result") },
      { name: "it failed, and passed after a repair: proven", run: (m) => same(fn(m, "unproven")([edit("a.ts"), ran("npm test", 1), edit("a.ts"), ran("npm test", 0)], ["npm test"]), [], "The result") },
      { name: "no edits at all: an old green run still counts", run: (m) => same(fn(m, "unproven")([ran("npm test", 0)], ["npm test"]), [], "The result") },
    ],
  },
  "wa-price": {
    title: "the price of a solved task",
    start: `type Run = { model: string; solved: boolean; dollars: number };
type Row = { model: string; solvedRate: number; perSolved: number | null };

// One row per model. perSolved = ALL the money spent on that model, divided by the tasks it solved.
// If it solved nothing, perSolved is null. Cheapest per solved task first, null at the end.
export function compare(runs: Run[]): Row[] {
  return [];
}

console.log(compare([{ model: "small", solved: false, dollars: 0.1 }, { model: "small", solved: true, dollars: 0.1 }]));
`,
    hints: [
      "Failed runs cost money too. Add up the dollars of every run, and divide by the number of solved ones only.",
      "[...new Set(runs.map((r) => r.model))] gives each model once. Build one row for each.",
      "For the order, treat null as Infinity: (a.perSolved ?? Infinity) < (b.perSolved ?? Infinity) ? -1 : 1. Subtracting would give NaN when both are null.",
    ],
    solution: `type Run = { model: string; solved: boolean; dollars: number };
type Row = { model: string; solvedRate: number; perSolved: number | null };

export function compare(runs: Run[]): Row[] {
  const rows = [...new Set(runs.map((r) => r.model))].map((model) => {
    const mine = runs.filter((r) => r.model === model);
    const solved = mine.filter((r) => r.solved).length;
    const spent = mine.reduce((sum, r) => sum + r.dollars, 0);
    return { model, solvedRate: solved / mine.length, perSolved: solved ? spent / solved : null };
  });
  return rows.sort((a, b) => ((a.perSolved ?? Infinity) < (b.perSolved ?? Infinity) ? -1 : 1));
}`,
    tests: [
      { name: "failed runs are part of the price", run: (m) => { const [r] = fn(m, "compare")([{ model: "a", solved: true, dollars: 1 }, { model: "a", solved: false, dollars: 1 }]); near(r?.perSolved, 2, "perSolved"); near(r?.solvedRate, 0.5, "solvedRate"); } },
      { name: "the model with the lower price per run can lose", run: (m) => { const runs = [...[true, false, false, false].map((solved) => ({ model: "small", solved, dollars: 0.3 })), ...[true, true, true, true].map((solved) => ({ model: "large", solved, dollars: 0.6 }))]; same(fn(m, "compare")(runs).map((r: { model: string }) => r.model), ["large", "small"], "The order"); } },
      { name: "solved nothing: null, and last in the list", run: (m) => { const rows = fn(m, "compare")([{ model: "x", solved: false, dollars: 0.01 }, { model: "y", solved: true, dollars: 5 }]); same(rows.map((r: { model: string; perSolved: number | null }) => [r.model, r.perSolved]), [["y", 5], ["x", null]], "Model and price"); } },
      { name: "no runs: an empty list", run: (m) => { same(fn(m, "compare")([]), [], "The result"); same(fn(m, "compare")([{ model: "a", solved: true, dollars: 1 }]).length, 1, "Rows for one run"); } },
    ],
  },
};

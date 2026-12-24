import type { Lab } from "./index.ts";
import { fn, near, ok, same } from "../../lib/runner/run-tests.ts";

const edit = (file: string) => ({ type: "edit", file });
const ran = (command: string, exit: number) => ({ type: "run", command, exit });
const call = (file_path: string) => JSON.stringify({ tool_name: "Edit", tool_input: { file_path } });
const tries = (task: string, without: number[], withIt: number[]) => [...without.map((p) => ({ task, withSkill: false, passed: !!p })), ...withIt.map((p) => ({ task, withSkill: true, passed: !!p }))];
const setups = (task: string, old: number[], now: number[]) => [...old.map((p) => ({ task, setup: "old", passed: !!p })), ...now.map((p) => ({ task, setup: "new", passed: !!p }))];
const model = (answer: string, dollars: number) => async () => ({ answer, dollars });
const isYes = (a: string) => a === "yes";
/** Plays a loop: `rounds` is what the check finds after each step. It throws if the loop goes on for too long. */
const play = (run: (...a: any[]) => Promise<any>, rounds: string[][], price: number, limits = { turns: 99, dollars: 99 }) => {
  let i = 0;
  return run(async () => { if (++i > rounds.length) throw new Error("The loop did not stop in time."); return price; }, async () => rounds[i - 1], limits);
};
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
  "wa-skillcheck": {
    title: "a checker for skill files",
    start: `// text is a complete SKILL.md. Return a list of problems, in this order:
// "no description"    there is no line "description: ..." between the two --- lines
// "no trigger"        the description does not contain "use when" (large or small letters)
// "too long"          the text after the second --- has more than 500 lines
// If there is no description, do not report "no trigger" as well.
export function checkSkill(text: string): string[] {
  return [];
}

console.log(checkSkill(["---", "name: release", "description: Helps with releases", "---", "1. Run the tests."].join("\\n")));
`,
    hints: [
      "Split the text into lines. The first line is ---. Find the next --- with lines.indexOf(\"---\", 1).",
      "Everything between them is the head, everything after them is the body. Look for a head line that starts with \"description:\".",
      "/use when/i.test(description) ignores large and small letters.",
    ],
    solution: `export function checkSkill(text: string): string[] {
  const lines = text.split("\\n");
  const end = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
  const head = end > 0 ? lines.slice(1, end) : [];
  const body = end > 0 ? lines.slice(end + 1) : lines;
  const description = head.find((l) => l.startsWith("description:"))?.slice("description:".length).trim();

  const problems: string[] = [];
  if (!description) problems.push("no description");
  else if (!/use when/i.test(description)) problems.push("no trigger");
  if (body.length > 500) problems.push("too long");
  return problems;
}`,
    tests: [
      { name: "a good skill has no problems", run: (m) => same(fn(m, "checkSkill")("---\nname: release\ndescription: Cuts a release. Use when the user asks to publish a version.\n---\n1. Run the tests."), [], "The result") },
      { name: "a description that does not say when", run: (m) => same(fn(m, "checkSkill")("---\ndescription: Helps with releases\n---\nText"), ["no trigger"], "The result") },
      { name: "no description: one problem, not two", run: (m) => same(fn(m, "checkSkill")("---\nname: release\n---\nText"), ["no description"], "The result") },
      { name: "\"description:\" in the body does not count", run: (m) => same(fn(m, "checkSkill")("---\nname: release\n---\ndescription: Use when needed"), ["no description"], "The result") },
      { name: "501 lines of instructions are too many, 500 are not", run: (m) => { const skill = (n: number) => `---\ndescription: X. Use when Y.\n---\n${long(n, "step").join("\n")}`; same([fn(m, "checkSkill")(skill(501)), fn(m, "checkSkill")(skill(500))], [["too long"], []], "For 501 and 500 lines"); } },
    ],
  },
  "wa-skillgain": {
    title: "did the skill do anything?",
    start: `type Run = { task: string; withSkill: boolean; passed: boolean };
type Row = { task: string; without: number; with: number; verdict: "helps" | "hurts" | "no difference" };

// Each task ran several times with the skill and several times without it.
// For each task, in the order of their first appearance: the share that passed without and with the skill,
// and the verdict that follows from comparing the two.
export function skillGain(runs: Run[]): Row[] {
  return [];
}

console.log(skillGain([{ task: "changelog", withSkill: false, passed: true }, { task: "changelog", withSkill: true, passed: true }]));
`,
    hints: [
      "[...new Set(runs.map((r) => r.task))] gives each task once, in the order of appearance.",
      "Write a small helper share(task, withSkill): filter the runs, then divide the passed ones by all of them.",
    ],
    solution: `type Run = { task: string; withSkill: boolean; passed: boolean };
type Row = { task: string; without: number; with: number; verdict: "helps" | "hurts" | "no difference" };

export function skillGain(runs: Run[]): Row[] {
  const share = (task: string, withSkill: boolean) => {
    const mine = runs.filter((r) => r.task === task && r.withSkill === withSkill);
    return mine.length ? mine.filter((r) => r.passed).length / mine.length : 0;
  };
  return [...new Set(runs.map((r) => r.task))].map((task) => {
    const [before, after] = [share(task, false), share(task, true)];
    return { task, without: before, with: after, verdict: after > before ? "helps" : after < before ? "hurts" : "no difference" };
  });
}`,
    tests: [
      { name: "passes with the skill only: it helps", run: (m) => same(fn(m, "skillGain")(tries("a", [0, 0], [1, 1])), [{ task: "a", without: 0, with: 1, verdict: "helps" }], "The rows") },
      { name: "a perfect score that was perfect before: no difference", run: (m) => same(fn(m, "skillGain")(tries("a", [1, 1], [1, 1]))[0]?.verdict, "no difference", "The verdict") },
      { name: "a skill can also hurt", run: (m) => same(fn(m, "skillGain")(tries("a", [1, 1], [1, 0]))[0]?.verdict, "hurts", "The verdict") },
      { name: "several tasks stay apart and in order", run: (m) => same(fn(m, "skillGain")([...tries("z", [0], [1]), ...tries("a", [1], [1])]).map((r: { task: string; verdict: string }) => [r.task, r.verdict]), [["z", "helps"], ["a", "no difference"]], "Task and verdict") },
    ],
  },
  "wa-guard": {
    title: "a rule that cannot be forgotten",
    start: `type Answer = { exit: 0 | 2; message: string }; // 0 lets the edit happen, 2 blocks it

// raw is the text that a hook receives before an edit, for example:
// {"tool_name":"Edit","tool_input":{"file_path":"db/migrations/001_users.sql"}}
// exists tells you if the file is already there.
//
// Block edits to files in db/migrations/ that already exist. New files there are allowed.
// If raw cannot be read, or has no file_path, block too. The message says why. When you allow, it is "".
export function guard(raw: string, exists: (path: string) => boolean): Answer {
  return { exit: 0, message: "" };
}

console.log(guard('{"tool_input":{"file_path":"db/migrations/001_users.sql"}}', () => true));
`,
    hints: [
      "Two questions, in this order: can I read the path? And if yes: is it an old migration?",
      "JSON.parse throws on broken text. Put it in try / catch, and return exit 2 from the catch.",
      "A guard that lets everything through when it is confused is not a guard. Check typeof path !== \"string\" as well.",
    ],
    solution: `type Answer = { exit: 0 | 2; message: string };

export function guard(raw: string, exists: (path: string) => boolean): Answer {
  let path: unknown;
  try {
    path = JSON.parse(raw)?.tool_input?.file_path;
  } catch {
    // handled below: path is still undefined
  }
  if (typeof path !== "string") return { exit: 2, message: "Blocked: the hook could not read the file path." };
  if (path.startsWith("db/migrations/") && exists(path)) {
    return { exit: 2, message: "Blocked: old migrations are never edited. Add a new migration file." };
  }
  return { exit: 0, message: "" };
}`,
    tests: [
      { name: "an old migration is blocked, with a reason", run: (m) => { const r = fn(m, "guard")(call("db/migrations/001.sql"), () => true); same(r?.exit, 2, "exit"); ok(r.message, "The message is empty. The agent needs the reason, or it tries the same thing again."); } },
      { name: "a new migration is allowed", run: (m) => same(fn(m, "guard")(call("db/migrations/002.sql"), () => false), { exit: 0, message: "" }) },
      { name: "other files are allowed", run: (m) => same(fn(m, "guard")(call("src/cart.ts"), () => true), { exit: 0, message: "" }) },
      { name: "broken input is blocked, not let through", run: (m) => same(fn(m, "guard")("{oops", () => true)?.exit, 2, "exit") },
      { name: "input without a path is blocked", run: (m) => same(fn(m, "guard")('{"tool_input":{}}', () => true)?.exit, 2, "exit") },
    ],
  },
  "wa-loop": {
    title: "a loop with brakes",
    start: `type Limits = { turns: number; dollars: number };
type End = { reason: "done" | "too many turns" | "too expensive" | "stuck"; turns: number; dollars: number };

// step() lets the agent work for one turn and returns what the turn cost.
// check() returns the list of problems that are left. An empty list means done.
// After every step, run check, then decide in this order:
//   no problems left                          -> "done"
//   the same problems as after the last step  -> "stuck"
//   dollars have reached limits.dollars       -> "too expensive"
//   turns have reached limits.turns           -> "too many turns"
export async function runAgent(step: () => Promise<number>, check: () => Promise<string[]>, limits: Limits): Promise<End> {
  await step();
  return { reason: "done", turns: 1, dollars: 0 };
}

let left = 3;
runAgent(async () => { left--; return 0.1; }, async () => Array(left).fill("failing test"), { turns: 10, dollars: 5 }).then((r) => console.log(r));
`,
    hints: [
      "Use while (true) with a return for each of the four reasons. Count turns and add up dollars at the top.",
      "To compare the problems with the last ones, keep the list as text: problems.join(\"\\n\"). Start with a value that no list can produce, such as null.",
    ],
    solution: `type Limits = { turns: number; dollars: number };
type End = { reason: "done" | "too many turns" | "too expensive" | "stuck"; turns: number; dollars: number };

export async function runAgent(step: () => Promise<number>, check: () => Promise<string[]>, limits: Limits): Promise<End> {
  let turns = 0;
  let dollars = 0;
  let before: string | null = null;
  while (true) {
    dollars += await step();
    turns++;
    const problems = await check();
    const now = problems.join("\\n");
    if (problems.length === 0) return { reason: "done", turns, dollars };
    if (now === before) return { reason: "stuck", turns, dollars };
    if (dollars >= limits.dollars) return { reason: "too expensive", turns, dollars };
    if (turns >= limits.turns) return { reason: "too many turns", turns, dollars };
    before = now;
  }
}`,
    tests: [
      { name: "stops when the check finds nothing", run: async (m) => same(await play(fn(m, "runAgent"), [["a", "b"], ["a"], []], 1), { reason: "done", turns: 3, dollars: 3 }, "The end") },
      { name: "the same problems twice: stuck", run: async (m) => same(await play(fn(m, "runAgent"), [["a"], ["b"], ["b"], []], 1), { reason: "stuck", turns: 3, dollars: 3 }, "The end") },
      { name: "stops at the money limit", run: async (m) => same(await play(fn(m, "runAgent"), [["a"], ["b"], ["c"], ["d"]], 4, { turns: 9, dollars: 8 }), { reason: "too expensive", turns: 2, dollars: 8 }, "The end") },
      { name: "stops at the turn limit", run: async (m) => same(await play(fn(m, "runAgent"), [["a"], ["b"], ["c"], ["d"]], 1, { turns: 3, dollars: 99 }), { reason: "too many turns", turns: 3, dollars: 3 }, "The end") },
      { name: "done on the last allowed turn is still done", run: async (m) => same((await play(fn(m, "runAgent"), [["a"], []], 1, { turns: 2, dollars: 2 })).reason, "done", "reason") },
    ],
  },
  "wa-escalate": {
    title: "cheap first, strong when needed",
    start: `type Try = { answer: string; dollars: number };
type Model = (task: string) => Promise<Try>;
type Result = { answer: string | null; dollars: number; by: "cheap" | "strong" | "nobody" };

// Ask the cheap model. If check(answer) says no, ask the strong one, and check that answer too.
// dollars is everything that was spent. If both fail, answer is null: never return an answer that failed the check.
export async function solve(task: string, cheap: Model, strong: Model, check: (answer: string) => boolean): Promise<Result> {
  const first = await cheap(task);
  return { answer: first.answer, dollars: first.dollars, by: "cheap" };
}

const small: Model = async () => ({ answer: "41", dollars: 0.1 });
const large: Model = async () => ({ answer: "42", dollars: 0.3 });
solve("6 * 7", small, large, (a) => a === "42").then((r) => console.log(r));
`,
    hints: [
      "Return early when the first answer passes the check. Then the strong model is never called.",
      "The failed cheap attempt stays on the bill: first.dollars + second.dollars.",
    ],
    solution: `type Try = { answer: string; dollars: number };
type Model = (task: string) => Promise<Try>;
type Result = { answer: string | null; dollars: number; by: "cheap" | "strong" | "nobody" };

export async function solve(task: string, cheap: Model, strong: Model, check: (answer: string) => boolean): Promise<Result> {
  const first = await cheap(task);
  if (check(first.answer)) return { answer: first.answer, dollars: first.dollars, by: "cheap" };
  const second = await strong(task);
  const dollars = first.dollars + second.dollars;
  return check(second.answer) ? { answer: second.answer, dollars, by: "strong" } : { answer: null, dollars, by: "nobody" };
}`,
    tests: [
      { name: "the cheap answer is right: the strong model is not asked", run: async (m) => { let asked = 0; const r = await fn(m, "solve")("t", model("yes", 1), async () => { asked++; return { answer: "yes", dollars: 5 }; }, isYes); same([r, asked], [{ answer: "yes", dollars: 1, by: "cheap" }, 0], "Result and calls to the strong model"); } },
      { name: "the cheap answer fails: both attempts are on the bill", run: async (m) => same(await fn(m, "solve")("t", model("no", 1), model("yes", 5), isYes), { answer: "yes", dollars: 6, by: "strong" }, "The result") },
      { name: "both fail: no answer, and the money is still spent", run: async (m) => same(await fn(m, "solve")("t", model("no", 1), model("hm", 5), isYes), { answer: null, dollars: 6, by: "nobody" }, "The result") },
    ],
  },
  "wa-setups": {
    title: "is the new setup better?",
    start: `type Run = { task: string; setup: "old" | "new"; passed: boolean };
type Report = { better: string[]; worse: string[]; always: { old: number; new: number } };

// Every task ran several times with each setup.
// better: tasks that pass more often with the new setup. worse: tasks that pass less often.
// always: how many tasks passed in EVERY run with that setup. Users feel this number.
export function compareSetups(runs: Run[]): Report {
  return { better: [], worse: [], always: { old: 0, new: 0 } };
}

console.log(compareSetups([{ task: "a", setup: "old", passed: false }, { task: "a", setup: "new", passed: true }]));
`,
    hints: [
      "Write a helper rate(task, setup) that gives the share of passed runs. Everything else follows from it.",
      "A task passed every time if its rate is exactly 1.",
    ],
    solution: `type Run = { task: string; setup: "old" | "new"; passed: boolean };
type Report = { better: string[]; worse: string[]; always: { old: number; new: number } };

export function compareSetups(runs: Run[]): Report {
  const tasks = [...new Set(runs.map((r) => r.task))];
  const rate = (task: string, setup: Run["setup"]) => {
    const mine = runs.filter((r) => r.task === task && r.setup === setup);
    return mine.length ? mine.filter((r) => r.passed).length / mine.length : 0;
  };
  const always = (setup: Run["setup"]) => tasks.filter((t) => rate(t, setup) === 1).length;
  return {
    better: tasks.filter((t) => rate(t, "new") > rate(t, "old")),
    worse: tasks.filter((t) => rate(t, "new") < rate(t, "old")),
    always: { old: always("old"), new: always("new") },
  };
}`,
    tests: [
      { name: "finds what got better and what got worse", run: (m) => { const r = fn(m, "compareSetups")([...setups("a", [0, 1], [1, 1]), ...setups("b", [1, 1], [0, 1]), ...setups("c", [1, 1], [1, 1])]); same([r.better, r.worse], [["a"], ["b"]], "better and worse"); } },
      { name: "a task that passes 2 of 3 times is not \"always\"", run: (m) => same(fn(m, "compareSetups")([...setups("a", [1, 1, 0], [1, 1, 1])]).always, { old: 0, new: 1 }, "always") },
      { name: "the same average can hide a loss", run: (m) => { const r = fn(m, "compareSetups")([...setups("a", [1, 1], [1, 0]), ...setups("b", [0, 0], [1, 0])]); same(r, { better: ["b"], worse: ["a"], always: { old: 1, new: 0 } }, "The report"); } },
      { name: "no runs: an empty report", run: (m) => { same(fn(m, "compareSetups")([]), { better: [], worse: [], always: { old: 0, new: 0 } }, "The report"); same(fn(m, "compareSetups")(setups("a", [1], [1])).always.old, 1, "always.old for one good task"); } },
    ],
  },
};

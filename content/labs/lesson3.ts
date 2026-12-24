import type { Lab } from "./index.ts";
import { fn, near, ok, same } from "../../lib/runner/run-tests.ts";

const cases = [
  { id: "refund", input: "I want my money back", expected: "refund" },
  { id: "address", input: "I moved house", expected: "address" },
  { id: "angry", input: "THIS IS A JOKE. refund me", expected: "refund" },
];

export const lesson3: Record<string, Lab> = {
  runner: {
    title: "your own test runner",
    start: `type Case = { id: string; input: string; expected: string };
type Report = { passed: number; total: number; failed: { id: string; got: string }[] };

// system is the thing you test. It is async, because a model call takes time.
export async function runEval(cases: Case[], system: (input: string) => Promise<string>): Promise<Report> {
  // For each case: call the system, compare with expected.
  // If the system throws, that case fails with got: "ERROR". The others must still run.
  return { passed: 0, total: 0, failed: [] };
}

// A stand-in for a model, so you can try your runner for free.
const fake = async (input: string) => (input.includes("refund") ? "refund" : "other");
runEval([{ id: "a", input: "refund me", expected: "refund" }], fake).then((r) => console.log(r));
`,
    hints: [
      "Use a for...of loop with await inside. It keeps the order, and it does not send 500 calls at once.",
      "Put try / catch inside the loop, around the one call. Around the whole loop, one crash would stop every later case.",
    ],
    solution: `type Case = { id: string; input: string; expected: string };
type Report = { passed: number; total: number; failed: { id: string; got: string }[] };

export async function runEval(cases: Case[], system: (input: string) => Promise<string>): Promise<Report> {
  const failed: Report["failed"] = [];
  for (const c of cases) {
    let got: string;
    try {
      got = await system(c.input);
    } catch {
      got = "ERROR";
    }
    if (got !== c.expected) failed.push({ id: c.id, got });
  }
  return { passed: cases.length - failed.length, total: cases.length, failed };
}`,
    tests: [
      { name: "counts what passed", run: async (m) => { const r = await fn(m, "runEval")(cases, async (i: string) => (i.includes("moved") ? "address" : "refund")); same([r.passed, r.total, r.failed], [3, 3, []], "The report"); } },
      { name: "shows which case failed and what came back", run: async (m) => { const r = await fn(m, "runEval")(cases, async () => "refund"); same(r.failed, [{ id: "address", got: "refund" }], "failed"); } },
      { name: "a crash is one failure, not the end of the run", run: async (m) => { const r = await fn(m, "runEval")(cases, async (i: string) => { if (i.includes("moved")) throw new Error("timeout"); return "refund"; }); same([r.passed, r.failed], [2, [{ id: "address", got: "ERROR" }]], "The report"); } },
      { name: "no cases: 0 of 0", run: async (m) => { const r = await fn(m, "runEval")([], async () => ""); same([r.passed, r.total], [0, 0], "The report"); } },
    ],
  },
  judge: {
    title: "test the judge",
    start: `type Row = { human: boolean; judge: boolean }; // true = "this answer is good"
type Rates = {
  agreement: number;        // share of all rows where both say the same
  goodRight: number | null; // of the answers the human calls good, the share the judge also calls good
  badRight: number | null;  // of the answers the human calls bad, the share the judge also calls bad
};

export function testJudge(rows: Row[]): Rates {
  // Return null for a rate when there are no rows to measure it on.
  return { agreement: 0, goodRight: 0, badRight: 0 };
}
`,
    hints: [
      "Split the rows in two first: rows.filter((r) => r.human) and rows.filter((r) => !r.human).",
      "Write one small helper that takes a list and returns the share where human equals judge, or null for an empty list. Use it three times.",
    ],
    solution: `type Row = { human: boolean; judge: boolean };
type Rates = { agreement: number; goodRight: number | null; badRight: number | null };

export function testJudge(rows: Row[]): Rates {
  const share = (list: Row[]) =>
    list.length === 0 ? null : list.filter((r) => r.human === r.judge).length / list.length;
  return {
    agreement: share(rows) ?? 0,
    goodRight: share(rows.filter((r) => r.human)),
    badRight: share(rows.filter((r) => !r.human)),
  };
}`,
    tests: [
      { name: "a perfect judge scores 1 on everything", run: (m) => { const r = fn(m, "testJudge")([{ human: true, judge: true }, { human: false, judge: false }]); near(r.agreement, 1, "agreement"); near(r.goodRight, 1, "goodRight"); near(r.badRight, 1, "badRight"); } },
      { name: "a judge that always says good: 90% agreement, 0% of the bad ones caught", run: (m) => { const r = fn(m, "testJudge")([...Array(9).fill({ human: true, judge: true }), { human: false, judge: true }]); near(r.agreement, 0.9, "agreement"); near(r.goodRight, 1, "goodRight"); near(r.badRight, 0, "badRight"); } },
      { name: "a judge that is too strict shows up in goodRight", run: (m) => { const r = fn(m, "testJudge")([{ human: true, judge: false }, { human: true, judge: true }, { human: false, judge: false }]); near(r.goodRight, 0.5, "goodRight"); near(r.badRight, 1, "badRight"); } },
      { name: "no bad answers: badRight is null, not 1 or NaN", run: (m) => ok(fn(m, "testJudge")([{ human: true, judge: true }]).badRight === null, "badRight should be null. You cannot measure what you did not test.") },
    ],
  },
  gate: {
    title: "the gate",
    start: `type Results = Record<string, boolean>; // case id -> passed
type Verdict = { ship: boolean; broke: string[]; fixed: string[] };

// broke: passed before, does not pass now
// fixed: did not pass before, passes now
// Do not ship if any critical case fails now, or if more cases broke than were fixed.
// A case that is missing from "after" counts as a fail.
export function gate(before: Results, after: Results, critical: string[]): Verdict {
  return { ship: true, broke: [], fixed: [] };
}
`,
    hints: [
      "after[id] is undefined for a missing case, and undefined counts as false. So broke is: every id in before where before[id] is true and after[id] is not.",
      "critical.every((id) => after[id]) is true only when all the critical cases pass now.",
    ],
    solution: `type Results = Record<string, boolean>;
type Verdict = { ship: boolean; broke: string[]; fixed: string[] };

export function gate(before: Results, after: Results, critical: string[]): Verdict {
  const broke = Object.keys(before).filter((id) => before[id] && !after[id]);
  const fixed = Object.keys(after).filter((id) => after[id] && !before[id]);
  const criticalOk = critical.every((id) => after[id]);
  return { ship: criticalOk && broke.length <= fixed.length, broke, fixed };
}`,
    tests: [
      { name: "nothing changed: ship", run: (m) => same(fn(m, "gate")({ a: true, b: false }, { a: true, b: false }, ["a"]), { ship: true, broke: [], fixed: [] }) },
      { name: "one fixed, none broken: ship", run: (m) => same(fn(m, "gate")({ a: true, b: false }, { a: true, b: true }, []), { ship: true, broke: [], fixed: ["b"] }) },
      { name: "same score, but a critical case broke: do not ship", run: (m) => same(fn(m, "gate")({ a: true, b: false }, { a: false, b: true }, ["a"]), { ship: false, broke: ["a"], fixed: ["b"] }) },
      { name: "more broken than fixed: do not ship", run: (m) => same(fn(m, "gate")({ a: true, b: true, c: false }, { a: false, b: false, c: true }, []), { ship: false, broke: ["a", "b"], fixed: ["c"] }) },
      { name: "a case that did not run counts as a fail", run: (m) => same(fn(m, "gate")({ a: true }, {}, []), { ship: false, broke: ["a"], fixed: [] }) },
      { name: "a critical case that already failed still blocks", run: (m) => same(fn(m, "gate")({ a: false }, { a: false }, ["a"]).ship, false, "ship") },
    ],
  },
};

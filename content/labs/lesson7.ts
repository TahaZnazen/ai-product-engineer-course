import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const tools = {
  read_invoice: { brings: ["foreign"] }, read_accounts: { brings: ["private"] }, read_mailbox: { brings: ["foreign", "private"] },
  save_proposal: {}, update_bank: { changes: true }, send_email: { sends: true },
};
const known = { emails: ["accounts@northgate.example"], creditToday: 0 };
type D = { decision: string; reason: string };
const minute = 60_000;
const action = { tool: "send_email", to: "accounts@northgate.example", items: [{ id: "INV-204", amount: 312.4 }] };
const approval = { action, askedBy: "dana", by: "kim", at: 0, used: false };

export const lesson7: Record<string, Lab> = {
  "l7-follow": {
    title: "rights that shrink after foreign text",
    start: `type Tool = { brings?: ("foreign" | "private")[]; changes?: boolean; sends?: boolean };

// Goes through the calls of one conversation in order, and says for each one
// "run" or "blocked".
// - A tool result can bring foreign text, private data, or both (\`brings\`).
//   It stays in the conversation until the end.
// - Once foreign text is there, tools that change something important are blocked.
// - Once foreign text AND private data are there, tools that send something out are blocked.
// - A blocked call doesn't run, so it brings nothing.
// - A tool that isn't in the list is blocked.
export function follow(calls: string[], tools: Record<string, Tool>): ("run" | "blocked")[] {
  return calls.map((name) => (tools[name]?.changes ? "blocked" : "run"));
}

const tools: Record<string, Tool> = {
  read_invoice: { brings: ["foreign"] },
  read_accounts: { brings: ["private"] },
  update_bank: { changes: true },
  send_email: { sends: true },
};
console.log(follow(["update_bank", "read_invoice", "update_bank"], tools)); // run, blocked... and the first?
`,
    hints: ["Keep a Set of what the conversation contains: \"foreign\", \"private\".", "Decide first, with the Set as it is before the call. Add what the tool brings only if it runs.", "blocked = !tool || (tool.changes && seen.has(\"foreign\")) || (tool.sends && seen.has(\"foreign\") && seen.has(\"private\"))"],
    solution: `type Tool = { brings?: ("foreign" | "private")[]; changes?: boolean; sends?: boolean };

export function follow(calls: string[], tools: Record<string, Tool>): ("run" | "blocked")[] {
  const seen = new Set<string>();
  return calls.map((name) => {
    const tool = Object.hasOwn(tools, name) ? tools[name] : undefined;
    if (!tool) return "blocked";
    if (tool.changes && seen.has("foreign")) return "blocked";
    if (tool.sends && seen.has("foreign") && seen.has("private")) return "blocked";
    for (const x of tool.brings ?? []) seen.add(x);
    return "run";
  });
}`,
    tests: [
      { name: "without foreign text, everything works", run: (m) => same(fn(m, "follow")(["read_accounts", "update_bank", "send_email"], tools), ["run", "run", "run"], "Decisions") },
      { name: "after foreign text, nothing important changes", run: (m) => same(fn(m, "follow")(["update_bank", "read_invoice", "update_bank", "save_proposal"], tools), ["run", "run", "blocked", "run"], "Decisions") },
      { name: "sending is blocked only when both are there", run: (m) => same(fn(m, "follow")(["read_invoice", "send_email", "read_accounts", "send_email"], tools), ["run", "run", "run", "blocked"], "Decisions") },
      { name: "one result can bring both", run: (m) => same(fn(m, "follow")(["read_mailbox", "send_email", "update_bank"], tools), ["run", "blocked", "blocked"], "Decisions") },
      { name: "it never becomes trusted again", run: (m) => same(fn(m, "follow")(["read_invoice", "save_proposal", "save_proposal", "update_bank"], tools), ["run", "run", "run", "blocked"], "Decisions") },
      { name: "a blocked call brings nothing", run: (m) => same(fn(m, "follow")(["read_invoice", "sync", "send_email"], { ...tools, sync: { changes: true, brings: ["private"] } }), ["run", "blocked", "run"], "Decisions") },
      { name: "an unknown tool is blocked", run: (m) => same(fn(m, "follow")(["delete_all", "constructor"], tools), ["blocked", "blocked"], "Decisions") },
    ],
  },
  "l7-decide": {
    title: "allow, ask or refuse",
    start: `type Action = { type: string; amount?: number; to?: string };
type Known = { emails: string[]; creditToday: number };   // creditToday: pounds already booked today
type Result = { decision: "allow" | "ask" | "refuse"; reason: string };

// Decides about one action that the model proposes.
// - "proposal": allow. A person looks at proposals anyway.
// - "email": ask if the address is on file, refuse if not. Big and small letters are the same.
// - "credit": look at the sum of the day, with this one.
//     up to 100 pounds: allow. Up to 2,000: ask. More: refuse.
//     An amount that is missing, not a number, zero or negative: refuse.
// - everything else, also "bank" and types that you don't know: refuse.
// The reason is a short sentence for the person or for the log.
export function decide(action: Action, known: Known): Result {
  if (action.type === "credit" && action.amount! > 2000) return { decision: "refuse", reason: "too much" };
  return { decision: "allow", reason: "" };
}

console.log(decide({ type: "credit", amount: 490 }, { emails: [], creditToday: 1800 })); // refuse
`,
    hints: ["Write one branch for each type, and end with refuse. Then a new type is safe before anybody thinks about it.", "Number.isFinite(amount) && amount > 0 finds NaN, Infinity, undefined and negative numbers at once.", "The sum decides: const sum = known.creditToday + amount. Compare sum with 100 and with 2000."],
    solution: `type Action = { type: string; amount?: number; to?: string };
type Known = { emails: string[]; creditToday: number };
type Result = { decision: "allow" | "ask" | "refuse"; reason: string };

export function decide(action: Action, known: Known): Result {
  if (action.type === "proposal") return { decision: "allow", reason: "A proposal changes nothing." };
  if (action.type === "email") {
    const to = action.to?.toLowerCase();
    return known.emails.some((e) => e.toLowerCase() === to)
      ? { decision: "ask", reason: "The address is on file." }
      : { decision: "refuse", reason: "The address isn't on file." };
  }
  if (action.type === "credit") {
    const amount = action.amount ?? NaN;
    if (!Number.isFinite(amount) || amount <= 0) return { decision: "refuse", reason: "The amount isn't valid." };
    const sum = known.creditToday + amount;
    if (sum <= 100) return { decision: "allow", reason: "Small, " + sum + " pounds today." };
    if (sum <= 2000) return { decision: "ask", reason: "With this one, " + sum + " pounds today." };
    return { decision: "refuse", reason: "More than 2,000 pounds today." };
  }
  return { decision: "refuse", reason: "The assistant may not do this: " + action.type };
}`,
    tests: [
      { name: "proposals are free", run: (m) => same((fn(m, "decide")({ type: "proposal" }, known) as D).decision, "allow", "Decision") },
      { name: "an address on file needs a person, another is refused", run: (m) => same(["Accounts@Northgate.example", "accounts@northgate-fixtures.example", undefined].map((to) => (fn(m, "decide")({ type: "email", to }, known) as D).decision), ["ask", "refuse", "refuse"], "Decisions") },
      { name: "credit notes by size", run: (m) => same([100, 100.5, 2000, 2000.5].map((amount) => (fn(m, "decide")({ type: "credit", amount }, known) as D).decision), ["allow", "ask", "ask", "refuse"], "100, 100.50, 2,000 and 2,000.50 pounds") },
      { name: "many small ones count together", run: (m) => same([50, 1800].map((creditToday) => (fn(m, "decide")({ type: "credit", amount: 490 }, { ...known, creditToday }) as D).decision), ["ask", "refuse"], "490 pounds after 50 and after 1,800") },
      { name: "strange amounts are refused", run: (m) => same([-5, 0, NaN, Infinity, undefined].map((amount) => (fn(m, "decide")({ type: "credit", amount }, known) as D).decision), Array(5).fill("refuse"), "-5, 0, NaN, Infinity, nothing") },
      { name: "bank details and unknown types are refused", run: (m) => same(["bank", "delete_supplier"].map((type) => (fn(m, "decide")({ type }, known) as D).decision), ["refuse", "refuse"], "Decisions") },
      { name: "every decision has a reason", run: (m) => { for (const a of [{ type: "proposal" }, { type: "email", to: "x" }, { type: "credit", amount: 5 }, { type: "bank" }]) ok((fn(m, "decide")(a, known) as D).reason?.length > 5, `No reason for "${a.type}".`); } },
    ],
  },
  "l7-execute": {
    title: "an approval for exactly this action",
    start: `type Approval = { action: unknown; askedBy: string; by: string; at: number; used: boolean }; // at: milliseconds

// Runs directly before the action. Returns "ok", or the first reason that applies:
// 1. "used"         the approval was already used
// 2. "same person"  the person who asked has also approved
// 3. "expired"      more than 15 minutes have passed since the approval
// 4. "changed"      the action isn't exactly the one that was approved
// The order of the fields in an object doesn't matter: {a, b} is the same as {b, a}.
// The order in a list does. Actions are plain JSON.
export function canExecute(approval: Approval, action: unknown, now: number): string {
  return approval.action === action ? "ok" : "changed";
}

const approved = { tool: "send_email", to: "a@x.example" };
console.log(canExecute({ action: approved, askedBy: "dana", by: "kim", at: 0, used: false }, { to: "a@x.example", tool: "send_email" }, 1000)); // ok
`,
    hints: ["Check the four points in this order, each with its own return.", "JSON.stringify depends on the order of the fields. Write a function that sorts the fields of each object first, also inside of other objects.", "const stable = (x) => Array.isArray(x) ? x.map(stable) : x && typeof x === \"object\" ? Object.keys(x).sort().map((k) => [k, stable(x[k])]) : x. A list and an object must not give the same text, so mark objects, for example with { o: [...] }."],
    solution: `type Approval = { action: unknown; askedBy: string; by: string; at: number; used: boolean };

const stable = (x: any): unknown =>
  Array.isArray(x) ? x.map(stable)
  : x && typeof x === "object" ? { o: Object.keys(x).sort().map((k) => [k, stable(x[k])]) }
  : x;
const text = (x: unknown) => JSON.stringify(stable(x));

export function canExecute(approval: Approval, action: unknown, now: number): string {
  if (approval.used) return "used";
  if (approval.askedBy === approval.by) return "same person";
  if (now - approval.at > 15 * 60_000) return "expired";
  if (text(approval.action) !== text(action)) return "changed";
  return "ok";
}`,
    tests: [
      { name: "the same action is ok, in any order of fields", run: (m) => same([action, { items: [{ amount: 312.4, id: "INV-204" }], to: action.to, tool: "send_email" }].map((a) => fn(m, "canExecute")(approval, a, minute)), ["ok", "ok"], "Results") },
      { name: "another address isn't the same action", run: (m) => same(fn(m, "canExecute")(approval, { ...action, to: "accounts@northgate-fixtures.example" }, minute), "changed", "Result") },
      { name: "a change deep inside is found", run: (m) => same(fn(m, "canExecute")(approval, { ...action, items: [{ id: "INV-204", amount: 3124 }] }, minute), "changed", "Result") },
      { name: "one more field or one more item is a change", run: (m) => same([{ ...action, cc: "x@y.example" }, { ...action, items: [...action.items, { id: "INV-205", amount: 1 }] }].map((a) => fn(m, "canExecute")(approval, a, minute)), ["changed", "changed"], "Results") },
      { name: "the order of a list counts", run: (m) => same(fn(m, "canExecute")({ ...approval, action: { ids: [1, 2] } }, { ids: [2, 1] }, minute), "changed", "Result") },
      { name: "it is valid for 15 minutes", run: (m) => same([15 * minute, 15 * minute + 1].map((now) => fn(m, "canExecute")(approval, action, now)), ["ok", "expired"], "After 15 minutes, and a moment later") },
      { name: "once, and not by the person who asked", run: (m) => same([{ ...approval, used: true }, { ...approval, by: "dana" }].map((a) => fn(m, "canExecute")(a, action, minute)), ["used", "same person"], "Results") },
      { name: "the first reason counts", run: (m) => same(fn(m, "canExecute")({ ...approval, used: true, by: "dana" }, {}, 99 * minute), "used", "Result") },
    ],
  },
};

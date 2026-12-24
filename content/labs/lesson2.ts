import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const good = { supplier: "Atlas Paper", number: "A-1042", date: "2026-11-30", currency: "TND", totalMinor: 1234500 };
const accepts = (m: any, v: unknown) => { if (!m.Invoice?.safeParse) throw new Error("No exported schema called Invoice."); return m.Invoice.safeParse(v).success as boolean; };
const inv = { supplier: "Atlas Paper", number: "A-1042", date: "2026-11-30", lines: [70000, 30000], net: 100000, tax: 19000, total: 119000 };
const ctx = { suppliers: ["Atlas Paper", "Nord Print"], paid: ["Nord Print/77"], today: "2026-12-24" };

export const lesson2: Record<string, Lab> = {
  schema: {
    title: "an invoice schema",
    start: `import { z } from "zod";

export const Invoice = z.object({
  supplier: z.string(),
  // number: text, or null when the invoice shows none
  // date: a real date such as 2026-11-30
  // currency: only TND, EUR or USD
  // totalMinor: a whole number, 0 or more, in the smallest unit (1 TND = 1000)
});

console.log(Invoice.safeParse({ supplier: "" }).success); // should be false
`,
    hints: [
      "Useful pieces: z.string().min(1), z.iso.date(), z.enum([...]), z.int().nonnegative().",
      "z.string().nullable() accepts text or null, but the key must still be there. .optional() would accept a missing key, and then you could not tell \"the invoice shows none\" from \"the model forgot\".",
    ],
    solution: `import { z } from "zod";

export const Invoice = z.object({
  supplier: z.string().min(1),
  number: z.string().min(1).nullable(),
  date: z.iso.date(),
  currency: z.enum(["TND", "EUR", "USD"]),
  totalMinor: z.int().nonnegative(),
});`,
    tests: [
      { name: "accepts a good invoice", run: (m) => ok(accepts(m, good), "It refused a correct invoice.") },
      { name: "accepts number: null", run: (m) => ok(accepts(m, { ...good, number: null }), "Some invoices show no number. Null should pass.") },
      { name: "rejects an invoice where the number key is missing", run: (m) => { const { number, ...rest } = good; ok(!accepts(m, rest), "A missing key passed."); } },
      { name: "rejects an empty supplier", run: (m) => ok(!accepts(m, { ...good, supplier: "" }), "An empty name passed.") },
      { name: "rejects a total written as text", run: (m) => ok(!accepts(m, { ...good, totalMinor: "1 234,500" }), "The text \"1 234,500\" passed as a number.") },
      { name: "rejects a total with decimals", run: (m) => ok(!accepts(m, { ...good, totalMinor: 1234.5 }), "1234.5 passed. Use whole numbers in the smallest unit.") },
      { name: "rejects 30/11/2026 and 2026-02-31", run: (m) => { ok(!accepts(m, { ...good, date: "30/11/2026" }), "30/11/2026 passed."); ok(!accepts(m, { ...good, date: "2026-02-31" }), "31 February passed."); } },
      { name: "rejects an unknown currency", run: (m) => ok(!accepts(m, { ...good, currency: "dinars" }), "\"dinars\" passed as a currency.") },
    ],
  },
  checks: {
    title: "catch valid but wrong",
    start: `type Invoice = {
  supplier: string; number: string; date: string; // 2026-11-30
  lines: number[]; net: number; tax: number; total: number; // smallest unit
};
type Known = {
  suppliers: string[]; // names in the accounting system
  paid: string[];      // "supplier/number" of invoices already paid
  today: string;       // 2026-12-24
};

// Return the problems you find, in this order:
// "lines"     the lines do not add up to net
// "total"     net + tax is not total
// "future"    the invoice date is after today
// "supplier"  the supplier is not known
// "duplicate" this invoice was already paid
export function problems(invoice: Invoice, known: Known): string[] {
  const found: string[] = [];
  return found;
}
`,
    hints: [
      "Each check is one if that pushes one word into found.",
      "Dates written as 2026-11-30 sort correctly as plain text, so you can compare them with >.",
      "For the last check, build the same text the list uses: `${invoice.supplier}/${invoice.number}`.",
    ],
    solution: `type Invoice = {
  supplier: string; number: string; date: string;
  lines: number[]; net: number; tax: number; total: number;
};
type Known = { suppliers: string[]; paid: string[]; today: string };

export function problems(invoice: Invoice, known: Known): string[] {
  const found: string[] = [];
  const sum = invoice.lines.reduce((a, b) => a + b, 0);
  if (sum !== invoice.net) found.push("lines");
  if (invoice.net + invoice.tax !== invoice.total) found.push("total");
  if (invoice.date > known.today) found.push("future");
  if (!known.suppliers.includes(invoice.supplier)) found.push("supplier");
  if (known.paid.includes(\`\${invoice.supplier}/\${invoice.number}\`)) found.push("duplicate");
  return found;
}`,
    tests: [
      { name: "a correct invoice has no problems", run: (m) => same(fn(m, "problems")(inv, ctx), []) },
      { name: "finds a line that was read wrong", run: (m) => same(fn(m, "problems")({ ...inv, lines: [70000, 3000] }, ctx), ["lines"]) },
      { name: "finds a wrong total", run: (m) => same(fn(m, "problems")({ ...inv, total: 191000 }, ctx), ["total"]) },
      { name: "finds a date in the future", run: (m) => same(fn(m, "problems")({ ...inv, date: "2027-11-30" }, ctx), ["future"]) },
      { name: "an invoice dated today is fine", run: (m) => same(fn(m, "problems")({ ...inv, date: "2026-12-24" }, ctx), []) },
      { name: "finds an unknown supplier", run: (m) => same(fn(m, "problems")({ ...inv, supplier: "Atlas Papier" }, ctx), ["supplier"]) },
      { name: "finds an invoice that was already paid", run: (m) => same(fn(m, "problems")({ ...inv, supplier: "Nord Print", number: "77" }, ctx), ["duplicate"]) },
      { name: "reports several problems in order", run: (m) => same(fn(m, "problems")({ ...inv, lines: [1], date: "2027-01-01", supplier: "X" }, ctx), ["lines", "future", "supplier"]) },
    ],
  },
  decide: {
    title: "accept, retry or ask a person",
    start: `type Reply = {
  stop: "end" | "max_tokens" | "refusal" | "schema_failed"; // why the model stopped
  text: string;
};
type Decision = "accept" | "retry" | "review";

// findProblems is your function from the last exercise.
export function decide(reply: Reply, findProblems: (data: any) => string[]): Decision {
  // cut short, or the schema failed   -> "retry"
  // the model refused                 -> "review"
  // the text is not valid JSON        -> "retry"
  // any field is null                 -> "review"
  // findProblems found something      -> "review"
  // otherwise                         -> "accept"
  return "accept";
}
`,
    hints: [
      "Look at reply.stop before you touch reply.text. A cut-off reply can look almost right.",
      "JSON.parse throws when the text is broken. Put it in try / catch and return \"retry\" from the catch.",
      "Object.values(data).includes(null) tells you if a field is null.",
    ],
    solution: `type Reply = { stop: "end" | "max_tokens" | "refusal" | "schema_failed"; text: string };
type Decision = "accept" | "retry" | "review";

export function decide(reply: Reply, findProblems: (data: any) => string[]): Decision {
  if (reply.stop === "max_tokens" || reply.stop === "schema_failed") return "retry";
  if (reply.stop === "refusal") return "review";
  let data: any;
  try {
    data = JSON.parse(reply.text);
  } catch {
    return "retry";
  }
  if (Object.values(data).includes(null)) return "review";
  if (findProblems(data).length > 0) return "review";
  return "accept";
}`,
    tests: [
      { name: "accepts a clean reply", run: (m) => same(fn(m, "decide")({ stop: "end", text: '{"total":5}' }, () => []), "accept") },
      { name: "retries a reply that was cut short, even if the JSON is valid", run: (m) => same(fn(m, "decide")({ stop: "max_tokens", text: '{"total":5}' }, () => []), "retry") },
      { name: "retries when the schema failed", run: (m) => same(fn(m, "decide")({ stop: "schema_failed", text: "" }, () => []), "retry") },
      { name: "sends a refusal to a person", run: (m) => same(fn(m, "decide")({ stop: "refusal", text: "" }, () => []), "review") },
      { name: "retries broken JSON", run: (m) => same(fn(m, "decide")({ stop: "end", text: 'Here is the JSON: {"total":5}' }, () => []), "retry") },
      { name: "sends a missing value to a person", run: (m) => same(fn(m, "decide")({ stop: "end", text: '{"total":5,"number":null}' }, () => []), "review") },
      { name: "sends a failed check to a person", run: (m) => same(fn(m, "decide")({ stop: "end", text: '{"total":5}' }, () => ["lines"]), "review") },
    ],
  },
};

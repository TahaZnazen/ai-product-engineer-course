/* The experiments of lesson 5. The cache is a model of the provider's: it really compares the text of the requests, and counts what it has seen before.
 * The sizes of the pieces are given. tests/context.test.ts checks every number that content/lesson5.tsx mentions. */

/** Dollars per million tokens. platform.claude.com, 25 December 2026. */
export const opus = { input: 4, write: 5, hour: 8, read: 0.2, output: 20 };
/** Haiku 5.5 costs five times more when the whole prompt has more than 100,000 tokens. */
export const haiku = (tokens: number) => (tokens * (tokens > 100_000 ? 0.5 : 0.1)) / 1e6;

export type Block = { text: string; tokens: number; /** The provider stores everything up to here. */ mark?: boolean };
export type Used = { fresh: number; write: number; read: number };
const size = (b: Block[]) => b.reduce((n, x) => n + x.tokens, 0);
export const add = (a: Used, b: Used): Used => ({ fresh: a.fresh + b.fresh, write: a.write + b.write, read: a.read + b.read });
export const dollars = (u: Used, write = opus.write) => (u.fresh * opus.input + u.write * write + u.read * opus.read) / 1e6;

/** A cache that lives for some minutes after its last use. It finds the longest stored beginning that is exactly the same. */
export function makeCache(minutes = 5) {
  const until = new Map<string, number>();
  return (blocks: Block[], at: number): Used => {
    let text = "", seen = 0, read = 0, write = 0, hit = "";
    const mine: string[] = [];
    for (const b of blocks) {
      text += `${b.text}\n`; seen += b.tokens;
      if ((until.get(text) ?? -1) > at) { read = seen; hit = text; }
      if (b.mark) { mine.push(text); write = seen; }
    }
    // Reading makes an entry live longer, and what is new becomes a new one.
    for (const m of [hit, ...mine]) if (m) until.set(m, at + minutes);
    return { fresh: seen - write, write: write - read, read };
  };
}

export type Run = { steps: number; cache?: boolean; clock?: boolean; /** Seconds between two steps. */ gap?: number; clear?: "each" | "rarely" };
const block = (text: string, tokens: number, mark = false): Block => ({ text, tokens, mark });
/** One case of the invoice assistant: 6,000 tokens of tools and rules, and 2,000 more after each step. */
export function agent({ steps, cache = true, clock, gap = 20, clear }: Run) {
  const ask = makeCache(), results: Block[] = [];
  let used: Used = { fresh: 0, write: 0, read: 0 }, largest = 0, cleared = 0;
  for (let i = 0; i < steps; i++) {
    if (i) results.push(block(`result of step ${i}`, 2000));
    // The last five results stay. What is cleared becomes a short note.
    if (clear === "each") cleared = Math.max(0, results.length - 5);
    if (clear === "rarely" && size(results.slice(cleared)) > 50_000) cleared = results.length - 5;
    const at = (i * gap) / 60;
    const now = results.map((r, j) => (j < cleared ? block(`${r.text}: removed`, 50) : r));
    const request = [block("tools", 2000), block(clock ? `It is second ${i * gap}. Rules` : "Rules", 4000, true), ...now];
    request[request.length - 1] = { ...request.at(-1)!, mark: true };
    largest = Math.max(largest, size(request));
    used = add(used, cache ? ask(request, at) : { fresh: size(request), write: 0, read: 0 });
  }
  return { used, cost: dollars(used), largest };
}

/** A conversation is sent again with one change. How much of it does the cache still know? */
const talk = { tools: "read_contract, read_invoice, save_proposal", rules: "You explain differences between invoices and payments.", history: "Case INV-204, eight messages", question: "Why is it £312.40 short?", model: "opus" };
export const changes: [string, Partial<typeof talk>][] = [
  ["Nothing changed", {}],
  ["Another question at the end", { question: "Did they pay late?" }],
  ["One word in the first message", { history: "Case INV-204: eight messages" }],
  ["The time in the rules", { rules: "It is 14:03. You explain differences between invoices and payments." }],
  ["The tools in another order", { tools: "read_invoice, read_contract, save_proposal" }],
  ["Another model", { model: "sonnet" }],
];
export function sendAgain(change: Partial<typeof talk>) {
  const ask = makeCache(), blocks = (t: typeof talk) => [block(`${t.model}: ${t.tools}`, 2000, true), block(t.rules, 4000, true), block(t.history, 30_000, true), block(t.question, 100, true)];
  ask(blocks(talk), 0);
  return ask(blocks({ ...talk, ...change }), 1).read;
}

/** Ten questions about a manual with 60,000 tokens. */
export function manual({ gap, life }: { gap: number; life?: 5 | 60 }) {
  const ask = makeCache(life);
  let used: Used = { fresh: 0, write: 0, read: 0 };
  for (let i = 0; i < 10; i++) used = add(used, life ? ask([block("manual", 60_000, true)], i * gap) : { fresh: 60_000, write: 0, read: 0 });
  return dollars(used, life === 60 ? opus.hour : opus.write);
}

/** A record as many accounting systems return it. Invented. */
const party = (name: string) => ({ id: "7f0c2a", name, legalName: `${name} Ltd`, vatNumber: "GB 000 0000 00", street: "1 Example Road", city: "Leeds", postcode: "LS1 1AA", country: "GB", phone: null, fax: null, website: null, createdAt: "2021-04-12T08:11:09Z", updatedAt: "2026-11-30T16:20:41Z", tags: [], customFields: {} });
export const record = {
  _links: { self: "/v3/invoices/204", pdf: "/v3/invoices/204/pdf", history: "/v3/invoices/204/history" }, _etag: "W/\"9d1f\"", internalId: "a41e9c33-52b0-4a0e", id: "INV-204", type: "ACCREC", status: "AUTHORISED", statusCode: 30, currency: "GBP", currencyRate: 1, date: "2026-11-02", dueDate: "2026-12-17", total: 10413.4, amountPaid: 10101, amountDue: 312.4, contract: "CT-2291",
  subtotal: 8677.83, tax: 1735.57, amountCredited: 0, rounding: 0, sentToContact: true, brandingThemeId: "de2f", reference: null, repeatingInvoiceId: null, plannedPaymentDate: null, expectedPaymentDate: null, hasAttachments: false, hasErrors: false, isDiscounted: false,
  customer: party("Northgate Fixtures"), issuer: party("Example Retail"),
  lines: ["Wall shelf, oak", "Bracket, steel", "Display table", "Delivery"].map((description, i) => ({ lineId: `line-${i}-c0ffee`, description, quantity: 4 + i, unitAmount: 310.5, taxType: "OUTPUT2", taxAmount: 62.1, accountCode: "200", accountId: "b1c4", trackingCategoryId: null, discountRate: null, itemCode: `SKU-${100 + i}`, createdAt: "2026-11-02T09:00:00Z" })),
  createdBy: "api", updatedBy: "sync-job", createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-12-18T02:00:13Z",
};
const { id, contract, total, amountPaid, date, dueDate } = record;
export const small = { id, contract, currency: "GBP", total, amountPaid, date, dueDate };
/** A rough count: about four characters per token. Real numbers come from the provider. */
export const tokens = (x: unknown) => Math.round((typeof x === "string" ? x : JSON.stringify(x)).length / 4);
export const shapes: [string, string][] = [["Everything, formatted", JSON.stringify(record, null, 2)], ["Everything, in one line", JSON.stringify(record)], ["Seven fields", JSON.stringify(small)]];

/** A long case, and what is left of it. The messages, the summary and the notes are written by hand. */
export const facts: [string, string][] = [["the amount", "312.40"], ["the discount rule", "3% within 10 days"], ["no instalments", "no instalments"], ["only by email", "only by email"], ["the bank was asked", "bank"], ["the contract", "CT-2291"]];
const call = (name: string, text: string) => ({ who: `result of ${name}`, text: `${text} ${"Other fields of this record. ".repeat(40)}` });
const long = [
  { who: "user", text: "Please find out why INV-204 was paid short. The contract is CT-2291." },
  call("read_invoice", "INV-204, total 10,413.40, paid 10,101.00, open 312.40."), call("read_contract", "Discount: 3% within 10 days."),
  { who: "assistant", text: "The customer deducted 3%, and paid after 15 days. That is too late for the discount." },
  { who: "user", text: "Contact them only by email, they asked for that. And we agreed: no instalments." },
  { who: "assistant", text: "I also asked the bank on 3 December whether a second payment is on its way." },
  call("read_payments", "One payment on 17 November. Nothing else."),
];
const show = (m: { who: string; text: string }[]) => m.map((x) => `${x.who}: ${x.text}`).join("\n");
export const ways: [string, string][] = [
  ["Keep everything", show(long)],
  ["Clear old tool results", show(long.map((m) => (m.who.startsWith("result") ? { ...m, text: "[removed]" } : m)))],
  ["A summary", "Summary: INV-204 (contract CT-2291) was paid short by 312.40. The customer took the discount of 3% within 10 days, but paid after 15. The bank was asked about a second payment. Next: contact the customer and propose a solution."],
  ["Notes in a table, new conversation", "Case INV-204\ncontract: CT-2291\nopen: 312.40 GBP\nrule: 3% within 10 days\npaid after: 15 days\nasked: bank, 3 December\ncustomer: only by email\nagreed: no instalments"],
];
export const left = (text: string) => ({ tokens: tokens(text), missing: facts.filter(([, sign]) => !text.includes(sign)).map(([name]) => name) });

/** What one case costs, with the person who repairs a wrong one. Invented numbers, 40 dollars per hour. */
export const models = [{ name: "small model", call: 0.004, right: 0.8 }, { name: "large model", call: 0.06, right: 0.95 }];
export const perCase = (m: { call: number; right: number }, minutes: number) => m.call + (1 - m.right) * (minutes / 60) * 40;

/** The log of one week, 200 cases per day. The release on Wednesday at noon put the time into the rules. */
const good = agent({ steps: 20 }).used, broken = agent({ steps: 20, clock: true }).used;
const day = (name: string, share: number) => {
  const mix = (k: keyof Used) => 200 * (good[k] * (1 - share) + broken[k] * share), u = { fresh: 0, write: mix("write"), read: mix("read") };
  const m = (n: number) => `${(n / 1e6).toFixed(1)}M`;
  return [name, "200", m(u.write), m(u.read), `$${Math.round(dollars(u))}`];
};
export const log = [day("Monday", 0), day("Tuesday", 0), day("Wednesday", 0.5), day("Thursday", 1), day("Friday", 1)];
/** One case with 20 steps and 6,000 tokens of output, in dollars. */
export const wholeCase = (cache: boolean) => agent({ steps: 20, cache }).cost + (6000 * opus.output) / 1e6;

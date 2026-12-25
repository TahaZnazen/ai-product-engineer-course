import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { agent, dollars, haiku, left, log, makeCache, manual, models, opus, perCase, record, sendAgain, changes, shapes, small, tokens, ways, wholeCase } from "../content/context/run.ts";

/** Every calculated number in content/lesson5.tsx. */
const cents = (n: number) => Math.round(n * 100) / 100;
const cost = (o: Parameters<typeof agent>[0]) => cents(agent(o).cost);

test("the clock: $2.00, $0.31 and $2.50 for 20 steps", () => {
  expect([cost({ steps: 20, cache: false }), cost({ steps: 20 }), cost({ steps: 20, clock: true })]).toEqual([2, 0.31, 2.5]);
  expect(Math.round(agent({ steps: 20, clock: true }).cost / agent({ steps: 20 }).cost)).toBe(8);
  expect(Math.round((1 - agent({ steps: 20 }).cost / agent({ steps: 20, clock: true }).cost) * 100)).toBe(88);
});
test("40 steps: $7.20 without a cache, 76 cents with it, and 84,000 tokens at the end", () => {
  expect([cost({ steps: 40, cache: false }), cost({ steps: 40 }), agent({ steps: 40 }).largest]).toEqual([7.2, 0.76, 84_000]);
});
test("a healthy loop writes only what is new", () => {
  expect(agent({ steps: 20 }).used).toEqual({ fresh: 0, write: 44_000, read: 456_000 });
});
test("one change in a conversation of 36,100 tokens", () => {
  expect(changes.map(([, c]) => sendAgain(c))).toEqual([36_100, 36_000, 6000, 2000, 0, 0]);
});
test("the cache: only an equal beginning, only while it lives, and each use makes it live longer", () => {
  const ask = makeCache(5), a = { text: "a", tokens: 100, mark: true };
  expect(ask([a], 0)).toEqual({ fresh: 0, write: 100, read: 0 });
  expect(ask([a], 4).read).toBe(100);
  expect(ask([a], 8).read).toBe(100);
  expect(ask([a], 13).read).toBe(0);
  expect(ask([{ ...a, text: "b" }], 13).read).toBe(0);
  // Without a mark after it, a text isn't stored. This is the mistake with the mark behind the question.
  const manualFirst = makeCache();
  const send = (q: string) => manualFirst([{ text: "manual", tokens: 1000 }, { text: q, tokens: 10, mark: true }], 0).read;
  expect([send("one"), send("two")]).toEqual([0, 0]);
});
test("ten questions about a manual: 2.40, 0.41, 3.00 and 0.59", () => {
  expect([manual({ gap: 8 }), manual({ gap: 2, life: 5 }), manual({ gap: 8, life: 5 }), manual({ gap: 8, life: 60 })].map(cents)).toEqual([2.4, 0.41, 3, 0.59]);
  expect(Math.round((1 - manual({ gap: 2, life: 5 }) / manual({ gap: 2 })) * 100)).toBe(83);
});
test("when a cache pays: the second use for five minutes, the third for an hour", () => {
  const all = (write: number, n: number) => write / opus.input + ((n - 1) * opus.read) / opus.input;
  expect([all(opus.write, 2), all(opus.hour, 2), all(opus.hour, 3)].map(cents)).toEqual([1.3, 2.05, 2.1]);
});
test("the invoice: 818, 624 and 33 tokens, and lists of 50 and 312", () => {
  expect(shapes.map(([, t]) => tokens(t))).toEqual([818, 624, 33]);
  expect(Object.keys(small)).toHaveLength(7);
  expect([Math.round((50 * 818) / 1000), 50 * 33, Math.round((312 * 33) / 1000)]).toEqual([41, 1650, 10]);
  expect(record.total - record.amountPaid).toBeCloseTo(record.amountDue);
});
test("what is left of a long case", () => {
  expect(ways.map(([, t]) => left(t).missing)).toEqual([[], ["the amount", "the discount rule"], ["no instalments", "only by email"], []]);
});
test("clearing: 1.38, 3.23 and 1.08, and never more than 57,050 tokens", () => {
  const runs = [agent({ steps: 60 }), agent({ steps: 60, clear: "each" }), agent({ steps: 60, clear: "rarely" })];
  expect(runs.map((r) => r.cost.toFixed(2))).toEqual(["1.38", "3.23", "1.08"]);
  expect(runs[2]!.largest).toBe(57_050);
  expect(runs[1]!.largest).toBeLessThan(runs[2]!.largest);
});
test("above 100,000 tokens, a small model costs five times more", () => expect(haiku(101_000) / haiku(99_000)).toBeCloseTo(5.1, 1));
test("cost per case: the large model wins from one minute of repair", () => {
  const [s, l] = models as [typeof models[0], typeof models[0]];
  expect(l.call / s.call).toBe(15);
  expect([perCase(s, 0) < perCase(l, 0), perCase(s, 1) > perCase(l, 1)]).toEqual([true, true]);
});
test("the log: $62, $281 on the day of the release, then $500", () => {
  expect(log.map((r) => r[4])).toEqual(["$62", "$62", "$281", "$500", "$500"]);
  expect(log.map((r) => r[3])).toEqual(["91.2M", "91.2M", "45.6M", "0.0M", "0.0M"]);
  expect(Math.round(((agent({ steps: 20, clock: true }).cost - agent({ steps: 20 }).cost) * 200 * 20) / 100) * 100).toBe(8800);
});
test("the offer: 43 cents per case, about 1,300 per month, 6,400 without a cache", () => {
  expect([cents(wholeCase(true)), Math.round((wholeCase(true) * 3000) / 100) * 100, Math.round((wholeCase(false) * 3000) / 100) * 100]).toEqual([0.43, 1300, 6400]);
  expect(cents(dollars(agent({ steps: 20, clock: true }).used) + 0.12)).toBe(2.62);
});
test("the text has the prices of the experiments, with their date", () => {
  const text = readFileSync("content/lesson5.tsx", "utf8");
  for (const s of ["$0.20", "$5, or $8 for an hour", "25 December 2026", "57,050", "8,800"]) expect(text).toContain(s);
});

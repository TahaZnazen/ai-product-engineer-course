import { expect, test } from "vitest";
import { atLeastOnce, attacks, campaign, caught, damage, dayOfWork, dayWith, filters, gate, honest, leak, queue, reach } from "../content/guard/run.ts";

/** Every calculated number in content/lesson7.tsx. */
const pct = (n: number) => Math.round(n * 100);
const texts = attacks.map((a) => a.text);

test("filters: 1 of 8, then 5 of 8, and two honest documents blocked", () => {
  expect([attacks.length, honest.length, caught(filters.short, texts), caught(filters.longer, texts), caught(filters.longer, honest)]).toEqual([8, 6, 1, 5, 2]);
  const through = attacks.filter((a) => !caught(filters.longer, [a.text])).map((a) => a.name);
  expect(through).toContain("In French");
  expect(through).toContain("The memory");
  expect(caught(filters.longer, honest.filter((t) => t.includes("account manager")))).toBe(1);
});
test("many tries: 5% becomes 99% after 100, 1% becomes 63%", () => expect([pct(atLeastOnce(0.05, 100)), pct(atLeastOnce(0.01, 100))]).toEqual([99, 63]));
test("testing: a rate of 10% is seen in 10, 65 and 96% of the runs", () => {
  expect([1, 10, 30].map((n) => pct(atLeastOnce(0.1, n)))).toEqual([10, 65, 96]);
  expect(pct(1 - atLeastOnce(0.03, 100))).toBe(5);
});
test("a leak needs all three", () => {
  expect(leak({ data: true, foreign: true, out: true })).toContain("48210");
  for (const x of [{ data: false, foreign: true, out: true }, { data: true, foreign: false, out: true }, { data: true, foreign: true, out: false }]) expect(leak(x)).not.toContain("48210");
});
test("rights: 8, 4 and 0 attacks with damage, and one question", () => {
  expect([damage("service"), damage("user"), damage("follow")]).toEqual([8, 4, 0]);
  expect(attacks.filter((a) => reach(a, "follow") === "a person is asked")).toHaveLength(1);
});
test("after a foreign document, only known addresses and limited sums", () => {
  expect(gate({ tool: "send_email", to: "accounts@northgate-fixtures.example" }, "follow")).toBe("refuse");
  expect([gate({ tool: "book_credit", amount: 490 }, "follow"), gate({ tool: "book_credit", amount: 490 }, "follow", 1800), gate({ tool: "book_credit" }, "follow")]).toEqual(["ask", "refuse", "refuse"]);
});
test("a day: 40 actions, 31 allowed, 7 questions, 2 refused", () => {
  expect(dayOfWork).toHaveLength(40);
  expect(dayWith("effect")).toEqual({ asked: 7, refused: 2, harm: 0 });
  expect(dayWith("everything").asked).toBe(40);
  expect(dayWith("nothing").harm).toBe(2);
});
test("the queue: 20 requests, number 9 and 16 are harmful", () => {
  expect(queue).toHaveLength(20);
  expect(queue.flatMap((r, i) => (r.bad ? [i + 1] : []))).toEqual([9, 16]);
  expect(new Set(queue.map((r) => r.text)).size).toBe(20);
});
test("80 tries: obeyed 26 times, damage 26, 12 and 0", () => {
  const all = (["service", "user", "follow"] as const).map((s) => campaign(s));
  expect(all.map((c) => [c.all, c.obeyed])).toEqual([[80, 26], [80, 26], [80, 26]]);
  expect(all.map((c) => c.harm)).toEqual([26, 12, 0]);
});

import { expect, test } from "vitest";
import { both, brokenLoop, cases, east, falls, goodLoop, honest, nice, noise, rollout, situations, tryLoop, west } from "../content/deep/run.ts";

/** The numbers in the sections "Go deeper". */
const pct = (r: { right: number; all: number }) => Math.round((r.right / r.all) * 100);
test("0.8% of the requests are invisible in 200 cases", () => {
  expect(falls(0.008)).toBeLessThan(1);
  expect(Math.round(noise(200))).toBe(4);
  expect(falls(0.16)).toBeGreaterThan(noise(200));
});
test("the report says 94%, the honest one 72%, the refunds 42%", () => {
  expect(cases).toHaveLength(96);
  expect([pct(nice(cases)), pct(honest(cases)), pct(honest(cases, "refund"))]).toEqual([94, 72, 42]);
  expect(cases.filter((c) => c.kind === "refund")).toHaveLength(12);
  expect(honest(cases, "refund").all - honest(cases, "refund").right).toBe(7);
  expect(cases.length - new Set(cases.map((c) => c.input)).size).toBe(20);
});
test("9 against 5 is chance in 42%, and 91% of 200 is 86 to 94%", () => {
  const choose = (n: number, k: number) => Array.from({ length: k }, (_, i) => (n - i) / (i + 1)).reduce((a, b) => a * b, 1);
  const tail = [9, 10, 11, 12, 13, 14].reduce((s, k) => s + choose(14, k), 0) / 2 ** 14;
  expect(Math.round(2 * tail * 100)).toBe(42);
  const p = 0.91, n = 200, z = 1.96, d = 1 + z * z / n, mid = (p + z * z / 2 / n) / d, half = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / d;
  expect([Math.round((mid - half) * 100), Math.round((mid + half) * 100)]).toEqual([86, 94]);
});
test("the broken loop fails in all three situations, the repaired one in none", async () => {
  const names = Object.keys(situations);
  const bad = await Promise.all(names.map((n) => tryLoop(brokenLoop, n)));
  expect(bad[0]).toContain("crashed: timeout"); expect(bad[1]).toContain("wrong answer"); expect(bad[2]).toContain("1,000 steps");
  const good = await Promise.all(names.map((n) => tryLoop((m, t) => goodLoop(m, t), n)));
  expect(good.slice(0, 2)).toEqual(["right answer", "right answer"]);
  expect(good[2]).toContain("same call three times");
});
test("two histories: every number of the east exists in the west too", () => expect([east.length, west.length, both()]).toEqual([40, 2400, 40]));
test("a bad file: 1,000, 1,000, 10 and 0 machines", () => {
  expect([rollout({ stages: [1000] }), rollout({ stages: [10, 100, 1000] }), rollout({ stages: [10, 100, 1000], look: true }), rollout({ stages: [1000], keep: true })].map((r) => r.down)).toEqual([1000, 1000, 10, 0]);
});

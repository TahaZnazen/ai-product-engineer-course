import { expect, test } from "vitest";
import { burst, count100, fixedWindow, latencies, longestPause, percentile, pool, pooled, sleep, slidingLog, spin, stampede, tail, tokenBucket } from "../content/backend/perf.ts";

/** What content/backend/performance.tsx says about the experiments in the page. */
const average = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;

test("2% slow requests: the average looks fine, p99 doesn't", () => {
  const x = latencies(2);
  expect(Math.round(average(x))).toBe(89);
  expect([percentile(x, 50), percentile(x, 95), percentile(x, 99)]).toEqual([50, 60, 2000]);
});
test("one call in 100 is slow, a page with 100 calls is slow in 63% of the cases", () => { expect(Math.round(tail(100) * 100)).toBe(63); expect(Math.round(tail(20) * 100)).toBe(18); });
test("computing blocks the event loop, waiting doesn't", async () => {
  expect(await longestPause(() => sleep(200))).toBeLessThan(120);
  expect(await longestPause(() => spin(200))).toBeGreaterThan(190);
});
test("at most n calls run at the same time", async () => {
  let running = 0, most = 0, done = 0;
  await pool([...Array(9).keys()], 3, async () => { most = Math.max(most, ++running); await sleep(5); running--; done++; });
  expect([most, done]).toEqual([3, 9]);
});
test("100 increments: lost without protection, complete with an atomic update or a mutex, incomplete with one mutex per instance", async () => {
  expect(await count100("read-write")).toBe(1);
  expect(await count100("atomic")).toBe(100);
  expect(await count100("mutex")).toBe(100);
  expect(await count100("two instances")).toBeLessThan(100);
});
test("cache stampede: 200 queries, or 1", async () => { expect([await stampede(false), await stampede(true)]).toEqual([200, 1]); });
test("an external call while holding a connection makes everything several times slower", async () => {
  const [query, inside, outside] = [await pooled("query only"), await pooled("call inside"), await pooled("call outside")];
  expect(inside).toBeGreaterThan(1000);
  expect(inside / outside).toBeGreaterThan(3);
  expect(query).toBeLessThan(outside);
});
test("a limit of 100 per minute: the fixed window lets 200 pass within a second", () => {
  expect(burst(fixedWindow(100, 60_000))).toBe(200);
  expect(burst(slidingLog(100, 60_000))).toBe(100);
  expect(burst(tokenBucket(100, 100 / 60))).toBe(101);
});

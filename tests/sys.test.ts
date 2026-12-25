import { expect, test } from "vitest";
import { balance, chain, copies, fullest, makeIds, minutesPerYear, modulo, moved, quorum, ring, serve } from "../content/system/sys.ts";

/** What the course "System design" says about its experiments and calculations. */
test("five parts with 99.9% are 99.5%, almost 44 hours per year, and two with 99% are 99.99%", () => {
  expect(chain(0.999, 5)).toBeCloseTo(0.995, 3);
  expect(minutesPerYear(chain(0.999, 5)) / 60).toBeCloseTo(43.7, 1);
  expect(copies(0.99, 2)).toBeCloseTo(0.9999, 6);
});
test("quorum: W + R > N never reads an old value", () => {
  expect(quorum(1, 1).old).toBeCloseTo(2 / 3, 1);
  expect(quorum(2, 1).old).toBeCloseTo(1 / 3, 1);
  expect(quorum(2, 2)).toEqual({ old: 0, writes: true, reads: true });
  expect(quorum(3, 1)).toEqual({ old: 0, writes: false, reads: true });
});
test("an eleventh server moves 91% of the keys with modulo and about 1 in 11 with a ring", () => {
  expect(Math.round(moved(modulo(10), modulo(11)) * 100)).toBe(91);
  expect(moved(ring(10, 200), ring(11, 200))).toBeLessThan(0.12);
  expect(fullest(ring(10, 1), 10)).toBeGreaterThan(3);
  expect(fullest(ring(10, 200), 10)).toBeLessThan(1.3);
});
test("two random choices are nearly as good as always the least busy", () => {
  expect(balance("two choices")).toBeLessThan(balance("round robin"));
  expect(balance("two choices") - balance("least work")).toBeLessThan(0.05);
});
test("ids: only time, server and number are unique and sorted", () => {
  expect(makeIds("counter").twice).toBe(5000);
  expect(makeIds("time").twice).toBeGreaterThan(9000);
  expect(makeIds("random")).toEqual({ twice: 0, sorted: false });
  expect(makeIds("time, server, number")).toEqual({ twice: 0, sorted: true });
});
test("continuous batching is about three times faster than fixed groups", () => {
  expect(serve("fixed groups") / serve("continuous")).toBeGreaterThan(2.7);
  expect(serve("one by one")).toBeGreaterThan(serve("fixed groups"));
});
test("the calculations in the cases", () => {
  const month = 30 * 86_400, year = 365 * 86_400;
  expect(Math.round(1e8 / month)).toBe(39);                         // new links per second
  expect(62 ** 5 / 1e6).toBeCloseTo(916, 0);
  expect(62 ** 6 / 1e9).toBeCloseTo(56.8, 1);
  expect(62 ** 7 / 1e12).toBeCloseTo(3.5, 1);
  expect(62 ** 7 / 1e8).toBeGreaterThan(35_000);                    // a random code hits one of 100 million links
  expect(Math.round(200e6 * 2 / (7 * 86_400))).toBe(661);           // posts per second
  expect(661 * 300).toBeGreaterThan(190_000);
  expect(50e6 / 200_000 / 60).toBeCloseTo(4.2, 1);                  // minutes for one very large account
  expect(Math.round(3e6 / 86_400)).toBe(35);
  expect(2000 / 8 / 3).toBeCloseTo(83, 0);                          // agents at the same time
  expect(Array.from({ length: 60 }, (_, i) => (i + 1) * 2000).reduce((a, b) => a + b, 0) / 1e6).toBeCloseTo(3.66, 2);
  expect(2e6 * 0.5 / 1e6 * year / 86_400).toBe(365);                // TB of photos per year
});

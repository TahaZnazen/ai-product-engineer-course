import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Counts how many calls run at the same time. */
const meter = (delay = (n: number) => 5) => { const s = { running: 0, most: 0, calls: 0, call: async (n: number) => { s.calls++; s.most = Math.max(s.most, ++s.running); await sleep(delay(n)); s.running--; return n * 10; } }; return s; };

export const performance: Record<string, Lab> = {
  "be-limit": {
    title: "mapLimit: concurrency with an upper bound",
    start: `// Calls fn for every item, with at most \`limit\` calls running at the same time.
// Returns the results in the order of the items.
// If a call fails, the returned promise rejects with that error.
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  return Promise.all(items.map(fn)); // no limit at all
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let running = 0, most = 0;
mapLimit([1, 2, 3, 4, 5, 6], 2, async (n) => { most = Math.max(most, ++running); await sleep(10); running--; return n * 10; })
  .then((r) => console.log(r, "at most", most, "at a time"));
`,
    hints: ["Start \`limit\` workers. Each worker is an async function with a loop that takes the next index until none is left.", "Share a variable next = 0. In the loop: const i = next++; results[i] = await fn(items[i]!).", "Wait for all workers with Promise.all(Array.from({ length: limit }, worker)). It also passes on the first error."],
    solution: `export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}`,
    tests: [
      { name: "never more than the limit", run: async (m) => { const s = meter(); await fn(m, "mapLimit")([1, 2, 3, 4, 5, 6, 7], 3, s.call); same(s.most, 3, "Most calls at the same time"); } },
      { name: "calls fn once per item", run: async (m) => { const s = meter(); await fn(m, "mapLimit")([1, 2, 3, 4, 5], 2, s.call); same(s.calls, 5, "Calls"); } },
      { name: "keeps the order, even if the first call is the slowest", run: async (m) => { const s = meter((n) => (n === 1 ? 40 : 2)); same(await fn(m, "mapLimit")([1, 2, 3, 4], 2, s.call), [10, 20, 30, 40], "Results"); } },
      { name: "doesn't wait for a whole group before it starts the next call", run: async (m) => { const s = meter((n) => (n === 1 ? 120 : 20)); const t = Date.now(); await fn(m, "mapLimit")([1, 2, 3, 4, 5, 6], 2, s.call); const took = Date.now() - t; ok(took < 170, `It took ${took} ms. While the slow first call runs, the other worker should do the remaining ones, which takes about 120 ms.`); } },
      { name: "an error is passed on", run: async (m) => { const e = await fn(m, "mapLimit")([1, 2, 3], 2, async (n: number) => { if (n === 2) throw new Error("boom"); return n; }).catch((x: Error) => x.message); same(e, "boom", "Error"); } },
      { name: "an empty list gives an empty list", run: async (m) => same(await fn(m, "mapLimit")([], 3, async (n: number) => n), [], "Results") },
    ],
  },
  "be-flight": {
    title: "single flight: one query for many callers",
    start: `// Returns a function get(key). While a load for a key is running,
// further callers of the same key wait for that load and get its result.
// After it has finished (or failed), the next call loads again.
export function singleFlight<T>(load: (key: string) => Promise<T>): (key: string) => Promise<T> {
  return (key) => load(key);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let queries = 0;
const get = singleFlight(async (key) => { queries++; await sleep(20); return key.toUpperCase(); });
Promise.all([get("a"), get("a"), get("a")]).then((r) => console.log(r, "with", queries, "queries"));
`,
    hints: ["Keep a Map from the key to the running promise.", "If the map has the key, return that promise. Otherwise call load, store the promise at once (before any await) and return it.", "Remove the key with .finally(() => running.delete(key)), so that errors aren't kept either."],
    solution: `export function singleFlight<T>(load: (key: string) => Promise<T>): (key: string) => Promise<T> {
  const running = new Map<string, Promise<T>>();
  return (key) => {
    const current = running.get(key);
    if (current) return current;
    const p = load(key).finally(() => running.delete(key));
    running.set(key, p);
    return p;
  };
}`,
    tests: [
      { name: "100 concurrent callers cause one load", run: async (m) => { let n = 0; const get = fn(m, "singleFlight")(async () => { n++; await sleep(10); return "x"; }); const r = await Promise.all(Array.from({ length: 100 }, () => get("k"))); same([n, r.every((x) => x === "x")], [1, true], "Loads, and whether all got the value"); } },
      { name: "different keys load separately", run: async (m) => { const seen: string[] = []; const get = fn(m, "singleFlight")(async (k: string) => { seen.push(k); await sleep(5); return k; }); same([await Promise.all([get("a"), get("b"), get("a")]), seen], [["a", "b", "a"], ["a", "b"]], "Results and loads"); } },
      { name: "a later call loads again", run: async (m) => { let n = 0; const get = fn(m, "singleFlight")(async () => ++n); same([await get("k"), await get("k")], [1, 2], "Results"); } },
      { name: "all waiting callers get the error, and the next call tries again", run: async (m) => { let n = 0; const get = fn(m, "singleFlight")(async () => { n++; await sleep(5); if (n === 1) throw new Error("down"); return "ok"; }); const first = await Promise.allSettled([get("k"), get("k")]); same([first.map((r) => r.status), await get("k"), n], [["rejected", "rejected"], "ok", 2], "Results and loads"); } },
    ],
  },
  "be-bucket": {
    title: "a token bucket",
    start: `// A bucket holds at most \`capacity\` tokens and starts full.
// \`perSecond\` tokens are added per second, also fractions, never above the capacity.
// allow(now) takes one token and returns true, or returns false if there is less than one.
// \`now\` is a time in milliseconds. The first call can have any value.
export function tokenBucket(capacity: number, perSecond: number): (now: number) => boolean {
  return () => true;
}

const allow = tokenBucket(3, 1);
console.log([0, 0, 0, 0].map(allow));  // three pass, the fourth doesn't
console.log(allow(1000), allow(1000)); // one second later: one more
`,
    hints: ["No timer is needed. Store the number of tokens and the time of the last call.", "At each call: tokens = Math.min(capacity, tokens + (now - last) / 1000 * perSecond), then last = now.", "If tokens >= 1, subtract 1 and return true. The first call has no \`last\`, so start with last = undefined."],
    solution: `export function tokenBucket(capacity: number, perSecond: number): (now: number) => boolean {
  let tokens = capacity;
  let last: number | undefined;
  return (now) => {
    tokens = Math.min(capacity, tokens + ((now - (last ?? now)) / 1000) * perSecond);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
}`,
    tests: [
      { name: "a full bucket allows a burst up to the capacity", run: (m) => { const allow = fn(m, "tokenBucket")(3, 1); same([0, 0, 0, 0, 0].map((t) => allow(t)), [true, true, true, false, false], "The five calls"); } },
      { name: "tokens come back over time", run: (m) => { const allow = fn(m, "tokenBucket")(2, 1); allow(0); allow(0); same([allow(500), allow(1000), allow(1000)], [false, true, false], "The calls at 0.5, 1 and 1 second"); } },
      { name: "fractions add up: half a token twice is one", run: (m) => { const allow = fn(m, "tokenBucket")(1, 1); allow(0); same([allow(400), allow(800), allow(1200)], [false, false, true], "The calls at 0.4, 0.8 and 1.2 seconds"); } },
      { name: "never more than the capacity, even after an hour", run: (m) => { const allow = fn(m, "tokenBucket")(2, 1); allow(0); same([allow(3_600_000), allow(3_600_000), allow(3_600_000)], [true, true, false], "Three calls after an hour"); } },
      { name: "the first call can have a real timestamp", run: (m) => { const allow = fn(m, "tokenBucket")(1, 1); same([allow(1_798_000_000_000), allow(1_798_000_000_000)], [true, false], "Two calls at the same time"); } },
      { name: "two buckets are independent", run: (m) => { const [a, b] = [fn(m, "tokenBucket")(1, 1), fn(m, "tokenBucket")(1, 1)]; same([a(0), a(0), b(0)], [true, false, true], "Calls of a, a and b"); } },
    ],
  },
};

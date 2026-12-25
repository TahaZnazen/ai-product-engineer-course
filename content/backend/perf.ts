/** The experiments of the section "Performance and concurrency". They run in the reader's browser, and tests/perf.test.ts checks what the text says about them. */
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Nearest rank: the smallest value that is at least as large as p percent of all values. */
export function percentile(values: number[], p: number) {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.max(0, Math.ceil((p / 100) * s.length) - 1)]!;
}
/** 1,000 requests: most take 40 to 60 ms, a share of them takes 2 seconds. */
export const latencies = (slowPercent: number) => Array.from({ length: 1000 }, (_, i) => (i < slowPercent * 10 ? 2000 : 40 + (i % 21)));
/** The chance that at least one of n parallel calls is among the slowest 1%. */
export const tail = (n: number) => 1 - 0.99 ** n;

/** How long is the longest pause of a 10 ms heartbeat while the work runs? */
export async function longestPause(work: () => Promise<void> | void) {
  let last = performance.now(), longest = 0;
  const beat = setInterval(() => { const now = performance.now(); longest = Math.max(longest, now - last); last = now; }, 10);
  await sleep(50);
  longest = 0;
  await work();
  await sleep(30);
  clearInterval(beat);
  return longest;
}
export const spin = (ms: number) => { const end = performance.now() + ms; while (performance.now() < end); };

/** Calls the function for each item, with at most `limit` calls at the same time. */
export async function pool<T>(items: T[], limit: number, call: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => { while (next < items.length) await call(items[next++]!); }));
}
const mutex = () => { let last = Promise.resolve(); return <T>(work: () => Promise<T>) => { const mine = last.then(work); last = mine.then(() => {}, () => {}); return mine; }; };

/** 100 concurrent requests each add 1 to a stored number. What is stored at the end? */
export async function count100(how: "read-write" | "atomic" | "mutex" | "two instances") {
  const db = { value: 0 };
  const readWrite = async () => { const v = db.value; await sleep(1); db.value = v + 1; };
  const locks = how === "two instances" ? [mutex(), mutex()] : [mutex()];
  await Promise.all(Array.from({ length: 100 }, async (_, i) => {
    if (how === "atomic") { await sleep(1); db.value += 1; } else if (how === "read-write") await readWrite(); else await locks[i % locks.length]!(readWrite);
  }));
  return db.value;
}

/** 200 requests ask for the same expired cache entry. How many queries reach the database? */
export async function stampede(singleFlight: boolean) {
  let queries = 0, running: Promise<number> | undefined;
  const load = async () => { queries++; await sleep(50); return 42; };
  await Promise.all(Array.from({ length: 200 }, () => (singleFlight ? (running ??= load()) : load())));
  return queries;
}

/** 100 requests, 10 connections. Each request needs one 10 ms query and one 100 ms call to another service. */
export async function pooled(how: "query only" | "call inside" | "call outside") {
  const from = performance.now();
  const calls: Promise<void>[] = [];
  await pool(Array.from({ length: 100 }), 10, async () => { await sleep(10); if (how === "call inside") await sleep(100); if (how === "call outside") calls.push(sleep(100)); });
  await Promise.all(calls);
  return performance.now() - from;
}

export type Limiter = (now: number) => boolean;
export function fixedWindow(limit: number, windowMs: number): Limiter {
  let window = -1, used = 0;
  return (now) => { const w = Math.floor(now / windowMs); if (w !== window) { window = w; used = 0; } return used < limit && ++used > 0; };
}
export function slidingLog(limit: number, windowMs: number): Limiter {
  let log: number[] = [];
  return (now) => { log = log.filter((t) => t > now - windowMs); if (log.length >= limit) return false; log.push(now); return true; };
}
export function tokenBucket(capacity: number, perSecond: number): Limiter {
  let tokens = capacity, last = 0;
  return (now) => { tokens = Math.min(capacity, tokens + ((now - last) / 1000) * perSecond); last = now; if (tokens < 1) return false; tokens--; return true; };
}
/** 100 requests just before the full minute and 100 just after it. How many of the 200 pass? */
export const burst = (allow: Limiter) => [...Array(100).fill(59_500), ...Array(100).fill(60_500)].filter((t: number) => allow(t)).length;

"use client";
import { useState } from "react";
import { Rows, useMine } from "@/components/story";
import { burst, count100, fixedWindow, latencies, longestPause, percentile, pool, pooled, sleep, slidingLog, spin, stampede, tail, tokenBucket } from "@/content/backend/perf";

type Run = { name: string; run: () => Promise<string> | string };
/** Experiments that really run here. The reader goes on after running all of them. */
export function Bench({ k, column, runs, note }: { k: string; column: string; runs: Run[]; note: string }) {
  const { done } = useMine(k);
  const [busy, set] = useState<number>();
  const [got, add] = useState<Record<number, string>>({});
  const go = async (i: number) => {
    set(i);
    await sleep(30); // let the button change first
    const value = await runs[i]!.run();
    const all = { ...got, [i]: value };
    add(all); set(undefined);
    if (Object.keys(all).length === runs.length) done();
  };
  return <div className="panel" data-bench data-busy={busy !== undefined}>
    <div className="row">{runs.map((r, i) => <button key={r.name} disabled={busy !== undefined} onClick={() => go(i)}>{busy === i ? "Running" : r.name}{got[i] !== undefined && busy !== i && " ✓"}</button>)}</div>
    <div aria-live="polite">{Object.keys(got).length > 0 && <Rows name="results" head={["variant", column]} rows={runs.flatMap((r, i) => (got[i] === undefined ? [] : [[r.name, got[i]]]))} />}</div>
    <p className="small">{note}</p>
  </div>;
}
const ms = (n: number) => `${Math.round(n)} ms`;
const timed = async (work: () => Promise<unknown>) => { const t = performance.now(); await work(); return ms(performance.now() - t); };

/** Computes in a second thread, made from a blob like the other workers of the app. */
const inWorker = (duration: number) => new Promise<void>((done, fail) => {
  const url = URL.createObjectURL(new Blob([`const end = performance.now() + ${duration}; while (performance.now() < end); postMessage(1);`], { type: "text/javascript" }));
  const w = new Worker(url);
  w.onmessage = () => { w.terminate(); URL.revokeObjectURL(url); done(); };
  w.onerror = (e) => { w.terminate(); fail(e); };
});
const inChunks = async (duration: number) => { for (let d = 0; d < duration; d += 10) { spin(10); await sleep(0); } };

export const LoopBench = ({ k }: { k: string }) => <Bench k={k} column="longest pause" note="Measured on the main thread of this page, which has one event loop like a Node.js process. During the second one, the page can't react to a click."
  runs={[{ name: "Wait 800 ms (I/O)", run: async () => ms(await longestPause(() => sleep(800))) }, { name: "Compute 800 ms", run: async () => ms(await longestPause(() => spin(800))) }, { name: "Compute in chunks", run: async () => ms(await longestPause(() => inChunks(800))) }, { name: "Compute in a worker", run: async () => ms(await longestPause(() => inWorker(800))) }]} />;

export const ParallelBench = ({ k }: { k: string }) => {
  const calls = [1, 2, 3, 4, 5, 6], call = () => sleep(200);
  return <Bench k={k} column="total time" note="Six simulated calls of 200 ms each, measured in your browser."
    runs={[{ name: "One after the other", run: () => timed(async () => { for (const _ of calls) await call(); }) }, { name: "Promise.all", run: () => timed(() => Promise.all(calls.map(call))) }, { name: "At most 2 at a time", run: () => timed(() => pool(calls, 2, call)) }]} />;
};
export const RaceBench = ({ k }: { k: string }) => <Bench k={k} column="stored" note="100 concurrent requests, each adds 1, so 100 is correct. The delay between read and write is 1 ms or a little more."
  runs={[{ name: "Read, add, write", run: async () => String(await count100("read-write")) }, { name: "Atomic update", run: async () => String(await count100("atomic")) }, { name: "Mutex in the process", run: async () => String(await count100("mutex")) }, { name: "Mutex, two instances", run: async () => String(await count100("two instances")) }]} />;
export const StampedeBench = ({ k }: { k: string }) => <Bench k={k} column="queries" note="200 concurrent requests for a key that has just expired. One query takes 50 ms."
  runs={[{ name: "Cache-aside", run: async () => String(await stampede(false)) }, { name: "Single flight", run: async () => String(await stampede(true)) }]} />;
export const PoolBench = ({ k }: { k: string }) => <Bench k={k} column="total time" note="A pool of 10 connections. A query takes 10 ms, the call to the other service 100 ms. Simulated with timers."
  runs={[{ name: "Query only", run: async () => ms(await pooled("query only")) }, { name: "Call inside the transaction", run: async () => ms(await pooled("call inside")) }, { name: "Call after releasing", run: async () => ms(await pooled("call outside")) }]} />;
export const LimitBench = ({ k }: { k: string }) => <Bench k={k} column="accepted of 200" note="The limit is 100 per minute. A client sends 100 requests at 0:59.5 and 100 at 1:00.5."
  runs={[{ name: "Fixed window", run: () => String(burst(fixedWindow(100, 60_000))) }, { name: "Sliding window", run: () => String(burst(slidingLog(100, 60_000))) }, { name: "Token bucket", run: () => String(burst(tokenBucket(100, 100 / 60))) }]} />;

/** Why the average hides the slow requests. */
export function Percentiles({ k }: { k: string }) {
  const { done } = useMine(k);
  const [slow, set] = useState(0);
  const x = latencies(slow), average = x.reduce((a, b) => a + b, 0) / x.length;
  return <div className="panel" data-slide>
    <label>Requests that take 2 seconds: <output>{slow}%</output><input type="range" min={0} max={6} step={1} value={slow} onChange={(e) => { set(+e.target.value); done(); }} /></label>
    <div aria-live="polite"><Rows name="1,000 requests" head={["average", "p50", "p95", "p99"]} rows={[[ms(average), ms(percentile(x, 50)), ms(percentile(x, 95)), ms(percentile(x, 99))]]} hit={(r, j) => r[j] === "2000 ms"} /></div>
    <p className="small">The other requests take 40 to 60 ms.</p>
  </div>;
}
export function Tail({ k }: { k: string }) {
  const { done } = useMine(k);
  const [n, set] = useState(1);
  return <div className="panel" data-slide>
    <label>Parallel calls per page: <output>{n}</output><input type="range" min={1} max={100} value={n} onChange={(e) => { set(+e.target.value); done(); }} /></label>
    <p aria-live="polite"><b className="big">{Math.round(tail(n) * 100)}%</b> of the pages contain at least one call from the slowest 1%</p>
    <p className="small">1 − 0.99<sup>{n}</sup>, if the calls are independent of each other.</p>
  </div>;
}

"use client";
import { Bench } from "@/components/perf";
import { balance, chain, copies, fullest, makeIds, minutesPerYear, modulo, moved, quorum, ring, serve } from "@/content/system/sys";

const pct = (n: number) => `${(n * 100).toFixed(n > 0.99 && n < 1 ? 2 : 0)}%`;
const time = (minutes: number) => (minutes >= 90 ? `${(minutes / 60).toFixed(1)} hours` : `${Math.round(minutes)} minutes`);

export const ChainBench = ({ k }: { k: string }) => <Bench k={k} column="available, down per year" note="Calculated, if failures are independent of each other. In reality they often aren't."
  runs={([["One part with 99.9%", 0.999], ["Five parts, all needed", chain(0.999, 5)], ["One server with 99%", 0.99], ["Two servers, one is enough", copies(0.99, 2)]] as const).map(([name, a]) => ({ name, run: () => `${pct(a)}, ${time(minutesPerYear(a))}` }))} />;
export const QuorumBench = ({ k }: { k: string }) => <Bench k={k} column="old values / one copy is down" note="Three copies, 10,000 reads directly after a write. W copies confirm the write, R copies are asked for a read."
  runs={([[1, 1], [2, 1], [2, 2], [3, 1]] as const).map(([w, r]) => ({ name: `W=${w}, R=${r}`, run: () => { const x = quorum(w, r); return `${Math.round(x.old * 100)}% / ${x.writes ? "still works" : "no writes possible"}`; } }))} />;
export const MoveBench = ({ k }: { k: string }) => <Bench k={k} column="keys that move" note="10,000 keys on 10 servers. Then an eleventh server is added. Really calculated in your browser."
  runs={[{ name: "hash % servers", run: () => pct(moved(modulo(10), modulo(11))) }, { name: "Hash ring", run: () => pct(moved(ring(10, 200), ring(11, 200))) }]} />;
export const RingBench = ({ k }: { k: string }) => <Bench k={k} column="fullest server, average = 1" note="The same 10,000 keys on 10 servers."
  runs={[1, 20, 200].map((p) => ({ name: `${p} ${p === 1 ? "point" : "points"} per server`, run: () => fullest(ring(10, p), 10).toFixed(2) }))} />;
export const BalanceBench = ({ k }: { k: string }) => <Bench k={k} column="busiest server, average = 1" note="2,000 requests for 20 servers. One request in ten takes 20 times longer than the others."
  runs={([["Random", "random"], ["Round robin", "round robin"], ["Two random, take the better", "two choices"], ["Always the least busy", "least work"]] as const).map(([name, m]) => ({ name, run: () => balance(m).toFixed(2) }))} />;
export const IdBench = ({ k }: { k: string }) => <Bench k={k} column="duplicates / sorted by time" note="Two servers create 5,000 ids each, 50 per millisecond."
  runs={([["Counter on each server", "counter"], ["Time in milliseconds", "time"], ["Random number", "random"], ["Time, server, number", "time, server, number"]] as const).map(([name, m]) => ({ name, run: () => { const x = makeIds(m); return `${x.twice.toLocaleString("en")} / ${x.sorted ? "yes" : "no"}`; } }))} />;
export const ServeBench = ({ k }: { k: string }) => <Bench k={k} column="steps until all are done" note="256 answers with 20 to 1,000 tokens, on a machine that can write 16 answers at the same time. A step is one token for each."
  runs={([["One by one", "one by one"], ["Groups of 16", "fixed groups"], ["Continuous batching", "continuous"]] as const).map(([name, m]) => ({ name, run: () => serve(m).toLocaleString("en") }))} />;

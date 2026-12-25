"use client";
import { Bench } from "@/components/perf";
import { both, brokenLoop, cases, east, falls, goodLoop, honest, nice, noise, rollout, situations, tryLoop, west } from "@/content/deep/run";

const pct = ({ right, all }: { right: number; all: number }) => `${Math.round((right / all) * 100)}%, ${right} of ${all}`;

export const FallBench = ({ k }: { k: string }) => <Bench k={k} column="test result falls by" note={`Calculated for a system that is right in 90% of the cases, if every affected request fails. With 200 cases, chance alone moves the result by about ${noise(200).toFixed(1)} points.`}
  runs={[0.008, 0.05, 0.16].map((x) => ({ name: `${x * 100}% of the requests affected`, run: () => `${falls(x).toFixed(1)} points: ${falls(x) > noise(200) ? "visible" : falls(x) > noise(200) * 0.9 ? "at the border" : "invisible"}` }))} />;

export const ReportBench = ({ k }: { k: string }) => <Bench k={k} column="result" note="The same 96 invented results, three tries each. Both reports are real code."
  runs={[{ name: "The report of the team", run: () => pct(nice(cases)) }, { name: "Each input once, crashes and unstable cases count as wrong", run: () => pct(honest(cases)) }, { name: "Only the refunds", run: () => pct(honest(cases, "refund")) }]} />;

export const LoopBench = ({ k, good }: { k: string; good?: boolean }) => <Bench k={k} column="result" note="The loop is real code, and runs here. The model and the tools are scripts."
  runs={Object.keys(situations).map((name) => ({ name, run: () => tryLoop(good ? (m, t) => goodLoop(m, t) : brokenLoop, name) }))} />;

export const SplitBench = ({ k }: { k: string }) => <Bench k={k} column="price" note="Invented numbers. Both places continued to count from order 5001, because neither knew about the other."
  runs={[{ name: "Go back to the east", run: () => `${west.length.toLocaleString("en")} orders of the west are lost` }, { name: "Stay in the west", run: () => `${east.length} orders of the east are lost` }, { name: "Put both together", run: () => `${both()} numbers exist twice, with different orders` }]} />;

export const RolloutBench = ({ k }: { k: string }) => <Bench k={k} column="machines down, of 1,000" note="A simulation: the new file makes every machine stop that loads it."
  runs={([["All at once", { stages: [1000] }], ["In stages, nobody looks", { stages: [10, 100, 1000] }], ["In stages, stop at the first failure", { stages: [10, 100, 1000], look: true }], ["All at once, but machines keep the last good file", { stages: [1000], keep: true }]] as const).map(([name, o]) => ({ name, run: () => `${rollout({ ...o, stages: [...o.stages] }).down}` }))} />;

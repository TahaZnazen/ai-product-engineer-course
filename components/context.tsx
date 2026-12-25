"use client";
import { useState } from "react";
import { Bench } from "@/components/perf";
import { Rows, useMine } from "@/components/story";
import { agent, changes, facts, haiku, left, manual, models, perCase, sendAgain, shapes, tokens, ways, type Run } from "@/content/context/run";

const money = (n: number) => `$${n < 0.1 ? n.toFixed(3) : n.toFixed(2)}`;
const count = (n: number) => n.toLocaleString("en");
const opusNote = "Input only, Claude Opus 5.6 in December 2026: per million tokens, 4 dollars for input, 5 to write the cache, 0.20 to read it.";

/** Runs of the invoice assistant. The sizes are given, the comparison of the requests is real. */
export const RunBench = ({ k, runs, size }: { k: string; runs: [string, Run][]; size?: boolean }) => <Bench k={k} column={size ? "input cost, largest request" : "input cost of one case"} note={`6,000 tokens of tools and rules, and 2,000 more after each step. ${opusNote}`}
  runs={runs.map(([name, run]) => ({ name, run: () => { const r = agent(run); return size ? `${money(r.cost)}, ${count(r.largest)} tokens` : money(r.cost); } }))} />;

export function StepCosts({ k }: { k: string }) {
  const { done } = useMine(k);
  const [steps, set] = useState(20);
  return <div className="panel" data-slide>
    <label>Steps in one case: <output>{steps}</output><input type="range" min={5} max={60} step={5} value={steps} onChange={(e) => { set(+e.target.value); done(); }} /></label>
    <div aria-live="polite"><Rows name="input cost of one case" head={["variant", "cost"]} rows={[["without a cache", money(agent({ steps, cache: false }).cost)], ["with a cache", money(agent({ steps }).cost)]]} /></div>
    <p className="small">{opusNote}</p>
  </div>;
}

export const AgainBench = ({ k }: { k: string }) => <Bench k={k} column="read from the cache" note="The request has 36,100 tokens: tools 2,000, rules 4,000, conversation 30,000, question 100. This page compares the text of the two requests as a provider does. It asks no model."
  runs={changes.map(([name, change]) => ({ name, run: () => `${count(sendAgain(change))} tokens` }))} />;

export const ManualBench = ({ k }: { k: string }) => <Bench k={k} column="ten questions" note={`A manual with 60,000 tokens in each request. ${opusNote} Writing for one hour costs 8.`}
  runs={([["No cache", { gap: 8 }], ["Every 2 minutes, 5-minute cache", { gap: 2, life: 5 }], ["Every 8 minutes, 5-minute cache", { gap: 8, life: 5 }], ["Every 8 minutes, 1-hour cache", { gap: 8, life: 60 }]] as const).map(([name, o]) => ({ name, run: () => money(manual(o)) }))} />;

export const ShapeBench = ({ k }: { k: string }) => <Bench k={k} column="size" note="One invented invoice, in the shape that many accounting systems return. Counted with four characters per token, which is a rough estimate."
  runs={shapes.map(([name, text]) => ({ name, run: () => `about ${tokens(text)} tokens` }))} />;

export const LeftBench = ({ k }: { k: string }) => <Bench k={k} column="what is left" note={`Written by hand for this example. The page checks ${facts.length} facts in each text: ${facts.map(([name]) => name).join(", ")}.`}
  runs={ways.map(([name, text]) => ({ name, run: () => { const { missing, tokens: n } = left(text); return `${facts.length - missing.length} of ${facts.length}, about ${count(n)} tokens${missing.length ? `. Missing: ${missing.join(", ")}` : ""}`; } }))} />;
/** The texts behind LeftBench. */
export const LeftTexts = () => <details><summary>Read the summary and the notes</summary>{ways.slice(2).map(([name, text]) => <div key={name}><p><b>{name}</b></p><pre>{text}</pre></div>)}</details>;

export const EdgeBench = ({ k }: { k: string }) => <Bench k={k} column="input cost of one call" note="Claude Haiku 5.5 in December 2026: 0.10 dollars per million input tokens, and 0.50 when the prompt has more than 100,000 tokens."
  runs={[99_000, 101_000].map((n) => ({ name: `${count(n)} tokens`, run: () => `$${haiku(n).toFixed(4)}` }))} />;

export function CaseCosts({ k }: { k: string }) {
  const { done } = useMine(k);
  const [minutes, set] = useState(0);
  return <div className="panel" data-slide>
    <label>Minutes that a person needs for a wrong case: <output>{minutes}</output><input type="range" min={0} max={10} value={minutes} onChange={(e) => { set(+e.target.value); done(); }} /></label>
    <div aria-live="polite"><Rows name="one case" head={["model", "calls", "right", "with repair"]} rows={models.map((m) => [m.name, money(m.call), `${m.right * 100}%`, money(perCase(m, minutes))])} /></div>
    <p className="small">Invented numbers. A person costs 40 dollars per hour here. Every wrong case is noticed, which is optimistic.</p>
  </div>;
}

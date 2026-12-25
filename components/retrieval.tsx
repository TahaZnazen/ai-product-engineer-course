"use client";
import { useState } from "react";
import { AskModel } from "@/components/key";
import { Bench } from "@/components/perf";
import { Rows, useMine } from "@/components/story";
import { contracts, kinds, questions, type Kind } from "@/content/retrieval/contracts";
import { both, byMeaning, byWords, costs, cut, isNeeded, promptFor, quotes, recall, withFilter, type Cut, type Hit, type Search } from "@/content/retrieval/search";
import { loadEmbed } from "@/lib/embed";

export type Method = "words" | "meaning" | "both" | "filter";
const names: Record<Method, string> = { words: "Words", meaning: "Meaning", both: "Both", filter: "Both, and the number as a filter" };
const cuts: Record<Cut, string> = { size: "Every 400 characters", section: "One piece per clause", titled: "Clause with number and supplier" };
const ready = new Map<string, Promise<Search>>();
/** Built once for each way of cutting. The word search needs no download, the others load the table of vectors. */
function engine(how: Cut, method: Method) {
  const id = `${how}.${method}`;
  if (!ready.has(id)) ready.set(id, (async () => {
    const chunks = cut(how);
    if (method === "words") return byWords(chunks);
    const embed = await loadEmbed();
    if (method === "meaning") return byMeaning(chunks, embed);
    const make = (c: typeof chunks) => both(byWords(c), byMeaning(c, embed));
    return method === "both" ? make(chunks) : withFilter(chunks, make);
  })().catch((e) => { ready.delete(id); throw e; }));
  return ready.get(id)!;
}
const pct = (n: number) => `${Math.round(n * 100)}%`;

/** Search in the 30 contracts. The reader can type any question. Done after every method was used once. */
export function SearchBox({ k, how, methods, starts, best = 3 }: { k: string; how: Cut; methods: Method[]; starts: string[]; best?: number }) {
  const { done } = useMine(k);
  const [text, write] = useState(starts[0]!), [got, set] = useState<{ q: string; method: Method; hits: Hit[] }>(), [used, use] = useState<Method[]>([]), [state, say] = useState("");
  const go = async (method: Method, q = text) => {
    say("Searching");
    try {
      const hits = (await engine(how, method))(q, best);
      set({ q, method, hits }); say("");
      const now = [...new Set([...used, method])]; use(now);
      if (now.length === methods.length) done();
    } catch { say("The search did not load. Check your connection and try again."); }
  };
  const known = got && questions.find((x) => x.q === got.q);
  return <div className="panel" data-search data-busy={state === "Searching"}>
    <label>Question<input type="text" value={text} onChange={(e) => write(e.target.value)} /></label>
    {starts.length > 1 && <div className="row">{starts.map((s) => <button key={s} className="small" aria-pressed={text === s} onClick={() => { write(s); if (got) void go(got.method, s); }}>{s}</button>)}</div>}
    <div className="row">{methods.map((m) => <button key={m} className={methods.length === 1 ? "go" : ""} aria-pressed={methods.length > 1 ? got?.method === m : undefined} disabled={!text.trim() || state === "Searching"} onClick={() => void go(m)}>{methods.length === 1 ? "Search" : names[m]}</button>)}</div>
    <div aria-live="polite" style={{ display: "grid", gap: 12 }}>
      {state && <p>{state}</p>}
      {got && !got.hits.length && <p><b>Nothing found.</b></p>}
      {got && got.hits.map((h, i) => <div key={h.chunk.id} className="hit" data-hit={known && isNeeded(known, h.chunk) ? "right" : ""}><p className="small"><b>{i + 1}. {h.chunk.contract}</b>, {h.chunk.title}, score {h.score.toFixed(3)}{known && isNeeded(known, h.chunk) && <b className="fine"> The right passage</b>}</p><p>{h.chunk.text.replace(/^Contract .*\n/, "").replace(`${h.chunk.title}\n`, "")}</p></div>)}
      {known && known.need.length > 0 && !got!.hits.some((h) => isNeeded(known, h.chunk)) && <p className="bad">The right passage isn&apos;t among them.</p>}
    </div>
    <p className="small">A real search in 30 invented contracts, in your browser.{methods.some((m) => m !== "words") && " The first search by meaning loads an open embedding model, about 4 MB."}</p>
  </div>;
}

/** Share of questions for which every needed passage is among the first `top`. */
export function RecallBench({ k, runs, kind, note }: { k: string; runs: { name?: string; how?: Cut; method: Method; top?: number }[]; kind?: Kind; note?: string }) {
  return <Bench k={k} column="all needed passages found" note={note ?? `Measured now, with ${kind ? `the 12 questions of the kind "${kinds[kind]}"` : "the 48 questions that have an answer"}. The first 5 results count.`}
    runs={runs.map(({ name, how = "titled", method, top = 5 }) => ({ name: name ?? names[method], run: async () => pct(recall(await engine(how, method), top, kind)) }))} />;
}
export const CutBench = ({ k }: { k: string }) => <RecallBench k={k} runs={(Object.keys(cuts) as Cut[]).map((how) => ({ name: cuts[how], how, method: "both" }))} />;

/** The same measurement, split by the kind of question. */
export function KindTable({ k }: { k: string }) {
  const { done } = useMine(k);
  const [rows, set] = useState<string[][]>(), [busy, wait] = useState(false);
  const all = ["words", "meaning", "both", "filter"] as Method[], ks = (Object.keys(kinds) as Kind[]).filter((x) => x !== "none");
  const go = async () => { wait(true); try { const s = await Promise.all(all.map((m) => engine("titled", m))); set([...ks.map((x) => [kinds[x], ...s.map((y) => pct(recall(y, 5, x)))]), ["All 48", ...s.map((y) => pct(recall(y, 5)))]]); done(); } catch { /* the button stays */ } wait(false); };
  return <div className="panel" data-press data-kinds>
    <div className="row"><button className="go" disabled={busy} onClick={() => void go()}>{busy ? "Measuring" : "Measure by kind of question"}</button></div>
    <div aria-live="polite">{rows && <Rows name="found in the first 5" head={["kind", "words", "meaning", "both", "+ filter"]} rows={rows} />}</div>
    <p className="small">12 questions of each kind. With so few, one question is 8 points.</p>
  </div>;
}

const steps = [2_000, 15_000, 50_000, 200_000, 500_000];
const money = (n: number) => (n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`);
/** What one question costs if all documents are in the prompt. */
export function SkipCosts({ k }: { k: string }) {
  const { done } = useMine(k);
  const [i, set] = useState(1), [often, setOften] = useState(true);
  const c = costs(steps[i]!, often);
  return <div className="panel" data-slide>
    <label>Documents together: <output>{steps[i]!.toLocaleString("en")} tokens</output><input type="range" min={0} max={steps.length - 1} value={i} onChange={(e) => { set(+e.target.value); done(); }} /></label>
    <div className="row">{[true, false].map((x) => <button key={String(x)} aria-pressed={often === x} onClick={() => setOften(x)}>{x ? "A question every few minutes" : "A question now and then"}</button>)}</div>
    <div aria-live="polite"><Rows name="input cost of one question" head={["variant", "cost"]} rows={[["everything in the prompt", money(c.all)], ["the same, with prompt caching", money(c.cached)], ["search, then 6,000 tokens", money(c.search)]]} /></div>
    <p className="small">Claude Opus 5.6 in December 2026: 4 dollars per million input tokens, 5 to write the cache, 0.20 to read it. The cache lives for five minutes after its last use.</p>
  </div>;
}

/** Code that checks the quote in an answer. */
export const QuoteBench = ({ k }: { k: string }) => <Bench k={k} column="result of the check" note="Four answers, written by hand for this example. The check is real code: the quote has to be in the passage that the answer names."
  runs={quotes.map((x) => ({ name: x.name, run: () => x.check() }))} />;

/** Search and answer: shows the prompt, and sends it if the reader has a key. */
export function AnswerBox({ k, q }: { k: string; q: string }) {
  const { done } = useMine(k);
  const [prompt, set] = useState("");
  return <div style={{ display: "grid", gap: 14 }} data-press>
    <div className="row"><button className="go" onClick={async () => { try { set(promptFor(q, (await engine("titled", "filter"))(q, 5))); done(); } catch { /* the button stays */ } }}>Search and build the prompt</button></div>
    {prompt && <><pre>{prompt}</pre><AskModel fixed={prompt} /></>}
  </div>;
}
export const Contracts = () => <details><summary>The 30 contracts</summary><ul>{contracts.map((c) => <li key={c.id}>{c.id}, {c.supplier}, {c.goods}</li>)}</ul></details>;

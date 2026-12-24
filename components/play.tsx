"use client";
import { useEffect, useMemo, useState } from "react";
import { draw, nextWords, type Chance } from "@/lib/tiny-model";

const pct = (n: number) => `${(n * 100).toFixed(n > 0 && n < 0.01 ? 1 : 0)}%`;
const money = (n: number) => `$${n < 1 ? n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "") || 0 : n.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const Bars = ({ list }: { list: Chance[] }) => <div className="bars">{list.map((c) => <div key={c.word}><span>{c.word}</span><i style={{ width: `${c.p * 100}%` }} /><b>{pct(c.p)}</b></div>)}</div>;

/** The tiny model, one word at a time. */
export function NextWord({ starts, notes }: { starts: string[]; notes?: Record<string, string> }) {
  const [text, set] = useState(starts[0]!);
  const [from, setFrom] = useState(starts[0]!);
  const words = text.split(" ");
  const over = words.at(-1) === "." || words.length > 10;
  const list = useMemo(() => (over ? [] : nextWords(text).slice(0, 5)), [text, over]);
  return (
    <div className="panel" data-play="next">
      <div className="row">{starts.map((s) => <button key={s} aria-pressed={from === s} onClick={() => { set(s); setFrom(s); }}>{s}</button>)}</div>
      <p className="lead mono" style={{ fontSize: 18 }}>{text}{!over && <span aria-hidden> …</span>}</p>
      {over ? <p>The model chose a full stop, so the sentence is finished.</p> : <Bars list={list} />}
      <div className="row"><button className="go" disabled={over} onClick={() => set(`${text} ${draw(nextWords(text))}`)}>Draw the next word</button><button onClick={() => set(from)}>Start again</button></div>
      {notes?.[from] && <p>{notes[from]}</p>}
      <p className="small">This is a real, very small language model running in your browser. It learned from 4,000 invented sentences about clients and knows about 50 words.</p>
    </div>
  );
}

export function Tokens({ samples }: { samples: [string, string][] }) {
  const [text, set] = useState(samples[0]![1]);
  const [lib, load] = useState<{ encode: (s: string) => number[]; decode: (t: number[]) => string } | null>(null);
  useEffect(() => { import("gpt-tokenizer/encoding/o200k_base").then((m) => load({ encode: (s) => m.encode(s, { allowedSpecial: new Set() , disallowedSpecial: new Set() }), decode: m.decode })); }, []);
  const ids = lib ? lib.encode(text) : [];
  const chars = [...text].length;
  return (
    <div className="panel" data-play="tokens">
      <div className="row">{samples.map(([name, s]) => <button key={name} aria-pressed={text === s} onClick={() => set(s)}>{name}</button>)}</div>
      <label>Or type your own text<textarea id="token-text" rows={3} value={text} maxLength={2000} onChange={(e) => set(e.target.value)} /></label>
      {lib ? <><div className="toks">{ids.slice(0, 400).map((id, i) => <span key={i} title={`token ${id}`}>{lib.decode([id]).replace(/\uFFFD+/g, "·")}</span>)}</div>
        <p><b>{ids.length} tokens</b> for {chars} characters{ids.length > 0 && `: ${(chars / ids.length).toFixed(1)} characters per token`}.</p></> : <p>Loading the tokenizer.</p>}
      <p className="small">Counted with o200k_base, a public OpenAI tokenizer. Other companies cut text differently, so their counts differ. A dot means part of a character.</p>
    </div>
  );
}

export function Sampling() {
  const [temperature, setT] = useState(1);
  const [topP, setP] = useState(1);
  const [text, setText] = useState("client kova");
  const [drawn, setDrawn] = useState<Record<string, number>>({});
  const list = nextWords(text, temperature, topP);
  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setDrawn({}); };
  return (
    <div className="panel" data-play="sampling">
      <div className="row">{["client kova", "client wexa is in", "client"].map((s) => <button key={s} aria-pressed={text === s} onClick={() => change(setText)(s)}>{s} …</button>)}</div>
      <div className="two">
        <div>
          <label>Temperature: <output>{temperature.toFixed(1)}</output><input id="temperature" type="range" min={0} max={3} step={0.1} value={temperature} onChange={(e) => change(setT)(+e.target.value)} /></label>
          <label>Top-p: <output>{topP.toFixed(2)}</output><input id="top-p" type="range" min={0.1} max={1} step={0.05} value={topP} onChange={(e) => change(setP)(+e.target.value)} /></label>
          <button className="go" onClick={() => { const n: Record<string, number> = {}; for (let i = 0; i < 20; i++) { const w = draw(list); n[w] = (n[w] ?? 0) + 1; } setDrawn(n); }}>Ask 20 times</button>
          <p aria-live="polite">{Object.keys(drawn).length > 0 ? Object.entries(drawn).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ×${n}`).join(", ") : "Same question, 20 answers. See how often they differ."}</p>
        </div>
        <div><Bars list={list.slice(0, 7)} /><p className="small">{list.length} {list.length === 1 ? "word" : "words"} can be drawn.</p></div>
      </div>
    </div>
  );
}

const chat: [string, string][] = [
  ["Hello, I am Lina. I ordered a lamp.", "Hello Lina. How can I help with your lamp?"],
  ["It arrived broken.", "I am sorry. Can you tell me the order number?"],
  ["It is O014.", "Thank you. Do you want a refund or a new lamp?"],
  ["A new one. What was my name again?", "Your name is Lina."],
];
export function Memory() {
  const [n, set] = useState(1);
  const [keep, setKeep] = useState(true);
  const sent = keep ? chat.slice(0, n).flatMap(([u, a], i) => (i === n - 1 ? [["Customer", u]] : [["Customer", u], ["Model", a]])) : [["Customer", chat[n - 1]![0]]];
  const answer = !keep && n === 4 ? "I do not know your name. You have not told me." : !keep && n > 1 ? "Can you tell me more? I do not know what this is about." : chat[n - 1]![1];
  return (
    <div className="panel" data-play="memory">
      <div className="row"><button aria-pressed={keep} onClick={() => setKeep(true)}>Send the whole chat</button><button aria-pressed={!keep} onClick={() => setKeep(false)}>Send only the new message</button></div>
      <h3>Call {n} of 4: what your code sends</h3>
      <div className="msgs"><div><b>Instructions:</b> You help customers of a lamp shop.</div>{sent.map(([who, t], i) => <div key={i} className={i === sent.length - 1 ? "new" : ""}><b>{who}:</b> {t}</div>)}</div>
      <h3>What comes back</h3>
      <div className="msgs"><div><b>Model:</b> {answer}</div></div>
      <div className="row"><button className="go" disabled={n === 4} onClick={() => set(n + 1)}>Next message</button><button disabled={n === 1} onClick={() => set(n - 1)}>Back</button></div>
      <p className="small">The answers are written for this lesson, to show the effect.</p>
    </div>
  );
}

const prices = { "Large model": { input: 4, cached: 0.2, output: 20 }, "Middle model": { input: 2, cached: 0.1, output: 10 }, "Small model": { input: 0.1, cached: 0.01, output: 0.5 } };
export function Costs() {
  const [m, setM] = useState<keyof typeof prices>("Large model");
  const [v, set] = useState({ jobs: 5000, input: 3000, output: 400, cached: 0 });
  const p = prices[m];
  const parts = { "New input": (v.input * (1 - v.cached / 100) * p.input) / 1e6, "Cached input": (v.input * (v.cached / 100) * p.cached) / 1e6, Output: (v.output * p.output) / 1e6 };
  const one = parts["New input"] + parts["Cached input"] + parts.Output;
  const slider = (key: keyof typeof v, name: string, min: number, max: number, step: number, unit = "") => (
    <label>{name}: <output>{v[key].toLocaleString("en")}{unit}</output><input id={`cost-${key}`} type="range" min={min} max={max} step={step} value={v[key]} onChange={(e) => set({ ...v, [key]: +e.target.value })} /></label>);
  return (
    <div className="panel" data-play="costs">
      <div className="row">{Object.keys(prices).map((k) => <button key={k} aria-pressed={m === k} onClick={() => setM(k as keyof typeof prices)}>{k}</button>)}</div>
      <div className="two">
        <div>{slider("jobs", "Invoices per month", 500, 50000, 500)}{slider("input", "Input tokens each", 500, 30000, 500)}{slider("cached", "Input read from cache", 0, 90, 10, "%")}{slider("output", "Output tokens each", 100, 5000, 100)}</div>
        <div><p className="big">{money(one * v.jobs)}</p><p>per month, or {money(one)} per invoice</p>
          <div className="bars">{Object.entries(parts).map(([k, n]) => <div key={k}><span>{k}</span><i style={{ width: `${(n / one) * 100}%` }} /><b>{pct(n / one)}</b></div>)}</div>
          <p className="small">Dollars per million tokens: {p.input} new input, {p.cached} cached input, {p.output} output. These match three Claude models on 24 December 2026. Storing text in the cache costs extra and is not counted.</p></div>
      </div>
    </div>
  );
}

const replies = [
  'The invoice is from Atlas Paper and the total is 1 190,000 dinars.',
  'Here is the JSON you asked for:\n{"supplier": "Atlas Paper", "total": 1190}',
  '{"supplier": "Atlas Paper", "total": "1 190,000"}',
  '{"supplier": "Atlas Paper", "total": 1190}',
];
export function ParseIt() {
  const [open, set] = useState<number[]>([]);
  return (
    <div className="panel" data-play="parse">
      {replies.map((r, i) => {
        let result: React.ReactNode = null;
        if (open.includes(i)) {
          try { const d = JSON.parse(r); const vat = d.total * 0.19; result = Number.isNaN(vat) ? <p className="bad">It parses. Then your code computes 19% tax and gets NaN, because the total is text.</p> : <p className="fine">It parses, and 19% tax is {vat.toFixed(2)}. This one works.</p>; }
          catch (e) { result = <p className="bad">Crash: {String(e)}</p>; }
        }
        return <div className="q" key={i}><pre>{r}</pre>{result ?? <div><button onClick={() => set([...open, i])}>Give reply {i + 1} to my program</button></div>}</div>;
      })}
    </div>
  );
}

const steps: { so: string; words: [string, number, boolean][]; say: string }[] = [
  { so: "", words: [["Here", 0.55, false], ["{", 0.3, true], ["The", 0.15, false]], say: "The schema says the reply is an object, so it must start with {. The polite words are removed." },
  { so: '{"currency": "', words: [["dinars", 0.5, false], ["TND", 0.35, true], ["DT", 0.1, false], ["EUR", 0.05, true]], say: 'The schema allows only TND, EUR and USD. "dinars" was the favourite, but it is not on the list.' },
  { so: '{"currency": "TND", "total": ', words: [['"', 0.6, false], ["1", 0.35, true], ["about", 0.05, false]], say: "A number cannot start with a quotation mark, so text is impossible here." },
  { so: '{"currency": "TND", "total": 1', words: [["190", 0.7, true], ["200", 0.2, true], [" 190", 0.1, false]], say: "Two choices are allowed. The schema cannot know which number is true. It only knows that both are numbers." },
];
export function Mask() {
  const [i, set] = useState(0);
  const [on, setOn] = useState(true);
  const s = steps[i]!;
  const total = s.words.reduce((n, w) => n + (on && !w[2] ? 0 : w[1]), 0);
  return (
    <div className="panel" data-play="mask">
      <div className="row"><button aria-pressed={on} onClick={() => setOn(true)}>With the schema</button><button aria-pressed={!on} onClick={() => setOn(false)}>Without it</button></div>
      <pre>{s.so}…</pre>
      <div className="bars">{s.words.map(([w, p, okay]) => { const share = on && !okay ? 0 : p / total; return <div key={w} style={{ opacity: on && !okay ? 0.5 : 1 }}><span style={{ textDecoration: on && !okay ? "line-through" : "none" }}>{w}</span><i style={{ width: `${share * 100}%` }} /><b>{pct(share)}</b></div>; })}</div>
      <p>{on ? s.say : "Without the schema, any of these words can be drawn, including the ones that break your program."}</p>
      <div className="row"><button className="go" disabled={i === steps.length - 1} onClick={() => set(i + 1)}>Next word</button><button disabled={i === 0} onClick={() => set(i - 1)}>Back</button><span className="small">Step {i + 1} of {steps.length}. The chances are invented to show the idea.</span></div>
    </div>
  );
}

const fields: [string, string, string | null][] = [
  ["supplier", '"Atlas Paper"', null],
  ["number", '"PO-8831"', "This is the customer's order number. The invoice number is A-1042. No calculation can catch this one."],
  ["date", '"2026-05-11"', "05/11/2026 is 5 November here. The model read it the American way. Both are real dates in the past, so a date check stays silent."],
  ["currency", '"TND"', null],
  ["taxMinor", "190000", null],
  ["totalMinor", "119000", "The dinar has three decimals, so 1 190,000 is 1190000. The model used two. Net + tax = total would catch it."],
];
export function FindErrors() {
  const [open, set] = useState<string[]>([]);
  const found = fields.filter((f) => f[2] && open.includes(f[0])).length;
  return (
    <div className="panel" data-play="errors">
      <div className="two">
        <div className="paper"><b style={{ fontSize: 20 }}>Atlas Paper</b><div>Facture n° A-1042<br />Date : 05/11/2026<br />Votre commande : PO-8831</div>
          <table><tbody><tr><td>Papier A4, 100 cartons</td><td>1 000,000</td></tr><tr><td>TVA 19%</td><td>190,000</td></tr><tr><td><b>Total TND</b></td><td><b>1 190,000</b></td></tr></tbody></table></div>
        <div className="fields">{fields.map(([k, v, bad]) => <div key={k}><button className={open.includes(k) ? (bad ? "good" : "") : ""} aria-pressed={open.includes(k)} onClick={() => set(open.includes(k) ? open : [...open, k])}><span>{k}</span><span>{v}</span></button>
          {open.includes(k) && <p className="small" style={{ padding: "6px 2px" }}>{bad ? <><b className="bad">Wrong.</b> {bad}</> : "This one is correct."}</p>}</div>)}</div>
      </div>
      <p aria-live="polite"><b>{found} of 3 mistakes found.</b> {found === 3 && "The JSON was valid the whole time."}</p>
    </div>
  );
}

const before = "11111111111111110000".split("").map(Number), after = "01101111110111111111".split("").map(Number);
export function BeforeAfter() {
  const [view, set] = useState<"before" | "after" | "changes">("before");
  const cell = (i: number) => view === "changes" ? (before[i] === after[i] ? "" : after[i] ? "fixed" : "broke") : (view === "before" ? before : after)[i] ? "ok" : "no";
  const n = (view === "before" ? before : after).reduce((a, b) => a + b, 0);
  return (
    <div className="panel" data-play="before">
      <div className="row"><button aria-pressed={view === "before"} onClick={() => set("before")}>Old prompt</button><button aria-pressed={view === "after"} onClick={() => set("after")}>New prompt</button><button aria-pressed={view === "changes"} onClick={() => set("changes")}>What changed</button></div>
      <div className="dots">{before.map((_, i) => { const c = cell(i); return <i key={i} className={c === "no" || c === "broke" ? "n" : ""} style={c === "" ? { background: "var(--glass)" } : undefined}>{c === "" ? "" : c === "no" || c === "broke" ? "✗" : "✓"}</i>; })}</div>
      <p>{view === "changes" ? <><b>4 fixed, 3 broken.</b> The three broken ones worked for customers yesterday.</> : <><b>{n} of 20 right.</b> {view === "after" ? "One better than before. Ship it?" : "Four customers got a wrong answer."}</>}</p>
    </div>
  );
}

/** 95% Wilson interval for k right out of n. */
export function interval(k: number, n: number): [number, number] {
  const z = 1.96, p = k / n, d = 1 + (z * z) / n, mid = (p + (z * z) / (2 * n)) / d, half = (z / d) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, mid - half), Math.min(1, mid + half)];
}
export function Luck() {
  const [n, setN] = useState(50);
  const [share, setShare] = useState(90);
  const [runs, setRuns] = useState<number[]>([]);
  const k = Math.round((n * share) / 100);
  const [lo, hi] = interval(k, n);
  return (
    <div className="panel" data-play="luck">
      <div className="two">
        <div>
          <label>Test cases: <output>{n}</output><input id="luck-n" type="range" min={10} max={1000} step={10} value={n} onChange={(e) => { setN(+e.target.value); setRuns([]); }} /></label>
          <label>Score: <output>{k} of {n}</output><input id="luck-k" type="range" min={50} max={100} step={1} value={share} onChange={(e) => { setShare(+e.target.value); setRuns([]); }} /></label>
          <button className="go" onClick={() => setRuns(Array.from({ length: 8 }, () => Array.from({ length: n }, () => +(Math.random() * 100 < share)).reduce((a, b) => a + b, 0)))}>Test 8 more times</button>
          <p aria-live="polite">{runs.length > 0 ? <>If the true rate is {share}%, eight new tests give: <b>{runs.join(", ")}</b>.</> : "The same system, tested on 8 new sets of cases."}</p>
        </div>
        <div><p className="big">{pct(lo)} to {pct(hi)}</p><p>The true rate is probably in here.</p>
          <div style={{ position: "relative", height: 30, background: "var(--glass)", borderRadius: 8 }}><i style={{ position: "absolute", left: `${lo * 100}%`, width: `${(hi - lo) * 100}%`, top: 0, bottom: 0, background: "var(--fill)", borderRadius: 8 }} /></div>
          <p className="small">95% interval (Wilson method). It assumes your cases are a fair sample of real use. If they are not, no formula can help.</p></div>
      </div>
    </div>
  );
}

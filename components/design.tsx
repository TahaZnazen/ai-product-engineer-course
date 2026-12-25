"use client";
import { useState } from "react";
import { Code, mixed } from "@/components/blocks";
import { useOpen } from "@/components/open";
import { designs, type Grade } from "@/content/db/designs";
import { clearPicks, pick, useProgress } from "@/lib/progress";

const words: Record<Grade, string> = { works: "Works.", price: "Works, at a price.", breaks: "Breaks." };
const colour: Record<Grade, string> = { works: "good", price: "", breaks: "wrong" };
const num = (n: number) => n.toLocaleString("en", { maximumFractionDigits: n < 10 ? 1 : 0 });

/** Choose first, then see what each choice causes. A choice can be changed at any time. */
export function Designer({ id }: { id: string }) {
  const { picks } = useProgress();
  const { decisions, sketch, tables, state, why, grows } = designs[id]!;
  const mine = decisions.map((d, i) => d.o[picks[`dbd.${id}.${i}`] ?? -1]);
  const count = (g: Grade) => mine.filter((c) => c?.[1] === g).length;
  const open = mine.filter((c) => !c).length;
  useOpen(id, "decision", open);
  return <>
    <div className="panel" data-design={id}>
      {decisions.map((d, i) => (
        <div className="q" key={i}><p>{i + 1}. {d.q}</p>
          <div className="opts">{mixed(`${id}${i}`, d.o.length).map((n) => { const [text, grade, then] = d.o[n]!, on = mine[i] === d.o[n]; return (
            <button key={n} aria-pressed={on} className={on ? colour[grade] : ""} onClick={() => pick(`dbd.${id}.${i}`, n)}>{text}{on && <span className="why"><b>{words[grade]}</b> {then}</span>}</button>); })}</div>
        </div>))}
      <div aria-live="polite" data-verdict>
        {open > 0 ? <p className="small">{decisions.length - open} of {decisions.length} decided. You can change every choice.</p>
          : <p><b className={count("breaks") ? "bad" : "fine"}>{count("breaks") ? `Your design breaks in ${count("breaks")} of ${decisions.length} places.` : "Your design holds."}</b> {count("price") > 0 && `${count("price") === 1 ? "One choice has" : `${count("price")} choices have`} a price. Could you defend it?`} {count("breaks") > 0 && "Change what breaks, and see."}</p>}
      </div>
      {open < decisions.length && <div className="row"><button onClick={() => clearPicks(`dbd.${id}.`)}>Start again</button></div>}
    </div>
    {open === 0 ? <>
      <h2>One good design</h2>
      <p>{why}</p>
      <h3>Who talks to whom</h3>
      <ul>{sketch.map((x) => <li key={x}>{x}</li>)}</ul>
      <Code file={state ? "The state" : "The important tables"}>{state ?? tables}</Code>
      <p><b>And with ten times more?</b> {grows}</p>
    </> : <p className="small">When you have decided everything, one good design appears here.</p>}
  </>;
}

const people = [100, 1000, 10_000, 100_000, 1_000_000, 10_000_000];
/** From "how many users" to numbers that decide something. */
export function Load() {
  const [p, setP] = useState(3), [reads, setReads] = useState(20), [writes, setWrites] = useState(2), [bytes, setBytes] = useState(500);
  const users = people[p]!, perSecond = (users * (reads + writes)) / 86400, rows = users * writes * 365;
  const peak = perSecond * 10;
  return <div className="panel" data-play="load">
    <div className="cols">
      <label>People each day: <output>{num(users)}</output><input type="range" min={0} max={5} value={p} onChange={(e) => setP(+e.target.value)} /></label>
      <label>Each one reads: <output>{reads} times</output><input type="range" min={1} max={100} value={reads} onChange={(e) => setReads(+e.target.value)} /></label>
      <label>Each one writes: <output>{writes} rows</output><input type="range" min={1} max={50} value={writes} onChange={(e) => setWrites(+e.target.value)} /></label>
      <label>One row has: <output>{num(bytes)} bytes</output><input type="range" min={100} max={5000} step={100} value={bytes} onChange={(e) => setBytes(+e.target.value)} /></label>
    </div>
    <div aria-live="polite" style={{ display: "grid", gap: 8 }}>
      <p><b className="big">{num(peak)}</b> requests in a second at the busiest time</p>
      <p>{num(perSecond)} on average. {num((peak * writes) / (reads + writes))} of the {num(peak)} are writes. After a year: {num(rows / 1e6)} million rows, about {num((rows * bytes) / 1e9)} GB without indexes.</p>
      <p><b>{peak < 1000 ? "One ordinary database server. You do not need anything special." : peak < 10_000 ? "Still one good server, if the queries are short. Look for repeated reads: a cache or a replica could take them." : "Now it is worth to plan: caches and replicas for the reads, and a careful look at the writes."}</b></p>
    </div>
    <p className="small">A day has 86,400 seconds. The busiest moment is counted as ten times the average, which is a guess. The sentence at the end is a rough guide and not a measurement.</p>
  </div>;
}

/** One price, one cache, two ways to handle a change. */
export function CachePlay() {
  const fresh = { t: 0, price: 49, cache: null as null | { price: number; until: number }, views: 0, queries: 0, wrong: 0, log: "The cache is empty. Open the page." };
  const [way, setWay] = useState<"wait" | "delete">("wait");
  const [s, set] = useState(fresh);
  const live = s.cache && s.cache.until > s.t ? s.cache : null;
  const view = () => {
    if (live) { const old = live.price !== s.price; set({ ...s, views: s.views + 1, wrong: s.wrong + (old ? 1 : 0), log: `The customer sees €${live.price}, from the cache.${old ? ` The real price is €${s.price}.` : ""}` }); }
    else set({ ...s, views: s.views + 1, queries: s.queries + 1, cache: { price: s.price, until: s.t + 60 }, log: `Not in the cache. The app asks the database, gets €${s.price} and keeps it for 60 seconds.` });
  };
  const change = () => { const price = s.price === 49 ? 39 : 49; set({ ...s, price, cache: way === "delete" ? null : s.cache, log: way === "delete" ? `The price is now €${price}. The app also deletes the copy.` : `The price is now €${price}. The cache does not know.` }); };
  const start = (w: typeof way) => { setWay(w); set(fresh); };
  return <div className="panel" data-play="cache">
    <div className="row"><button aria-pressed={way === "wait"} onClick={() => start("wait")}>Only wait 60 seconds</button><button aria-pressed={way === "delete"} onClick={() => start("delete")}>Delete the copy after a change</button></div>
    <div className="cols"><div><h3>Database</h3><p className="big">€{s.price}</p></div><div><h3>Cache</h3><p className="big">{live ? `€${live.price}` : "empty"}</p>{live && <p className="small">for {live.until - s.t} more seconds</p>}</div></div>
    <p aria-live="polite"><b>{s.log}</b></p>
    <div className="row"><button className="go" onClick={view}>A customer opens the page</button><button onClick={change}>The shop changes the price</button><button onClick={() => set({ ...s, t: s.t + 30, log: "30 seconds later." })}>30 seconds pass</button></div>
    <p className="small">{s.views} views, {s.queries} questions to the database, {s.wrong} old prices shown</p>
  </div>;
}

const screens = [
  { name: "The number of likes", after: 100, old: "Shows 1,204 in place of 1,205. Nobody notices.", harm: false },
  { name: "Your own comment, after you press Save", after: 300, old: "It is missing. You write it a second time.", harm: true },
  { name: "The last lamp, in the checkout", after: 50, old: "Shows \"1 left\", but it is sold. Two people pay for one lamp.", harm: true },
  { name: "A person has just lost access to a document", after: 1000, old: "They can still open it.", harm: true },
  { name: "Yesterday's sales report", after: 3_600_000, old: "", harm: false },
];
/** The same delay is harmless on one screen and expensive on the next. */
export function Lag() {
  const [lag, setLag] = useState(200);
  return <div className="panel" data-play="lag">
    <label>The copy is behind by: <output>{num(lag)} ms</output><input id="lag" type="range" min={0} max={3000} step={50} value={lag} onChange={(e) => setLag(+e.target.value)} /></label>
    <div aria-live="polite">{screens.map((x) => { const old = lag > x.after; return <div className="q" key={x.name}><div><b>{x.name}</b><br /><span className="small">read {x.after >= 1000 ? (x.after >= 3_600_000 ? "hours" : "1 second") : `${x.after} ms`} after the change</span><br />{old ? <><b className={x.harm ? "bad" : ""}>{x.harm ? "Old, and it hurts." : "Old, and it does not matter."}</b> {x.old}</> : <><b className="fine">Up to date.</b></>}</div></div>; })}</div>
    <p className="small">The times are made up, but typical for the situations.</p>
  </div>;
}

const ways = {
  db: { name: "Database, then search", ok: ["saved", "found"], crash: ["saved", "missing"], end: "The product can be bought, but nobody finds it. No error, no alarm. It stays like this until somebody complains." },
  search: { name: "Search, then database", ok: ["saved", "found"], crash: ["missing", "found"], end: "The search shows a product that does not exist. The click ends on an error page." },
  outbox: { name: "Outbox", ok: ["saved", "found"], crash: ["saved, with a note", "found a moment later"], end: "The product and the note \"tell the search\" were saved together. After the restart, a worker finds the note and does the rest." },
};
/** Where does a crash leave the two systems? */
export function Crash() {
  const [way, setWay] = useState<keyof typeof ways>("db");
  const [crash, setCrash] = useState(false);
  const w = ways[way], now = crash ? w.crash : w.ok;
  return <div className="panel" data-play="crash">
    <div className="row">{Object.entries(ways).map(([k, x]) => <button key={k} aria-pressed={k === way} onClick={() => setWay(k as keyof typeof ways)}>{x.name}</button>)}</div>
    <div className="cols"><div><h3>Database</h3><p className={now[0] === "missing" ? "bad" : "fine"}>{now[0]}</p></div><div><h3>Search</h3><p className={now[1] === "missing" ? "bad" : "fine"}>{now[1]}</p></div></div>
    <p aria-live="polite">{crash ? w.end : "Both are the same. On most days, all three ways look fine."}</p>
    <div className="row"><button className="go" onClick={() => setCrash(!crash)}>{crash ? "Without the crash" : "Crash in the middle"}</button></div>
  </div>;
}

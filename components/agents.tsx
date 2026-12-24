"use client";
import { useEffect, useRef, useState } from "react";
import { mixed } from "@/components/blocks";
import { areas, NEVER, situations, type Cost } from "@/content/habits";
import { clearPicks, pick, useProgress } from "@/lib/progress";

const costs: Record<Cost, string> = { time: "Costs time", money: "Costs money", quality: "Costs quality", safety: "Costs safety" };

/** Twenty situations, one at a time. Nothing is judged here, so that the answers stay honest. */
export function SelfTest() {
  const { picks } = useProgress();
  const [i, go] = useState(0);
  const title = useRef<HTMLParagraphElement>(null);
  const moved = useRef(false);
  useEffect(() => { if (moved.current) title.current?.focus(); }, [i]);
  const move = (n: number) => { moved.current = true; go(n); };
  const s = situations[i]!;
  const mine = picks[s.id];
  const count = situations.filter((x) => picks[x.id] !== undefined).length;
  const full = count === situations.length;
  const open = situations.findIndex((x) => picks[x.id] === undefined);
  return (
    <div className="panel" data-play="selftest">
      <p className="small" aria-live="polite">Situation {i + 1} of {situations.length}. {count} answered.</p>
      <p className="lead" ref={title} tabIndex={-1} style={{ outline: "none", fontWeight: 600 }}>{s.q}</p>
      <div className="opts">
        {mixed(s.id, s.o.length).map((n) => <button key={n} aria-pressed={mine === n} onClick={() => pick(s.id, n)}>{s.o[n]!.text}</button>)}
        <button aria-pressed={mine === NEVER} onClick={() => pick(s.id, NEVER)}>This has never come up for me.</button>
      </div>
      <div className="row">
        <button disabled={i === 0} onClick={() => move(i - 1)}>Previous</button>
        {i < situations.length - 1 && <button className="go" disabled={mine === undefined} onClick={() => move(i + 1)}>Next situation</button>}
        {i === situations.length - 1 && !full && <button onClick={() => move(open)}>Go to situation {open + 1}, still open</button>}
        {full && <a className="button go" href="#wa-result">See your result</a>}
      </div>
    </div>
  );
}

export function SelfResult() {
  const { picks } = useProgress();
  const [said, say] = useState("Copy my result");
  const rows = situations.map((s, i) => { const p = picks[s.id]; return { s, i, p, h: p === undefined || p === NEVER ? undefined : s.o[p] }; });
  const answered = rows.filter((r) => r.p !== undefined).length;
  if (answered === 0) return <div className="panel" data-play="selfresult"><p>There is no result yet. The test takes about ten minutes.</p><div className="row"><a className="button go" href="#wa-test">Take the self-test</a></div></div>;

  const good = rows.filter((r) => r.h && !r.h.cost).length;
  const never = rows.filter((r) => r.p === NEVER).length;
  const table = areas.map((a) => {
    const mine = rows.filter((r) => r.s.area === a.id);
    return { ...a, all: mine.length, good: mine.filter((r) => r.h && !r.h.cost).length, bad: mine.filter((r) => r.h?.cost), never: mine.filter((r) => r.p === NEVER).length, open: mine.filter((r) => r.p === undefined).length };
  });
  const state = (a: (typeof table)[number]) => [`${a.good} of ${a.all} good`, a.never && `${a.never} never came up`, a.open && `${a.open} open`].filter(Boolean).join(", ");
  const text = ["My self-test, Working with agents", `${good} good habits, ${answered - good - never} that cost something, ${never} never came up, ${situations.length - answered} open`,
    ...table.map((a) => `${a.section} / ${a.name}: ${state(a)}`), "",
    ...rows.map((r) => `${r.i + 1}. ${r.p === undefined ? "open" : r.p === NEVER ? "never came up" : r.h!.cost ? `${costs[r.h!.cost]}: ${r.h!.text}` : "good"}`)].join("\n");
  const copy = () => navigator.clipboard.writeText(text).then(() => say("Copied"), () => say("Select the text below")).then(() => setTimeout(() => say("Copy my result"), 2000));
  const list = rows.filter((r) => r.h?.cost);
  return (
    <div data-play="selfresult" style={{ display: "grid", gap: 20 }}>
      <div className="panel">
        <p className="big">{good} of {answered - never}</p>
        <p>good habits in the situations that you know. {never > 0 && `${never} never came up. `}{answered < situations.length && <>{situations.length - answered} are still open: <a href="#wa-test">continue the test</a>.</>}</p>
        <table className="stack"><thead><tr><th>Area</th><th>Your answers</th><th>What to read</th></tr></thead>
          <tbody>{table.map((a) => <tr key={a.id}><td><b>{a.name}</b></td><td data-l="Your answers">{state(a)}</td>
            <td data-l="What to read">{a.part ? (a.good === a.all ? <>You can skip <a href={`#${a.part}`}>this part</a></> : <a href={`#${a.part}`}>Read this part</a>) : <>Section &quot;{a.section}&quot;, not written yet</>}</td></tr>)}</tbody></table>
      </div>
      {list.length > 0 && <><h2>Habits to change</h2>
        <div className="panel">{list.map(({ s, i, h }) => { const better = s.o.find((x) => !x.cost)!; const part = areas.find((a) => a.id === s.area)!.part; return (
          <div className="q" key={s.id}><p>{i + 1}. {s.q}</p>
            <div><b>You:</b> {h!.text}</div>
            <div><b className="bad">{costs[h!.cost!]}.</b> {h!.why}</div>
            <div><b className="fine">Try:</b> {better.text} {better.why}{part && <> <a href={`#${part}`}>Read more</a></>}</div></div>); })}</div></>}
      <details><summary>Your result as text</summary><pre>{text}</pre></details>
      <div className="row"><button className="go" onClick={copy}>{said}</button><button onClick={() => clearPicks("waself.")}>Clear my answers</button></div>
    </div>
  );
}

const pieces = [
  { name: "What happens", text: "Users who come back after lunch are thrown out while they save a form.", guess: "Which login problem? There are three open issues about login." },
  { name: "Where to look", text: "I suspect the token refresh in src/auth/.", guess: "Where does it start? It searches the whole project." },
  { name: "The finish line", text: "First write a test that fails because of this bug. You are done when it passes and `npm test` is green. Show me the output.", guess: "When is it done? When the code looks right." },
  { name: "The limits", text: "Do not add a package, and do not change how long a session lasts.", guess: "What is not allowed? It may make sessions last 30 days. The bug is gone, and so is a security rule." },
];
/** What the agent has to guess when a piece of the message is missing. */
export function Brief() {
  const [on, set] = useState<boolean[]>(pieces.map(() => false));
  const n = on.filter(Boolean).length;
  return (
    <div className="panel" data-play="brief">
      <h3>Add what only you know</h3>
      <div className="row">{pieces.map((p, i) => <button key={p.name} aria-pressed={on[i]} onClick={() => set(on.map((v, j) => (j === i ? !v : v)))}>{p.name}</button>)}</div>
      <div className="two">
        <div><h3>Your message</h3><div className="msgs"><div>Fix the login bug.</div>{pieces.map((p, i) => on[i] && <div key={p.name} className="new">{p.text}</div>)}</div></div>
        <div aria-live="polite"><h3>{n === pieces.length ? "Nothing important is left to guess" : `The agent has to guess ${pieces.length - n} ${pieces.length - n === 1 ? "thing" : "things"}`}</h3>
          {n < pieces.length ? <ul>{pieces.map((p, i) => !on[i] && <li key={p.name}>{p.guess}</li>)}</ul> : <p>Four more sentences, about one minute of typing.</p>}</div>
      </div>
      <p className="small">An invented example.</p>
    </div>
  );
}

const START = 8000, READ = 0.2, WRITE = 5; // dollars per million tokens, Claude Opus 5.6, 24 December 2026
/** Four tasks in one conversation, or in four. Every step sends everything before it again. */
export function Rereading() {
  const [steps, setSteps] = useState(25);
  const [grow, setGrow] = useState(2000);
  const [lunch, setLunch] = useState(false);
  const talk = (n: number) => ({ read: n * START + (grow * n * (n - 1)) / 2, fresh: START + grow * (n - 1) });
  const one = talk(steps * 4), each = talk(steps);
  const pause = lunch ? START + grow * steps * 2 : 0; // after a break the cache is empty: everything so far is stored again
  const rows = [
    { name: "One chat", read: one.read, dollars: ((one.read - one.fresh - pause) * READ + (one.fresh + pause) * WRITE) / 1e6 },
    { name: "Four chats", read: each.read * 4, dollars: ((each.read - each.fresh) * 4 * READ + each.fresh * 4 * WRITE) / 1e6 },
  ];
  const max = Math.max(...rows.map((r) => r.read));
  return (
    <div className="panel" data-play="rereading">
      <h3>Four small tasks: one conversation, or a new one for each?</h3>
      <div className="two">
        <div>
          <label>Steps per task: <output>{steps}</output><input id="reread-steps" type="range" min={5} max={60} step={5} value={steps} onChange={(e) => setSteps(+e.target.value)} /></label>
          <label>Tokens added by each step: <output>{grow.toLocaleString("en")}</output><input id="reread-grow" type="range" min={500} max={6000} step={500} value={grow} onChange={(e) => setGrow(+e.target.value)} /></label>
          <button aria-pressed={lunch} onClick={() => setLunch(!lunch)}>Lunch break after the second task</button>
        </div>
        <div aria-live="polite">
          <p className="big">{(rows[0]!.read / rows[1]!.read).toFixed(1)} times</p><p>more reading in one conversation</p>
          <div className="bars">{rows.map((r) => <div key={r.name}><span>{r.name}</span><i style={{ width: `${(r.read / max) * 100}%` }} /><b>{(r.read / 1e6).toFixed(1)}M</b></div>)}</div>
          <p>Input cost: <b>${rows[0]!.dollars.toFixed(2)}</b> in one conversation, <b>${rows[1]!.dollars.toFixed(2)}</b> in four.</p>
        </div>
      </div>
      <p className="small">A simple model, not a measurement. A step is one request to the model. Each conversation starts with {START.toLocaleString("en")} tokens of instructions. Prices of Claude Opus 5.6 on 24 December 2026, per million tokens: ${WRITE} to read new text and store it in the cache for five minutes, ${READ.toFixed(2)} to read it again from there. Output is not counted.</p>
    </div>
  );
}

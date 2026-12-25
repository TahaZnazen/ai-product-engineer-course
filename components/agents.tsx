"use client";
import { useEffect, useRef, useState } from "react";
import { mixed } from "@/components/blocks";
import { useOpen } from "@/components/open";
import { terms } from "@/content/terms";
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
  useOpen("selftest", "question", situations.length - count);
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
            <td data-l="What to read">{a.good === a.all && "You can skip "}<a href={`#${a.part}`}>{a.read}</a></td></tr>)}</tbody></table>
      </div>
      {list.length > 0 && <><h2>Habits to change</h2>
        <div className="panel">{list.map(({ s, i, h }) => { const better = s.o.find((x) => !x.cost)!; const part = s.part ?? areas.find((a) => a.id === s.area)!.part; return (
          <div className="q" key={s.id}><p>{i + 1}. {s.q}</p>
            <div><b>You:</b> {h!.text}</div>
            <div><b className="bad">{costs[h!.cost!]}.</b> {h!.why}</div>
            <div><b className="fine">Try:</b> {better.text} {better.why}{" "}<a href={`#${part}`}>Read more</a></div></div>); })}</div></>}
      <details><summary>Your result as text</summary><pre>{text}</pre></details>
      <div className="row"><button className="go" onClick={copy}>{said}</button><button onClick={() => clearPicks("waself.")}>Clear my answers</button></div>
    </div>
  );
}

type Piece = { name: string; text: string; without: string };
/** Switch pieces on, and see what goes wrong without the others. */
function Pieces({ id, title, left, start, right, all, note, pieces }: { id: string; title: string; left: string; start: string; right: (missing: number) => string; all: string; note: string; pieces: Piece[] }) {
  const [on, set] = useState<boolean[]>(pieces.map(() => false));
  const missing = on.filter((v) => !v).length;
  return (
    <div className="panel" data-play={id}>
      <h3>{title}</h3>
      <div className="row">{pieces.map((p, i) => <button key={p.name} aria-pressed={on[i]} onClick={() => set(on.map((v, j) => (j === i ? !v : v)))}>{p.name}</button>)}</div>
      <div className="two">
        <div><h3>{left}</h3><div className="msgs"><div>{start}</div>{pieces.map((p, i) => on[i] && <div key={p.name} className="new">{p.text}</div>)}</div></div>
        <div aria-live="polite"><h3>{right(missing)}</h3>
          {missing > 0 ? <ul>{pieces.map((p, i) => !on[i] && <li key={p.name}>{p.without}</li>)}</ul> : <p>{all}</p>}</div>
      </div>
      <p className="small">{note}</p>
    </div>
  );
}
/** What the agent has to guess when a piece of the message is missing. */
export const Brief = () => <Pieces id="brief" title="Add what only you know" left="Your message" start="Fix the login bug." note="An invented example."
  right={(n) => n === 0 ? "Nothing important is left to guess" : `The agent has to guess ${n} ${n === 1 ? "thing" : "things"}`} all="Four more sentences, about one minute of typing."
  pieces={[
    { name: "What happens", text: "Users who come back after lunch are thrown out while they save a form.", without: "Which login problem? There are three open issues about login." },
    { name: "Where to look", text: "I suspect the token refresh in src/auth/.", without: "Where does it start? It searches the whole project." },
    { name: "The finish line", text: "First write a test that fails because of this bug. You are done when it passes and `npm test` is green. Show me the output.", without: "When is it done? When the code looks right." },
    { name: "The limits", text: "Do not add a package, and do not change how long a session lasts.", without: "What is not allowed? It may make sessions last 30 days. The bug is gone, and so is a security rule." },
  ]} />;
export const Harness = () => <Pieces id="harness" title="Build a harness around the model" left="What you have" start="A model that can read, write and run commands, in a loop." note="An invented example. The failures are typical ones."
  right={(n) => n === 0 ? "Now you can leave it alone for an hour" : `What can go wrong: ${n} of 5`} all="The model is the same as before. Everything that changed is around it."
  pieces={[
    { name: "A check", text: "After each turn, the tests run. Open failures go back to the agent.", without: "It stops when the code looks finished. Two tests are red, and nobody told it." },
    { name: "Brakes", text: "At most 20 turns and 5 dollars. It also stops when nothing improves.", without: "It tries the same wrong repair until the morning." },
    { name: "Notes in files", text: "A list of tasks and a progress file. Each new conversation reads them first.", without: "The next conversation sees half a feature and does not know why it is there." },
    { name: "A fence", text: "Its own copy of the code. No access to production, secrets or the main branch.", without: "One wrong command reaches something that matters." },
    { name: "A person at the end", text: "The result is a pull request. A person approves it.", without: "A mistake that no test covers goes live by itself." },
  ]} />;

const rules = [
  { kind: "deny", text: "Bash(git push --force *)", start: "git push --force " },
  { kind: "ask", text: "Bash(git push *)", start: "git push " },
  { kind: "allow", text: "Bash(git *)", start: "git " },
  { kind: "allow", text: "Bash(npm test)", start: "npm test" },
] as const;
const calls = ["npm test", "git status", "git push origin main", "git push --force origin main", "git push origin main --force", "rm -rf dist"];
const outcome = { deny: "Blocked.", ask: "It asks you.", allow: "It runs without a question." };
/** Deny first, then ask, then allow. The first match decides. */
export function Rules() {
  const [on, set] = useState([true, true, true, true]);
  const [call, setCall] = useState(calls[2]!);
  const hit = rules.findIndex((r, i) => on[i] && (r.start.endsWith(" ") ? call.startsWith(r.start) : call === r.start));
  const rule = rules[hit];
  return (
    <div className="panel" data-play="rules">
      <h3>Which rule decides?</h3>
      <div className="two">
        <div><h3>The agent wants to run</h3><div className="fields">{calls.map((c) => <button key={c} aria-pressed={c === call} onClick={() => setCall(c)}>{c}</button>)}</div></div>
        <div><h3>Your rules. Press one to switch it off</h3><div className="fields">{rules.map((r, i) => <button key={r.text} aria-pressed={on[i]} onClick={() => set(on.map((v, j) => (j === i ? !v : v)))}><span>{r.kind}</span><span>{r.text}</span></button>)}</div></div>
      </div>
      <p aria-live="polite">{rule ? <><b>{outcome[rule.kind]}</b> The first match is the {rule.kind} rule <code>{rule.text}</code>.</> : <><b>No rule matches.</b> Now the permission mode decides: ask you, let a classifier check it, or refuse.</>}</p>
      <p className="small">A model of the documented order: deny, then ask, then allow. Checked on 24 December 2026.</p>
    </div>
  );
}

/** Chance that the majority of n is right, when a share `same` of the cases gives every copy the same answer. */
export function majority(p: number, n: number, same: number) {
  let sum = 0, choose = 1;
  for (let k = 0; k <= n; k++) { if (k > n / 2) sum += choose * p ** k * (1 - p) ** (n - k); choose = (choose * (n - k)) / (k + 1); }
  return same * p + (1 - same) * sum;
}
const percent = (x: number) => `${Math.round(x * 100)}%`;
export function Vote() {
  const [p, setP] = useState(70);
  const [same, setSame] = useState(0);
  return (
    <div className="panel" data-play="vote">
      <h3>Ask several, take the majority</h3>
      <div className="two">
        <div>
          <label>One agent is right: <output>{p}%</output><input id="vote-p" type="range" min={40} max={95} step={5} value={p} onChange={(e) => setP(+e.target.value)} /></label>
          <label>Cases where all give the same answer: <output>{same}%</output><input id="vote-same" type="range" min={0} max={100} step={10} value={same} onChange={(e) => setSame(+e.target.value)} /></label>
        </div>
        <div aria-live="polite"><div className="bars">{[1, 3, 5].map((n) => { const v = majority(p / 100, n, same / 100); return <div key={n}><span>{n === 1 ? "1 agent" : `${n} agents`}</span><i style={{ width: percent(v) }} /><b>{percent(v)}</b></div>; })}</div>
          <p>Five agents cost five times as much. Here they add <b>{Math.round((majority(p / 100, 5, same / 100) - p / 100) * 100)} points</b>.</p></div>
      </div>
      <p className="small">Arithmetic, not a measurement: questions with a right and a wrong answer. In the chosen share of cases, all agents give one common answer. In the rest they are independent.</p>
    </div>
  );
}
export function Repeat() {
  const [p, setP] = useState(75);
  const [k, setK] = useState(3);
  const [once, always] = [1 - (1 - p / 100) ** k, (p / 100) ** k];
  return (
    <div className="panel" data-play="repeat">
      <h3>The same task, several times</h3>
      <div className="two">
        <div>
          <label>One run succeeds: <output>{p}%</output><input id="repeat-p" type="range" min={30} max={99} step={1} value={p} onChange={(e) => setP(+e.target.value)} /></label>
          <label>Number of runs: <output>{k}</output><input id="repeat-k" type="range" min={1} max={10} step={1} value={k} onChange={(e) => setK(+e.target.value)} /></label>
        </div>
        <div aria-live="polite"><div className="bars"><div><span>At least 1</span><i style={{ width: percent(once) }} /><b>{percent(once)}</b></div><div><span>All {k}</span><i style={{ width: percent(always) }} /><b>{percent(always)}</b></div></div>
          <p><b>At least one</b> counts when you can pick the good result. <b>All</b> counts when every run reaches a user.</p></div>
      </div>
      <p className="small">Arithmetic. It assumes that the runs do not influence each other.</p>
    </div>
  );
}

/** Interview terms as text, one group per part. */
export function Terms({ group }: { group: string }) {
  return <div className="panel">{terms.filter((t) => t.group === group).map((t) => (
    <div className="q" key={t.id}><h3>{t.name}</h3><div>{t.answer}</div>
      <details><summary>They may ask: {t.next}</summary><p>{t.reply}</p></details></div>))}</div>;
}
/** The same terms, one at a time: say it aloud, then compare. */
export function Drill() {
  const { picks } = useProgress();
  const [i, go] = useState(0);
  const [shown, show] = useState(false);
  const know = terms.filter((t) => picks[`wai.${t.id}`] === 1).length;
  const t = terms[i]!;
  const next = (n: number) => {
    pick(`wai.${t.id}`, n);
    const known = (id: string) => (id === t.id ? n === 1 : picks[`wai.${id}`] === 1);
    const later = [...terms.slice(i + 1), ...terms.slice(0, i + 1)].find((x) => !known(x.id));
    show(false);
    if (later) go(terms.indexOf(later));
  };
  if (know === terms.length) return <div className="panel" data-play="drill"><p className="big">{know} of {terms.length}</p><p>You can explain every term. Come back in a week and do it again.</p><div className="row"><button onClick={() => { clearPicks("wai."); go(0); }}>Start again</button></div></div>;
  return (
    <div className="panel" data-play="drill">
      <p className="small" aria-live="polite">{know} of {terms.length} terms you can explain</p>
      <h2>{t.name}</h2>
      {!shown ? <><p>Say it aloud in two sentences, with an example from your work. Then compare.</p><div className="row"><button className="go" onClick={() => show(true)}>Show the answer</button></div></>
        : <><div>{t.answer}</div><div><b>{t.next}</b> {t.reply}</div><div className="row"><button className="go" onClick={() => next(1)}>I could say it</button><button onClick={() => next(0)}>Not yet</button></div></>}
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

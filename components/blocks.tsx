"use client";
import { useState, type ReactNode } from "react";
import { useOpen } from "@/components/open";
import { clearIds, clearPicks, pick, remember, save, useProgress } from "@/lib/progress";

/** [answer, why it is right or wrong]. The right one has `true` in third place. */
export type Option = [string, string, true?];
export type Question = { id: string; q: ReactNode; o: Option[]; part?: string };

/** Text between backticks becomes code, so that plain strings can contain it. */
export const rich = (text: ReactNode): ReactNode => typeof text === "string" && text.includes("`") ? text.split("`").map((t, i) => (i % 2 ? <code key={i}>{t}</code> : t)) : text;

/** The same order on every visit, but not the order they were written in. */
export function mixed(id: string, n: number) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  // mulberry32: ids that differ in one digit must still give different orders, or the right answer lands in the same place
  const next = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; };
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = next() % (i + 1); [order[i], order[j]] = [order[j]!, order[i]!]; }
  return order;
}

/** With `again`, the question comes back later on the page "Repeat". */
export function Ask({ id, q, o, again }: Question & { again?: boolean }) {
  const mine = useProgress().picks[id];
  useOpen(id, "question", mine === undefined ? 1 : 0);
  return (
    <div className="q" data-q={id}>
      <p>{rich(q)}</p>
      <div className="opts">
        {mixed(id, o.length).map((i) => {
          const [text, why, right] = o[i]!;
          const show = mine !== undefined && (i === mine || right);
          return (
            <button key={i} className={show ? (right ? "good" : "wrong") : ""} disabled={mine !== undefined} onClick={() => { pick(id, i); if (again) remember(id, !!right); }}>
              {rich(text)}{show && <span className="why">{right ? "Right. " : "Not this one. "}{rich(why)}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** One question in the middle of a part. */
export const Check = (q: Question) => {
  const answered = useProgress().picks[q.id] !== undefined;
  return <div className="panel"><h3>Check yourself</h3><Ask {...q} />{answered && <div className="row"><button onClick={() => clearPicks(q.id)}>Try again</button></div>}</div>;
};

/** The test at the end of a lesson: the score, and which parts to read again. */
export function Quiz({ questions, names }: { questions: Question[]; names: Record<string, string> }) {
  const { picks } = useProgress();
  const answered = questions.filter((q) => picks[q.id] !== undefined);
  const wrong = answered.filter((q) => !q.o[picks[q.id]!]![2]);
  const again = [...new Set(wrong.map((q) => q.part).filter(Boolean))] as string[];
  const full = answered.length === questions.length;
  return (
    <div className="panel">
      {questions.map((q, i) => <Ask key={q.id} {...q} again q={<>{i + 1}. {rich(q.q)}</>} />)}
      <div aria-live="polite">
        {!full && <p className="small">{answered.length} of {questions.length} answered</p>}
        {full && <><p className="big" id="score">{questions.length - wrong.length} of {questions.length}</p>
          {again.length > 0 ? <p>Read again: {again.map((p, i) => <span key={p}>{i > 0 && ", "}<a href={`#${p}`}>{names[p]}</a></span>)}.</p> : <p>Every answer right.</p>}</>}
      </div>
      {answered.length > 0 && <div className="row"><button onClick={() => clearIds(questions.map((q) => q.id))}>Start the quiz again</button><a className="button" href="#repeat">Repeat questions later</a></div>}
    </div>
  );
}

/** Put each item in the right group. */
export function Sort({ id, groups, items }: { id: string; groups: string[]; items: { t: ReactNode; a: number; why: string }[] }) {
  const { picks } = useProgress();
  const mine = items.map((_, i) => picks[`${id}.${i}`]);
  const right = items.filter((it, i) => mine[i] === it.a).length;
  const count = mine.filter((m) => m !== undefined).length;
  useOpen(id, "question", items.length - count);
  return (
    <div className="panel" data-sort={id}>
      {items.map((it, i) => (
        <div className="q" key={i}>
          <div>{it.t}</div>
          <div className="row">{groups.map((g, j) => <button key={g} aria-pressed={mine[i] === j} disabled={mine[i] !== undefined} onClick={() => pick(`${id}.${i}`, j)}>{g}</button>)}</div>
          {mine[i] !== undefined && <span><b className={mine[i] === it.a ? "fine" : "bad"}>{mine[i] === it.a ? "Right." : `It is "${groups[it.a]}".`}</b> {it.why}</span>}
        </div>
      ))}
      <div className="row"><b aria-live="polite">{right} right of {count} answered</b>{count > 0 && <button onClick={() => clearPicks(`${id}.`)}>Start again</button>}</div>
    </div>
  );
}

export function Code({ children, file }: { children: string; file?: string }) {
  const [said, say] = useState("Copy");
  return (
    <div>
      {file && <p className="small mono">{file}</p>}
      <div className="code"><pre>{children.trim()}</pre>
        <button onClick={() => navigator.clipboard.writeText(children.trim()).then(() => say("Copied"), () => say("Select it")).then(() => setTimeout(() => say("Copy"), 1500))}>{said}</button></div>
    </div>
  );
}

export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return <table className="stack"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} data-l={j ? head[j] : undefined}>{j ? c : <b>{c}</b>}</td>)}</tr>)}</tbody></table>;
}
export const Story = ({ children }: { children: ReactNode }) => <div className="story">{children}</div>;
export const Aloud = ({ items }: { items: [string, string][] }) => <div>{items.map(([q, a]) => <details key={q}><summary>{rich(q)}</summary><p>{rich(a)}</p></details>)}</div>;

/** Tick off work you do outside the app. */
export function Todo({ id, items }: { id: string; items: ReactNode[] }) {
  const { done } = useProgress();
  return <div className="panel">{items.map((t, i) => {
    const key = `${id}.${i}`;
    return <label key={key} style={{ display: "flex", gap: 12, fontWeight: 400, fontSize: 17, alignItems: "flex-start" }}>
      <input type="checkbox" checked={!!done[key]} style={{ width: 22, height: 22, flex: "none", marginTop: 3 }}
        onChange={(e) => { const on = e.target.checked; save((p) => { const next = { ...p.done }; if (on) next[key] = true; else delete next[key]; return { done: next }; }); }} />
      <span>{t}</span></label>;
  })}</div>;
}

"use client";
import { useState } from "react";
import { mixed, rich, type Question } from "@/components/blocks";
import { areas, byId, pool, type Area } from "@/content/quiz/pool";
import { NOIDEA, questionsOf, resultOf, type Result } from "@/lib/level";
import { clearPicks, pick, remember, today, useProgress, type Progress } from "@/lib/progress";

/** Answered questions whose day has come. The ones with the shortest row of right answers come first. */
export function dueNow(p: Progress, day = today()) {
  return pool.filter((q) => (p.picks[q.id] !== undefined || p.review?.[q.id]) && (p.review?.[q.id]?.due ?? 0) <= day)
    .sort((a, b) => (p.review?.[a.id]?.n ?? 0) - (p.review?.[b.id]?.n ?? 0));
}

/** One question with its answers. After the choice, the reasons appear. */
function One({ q, mine, onChoose, noIdea }: { q: Question; mine?: number; onChoose: (i: number) => void; noIdea?: boolean }) {
  return <div className="q" data-one={q.id}><p><b>{rich(q.q)}</b></p>
    <div className="opts">{mixed(`again.${q.id}`, q.o.length).map((i) => { const [text, why, right] = q.o[i]!, show = mine !== undefined && (i === mine || right); return (
      <button key={i} className={show ? (right ? "good" : "wrong") : ""} disabled={mine !== undefined} onClick={() => onChoose(i)}>{rich(text)}{show && <span className="why">{right ? "Right. " : "Not this one. "}{rich(why)}</span>}</button>); })}
      {noIdea && mine === undefined && <button onClick={() => onChoose(NOIDEA)}>I don&apos;t know</button>}</div>
  </div>;
}

const days = (n: number) => (n <= 1 ? "tomorrow" : `in ${n} days`);
/** At most this many in one go: about five minutes. */
const session = 15;
export function Repeat() {
  const progress = useProgress();
  const [list, start] = useState<Question[]>();
  const [answers, set] = useState<number[]>([]);
  const due = dueNow(progress);
  const known = pool.filter((q) => progress.review?.[q.id] || progress.picks[q.id] !== undefined).length;
  if (!list) {
    const next = Math.min(...Object.entries(progress.review ?? {}).filter(([id]) => byId.has(id)).map(([, r]) => r.due));
    return <div className="panel" data-repeat>
      {due.length ? <><p><b className="big">{due.length}</b> {due.length === 1 ? "question is" : "questions are"} waiting</p><div className="row"><button className="go" onClick={() => { start(due.slice(0, session)); set([]); }}>Repeat {Math.min(due.length, session)}</button></div></>
        : known ? <p><b>Nothing to repeat today.</b> The next question comes back {days(next - today())}.</p>
          : <p><b>There&apos;s nothing here yet.</b> Answer a quiz first. Every question that you answer comes back here.</p>}
      <p className="small">{known} of {pool.length} questions are in your collection. A right answer comes back after 3 days, then after 7, 21 and 60. A wrong one comes back tomorrow.</p>
    </div>;
  }
  const score = answers.filter((n, i) => list[i]!.o[n]?.[2]).length;
  return <Session list={list} answers={answers} add={(n) => set((a) => [...a, n])} score={score} end={() => start(undefined)} />;
}

function Session({ list, answers, add, end, score }: { list: Question[]; answers: number[]; add: (n: number) => void; score: number; end: () => void }) {
  const [at, go] = useState(0);
  const q = list[at];
  if (!q) return <div className="panel" data-repeat aria-live="polite"><p><b className="big">{score} of {list.length}</b> right</p><p>{score === list.length ? "All of them move further away." : "The wrong ones come back tomorrow."}</p><div className="row"><button className="go" onClick={end}>Done</button></div></div>;
  const mine = answers[at];
  return <div className="panel" data-repeat>
    <p className="small">Question {at + 1} of {list.length}</p>
    <One q={q} mine={mine} onChoose={(i) => { add(i); remember(q.id, !!q.o[i]?.[2]); }} />
    {mine !== undefined && <div className="row"><button className="go" onClick={() => go(at + 1)}>{at + 1 < list.length ? "Next" : "See the result"}</button>{q.part && <a className="button" href={`#${q.part}`}>Read the part</a>}</div>}
  </div>;
}

const words: Record<Result, string> = { start: "Start here", basics: "You know the basics", solid: "Solid", senior: "Senior level" };
const advice = (a: Area, r: Result) => r === "senior" ? { part: a.senior.part, text: a.senior.text } : r === "start" ? { part: a.first, text: "From the first part" } : undefined;

/** Four questions for each area. The second pair depends on the first. */
export function LevelTest() {
  const { picks } = useProgress();
  const [shown, show] = useState<string>();
  const round = picks["lv.round"] ?? 0;
  const key = (a: Area, id: string) => `lv.${round}.${a.id}.${id}`;
  const right = (a: Area) => (id: string) => { const p = picks[key(a, id)]; return p === undefined ? undefined : !!byId.get(id)!.o[p]?.[2]; };
  const skipped = (a: Area) => picks[`lv.${round}.${a.id}.skip`] === 1;
  const rows = areas.map((a) => ({ a, ids: questionsOf(a, right(a), round), result: resultOf(a, right(a), round), skip: skipped(a) }));
  const now = rows.find((r) => !r.skip && (!r.result || (shown && r.ids.includes(shown))));
  if (now) {
    const { a, ids } = now;
    const id = shown && ids.includes(shown) ? shown : ids.find((x) => picks[key(a, x)] === undefined)!;
    const mine = picks[key(a, id)], n = ids.indexOf(id);
    return <div className="panel" data-level>
      <p className="small">{a.name}, question {n + 1} of 4. Area {areas.indexOf(a) + 1} of {areas.length}</p>
      <One q={byId.get(id)!} mine={mine} noIdea onChoose={(i) => { show(id); pick(key(a, id), i); }} />
      <div className="row">{mine !== undefined ? <button className="go" onClick={() => show(undefined)}>Next</button> : <button onClick={() => { show(undefined); pick(`lv.${round}.${a.id}.skip`, 1); }}>Skip this area</button>}</div>
    </div>;
  }
  const missed = (a: Area, ids: string[]) => [...new Set(ids.filter((id) => right(a)(id) === false).map((id) => byId.get(id)!.part).filter(Boolean))] as string[];
  return <div className="panel" data-level aria-live="polite">
    <h2>Your result</h2>
    <table className="stack"><thead><tr><th>Area</th><th>Level</th><th>Go on with</th></tr></thead><tbody>
      {rows.map(({ a, ids, result, skip }) => { const to = result && advice(a, result); return <tr key={a.id}><td><b>{a.name}</b></td><td data-l="Level">{skip || !result ? "Skipped" : words[result]}</td>
        <td data-l="Go on with">{to ? <a href={`#${to.part}`}>{to.text}</a> : result ? missed(a, ids).map((p, i) => <span key={p}>{i > 0 && ", "}<a href={`#${p}`}>{names[p] ?? p}</a></span>) : <a href={`#${a.page}`}>All parts</a>}</td></tr>; })}
    </tbody></table>
    <p className="small">Four questions per area give a direction, and no certificate. If a part feels too easy, go to its last step, the interview questions.</p>
    <div className="row"><button onClick={() => { clearPicks("lv."); pick("lv.round", round + 1); }}>Take it again with other questions</button></div>
  </div>;
}
/** Titles of the parts, filled by the course page, because that's where all parts are known. */
export const names: Record<string, string> = {};

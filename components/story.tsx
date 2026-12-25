"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Aloud, mixed, rich } from "@/components/blocks";
import { AllOpen, useOpen } from "@/components/open";
import { clearPicks, pick, useProgress } from "@/lib/progress";

/** One screen. The widgets named in `need` must be finished before the reader can go on. */
export type Screen = { h: string; need?: string[]; next?: string; body: ReactNode };
export type Cell = string | number;
const Id = createContext("");
/** Inside a story only its steps count, so its questions and exercises report to nobody. */
const ignore = () => {};

/** What the reader did in a widget is kept in the progress, under dbw.<story>.<widget>. */
export function useMine(k: string) {
  const key = `dbw.${useContext(Id)}.${k}`;
  const { picks } = useProgress();
  /** Only the first choice counts, and only for a widget that was still untouched. */
  const first = (right: boolean, name = key) => { if (picks[name] === undefined && picks[`${name}.try1`] === undefined) pick(`${name}.try1`, right ? 1 : 0); };
  return { value: picks[key], set: (n: number) => pick(key, n), first, ok: picks[`${key}.ok`] === 1, done: () => pick(`${key}.ok`, 1), clear: () => clearPicks(key) };
}

/** How often the first choice was right in one story: [right, all]. Choices from before this was counted are left out. */
export function firstTries(id: string, picks: Record<string, number>) {
  const all = Object.keys(picks).filter((k) => k.startsWith(`dbw.${id}.`) && k.endsWith(".try1"));
  return [all.filter((k) => picks[k] === 1).length, all.length] as const;
}

/** A part in small steps. The reader predicts or tries something before each explanation. It is complete when the last step was reached. */
export function Story({ id, screens }: { id: string; screens: Screen[] }) {
  const { picks } = useProgress();
  const n = Math.min(picks[`dbw.${id}.step`] ?? 0, screens.length - 1);
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => { if (moved.current) { title.current?.scrollIntoView({ block: "start" }); title.current?.focus({ preventScroll: true }); } }, [n]);
  const last = screens.length - 1;
  const move = (to: number) => { moved.current = true; pick(`dbw.${id}.step`, to); if (to === last) pick(`dbw.${id}.end`, 1); };
  useOpen(id, "step", n === last || picks[`dbw.${id}.end`] === 1 ? 0 : last - n);
  const [right, tries] = firstTries(id, picks);
  const s = screens[n]!;
  const ok = (s.need ?? []).every((k) => picks[`dbw.${id}.${k}.ok`] === 1);
  return <Id.Provider value={id}><AllOpen.Provider value={ignore}><div className="panel walk" data-walk={id}>
    <div className="steps" role="img" aria-label={`Screen ${n + 1} of ${screens.length}`}>{screens.map((x, i) => <i key={x.h} className={i <= n ? "on" : ""} />)}</div>
    <h2 ref={title} tabIndex={-1}>{s.h}</h2>
    <div key={n} className="screen">{s.body}</div>
    {n === last && tries > 0 && <p className="small" data-first>Right at the first try: {right} of {tries}</p>}
    <div className="row"><button disabled={n === 0} onClick={() => move(n - 1)}>Back</button>
      {n < last ? <button className="go" data-next disabled={!ok} onClick={() => move(n + 1)}>{s.next ?? "Go on"}</button> : <button data-again onClick={() => { moved.current = true; clearPicks(`dbw.${id}.`); }}>Start again</button>}
      {!ok && <span className="small">Try it first.</span>}</div>
  </div></AllOpen.Provider></Id.Provider>;
}

/** A small table. Cells in `hit` are marked. */
export function Rows({ name, head, rows, hit = () => false }: { name: string; head: string[]; rows: Cell[][]; hit?: (row: Cell[], column: number) => boolean }) {
  return <div className="gymtable"><p className="mono"><b>{name}</b></p><div className="grid" tabIndex={0} role="region" aria-label={name}><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={hit(r, j) ? "hit" : ""}>{c === "" ? " " : c}</td>)}</tr>)}</tbody></table></div></div>;
}

/** Take a guess. Each choice gets its own reaction. With `right`, the reader goes on when it is found.
 * The choices are mixed on screen, and what is stored is the place in `o`. With `inOrder` they stay as written: for a series of numbers. */
export function Guess({ k, o, right, big, inOrder }: { k: string; o: [string, ReactNode][]; right?: number; big?: boolean; inOrder?: boolean }) {
  const { value, set, first, done } = useMine(k);
  const story = useContext(Id);
  const order = inOrder ? o.map((_, i) => i) : mixed(`${story}.${k}`, o.length);
  return <div data-guess style={{ display: "grid", gap: 14 }}>
    <div className={`row ${big ? "sentence" : ""}`}>{order.map((i) => <button key={i} aria-pressed={value === i} onClick={() => { if (right !== undefined) first(right === i); set(i); if (right === undefined || right === i) done(); }}>{o[i]![0]}</button>)}</div>
    <div aria-live="polite">{value !== undefined && <div className="pop says" key={value}>{o[value]?.[1]}</div>}</div>
  </div>;
}

/** Something to do outside this widget first (run the query, think), then read what it means. */
export function Reveal({ k, label, children }: { k: string; label: string; children: ReactNode }) {
  const { ok, done } = useMine(k);
  return <div data-reveal aria-live="polite">{ok ? <div className="pop says">{children}</div> : <button onClick={done}>{label}</button>}</div>;
}

export type Item = { t: ReactNode; g?: string[]; a: number; why: string };
/** Where does each thing belong? The answer can be changed. `g` in an item replaces the common groups. */
export function Buckets({ k, groups = [], items }: { k: string; groups?: string[]; items: Item[] }) {
  const { picks } = useProgress();
  const { first, done } = useMine(k);
  const key = `dbw.${useContext(Id)}.${k}`;
  const mine = items.map((_, i) => picks[`${key}.${i}`]);
  const choose = (i: number, j: number) => { first(j === items[i]!.a, `${key}.${i}`); pick(`${key}.${i}`, j); if (mine.every((m, n) => n === i || m !== undefined)) done(); };
  return <div data-buckets>{items.map((it, i) => { const g = it.g ?? groups; return (
    <div className="q" key={i}><div>{it.t}</div><div className="row">{g.map((x, j) => <button key={x} aria-pressed={mine[i] === j} onClick={() => choose(i, j)}>{x}</button>)}</div>
      <div aria-live="polite">{mine[i] !== undefined && <><b className={mine[i] === it.a ? "fine" : ""}>{mine[i] === it.a ? "Correct." : `Better: "${g[it.a]}".`}</b> {rich(it.why)}</>}</div></div>); })}</div>;
}

/** Find the trouble by pressing on it. `bad` has the reason for each cell, under "row.column". */
export function Hunt({ k, name, head, rows, bad, fine }: { k: string; name: string; head?: string[]; rows: string[][]; bad: Record<string, string>; fine: string }) {
  const { picks } = useProgress();
  const { value, set, done } = useMine(k);
  const key = `dbw.${useContext(Id)}.${k}`;
  const wide = head?.length ?? 1, at = (i: number, j: number) => i * wide + j;
  const cells = Object.keys(bad), seen = cells.filter((c) => picks[`${key}.${c}`] === 1);
  const press = (i: number, j: number) => { const c = `${i}.${j}`; set(at(i, j)); if (bad[c]) { pick(`${key}.${c}`, 1); if (cells.every((x) => x === c || seen.includes(x))) done(); } };
  const now = value === undefined ? undefined : `${Math.floor(value / wide)}.${value % wide}`;
  const cell = (c: string, i: number, j: number) => <button className={seen.includes(`${i}.${j}`) ? "found" : ""} aria-label={c.trim() || "empty box"} aria-pressed={now === `${i}.${j}`} onClick={() => press(i, j)}>{c || " "}</button>;
  return <div data-hunt style={{ display: "grid", gap: 14 }}>
    {head ? <div className="gymtable hunt"><p className="mono"><b>{name}</b></p><div className="grid"><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{cell(c, i, j)}</td>)}</tr>)}</tbody></table></div></div>
      : <div className="hunt lines" role="group" aria-label={name}>{rows.map((r, i) => <div key={i}>{cell(r[0]!, i, 0)}</div>)}</div>}
    <p aria-live="polite"><b>{seen.length} of {cells.length} found.</b> {now && (bad[now] ?? fine)}</p>
  </div>;
}

export type Pair = { a: string; b: string; ab: string; ba: string; want: [boolean, boolean]; why: string };
const link = (x: boolean, y: boolean, p: Pair) => x && y ? <>Many on both sides, so it needs a <b>join table</b>.</> : !x && !y ? <>One-to-one: <b>one column</b> on either side, or the same table.</> : <>One-to-many: a <b>foreign key</b> on the side of {x ? p.b : p.a}.</>;
/** Ask in both directions. The two answers decide the design. */
export function Both({ k, pairs }: { k: string; pairs: Pair[] }) {
  const { picks } = useProgress();
  const { done } = useMine(k);
  const key = `dbw.${useContext(Id)}.${k}`;
  const got = pairs.map((_, i) => [0, 1].map((s) => { const v = picks[`${key}.${i}.${s}`]; return v === undefined ? undefined : v === 1; }));
  const answer = (i: number, side: number, v: boolean) => { pick(`${key}.${i}.${side}`, v ? 1 : 0); if (got.every((g, j) => g.every((x, s) => (j === i && s === side) || x !== undefined))) done(); };
  return <div data-both>{pairs.map((p, i) => { const [x, y] = got[i]!; const same = x === p.want[0] && y === p.want[1]; return (
    <div className="q" key={p.a + p.b} data-pair><h3>{p.a[0]!.toUpperCase() + p.a.slice(1)} and {p.b}</h3>
      {[p.ab, p.ba].map((q, side) => <div key={q} className="yesno"><span>{q}</span><div className="row">{[true, false].map((v) => <button key={String(v)} aria-label={`${q} ${v ? "Yes" : "No"}`} aria-pressed={got[i]![side] === v} onClick={() => answer(i, side, v)}>{v ? "Yes" : "No"}</button>)}</div></div>)}
      <div aria-live="polite">{x !== undefined && y !== undefined && <>{link(x, y, p)} {!same && "Usually it is different here. "}{p.why}</>}</div>
    </div>); })}</div>;
}

/** Say it in your own words, then compare. */
export function Explain({ ask, children }: { ask: ReactNode; children: ReactNode }) {
  const [text, write] = useState("");
  const [open, show] = useState(false);
  return <div data-explain style={{ display: "grid", gap: 12 }}>
    <label>{ask}<textarea rows={3} value={text} onChange={(e) => write(e.target.value)} /></label>
    <div className="row"><button disabled={text.trim().length < 15} onClick={() => show(true)}>Compare with mine</button></div>
    {open && <div className="pop says"><p>{children}</p></div>}
  </div>;
}
export const Keep = ({ children }: { children: ReactNode }) => <p className="keep">{children}</p>;

/** The last step of a part: a question, a strong answer, and what an interviewer asks next. */
export function Interview({ ask, answer, more, keep, children }: { ask: string; answer: ReactNode; more: [string, string][]; keep: string; children?: ReactNode }) {
  return <>
    <Explain ask={<><b>&quot;{ask}&quot;</b> Answer in three or four sentences, then compare.</>}><b>A strong answer:</b> {answer}</Explain>
    <h3>Likely follow-up questions</h3>
    <Aloud items={more} />
    <Keep>{keep}</Keep>
    {children}
  </>;
}

/** Tables as boxes. Between two boxes stands who has one and who has many. */
export function Drawing({ parts, label }: { parts: ([name: string, ...lines: string[]] | { a: string; b: string })[]; label: string }) {
  return <div className="map" role="img" aria-label={label}>{parts.map((p, i) => Array.isArray(p) ? <div className="box" key={i}><b>{p[0]}</b>{p.slice(1).map((l) => <span key={l}>{l}</span>)}</div>
    : <div className="link" key={i}><span>{p.a}</span><i /><span>{p.b}</span></div>)}</div>;
}

/** Look for one page in a sorted list, by halves. */
export function Halve({ k, pages, page }: { k: string; pages: number; page: number }) {
  const { done } = useMine(k);
  const [r, set] = useState({ from: 1, to: pages, opened: 0, said: "" });
  const mid = Math.floor((r.from + r.to) / 2), found = r.from === r.to;
  const go = (right: boolean) => {
    if (right !== page > mid) return set({ ...r, said: `Page ${mid} ends with customer ${mid}. You need ${page}, so it's in the other half.` });
    const next = right ? { from: mid + 1, to: r.to } : { from: r.from, to: mid };
    set({ ...next, opened: r.opened + 1, said: "" });
    if (next.from === next.to) done();
  };
  return <div data-halve style={{ display: "grid", gap: 14 }}>
    <div className="halve" aria-hidden="true"><i style={{ marginLeft: `${((r.from - 1) / pages) * 100}%`, width: `${((r.to - r.from + 1) / pages) * 100}%` }} /></div>
    {found ? <p><b className="fine">Page {page}, after reading {r.opened} of {pages} pages.</b> A scan from the start would have read {page}.</p>
      : <><p>You read the middle, page {mid}. It ends with <b>customer {mid}</b>. Where is customer {page}?</p><div className="row"><button onClick={() => go(false)}>Left half</button><button onClick={() => go(true)}>Right half</button></div></>}
    <p aria-live="polite" className="small">{r.said || `${r.to - r.from + 1} ${found ? "page" : "pages"} left, ${r.opened} read`}</p>
  </div>;
}

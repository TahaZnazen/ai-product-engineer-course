"use client";
import { useEffect, useRef, useState } from "react";
import type { EditorView } from "codemirror";
import { forget, runSql } from "@/lib/pg/client";
import type { Answer, Reply } from "@/lib/pg/engine";

/** `keep`: this example continues with the data that the one before left behind. */
export type Example = { name: string; sql: string; keep?: boolean };
const text = (v: unknown) => (v === null || v === undefined ? "NULL" : typeof v === "object" ? JSON.stringify(v) : String(v));

function Output({ a }: { a: Answer }) {
  const plan = a.fields[0] === "QUERY PLAN" && a.fields.length === 1;
  if (plan) {
    const lines = a.rows.map((r) => String(r["QUERY PLAN"]));
    const top = lines.slice(0, Math.max(1, lines.findIndex((l) => l.startsWith("Planning")))).find((l) => /Buffers: shared/.test(l)) ?? "";
    const pages = [...top.matchAll(/(?:hit|read)=(\d+)/g)].reduce((n, m) => n + +m[1]!, 0);
    const time = lines.find((l) => l.startsWith("Execution Time"))?.replace("Execution Time: ", "");
    return <>{top && <p><b className="pages">{pages.toLocaleString("en")} pages</b>{time && `, ${time}`}</p>}<pre>{lines.join("\n")}</pre></>;
  }
  if (a.fields.length === 0) return <p className="small mono">{a.sql.replace(/\s+/g, " ").slice(0, 60)}{a.sql.length > 60 && " ..."} <b className="fine">done</b>{a.changed > 0 && `, ${a.changed.toLocaleString("en")} ${a.changed === 1 ? "row" : "rows"}`}, {a.ms.toFixed(1)} ms</p>;
  return <div>
    <div className="grid" tabIndex={0} role="region" aria-label="Rows"><table><thead><tr>{a.fields.map((f) => <th key={f}>{f}</th>)}</tr></thead>
      <tbody>{a.rows.map((r, i) => <tr key={i}>{a.fields.map((f) => <td key={f} className={r[f] === null ? "null" : ""}>{text(r[f])}</td>)}</tr>)}</tbody></table></div>
    <p className="small">{a.count.toLocaleString("en")} {a.count === 1 ? "row" : "rows"}{a.count > a.rows.length && `, the first ${a.rows.length} are shown`}, {a.ms.toFixed(1)} ms</p>
  </div>;
}

/** A real Postgres in the page. An example runs on fresh data. What you write yourself continues with the data as it is. */
export function Sql({ id, examples, setup, height }: { id: string; examples: Example[]; setup?: string; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView>(null);
  const [state, set] = useState<Reply | "running" | null>(null);
  const [picked, pick] = useState(0);
  const go = async () => {
    set("running");
    const sql = editor.current!.state.doc.toString();
    const example = examples.find((e) => e.sql === sql);
    try { set(await runSql(id, sql, setup, !!example && !example.keep)); } catch (e) { set({ answers: [], error: (e as Error).message }); }
  };
  const latest = useRef(go);
  latest.current = go;
  const first = useRef(examples[0]!.sql);
  useEffect(() => {
    let gone = false;
    import("./editor").then(({ makeEditor }) => { if (!gone && box.current) editor.current = makeEditor(box.current, first.current, "SQL", () => {}, () => latest.current(), "sql"); });
    return () => { gone = true; editor.current?.destroy(); editor.current = null; };
  }, []);
  const write = (i: number) => { pick(i); set(null); editor.current?.dispatch({ changes: { from: 0, to: editor.current.state.doc.length, insert: examples[i]!.sql } }); };
  return (
    <div className="panel sql" data-sql={id}>
      {examples.length > 1 && <div className="row">{examples.map(({ name }, i) => <button key={name} aria-pressed={picked === i} onClick={() => write(i)}>{name}</button>)}</div>}
      <div ref={box} style={height ? { minHeight: height } : undefined} />
      <div className="row"><button className="go" onClick={go} disabled={state === "running"}>{state === "running" ? "Running" : "Run"}</button><button onClick={() => { forget(); set(null); }}>Fresh data</button></div>
      <div aria-live="polite" className="out" data-out>
        {state && state !== "running" && <>{state.answers.map((a, i) => <Output key={i} a={a} />)}{state.error && <p className="bad" style={{ whiteSpace: "pre-wrap" }}>{state.error}</p>}</>}
      </div>
      {!state && <p className="small">A real Postgres 19 runs in this page. The first run loads about 16 MB. You cannot break anything. The examples always start with fresh data. Your own changes stay until you press &quot;Fresh data&quot;.</p>}
    </div>
  );
}

export type Step = { who: "A" | "B" | "C"; sql: string; back: string; waits?: boolean };
/** Two people at the same database, one step at a time. The answers were recorded with real connections. */
export function Sessions({ id, scenes }: { id: string; scenes: { name: string; steps: Step[]; end: string }[] }) {
  const [scene, setScene] = useState(0);
  const [n, setN] = useState(1);
  const { steps, end } = scenes[scene]!;
  return (
    <div className="panel" data-play={id}>
      {scenes.length > 1 && <div className="row">{scenes.map((s, i) => <button key={s.name} aria-pressed={i === scene} onClick={() => { setScene(i); setN(1); }}>{s.name}</button>)}</div>}
      <ol className="sessions">{steps.slice(0, n).map((s, i) => <li key={i} className={`s${s.who} ${i === n - 1 ? "pop" : ""}`}><b>{s.who}</b><div><code>{s.sql}</code><span className={s.waits ? "bad" : /ERROR/.test(s.back) ? "bad" : ""}>{s.back}</span></div></li>)}</ol>
      {n === steps.length && <p aria-live="polite"><b>{end}</b></p>}
      <div className="row"><button className="go" disabled={n === steps.length} onClick={() => setN(n + 1)}>Next step</button><button disabled={n === 1} onClick={() => setN(1)}>Start again</button><span className="small">Step {n} of {steps.length}</span></div>
      <p className="small">Recorded with separate connections to PostgreSQL 16. The database in this page has only one connection, so it cannot show this live.</p>
    </div>
  );
}

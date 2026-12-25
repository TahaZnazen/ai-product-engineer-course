"use client";
import { useEffect, useRef, useState } from "react";
import type { EditorView } from "codemirror";
import { useOpen } from "@/components/open";
import { labs } from "@/content/labs/index.ts";
import { save, useProgress } from "@/lib/progress";
import { sqlLabs } from "@/content/db/labs.ts";
import { runSqlLab } from "@/lib/pg/client";
import { run } from "@/lib/run";
import type { Result } from "@/lib/runner/run-tests.ts";

type Shown = { title: string; start: string; solution: string; hints: string[] };
export const Lab = (p: { id: string; children: React.ReactNode }) => <LabView {...p} lab={labs[p.id]!} test={run} language="typescript" />;
/** The same exercise box, with a real database behind it. */
export const SqlLab = (p: { id: string; children: React.ReactNode }) => <LabView {...p} lab={sqlLabs[p.id]!} test={runSqlLab} language="sql" />;

function LabView({ id, children, lab, test, language }: { id: string; children: React.ReactNode; lab: Shown; test: (id: string, code: string) => Promise<Result>; language: "typescript" | "sql" }) {
  const box = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView>(null);
  const [state, set] = useState<Result | "running" | null>(null);
  const [hints, setHints] = useState(0);
  const [answer, showAnswer] = useState(false);
  const passed = useProgress().passed[id];
  useOpen(id, "exercise", passed ? 0 : 1);

  async function go() {
    set("running");
    const code = editor.current!.state.doc.toString();
    let r: Result;
    try { r = await test(id, code); } catch (e) { r = { logs: [], tests: [], crash: `The code runner did not load. Check your connection and try again. (${e})` }; }
    set(r);
    if (r.tests.length && r.tests.every((t) => !t.error)) save((p) => ({ passed: { ...p.passed, [id]: true } }));
  }
  const latest = useRef(go);
  latest.current = go;

  useEffect(() => {
    let gone = false;
    import("./editor").then(({ makeEditor }) => {
      if (gone || !box.current) return;
      let saved: string | undefined;
      save((p) => { saved = p.code[id]; return {}; });
      editor.current = makeEditor(box.current, saved ?? lab.start, lab.title, (text) => save((p) => ({ code: { ...p.code, [id]: text } })), () => latest.current(), language);
    });
    return () => { gone = true; editor.current?.destroy(); editor.current = null; };
  }, [id, lab, language]);

  const write = (text: string) => editor.current?.dispatch({ changes: { from: 0, to: editor.current.state.doc.length, insert: text } });
  const good = state && state !== "running" ? state.tests.filter((t) => !t.error).length : 0;
  return (
    <div className="panel lab" data-lab={id}>
      <h2>Write it: {lab.title}{passed && <span className="fine"> ✓</span>}</h2>
      {children}
      <div ref={box} />
      <div className="row">
        <button className="go" onClick={go} disabled={state === "running"}>{state === "running" ? "Running" : "Run the tests"}</button>
        {hints < lab.hints.length && <button onClick={() => setHints(hints + 1)}>{hints ? "Another hint" : "Give me a hint"}</button>}
        <button onClick={() => showAnswer(!answer)}>{answer ? "Hide the answer" : "Show the answer"}</button>
        <button onClick={() => { write(lab.start); set(null); }}>Start over</button>
      </div>
      {language === "sql" && <p className="small">Each run starts with fresh data. The first run loads a real Postgres into the page, about 16 MB.</p>}
      <p className="small">Ctrl or Cmd + Enter also runs. To leave the editor with the keyboard, press Escape, then Tab.</p>
      {hints > 0 && <ol>{lab.hints.slice(0, hints).map((h) => <li key={h}>{h}</li>)}</ol>}
      <div aria-live="polite" className="q" data-result>
        {state && state !== "running" && <>
          {state.crash && <p className="bad">{state.crash}</p>}
          {state.tests.length > 0 && <p className={good === state.tests.length ? "fine" : ""}>{good === state.tests.length ? "All tests pass. " : ""}{good} of {state.tests.length} tests pass</p>}
          <ul className="tests">{state.tests.map((t) => <li key={t.name}><b className={t.error ? "bad" : "fine"}>{t.error ? "✗" : "✓"}</b> {t.name}{t.error && <small>{t.error}</small>}</li>)}</ul>
          {state.logs.length > 0 && <pre>{state.logs.join("\n")}</pre>}
        </>}
      </div>
      {answer && <><p className="small">One good answer. Yours can differ if the tests pass.</p><pre>{lab.solution.trim()}</pre></>}
    </div>
  );
}

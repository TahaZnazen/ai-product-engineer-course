"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { sections } from "@/content/agents";
import { databases } from "@/content/db/course";
import { lesson1 } from "@/content/lesson1";
import { lesson2 } from "@/content/lesson2";
import { lesson3 } from "@/content/lesson3";
import { ThemeButton, useMode } from "@/components/theme";
import { save, useProgress } from "@/lib/progress";
import type { Part, Track } from "@/content/types";

const lessons = [lesson1, lesson2, lesson3];
const parts = lessons.flatMap((l) => l.parts.map((p) => ({ ...p, lesson: l })));
/** Tracks have no lesson number, and each has its own place for "continue". */
const tracks: Track[] = [
  { name: "Working with agents", short: "Agents", about: "How to use Claude, Claude Code and other agents well in daily work. Separate from the lessons: start here at any time.", last: "lastAgents", ids: "wa-", sections },
  databases,
];
const steps = tracks.flatMap((t) => { const all = t.sections.flatMap((s) => s.parts.map((p) => ({ ...p, section: s, track: t }))); return all.map((p, i) => ({ ...p, prev: all[i - 1], next: all[i + 1] })); });
const planned = ["Backend: APIs, sign-in, queues, caching, failures", "System design: scaling, trade-offs, practice cases", "Frontend: browser, rendering, state, performance"];
const later = ["5. Context, caching and cost", "6. Retrieval, and when to skip it", "7. Security and human approval", "8. Connecting to client systems", "9. Crash recovery and attack", "10. Going live with approval", "11. Choosing models", "12. Handover"];

const onHash = (f: () => void) => { addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); };
const useHash = () => useSyncExternalStore(onHash, () => location.hash.slice(1), () => "");

export function Course() {
  const hash = useHash();
  const progress = useProgress();
  const i = parts.findIndex((p) => p.id === hash);
  const step = steps.find((p) => p.id === hash);
  const part: Part | undefined = i >= 0 ? parts[i] : step;
  const top = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (part) save(() => (step ? { [step.track.last]: step.id } : { last: part.id }));
    document.querySelector(".parts [aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
    if (first.current) { first.current = false; return; }
    scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, [hash, part, step]);

  if (hash === "lesson-4") return <>
    <header><div className="bar"><a href="#">All lessons</a><span>Lesson 4: The agent loop</span><ThemeButton /></div></header>
    <LessonFour /></>;
  if (!part) return <Home />;

  const finish = () => save((p) => ({ done: { ...p.done, [part.id]: true } }));
  let bar: string, tabs: Part[], prev: Part | undefined, go: { href: string; text: string };
  if (step) {
    const { next } = step;
    [bar, tabs, prev] = [`${step.track.short}: ${step.section.title}`, step.section.parts, step.prev];
    go = !next ? { href: "#", text: "Finish, and see all parts" } : { href: `#${next.id}`, text: next.section === step.section ? `Next: ${next.nav}` : `Next: ${next.section.title}` };
  } else {
    const { lesson } = parts[i]!;
    const next = parts[i + 1];
    [bar, tabs, prev] = [`Lesson ${lesson.n}: ${lesson.title}`, lesson.parts, parts[i - 1]];
    go = { href: `#${next ? next.id : "lesson-4"}`, text: !next ? "Next: Lesson 4" : next.lesson === lesson ? `Next: ${next.nav}` : `Next: Lesson ${next.lesson.n}` };
  }
  return <>
    <header>
      <div className="bar"><a href="#">All lessons</a><span>{bar}</span><ThemeButton /></div>
      <nav className="parts" aria-label="Parts of this lesson">{tabs.map((p, n) => <a key={p.id} href={`#${p.id}`} aria-current={p.id === part.id ? "page" : undefined} className={progress.done[p.id] ? "did" : ""}>{n + 1}. {p.nav}</a>)}</nav>
    </header>
    <main key={part.id} id="part">
      <h1 ref={top} tabIndex={-1} style={{ outline: "none" }}>{part.title}</h1>
      {part.body}
      {part.keep && <p className="keep">{part.keep}</p>}
      <div className="turn">
        {prev && <a className="button" href={`#${prev.id}`}>Back: {prev.nav}</a>}
        <a className="button go" href={go.href} onClick={finish}>{go.text}</a>
      </div>
    </main>
  </>;
}

/** Lesson 4 is its own page, so it has to be told when the colours change. */
function LessonFour() {
  const mode = useMode();
  const frame = useRef<HTMLIFrameElement>(null);
  const tell = () => { if (mode) frame.current?.contentWindow?.postMessage({ mode }, "*"); };
  useEffect(tell, [mode]);
  return <iframe ref={frame} src="lesson-4.html" title="Lesson 4: The agent loop" onLoad={tell} />;
}

function Home() {
  const progress = useProgress();
  const { done, last, passed } = progress;
  const now = parts.find((p) => p.id === last) ?? parts[0]!;
  const started = last !== undefined;
  return <>
    <header><div className="bar"><span>AI product engineer course</span><ThemeButton /></div></header>
    <main>
      <div className="hero">
        <h1>Build AI that companies can trust</h1>
        <p className="lead">From &quot;how does a model work?&quot; to an assistant that a real company uses. You read a little, play with it, answer questions and write code that runs in the page.</p>
        <div className="row"><a className="button go" href={`#${now.id}`}>{started ? `Continue: lesson ${now.lesson.n}, ${now.nav}` : "Start lesson 1"}</a>{started && <span>{parts.filter((p) => done[p.id]).length} of {parts.length} parts done, {Object.keys(passed).filter((id) => !tracks.some((t) => id.startsWith(t.ids))).length} of 9 code exercises passed</span>}</div>
      </div>
      <ol className="lessons">
        {lessons.map((l) => { const n = l.parts.filter((p) => done[p.id]).length; return (
          <li key={l.n}><span className="n">{l.n}</span><div><h2 style={{ margin: 0 }}>{l.title}</h2><p>{l.about}</p><p className="small">{l.parts.length} parts, 3 code exercises, a quiz{n > 0 && `. ${n} done`}</p></div><a className="button" href={`#${l.parts[0]!.id}`} aria-label={`Open lesson ${l.n}: ${l.title}`}>Open</a></li>); })}
        <li><span className="n">4</span><div><h2 style={{ margin: 0 }}>The agent loop</h2><p>What a loop is, when you need one, and how to keep it safe.</p><p className="small">11 parts. It keeps its own progress</p></div><a className="button" href="#lesson-4" aria-label="Open lesson 4: The agent loop">Open</a></li>
      </ol>
      <details><summary>Lessons 5 to 12, not written yet</summary><ul style={{ listStyle: "none", padding: 0 }}>{later.map((t) => <li key={t}>{t}</li>)}</ul></details>
      {tracks.map((t) => { const now = steps.find((p) => p.id === progress[t.last]); return (
        <section key={t.name} className="track" aria-label={t.name}>
          <h2>{t.name}</h2>
          <p>{t.about}</p>
          {now && <div className="row"><a className="button go" href={`#${now.id}`}>Continue: {now.nav}</a></div>}
          <ul className="lessons">
            {t.sections.map((s) => { const n = s.parts.filter((p) => done[p.id]).length; return (
              <li key={s.title}><div><h3>{s.title}</h3><p>{s.about}</p><p className="small">{s.meta}{n > 0 && `. ${n} done`}</p></div><a className="button" href={`#${s.parts[0]!.id}`} aria-label={`Open: ${t.short}, ${s.title}`}>Open</a></li>); })}
          </ul>
        </section>); })}
      <details><summary>More fundamentals, not written yet</summary><ul style={{ listStyle: "none", padding: 0 }}>{planned.map((t) => <li key={t}>{t}</li>)}</ul></details>
      <p className="small">Your answers and code stay in this browser. Nothing is sent anywhere. Colours: <a href="https://stephango.com/flexoki">Flexoki</a> by Steph Ango.</p>
    </main>
  </>;
}

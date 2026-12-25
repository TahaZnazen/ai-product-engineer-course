"use client";
import { useEffect, useRef, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { sections } from "@/content/agents";
import { backend } from "@/content/backend/course";
import { databases } from "@/content/db/course";
import { frontend } from "@/content/front/course";
import { sqlLabs } from "@/content/db/labs";
import { labs } from "@/content/labs";
import { lesson1 } from "@/content/lesson1";
import { lesson2 } from "@/content/lesson2";
import { lesson3 } from "@/content/lesson3";
import { agentsDeep, evaluation } from "@/content/deep/lessons";
import { lesson5 } from "@/content/lesson5";
import { lesson6 } from "@/content/lesson6";
import { lesson7 } from "@/content/lesson7";
import { system } from "@/content/system/course";
import { AllOpen, missing, useAllOpen } from "@/components/open";
import { KeyPage, useKeys } from "@/components/key";
import { dueNow, LevelTest, names, Repeat } from "@/components/repeat";
import { ThemeButton, useMode } from "@/components/theme";
import { save, useProgress } from "@/lib/progress";
import type { Part, Track } from "@/content/types";

const lessons = [lesson1, lesson2, lesson3];
/** Lesson 4 is a separate page with its own progress: one entry here, and its 11 parts are counted from its own storage. */
const FOUR = "lesson-4", fourParts = 11;
const later = ["Lesson 8. Connecting to client systems", "Lesson 9. Crash recovery and attack", "Lesson 10. Going live with approval", "Lesson 11. Choosing models", "Lesson 12. Handover"];
const courses: Track[] = [
  {
    name: "AI lessons", short: "Lessons", page: "lessons", last: "last", later,
    about: "From \"how does a model work?\" to an assistant that a real company uses.",
    sections: [
      ...lessons.map((l) => ({ title: `Lesson ${l.n}: ${l.title}`, about: l.about, meta: `${l.parts.length} parts, 3 code exercises, a quiz`, parts: l.parts })),
      { title: "Lesson 4: The agent loop", about: "What a loop is, when you need one, and how to keep it safe.", meta: "11 parts, on its own page", parts: [{ id: FOUR, nav: "The agent loop", title: "The agent loop", body: null }] },
      ...[lesson5, lesson6, lesson7].map((l) => ({ title: `Lesson ${l.n}: ${l.title}`, about: l.about, meta: `${l.parts.length} parts, 3 code exercises, a quiz`, parts: l.parts })),
      { title: "Go deeper: evaluation", about: "Optional, after lesson 3. A real failure, a report to repair, and a hard interview.", meta: `${evaluation.length} parts, 1 code exercise`, parts: evaluation },
      { title: "Go deeper: retrieval and agents", about: "Optional, after lesson 7. A chatbot in front of a tribunal, an agent to repair, and a hard interview.", meta: `${agentsDeep.length} parts, 1 code exercise`, parts: agentsDeep },
    ],
  },
  { name: "Working with agents", short: "Agents", page: "agents", about: "How to use Claude, Claude Code and other agents well in daily work. Start here at any time.", last: "lastAgents", ids: "wa-", sections },
  databases,
  backend,
  frontend,
  system,
];
const steps = courses.flatMap((c) => { const all = c.sections.flatMap((s) => s.parts.map((p) => ({ ...p, section: s, course: c }))); return all.map((p, i) => ({ ...p, prev: all[i - 1], next: all[i + 1] })); });
for (const p of steps) names[p.id] = p.title;
const exercises = Object.keys({ ...labs, ...sqlLabs });
const owner = (exercise: string) => courses.find((c) => c.ids && exercise.startsWith(c.ids)) ?? courses[0]!;

const onHash = (f: () => void) => { addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); };
const useHash = () => useSyncExternalStore(onHash, () => location.hash.slice(1), () => "");

/** How many parts of lesson 4 are done. That page writes them itself. */
const onFour = (f: () => void) => { addEventListener("storage", f); return () => removeEventListener("storage", f); };
const readFour = () => { try { return Math.min(fourParts, Object.keys(JSON.parse(localStorage.getItem("lesson4") ?? "{}").did ?? {}).length); } catch { return 0; } };

/** Pages that belong to no course. */
const extras: Record<string, { title: string; lead?: string; body: ReactNode }> = {
  key: { title: "Your API key", body: <KeyPage /> },
  repeat: { title: "Repeat", lead: "You forget most of what you read once. A few questions, spread over days, keep it.", body: <Repeat /> },
  level: { title: "Where do you start?", lead: "Six areas with four questions each, about ten minutes. Say \"I don't know\" when you don't, then the result is useful. Skip an area that you don't need.", body: <LevelTest /> },
};

/** Counts for the front page and the course pages. */
function useCounts() {
  const progress = useProgress();
  const four = useSyncExternalStore(onFour, readFour, () => 0);
  const isDone = (id: string) => (id === FOUR ? four === fourParts : !!progress.done[id]);
  const count = (list: Part[]) => list.reduce((n, p) => p.id === FOUR ? { did: n.did + four, all: n.all + fourParts } : { did: n.did + (isDone(p.id) ? 1 : 0), all: n.all + 1 }, { did: 0, all: 0 });
  const of = (c: Track) => {
    const mine = steps.filter((p) => p.course === c), labIds = exercises.filter((id) => owner(id) === c);
    const place = mine.find((p) => p.id === progress[c.last]);
    // Where to go on: the last open part, or the next one that is not done.
    const now = place && !isDone(place.id) ? place : mine.slice(place ? mine.indexOf(place) : 0).find((p) => !isDone(p.id)) ?? mine.find((p) => !isDone(p.id));
    return { ...count(mine), labs: labIds.length, passed: labIds.filter((id) => progress.passed[id]).length, started: !!place || mine.some((p) => isDone(p.id)), place, now, first: mine[0]! };
  };
  return { progress, isDone, count, of };
}

function Meter({ did, all, label }: { did: number; all: number; label: string }) {
  return <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={all} aria-valuenow={did} aria-valuetext={`${did} of ${all} parts`}><i style={{ width: `${(did / all) * 100}%` }} /></div>;
}

export function Course() {
  const hash = useHash();
  const progress = useProgress();
  const step = steps.find((p) => p.id === hash);
  const course = courses.find((c) => c.page === hash);
  const top = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (step) save(() => ({ [step.course.last]: step.id, recent: step.id }));
    document.querySelector(".parts [aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
    if (first.current) { first.current = false; return; }
    scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, [hash, step]);

  const extra = extras[hash];
  if (extra) return <>
    <header><div className="bar"><a href="#">Home</a><span>{extra.title}</span><ThemeButton /></div></header>
    <main><h1 ref={top} tabIndex={-1}>{extra.title}</h1>{extra.lead && <p className="lead">{extra.lead}</p>}{extra.body}</main>
  </>;
  if (course) return <CoursePage course={course} top={top} />;
  if (!step) return <Home top={top} />;
  const { section, course: c, prev, next } = step;
  const bar = <div className="bar"><a href="#">Home</a><a href={`#${c.page}`}>{c.short}</a><span>{section.title}</span><ThemeButton /></div>;
  if (step.id === FOUR) return <><header>{bar}</header><LessonFour /></>;

  const go = !next ? { href: `#${c.page}`, text: "Finish, and see all parts" } : { href: `#${next.id}`, text: `Next: ${next.section === section ? next.nav : next.section.title}` };
  return <>
    <header>
      {bar}
      <nav className="parts" aria-label="Parts of this section">{section.parts.map((p, n) => <a key={p.id} href={`#${p.id}`} aria-current={p.id === step.id ? "page" : undefined} className={progress.done[p.id] ? "did" : ""}>{n + 1}. {p.nav}</a>)}</nav>
    </header>
    <PartPage key={step.id} part={step} top={top} prev={prev} go={go} />
  </>;
}

/** One part. The link at the end always works, but it marks the part as done only when nothing in it is open. */
function PartPage({ part, top, prev, go }: Top & { part: Part; prev?: Part; go: { href: string; text: string } }) {
  const { open, report } = useAllOpen();
  const left = missing(open), done = useProgress().done[part.id];
  const finish = () => { if (!left) save((p) => ({ done: { ...p.done, [part.id]: true } })); };
  return <main id="part">
    <h1 ref={top} tabIndex={-1}>{part.title}</h1>
    <AllOpen.Provider value={report}>{part.body}</AllOpen.Provider>
    {part.keep && <p className="keep">{part.keep}</p>}
    <div className="turn">
      {prev && <a className="button" href={`#${prev.id}`}>Back: {prev.nav}</a>}
      <a className="button go" href={go.href} onClick={finish}>{go.text}</a>
      {left && !done && <p className="small" data-left>Not done yet: {left}. You can go on anyway.</p>}
    </div>
  </main>;
}

/** Lesson 4 is its own page, so it has to be told when the colours change. */
function LessonFour() {
  const mode = useMode();
  const frame = useRef<HTMLIFrameElement>(null);
  const tell = () => { if (mode) frame.current?.contentWindow?.postMessage({ mode }, "*"); };
  useEffect(tell, [mode]);
  return <iframe ref={frame} src="lesson-4.html" title="Lesson 4: The agent loop" onLoad={tell} />;
}

type Top = { top: RefObject<HTMLHeadingElement | null> };

/** The front page: your progress first, then one row for each course. */
function Home({ top }: Top) {
  const { progress, of } = useCounts();
  const list = courses.map((c) => ({ c, ...of(c) }));
  const did = list.reduce((n, x) => n + x.did, 0), all = list.reduce((n, x) => n + x.all, 0);
  const recent = steps.find((p) => p.id === progress.recent)?.course;
  // The course you opened last. When it is finished: another one you started, then any that is left.
  const go = list.find((x) => x.c === recent && x.now) ?? list.find((x) => x.started && x.now) ?? list.find((x) => x.now);
  const started = list.some((x) => x.started) || did > 0;
  const due = dueNow(progress).length;
  const connected = Object.keys(useKeys()).length > 0;
  return <>
    <header><div className="bar"><span>AI product engineer course</span><ThemeButton /></div></header>
    <main>
      <section className="hero">
        <h1 ref={top} tabIndex={-1}>{started ? "Your progress" : "Build AI that companies can trust"}</h1>
        {!started && <p className="lead">You read a little, play with it, answer questions and write code that runs in the page. Take the courses in any order.</p>}
        <div className="total"><p><b className="big">{did}</b> of {all} parts done</p><Meter did={did} all={all} label="All courses" /></div>
        {go?.now ? <div className="row"><a className="button go" href={`#${go.now.id}`}>{started ? `${go.started ? "Continue" : "Start"}: ${go.now.nav}` : "Start with lesson 1"}</a>{started && <span>{go.c.name}, {go.now.section.title}</span>}</div> : <p>You finished every course.</p>}
        <div className="row"><a className="button" href="#level">{started ? "Test your level" : "Find out where to start"}</a>{due > 0 && <a className="button" href="#repeat">Repeat {due} {due === 1 ? "question" : "questions"}</a>}</div>
      </section>
      <h2>Courses</h2>
      <ul className="courses">
        {list.map(({ c, did, all, labs, passed, started, now, first }) => (
          <li key={c.page}>
            <div><h3><a href={`#${c.page}`}>{c.name}</a></h3><p>{c.about}</p></div>
            <div><Meter did={did} all={all} label={c.name} /><p className="small">{did} of {all} parts, {passed} of {labs} exercises</p></div>
            <div className="row"><a className="button" href={`#${(now ?? first).id}`} aria-label={`${now ? (started ? "Continue" : "Start") : "Read again"}: ${c.name}`}>{now ? (started ? "Continue" : "Start") : "Read again"}</a><a className="button" href={`#${c.page}`} aria-label={`All parts: ${c.name}`}>All parts</a></div>
          </li>))}
      </ul>
      <h2>Real models</h2>
      <p>With your own key for Claude or Gemini, you can ask a real model from this page. You don't need one for the course.</p>
      <div className="row"><a className="button" href="#key">{connected ? "Change your key" : "Add a key"}</a>{connected && <span className="fine">Connected</span>}</div>
      <p className="small">A part counts as done when you press the button at its end, after the last step, or after every question is answered and every exercise passes. Your progress stays in this browser. Nothing is sent anywhere, unless you add a key and ask a model. Colours: <a href="https://stephango.com/flexoki">Flexoki</a> by Steph Ango.</p>
    </main>
  </>;
}

/** One course: every part, with what is done and where you are. */
function CoursePage({ course, top }: Top & { course: Track }) {
  const { isDone, count, of } = useCounts();
  const { did, all, labs, passed, started, place, now } = of(course);
  return <>
    <header><div className="bar"><a href="#">Home</a><span>{course.name}</span><ThemeButton /></div></header>
    <main>
      <h1 ref={top} tabIndex={-1}>{course.name}</h1>
      <p className="lead">{course.about}</p>
      <div className="total"><p>{did} of {all} parts done, {passed} of {labs} exercises passed</p><Meter did={did} all={all} label={course.name} /></div>
      {now ? <div className="row"><a className="button go" href={`#${now.id}`}>{started ? "Continue" : "Start"}: {now.nav}</a></div> : <p className="fine">You finished this course.</p>}
      {course.sections.map((s) => { const n = count(s.parts); return (
        <section key={s.title} className="section">
          <div><h2>{s.title}</h2><p>{s.about}</p><p className="small">{s.meta}. {n.did === n.all ? "All done" : `${n.did} of ${n.all} done`}</p></div>
          <ol>{s.parts.map((p, i) => <li key={p.id}><a href={`#${p.id}`} aria-current={p.id === place?.id ? "step" : undefined}><span>{s.parts.length > 1 && `${i + 1}. `}{p.nav}</span>{isDone(p.id) ? <b className="fine">Done</b> : p.id === place?.id && <b>You are here</b>}</a></li>)}</ol>
        </section>); })}
      {course.later && <details><summary>Not written yet</summary><ul className="plain">{course.later.map((t) => <li key={t}>{t}</li>)}</ul></details>}
    </main>
  </>;
}

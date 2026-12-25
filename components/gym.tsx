"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Play } from "@/content/db/bits";
import { clearPicks, pick, useProgress } from "@/lib/progress";

type Cell = string | number;
/** A small table of the gym. Cells in `hit` are marked. */
function Rows({ name, head, rows, hit = () => false }: { name: string; head: string[]; rows: Cell[][]; hit?: (row: Cell[], column: number) => boolean }) {
  return <div className="gymtable"><p className="mono"><b>{name}</b></p><div className="grid" tabIndex={0} role="region" aria-label={name}><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={hit(r, j) ? "hit" : ""}>{c === "" ? " " : c}</td>)}</tr>)}</tbody></table></div></div>;
}
const people = ["Sara", "Omar", "Mia"], classes = ["Yoga", "Boxing"], when = ["Mon 18:00", "Tue 19:00"];

type Way = { name: string; table: [string, string[], Cell[][]]; then: ReactNode };
/** What goes wrong, for both places where a beginner writes the booking. */
const tries: { first: [string, string[], Cell[][]]; event: ReactNode; ways: Way[] }[] = [
  {
    first: ["members", ["id", "name", "class"], [[1, "Sara", "Yoga"], [2, "Omar", "Yoga"], [3, "Mia", ""]]],
    event: <>The next morning, Sara calls again. She loved it. She wants <b>Boxing</b> too.</>,
    ways: [
      { name: "Write Boxing in place of Yoga", table: ["members", ["id", "name", "class"], [[1, "Sara", "Boxing"], [2, "Omar", "Yoga"], [3, "Mia", ""]]],
        then: <><p>Monday, 18:00. Sara stands at the door with her mat. <b>Her name is not on the list.</b></p><p>The yoga booking is gone. Nobody can even see that it was there.</p></> },
      { name: "Write both into the box", table: ["members", ["id", "name", "class"], [[1, "Sara", "Yoga, Boxing"], [2, "Omar", "Yoga"], [3, "Mia", ""]]],
        then: <><p>Lina asks: &quot;How many people come to Yoga?&quot; You look for every box that says <b>Yoga</b>. The answer is <b>1</b>. But two people come.</p><p>Sara&apos;s box does not say &quot;Yoga&quot;. It says &quot;Yoga, Boxing&quot;. So you search for boxes that <i>contain</i> Yoga. Good, until Lina starts a new class: &quot;Yoga for kids&quot;.</p></> },
      { name: "Add a second column", table: ["members", ["id", "name", "class", "class_2"], [[1, "Sara", "Yoga", "Boxing"], [2, "Omar", "Yoga", ""], [3, "Mia", "", ""]]],
        then: <><p>It works! Then Mia comes, and wants <b>four</b> classes. So you add class_3 and class_4.</p><p>Now count the people in Yoga. You have to look into four columns, for each person. And next week, somebody wants a fifth.</p></> },
    ],
  },
  {
    first: ["classes", ["id", "name", "time", "member"], [[10, "Yoga", "Mon 18:00", "Sara"], [11, "Boxing", "Tue 19:00", "Sara"]]],
    event: <>Sara has booked both classes, and this looks fine. The next morning, <b>Omar</b> calls. He wants Yoga too.</>,
    ways: [
      { name: "Write Omar in place of Sara", table: ["classes", ["id", "name", "time", "member"], [[10, "Yoga", "Mon 18:00", "Omar"], [11, "Boxing", "Tue 19:00", "Sara"]]],
        then: <><p>Monday, 18:00. Sara stands at the door with her mat. <b>Her name is not on the list.</b></p><p>Her booking is gone. Nobody can even see that it was there.</p></> },
      { name: "Write both into the box", table: ["classes", ["id", "name", "time", "member"], [[10, "Yoga", "Mon 18:00", "Sara, Omar"], [11, "Boxing", "Tue 19:00", "Sara"]]],
        then: <><p>Sara asks: &quot;Which classes do I have?&quot; You look for every box that says <b>Sara</b>. The answer is only Boxing. But she has two.</p><p>The Yoga box does not say &quot;Sara&quot;. It says &quot;Sara, Omar&quot;. So you search for boxes that <i>contain</i> Sara. Good, until a new member comes: &quot;Sarah&quot;.</p></> },
      { name: "Add a second column", table: ["classes", ["id", "name", "time", "member", "member_2"], [[10, "Yoga", "Mon 18:00", "Sara", "Omar"], [11, "Boxing", "Tue 19:00", "Sara", ""]]],
        then: <><p>It works! But the room has 20 mats. So you add member_3, member_4, and so on, up to <b>member_20</b>.</p><p>Now find the classes of Sara. You have to look into 20 columns. And next month, Lina rents a larger room.</p></> },
    ],
  },
];

const words: { word: string; says: ReactNode }[] = [
  { word: "Sara", says: <>Sara has a home: her row in <code>members</code>. Try the next word.</> },
  { word: "books", says: <><b>There it is.</b> The booking has no home. You always tried to hide it inside Sara, or inside Yoga. But it is a thing of its own. It happens on a day, it can be cancelled, it can be paid.</> },
  { word: "Yoga", says: <>Yoga has a home: its row in <code>classes</code>. Try another word.</> },
];

const todo = [[0, 0], [0, 1], [1, 0]];
/** Three bookings to write, one row for each. */
function Fill({ ready }: { ready: () => void }) {
  const [rows, set] = useState<number[][]>([]);
  const [who, setWho] = useState<number>();
  const [said, say] = useState("");
  const next = todo[rows.length];
  const add = (c: number) => {
    if (who === undefined || !next) return;
    if (who !== next[0] || c !== next[1]) say(`That would be "${people[who]} books ${classes[c]}". Look at the sentence again.`);
    else { const all = [...rows, [who, c]]; set(all); say(all.length === 2 ? "Sara is here twice, and nothing had to move. That is the trick." : ""); if (all.length === todo.length) ready(); }
    setWho(undefined);
  };
  return <>
    <div className="cols"><Rows name="members" head={["id", "name"]} rows={people.map((p, i) => [i + 1, p])} hit={(r) => who !== undefined && r[0] === who + 1} />
      <Rows name="bookings" head={["member_id", "class_id"]} rows={rows.length ? rows.map(([a, b]) => [a! + 1, b! + 10]) : [["", ""]]} />
      <Rows name="classes" head={["id", "name"]} rows={classes.map((c, i) => [i + 10, c])} /></div>
    {next ? <div data-fill><p className="lead"><b>{people[next[0]!]} books {classes[next[1]!]}.</b></p>
      <p>Who? Then which class?</p>
      <div className="row">{people.map((p, i) => <button key={p} aria-pressed={who === i} onClick={() => { setWho(i); say(""); }}>{p}, number {i + 1}</button>)}</div>
      <div className="row" style={{ marginTop: 10 }}>{classes.map((c, i) => <button key={c} disabled={who === undefined} onClick={() => add(i)}>{c}, number {i + 10}</button>)}</div></div>
      : <p><b className="fine">Three bookings, three rows.</b> You write numbers and not names, because one day there will be two members called Sara.</p>}
    <p aria-live="polite">{said}</p>
  </>;
}

const full: Cell[][] = [[1, 10], [1, 11], [2, 10]];
const asks: { q: string; a: ReactNode; hit?: (r: Cell[]) => boolean; rows?: Cell[][] }[] = [
  { q: "How many people come to Yoga?", a: <>Count the rows with class 10. <b>Two.</b> No searching inside boxes.</>, hit: (r) => r[1] === 10 },
  { q: "Which classes does Sara have?", a: <>The rows with member 1. <b>Two again.</b> The same table answers from both sides.</>, hit: (r) => r[0] === 1 },
  { q: "Sara cancels Boxing", a: <>One row goes. Sara stays, Boxing stays, her Yoga stays.</>, rows: [[1, 10], [2, 10]] },
];
function Answers({ ready }: { ready: () => void }) {
  const [seen, set] = useState<number[]>([]);
  const now = asks[seen.at(-1) ?? -1];
  const go = (i: number) => { const all = [...seen.filter((x) => x !== i), i]; set(all); if (all.length === asks.length) ready(); };
  return <>
    <div className="row">{asks.map((a, i) => <button key={a.q} aria-pressed={now === a} onClick={() => go(i)}>{a.q}{seen.includes(i) && now !== a && " ✓"}</button>)}</div>
    <Rows name="bookings" head={["member_id", "class_id"]} rows={now?.rows ?? full} hit={(r) => !!now?.hit?.(r)} />
    <p aria-live="polite">{now?.a ?? "Try all three. They are the questions that hurt before."}</p>
  </>;
}

const homes = [
  { name: "In members", says: <>Then Sara has <b>one</b> date. But she has two bookings, on two days. You are back at the box that is too small.</> },
  { name: "In classes", says: <>Then Yoga has <b>one</b> date. But Sara and Omar booked on different days.</> },
  { name: "In bookings", says: <><b>Yes.</b> The date is a fact about the booking, not about Sara and not about Yoga. The same is true for &quot;paid&quot; and &quot;came late&quot;. When a thing gets its home, its facts know where to live.</> },
];

const Box = ({ name, lines }: { name: string; lines: string[] }) => <div className="box"><b>{name}</b>{lines.map((l) => <span key={l}>{l}</span>)}</div>;
const Link = ({ a, b }: { a: string; b: string }) => <div className="link" aria-hidden="true"><span>{a}</span><i /><span>{b}</span></div>;

const pairs = [
  { a: "playlist", b: "song", ab: "Can one playlist have many songs?", ba: "Can one song be in many playlists?", want: [true, true], why: "Your running music and your sleeping music can share a song. Nobody copies the song." },
  { a: "class", b: "room", ab: "Can one class be in many rooms at once?", ba: "Can one room have many classes during the week?", want: [false, true], why: "Yoga is in one room. So the room fits into one box of the class. If Lina one day says \"boxing uses two rooms\", the answer changes, and so does the design." },
  { a: "member", b: "locker", ab: "Can one member have many lockers?", ba: "Can one locker belong to many members?", want: [false, false], why: "One key, one person. A box on one side is enough. And a rule: no two members with the same locker." },
  { a: "team", b: "document", ab: "Can one team read many documents?", ba: "Can one document be read by many teams?", want: [true, true], why: "You will meet this one in every AI assistant for companies: who may read what." },
];
const result = (x: boolean, y: boolean, p: (typeof pairs)[number]) => x && y ? <>Many on both sides. The link needs <b>its own table</b>.</> : !x && !y ? <>One on both sides. <b>One column</b> is enough, on either side.</> : <>Many on one side only. <b>One column</b> is enough: the {x ? p.b : p.a} remembers its {x ? p.a : p.b}.</>;
/** The habit: ask in both directions. The answers decide the design. */
function Both({ ready }: { ready: () => void }) {
  const [got, set] = useState<(boolean | undefined)[][]>(pairs.map(() => [undefined, undefined]));
  const answer = (i: number, side: number, v: boolean) => { const all = got.map((g, j) => (j === i ? g.map((x, k) => (k === side ? v : x)) : g)); set(all); if (all.flat().every((x) => x !== undefined)) ready(); };
  return <div>{pairs.map((p, i) => { const [x, y] = got[i]!; const done = x !== undefined && y !== undefined; const same = x === p.want[0] && y === p.want[1]; return (
    <div className="q" key={p.a} data-pair><h3>A {p.a} and a {p.b}</h3>
      {[p.ab, p.ba].map((q, side) => <div key={q} className="yesno"><span>{q}</span><div className="row">{[true, false].map((v) => <button key={String(v)} aria-label={`${q} ${v ? "Yes" : "No"}`} aria-pressed={got[i]![side] === v} onClick={() => answer(i, side, v)}>{v ? "Yes" : "No"}</button>)}</div></div>)}
      <p aria-live="polite" style={{ fontWeight: 400 }}>{done && <>{same ? "" : "Then the design would be this: "}{result(x, y, p)} {same ? p.why : <>But usually it is different: {p.why}</>}</>}</p>
    </div>); })}</div>;
}

function Explain() {
  const [text, write] = useState("");
  const [open, show] = useState(false);
  return <>
    <label>Lina asks: &quot;Why can I not write <i>Yoga, Boxing</i> into the box? It is only a small gym.&quot; Answer her in one or two sentences.
      <textarea id="explain" rows={3} value={text} onChange={(e) => write(e.target.value)} /></label>
    <div className="row"><button disabled={text.trim().length < 15} onClick={() => show(true)}>Compare with my answer</button></div>
    {open && <p className="pop"><b>One way to say it:</b> &quot;You can write it, but then nobody can count it. Each booking is its own thing, so each one gets its own row. Then you can count, cancel and pay for each one.&quot; Did you say that <b>a booking is a thing</b>? Then you have it.</p>}
  </>;
}

/** The sample of the new way to teach: one story, one idea on each screen, a guess before every explanation, and the name at the end. */
export function Gym() {
  const { picks } = useProgress();
  const n = picks["dbw.gym.step"] ?? 0, place = picks["dbw.gym.place"], way = picks["dbw.gym.way"];
  const [word, setWord] = useState<number>();
  const [home, setHome] = useState<number>();
  const [ready, setReady] = useState<number[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => { if (moved.current) { title.current?.scrollIntoView({ block: "start" }); title.current?.focus({ preventScroll: true }); } }, [n]);
  const move = (to: number) => { moved.current = true; pick("dbw.gym.step", to); };
  const t = tries[place === 1 ? 1 : 0]!;
  const w = way === undefined ? undefined : t.ways[way];
  const done = (i: number) => () => setReady((r) => [...r, i]);
  const screens: { h: string; ok: boolean; body: ReactNode; next?: string }[] = [
    { h: "Sara books Yoga", ok: place !== undefined, next: "The next morning", body: <>
      <p>Your friend Lina opens a small gym. Until now, she wrote everything into a notebook. She asks you for a database. You start with what is easy: a table for the people, and a table for the classes.</p>
      <div className="cols"><Rows name="members" head={["id", "name"]} rows={people.map((p, i) => [i + 1, p])} /><Rows name="classes" head={["id", "name", "time"]} rows={classes.map((c, i) => [i + 10, c, when[i]!])} /></div>
      <p>Then the phone rings. <b>Sara books Yoga.</b> Where do you write this down? Do not think long. Take what feels right.</p>
      <div className="row">{["Next to Sara", "Next to Yoga", "I do not know"].map((x, i) => <button key={x} aria-pressed={place === i} onClick={() => { pick("dbw.gym.place", i); clearPicks("dbw.gym.way"); }}>{x}</button>)}</div>
      {place !== undefined && <div className="pop" style={{ display: "grid", gap: 12 }} aria-live="polite">{place === 2 && <p>Fine. An honest answer. Then we do what most people do first, and write it next to Sara.</p>}
        <Rows name={place === 1 ? "classes" : "members"} head={place === 1 ? ["id", "name", "time", "member"] : ["id", "name", "class"]} rows={place === 1 ? [[10, "Yoga", "Mon 18:00", "Sara"], [11, "Boxing", "Tue 19:00", ""]] : [[1, "Sara", "Yoga"], [2, "Omar", ""], [3, "Mia", ""]]} hit={(_, j) => j === (place === 1 ? 3 : 2)} />
        <p>One new column, and it works. You go home early.</p></div>}
    </> },
    { h: "The box is full", ok: way !== undefined, next: "So what is wrong here?", body: <>
      <p>{t.event}</p>
      <Rows name={(w ?? { table: t.first }).table[0]} head={(w ?? { table: t.first }).table[1]} rows={(w ?? { table: t.first }).table[2]} />
      <p>There is only one box. What do you do?</p>
      <div className="row">{t.ways.map((x, i) => <button key={x.name} aria-pressed={way === i} onClick={() => pick("dbw.gym.way", i)}>{x.name}</button>)}</div>
      {w && <div className="story pop" key={way} aria-live="polite">{w.then}</div>}
      {w && <p>Try the other two as well. Do you find one that does not hurt?</p>}
    </> },
    { h: "Read the sentence again, slowly", ok: word === 1, next: "Give it a home", body: <>
      <p>All three ideas hurt. When that happens, the mistake is usually older than the idea. So go back to the start, to the sentence itself.</p>
      <p>Each important word should have a home in your tables. <b>Which word has none?</b> Press on it.</p>
      <div className="row sentence">{words.map((x, i) => <button key={x.word} aria-pressed={word === i} onClick={() => setWord(i)}>{x.word}</button>)}</div>
      <p aria-live="polite">{word !== undefined && words[word]!.says}</p>
    </> },
    { h: "One booking, one row", ok: ready.includes(3), next: "Does it hold?", body: <>
      <p>So the booking gets a table. A row in it says only this: <b>this person, that class.</b> Write the three bookings yourself.</p>
      <Fill ready={done(3)} />
    </> },
    { h: "Ask the hard questions again", ok: ready.includes(4), next: "One more thing", body: <Answers ready={done(4)} /> },
    { h: "Lina wants to know when", ok: home === 2, next: "Now the name", body: <>
      <p>&quot;Can you also write down <b>on which day</b> somebody booked?&quot; A new column. In which table?</p>
      <div className="row">{homes.map((x, i) => <button key={x.name} aria-pressed={home === i} onClick={() => setHome(i)}>{x.name}</button>)}</div>
      <p aria-live="polite">{home !== undefined && homes[home]!.says}</p>
    </> },
    { h: "What you have just found", ok: true, next: "Use it somewhere else", body: <>
      <p>One member can have many bookings. One class can have many bookings. Draw it, and it looks like this:</p>
      <div className="map" role="img" aria-label="members, one to many, bookings, many to one, classes"><Box name="members" lines={["id", "name"]} /><Link a="one" b="many" /><Box name="bookings" lines={["member_id", "class_id", "booked_on"]} /><Link a="many" b="one" /><Box name="classes" lines={["id", "name", "time"]} /></div>
      <p>Look through the middle: one member has many classes, and one class has many members. This is called a <b>many-to-many relationship</b>. The table in the middle is a <b>link table</b>. The columns member_id and class_id, which point to other tables, are <b>foreign keys</b>.</p>
      <p>Now you know the names. You had the idea before them, and that is the part that stays.</p>
    </> },
    { h: "The question that finds it for you", ok: ready.includes(7), next: "Let the real database try", body: <>
      <p>Next time, you do not have to wait until it hurts. Take two things, and ask <b>in both directions</b>: can one have many of the other?</p>
      <Both ready={done(7)} />
    </> },
    { h: "Now in a real database", ok: true, next: "One last thing", body: <>
      <p>Here is the gym in a real Postgres. Look at the last line of <code>bookings</code>. It says: the same pair, only once. Can you guess why Lina needs this? Then press the second example.</p>
      <Play id="gym" />
    </> },
    { h: "Say it to Lina", ok: true, body: <>
      <p>If you can explain it to somebody who does not write code, it is yours.</p>
      <Explain />
      <p><b>What you did today, and can do with every system:</b></p>
      <ol><li>You said it in one short sentence: Sara books Yoga.</li><li>You looked for the word without a home.</li><li>You asked in both directions: can one have many?</li><li>You wrote a few rows by hand, before any code.</li></ol>
      <p className="keep">If both sides can have many, the link needs its own table.</p>
      <p>One question for the way home: Sara leaves the gym, and you delete her row. <b>What happens to her bookings?</b></p>
    </> },
  ];
  const s = screens[Math.min(n, screens.length - 1)]!;
  // Whoever has been further may walk back and forth.
  const far = Math.max(n, picks["dbw.gym.far"] ?? 0);
  const forward = () => { if (n + 1 > far) pick("dbw.gym.far", n + 1); move(n + 1); };
  return <div className="panel walk" data-walk="gym">
    <div className="steps" role="img" aria-label={`Step ${n + 1} of ${screens.length}`}>{screens.map((x, i) => <i key={x.h} className={i <= n ? "on" : ""} />)}</div>
    <h2 ref={title} tabIndex={-1}>{s.h}</h2>
    <div key={n} className="screen">{s.body}</div>
    <div className="row"><button disabled={n === 0} onClick={() => move(n - 1)}>Back</button>
      {s.next ? <button className="go" disabled={!s.ok && n >= far} onClick={forward}>{s.next}</button> : <button onClick={() => { clearPicks("dbw.gym."); setWord(undefined); setHome(undefined); setReady([]); moved.current = true; }}>Start the story again</button>}
      {!s.ok && n >= far && <span className="small">First try it yourself.</span>}</div>
  </div>;
}

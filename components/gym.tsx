"use client";
import { useState, type ReactNode } from "react";
import { Both, Explain, Guess, Drawing, Keep, Rows, Story, useMine, type Cell } from "@/components/story";
import { Play } from "@/content/db/bits";
import { useProgress } from "@/lib/progress";

const people = ["Sara", "Omar", "Mia"], classes = ["Yoga", "Boxing"], when = ["Mon 18:00", "Tue 19:00"];

type Way = { name: string; table: [string, string[], Cell[][]]; then: ReactNode };
/** What goes wrong, for both places where a beginner writes the booking. */
const tries: { first: [string, string[], Cell[][]]; event: ReactNode; ways: Way[] }[] = [
  {
    first: ["members", ["id", "name", "class"], [[1, "Sara", "Yoga"], [2, "Omar", "Yoga"], [3, "Mia", ""]]],
    event: <>Next morning, Sara is on the phone again. She loved it, and now she wants <b>Boxing</b> as well.</>,
    ways: [
      { name: "Replace Yoga with Boxing", table: ["members", ["id", "name", "class"], [[1, "Sara", "Boxing"], [2, "Omar", "Yoga"], [3, "Mia", ""]]],
        then: <p>On Monday at six, Sara is at the door with her mat, and she isn&apos;t on the list. You overwrote her yoga booking, and there&apos;s no trace that it ever existed. Good luck explaining that to her.</p> },
      { name: "Squeeze both into the box", table: ["members", ["id", "name", "class"], [[1, "Sara", "Yoga, Boxing"], [2, "Omar", "Yoga"], [3, "Mia", ""]]],
        then: <><p>Lina wants to know how many people come to Yoga. You look for boxes that say &quot;Yoga&quot; and find one, Omar&apos;s. Sara&apos;s box says &quot;Yoga, Boxing&quot;, so she doesn&apos;t count.</p><p>Fine, you search for boxes that <i>contain</i> &quot;Yoga&quot;. That holds until the day Lina opens a class called &quot;Yoga for kids&quot;.</p></> },
      { name: "Add a second column", table: ["members", ["id", "name", "class", "class_2"], [[1, "Sara", "Yoga", "Boxing"], [2, "Omar", "Yoga", ""], [3, "Mia", "", ""]]],
        then: <p>This one works for about an hour. Then Mia calls and wants four classes, so you add class_3 and class_4, and now you have to look through four columns to count the people in Yoga. Somebody will want a fifth.</p> },
    ],
  },
  {
    first: ["classes", ["id", "name", "time", "member"], [[10, "Yoga", "Mon 18:00", "Sara"], [11, "Boxing", "Tue 19:00", "Sara"]]],
    event: <>Sara books Boxing too, and you smile, because there was a free box for that. Next morning <b>Omar</b> calls. He wants Yoga.</>,
    ways: [
      { name: "Replace Sara with Omar", table: ["classes", ["id", "name", "time", "member"], [[10, "Yoga", "Mon 18:00", "Omar"], [11, "Boxing", "Tue 19:00", "Sara"]]],
        then: <p>On Monday at six, Sara is at the door with her mat, and she isn&apos;t on the list. You overwrote her, and there&apos;s no trace that she ever booked. Good luck explaining that to her.</p> },
      { name: "Squeeze both into the box", table: ["classes", ["id", "name", "time", "member"], [[10, "Yoga", "Mon 18:00", "Sara, Omar"], [11, "Boxing", "Tue 19:00", "Sara"]]],
        then: <><p>Sara wants to know which classes she has. You look for boxes that say &quot;Sara&quot; and find only Boxing. The Yoga box says &quot;Sara, Omar&quot;, so it doesn&apos;t count.</p><p>Fine, you search for boxes that <i>contain</i> &quot;Sara&quot;. That holds until a Sarah signs up.</p></> },
      { name: "Add a second column", table: ["classes", ["id", "name", "time", "member", "member_2"], [[10, "Yoga", "Mon 18:00", "Sara", "Omar"], [11, "Boxing", "Tue 19:00", "Sara", ""]]],
        then: <p>This one works for about an hour. But the room has twenty mats, so you end up with member_3, member_4 and so on up to member_20, and finding Sara&apos;s classes means looking through all twenty. Next month Lina rents a bigger room.</p> },
    ],
  },
];

function First() {
  const { value: place } = useMine("place");
  const side = place === 1;
  const after = <><Rows name={side ? "classes" : "members"} head={side ? ["id", "name", "time", "member"] : ["id", "name", "class"]} rows={side ? [[10, "Yoga", "Mon 18:00", "Sara"], [11, "Boxing", "Tue 19:00", ""]] : [[1, "Sara", "Yoga"], [2, "Omar", ""], [3, "Mia", ""]]} hit={(_, j) => j === (side ? 3 : 2)} />
    <p>One new column, done. You close the laptop and go home early.</p></>;
  return <Guess k="place" o={[["Next to Sara", after], ["Next to Yoga", after], ["No idea", <><p>Fair enough. Let&apos;s do what most people do the first time, and put it next to Sara.</p>{after}</>]]} />;
}

function Full() {
  const { picks } = useProgress();
  const { value: way } = useMine("way");
  const t = tries[picks["dbw.gym.place"] === 1 ? 1 : 0]!;
  const [name, head, rows] = (way === undefined ? undefined : t.ways[way]?.table) ?? t.first;
  return <><p>{t.event}</p><Rows name={name} head={head} rows={rows} /><p>One box, two things to put in it. What do you do?</p>
    <Guess k="way" o={t.ways.map((w) => [w.name, w.then])} />
    {way !== undefined && <p>Try the other two while you&apos;re here. Maybe one of them is better?</p>}</>;
}

const todo = [[0, 0], [0, 1], [1, 0]];
/** Three bookings to write, one row for each. */
function Fill() {
  const { ok, done } = useMine("fill");
  const [rows, set] = useState<number[][]>(ok ? todo : []);
  const [who, setWho] = useState<number>();
  const [said, say] = useState("");
  const next = todo[rows.length];
  const add = (c: number) => {
    if (who === undefined || !next) return;
    if (who !== next[0] || c !== next[1]) say(`That would mean "${people[who]} books ${classes[c]}". Check the sentence again.`);
    else { const all = [...rows, [who, c]]; set(all); say(all.length === 2 ? "Sara is in there twice now, and you didn't have to change anything to make room for it." : ""); if (all.length === todo.length) done(); }
    setWho(undefined);
  };
  return <div data-fill style={{ display: "grid", gap: 14 }}>
    <div className="cols"><Rows name="members" head={["id", "name"]} rows={people.map((p, i) => [i + 1, p])} hit={(r) => who !== undefined && r[0] === who + 1} />
      <Rows name="bookings" head={["member_id", "class_id"]} rows={rows.length ? rows.map(([a, b]) => [a! + 1, b! + 10]) : [["", ""]]} />
      <Rows name="classes" head={["id", "name"]} rows={classes.map((c, i) => [i + 10, c])} /></div>
    {next ? <><p className="lead"><b>{people[next[0]!]} books {classes[next[1]!]}.</b></p>
      <div className="row">{people.map((p, i) => <button key={p} aria-pressed={who === i} onClick={() => { setWho(i); say(""); }}>{p} is number {i + 1}</button>)}</div>
      <div className="row">{classes.map((c, i) => <button key={c} disabled={who === undefined} onClick={() => add(i)}>{c} is number {i + 10}</button>)}</div></>
      : <p>Three bookings, three rows. We write the numbers instead of the names because sooner or later there will be a second Sara.</p>}
    <p aria-live="polite">{said}</p>
  </div>;
}

const full: Cell[][] = [[1, 10], [1, 11], [2, 10]];
const asks: { q: string; a: ReactNode; hit?: (r: Cell[]) => boolean; rows?: Cell[][] }[] = [
  { q: "How many people come to Yoga?", a: <>Count the rows with class 10. That&apos;s two, and no searching inside boxes.</>, hit: (r) => r[1] === 10 },
  { q: "Which classes does Sara have?", a: <>The rows with member 1. The same small table answers the question from the other side, too.</>, hit: (r) => r[0] === 1 },
  { q: "Sara cancels Boxing", a: <>One row goes away. She keeps her yoga, and nothing else in the database moves.</>, rows: [[1, 10], [2, 10]] },
];
function Answers() {
  const { done } = useMine("answers");
  const [seen, set] = useState<number[]>([]);
  const now = asks[seen.at(-1) ?? -1];
  const go = (i: number) => { const all = [...seen.filter((x) => x !== i), i]; set(all); if (all.length === asks.length) done(); };
  return <div data-guess style={{ display: "grid", gap: 14 }}>
    <div className="row">{asks.map((a, i) => <button key={a.q} aria-pressed={now === a} onClick={() => go(i)}>{a.q}</button>)}</div>
    <Rows name="bookings" head={["member_id", "class_id"]} rows={now?.rows ?? full} hit={(r) => !!now?.hit?.(r)} />
    <p aria-live="polite">{now?.a ?? "These three gave us trouble before. Try them on the new table."}</p>
  </div>;
}

export const Gym = () => <Story id="gym" screens={[
  { h: "Sara books Yoga", need: ["place"], next: "The next morning", body: <>
    <p>Your friend Lina is opening a small gym. So far she has run it from a paper notebook, and she asks if you could build her &quot;a little database&quot;. You start with the easy bits, a table for the people and one for the classes.</p>
    <div className="cols"><Rows name="members" head={["id", "name"]} rows={people.map((p, i) => [i + 1, p])} /><Rows name="classes" head={["id", "name", "time"]} rows={classes.map((c, i) => [i + 10, c, when[i]!])} /></div>
    <p>Then the phone rings. <b>Sara books Yoga.</b> Where do you write that? Go with your gut.</p>
    <First />
  </> },
  { h: "The box is full", need: ["way"], next: "So what now?", body: <Full /> },
  { h: "Read the sentence again, slowly", need: ["word"], next: "Give it a home", body: <>
    <p>Whichever way you turn, it hurts. When three fixes in a row feel wrong, I go back to the sentence I started with, because that&apos;s usually where I missed something.</p>
    <p>Every important word in it should have a home in your tables. One of these three doesn&apos;t. Which one?</p>
    <Guess k="word" right={1} big o={[
      ["Sara", <p key="1">Sara is fine. She has her own row in <code>members</code>.</p>],
      ["books", <p key="2">Yes! We kept hiding the booking inside Sara or inside Yoga, but it&apos;s a thing of its own. It happens on some day, somebody can cancel it, somebody has to pay for it.</p>],
      ["Yoga", <p key="3">Yoga has a row in <code>classes</code>, so that one&apos;s covered.</p>]]} />
  </> },
  { h: "One booking, one row", need: ["fill"], next: "Does it hold?", body: <><p>So bookings get a table. A row in it only says &quot;this person, that class&quot;. Fill it in yourself: first the person, then the class.</p><Fill /></> },
  { h: "The questions from before", need: ["answers"], next: "One more wish", body: <Answers /> },
  { h: "Lina wants to know when", need: ["home"], next: "What is this called?", body: <>
    <p>&quot;Could you also keep the day somebody booked?&quot; Sure, one new column. In which table?</p>
    <Guess k="home" right={2} o={[
      ["members", <p key="1">Then Sara has room for one date, but she made two bookings on two different days. That&apos;s the full box again.</p>],
      ["classes", <p key="2">Then Yoga has room for one date, and Sara and Omar booked on different days.</p>],
      ["bookings", <p key="3">That&apos;s the one. The day belongs to the booking. So does &quot;paid&quot;, and so does &quot;came late again&quot;. Now that the booking has a home, all these little facts have somewhere to go.</p>]]} />
  </> },
  { h: "It has a name", next: "Try it on something else", body: <>
    <p>Here is what you built, as a drawing. One member can have many bookings, and so can one class:</p>
    <Drawing label="members, one to many, bookings, many to one, classes" parts={[["members", "id", "name"], { a: "one", b: "many" }, ["bookings", "member_id", "class_id", "booked_on"], { a: "many", b: "one" }, ["classes", "id", "name", "time"]]} />
    <p>If you ignore the middle for a second, a member has many classes and a class has many members. People call that a <b>many-to-many relationship</b>, and the table in the middle is a <b>link table</b>. The two columns that point at other tables, member_id and class_id, are <b>foreign keys</b>.</p>
  </> },
  { h: "Ask it in both directions", need: ["both"], next: "Try the real thing", body: <>
    <p>You don&apos;t have to wait for the pain next time. Take two things and ask, in both directions, whether one can have many of the other.</p>
    <Both k="both" pairs={[
      { a: "a playlist", b: "a song", ab: "Can one playlist have many songs?", ba: "Can one song be in many playlists?", want: [true, true], why: "Your running playlist and your cooking playlist can share a song, and nobody makes a copy of it." },
      { a: "a class", b: "a room", ab: "Can one class be in many rooms at once?", ba: "Can one room have many classes in a week?", want: [false, true], why: "Yoga happens in one room, so a class has a box for its room. If Lina ever says \"boxing needs two rooms\", the answer changes and the design changes with it. Always ask the person who runs the place." },
      { a: "a member", b: "a locker", ab: "Can one member have many lockers?", ba: "Can one locker belong to many members?", want: [false, false], why: "One key, one person. Add a rule that no two members can have the same locker." },
      { a: "a team", b: "a document", ab: "Can one team read many documents?", ba: "Can many teams read the same document?", want: [true, true], why: "You'll meet this pair again when you build an AI assistant and somebody asks who may read what." }]} />
  </> },
  { h: "Now in a real database", next: "Last bit", body: <>
    <p>This is the gym in a real Postgres. Look at the last line of <code>bookings</code>, <code>primary key (member_id, class_id)</code>. It says that a pair can only be there once. Why would Lina want that? Have a guess, then run the second example.</p>
    <Play id="gym" />
  </> },
  { h: "Tell Lina", body: <>
    <Explain ask={<>&quot;It&apos;s a tiny gym,&quot; Lina says. &quot;Why can&apos;t I write <i>Yoga, Boxing</i> in the box?&quot; What do you tell her?</>}><b>I&apos;d say:</b> &quot;You can, but then you can&apos;t count it. If every booking gets its own line, you can count them, cancel one, or see which one isn&apos;t paid.&quot; If yours had something like &quot;a booking is its own thing&quot; in it, you&apos;ve got it.</Explain>
    <p>And this is the method, in case you want to use it on Monday: say what happens in one short sentence, look for the word without a home, and ask &quot;can one have many?&quot; in both directions. Then write a few rows by hand before you write any code.</p>
    <Keep>If both sides can have many, the link needs its own table.</Keep>
    <p>Something to chew on until the next part: Sara leaves the gym, and you delete her row. What happens to her bookings?</p>
  </> },
]} />;

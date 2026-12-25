"use client";
import { useRef, useState } from "react";
import { Rows, useMine } from "@/components/story";
import { classes, gym, reasons, type Booking, type Req, type Res, type Setup } from "@/content/backend/server";

const nameOf = (id: number) => classes.find((c) => c.id === id)?.name ?? String(id);
const List = ({ rows, name = "bookings in the gym" }: { rows: Booking[]; name?: string }) => <Rows name={name} head={["id", "member", "class", "price"]} rows={rows.map((b) => [b.id, b.member, nameOf(b.class_id), String(b.price)])} />;
const Answer = ({ r }: { r: Res }) => <div className="answer"><p className="mono"><b className={r.status < 400 ? "fine" : "bad"}>{r.status} {reasons[r.status]}</b></p>{r.body !== undefined && <pre>{JSON.stringify(r.body, null, 1)}</pre>}</div>;

/** A letter to the server. It can be changed before it is sent, and the server in content/backend/server.ts really answers. */
export function Send({ k, setup, letters, state, as = "Sara" }: { k: string; setup?: Setup; letters: (Req & { name: string })[]; state?: boolean; as?: string }) {
  const { done } = useMine(k);
  const server = useRef(gym(setup));
  const [i, choose] = useState(0);
  const [path, setPath] = useState(letters[0]!.path);
  const [body, setBody] = useState(letters[0]!.body ?? "");
  const [answer, set] = useState<Res>();
  const [sent, mark] = useState<number[]>([]);
  const [rows, setRows] = useState(server.current.bookings());
  const l = letters[i]!, who = "as" in l ? l.as : as;
  const go = () => {
    set(server.current.send({ ...l, path: path.trim(), as: who, body: l.body === undefined ? undefined : body }));
    setRows(server.current.bookings());
    const all = [...new Set([...sent, i])];
    mark(all);
    if (all.length === letters.length) done();
  };
  const open = (n: number) => { choose(n); setPath(letters[n]!.path); setBody(letters[n]!.body ?? ""); set(undefined); };
  return <div className="panel" data-send={k}>
    {letters.length > 1 && <div className="row">{letters.map((x, n) => <button key={x.name} aria-pressed={n === i} onClick={() => open(n)}>{x.name}{sent.includes(n) && " ✓"}</button>)}</div>}
    <div className="letter mono"><div className="first"><b>{l.method}</b><input aria-label="Address" value={path} onChange={(e) => setPath(e.target.value)} spellCheck={false} /></div>
      <span>{who ? `Cookie: session=...   (this is ${who})` : "(no cookie: nobody is logged in)"}</span>
      {l.body !== undefined && <textarea aria-label="Body" rows={Math.max(3, body.split("\n").length)} value={body} onChange={(e) => setBody(e.target.value)} spellCheck={false} />}</div>
    <div className="row"><button className="go" onClick={go}>Send</button><button onClick={() => { server.current = gym(setup); setRows(server.current.bookings()); open(i); }}>Fresh start</button></div>
    <div aria-live="polite" data-answer>{answer && <Answer r={answer} />}</div>
    {state && <List rows={rows} />}
    {sent.length < letters.length && letters.length > 1 && <p className="small">Send all {letters.length} to go on. You can change the text first.</p>}
  </div>;
}

/** Press each line of a letter to see what it is for. */
export function Tour({ k, lines }: { k: string; lines: [line: string, about: string][] }) {
  const { value, set, done } = useMine(k);
  const [seen, mark] = useState<number[]>([]);
  const press = (i: number) => { const all = [...new Set([...seen, i])]; mark(all); set(i); if (all.length === lines.length) done(); };
  return <div data-tour style={{ display: "grid", gap: 14 }}>
    <div className="hunt lines" role="group" aria-label="The letter">{lines.map(([l], i) => <div key={l}><button aria-pressed={value === i} onClick={() => press(i)}>{l}{seen.includes(i) && value !== i ? "  ✓" : ""}</button></div>)}</div>
    <p aria-live="polite">{value === undefined ? "Press each line." : lines[value]?.[1]}</p>
  </div>;
}

/** The phone sends a booking, and something gets lost in the tunnel. */
export function Tunnel({ k, keys }: { k: string; keys?: boolean }) {
  const { done } = useMine(k);
  const server = useRef(gym({ keys }));
  const [phone, say] = useState("Sara presses Book.");
  const [rows, setRows] = useState<Booking[]>([]);
  const [tries, set] = useState(0);
  const [lost, setLost] = useState<string>();
  const seen = useRef(false); // the accident that matters: the answer got lost
  const send = (where: "request" | "answer" | "nothing") => {
    if (where !== "request") server.current.send({ method: "POST", path: "/bookings", as: "Sara", key: "a91f", body: "{\"class_id\": 10}" });
    setRows(server.current.bookings().filter((b) => b.id > 8));
    say(where === "nothing" ? "Booked! See you on Monday." : "... no answer. Try again?");
    set(tries + 1);
    setLost(where);
    if (where === "answer") seen.current = true;
    if (where === "nothing" && seen.current) done();
  };
  const again = () => { server.current = gym({ keys }); say("Sara presses Book."); setRows([]); set(0); setLost(undefined); };
  return <div className="panel" data-tunnel>
    <div className="cols"><div><h3>What Sara sees</h3><p className="lead" aria-live="polite">{phone}</p>{keys && <p className="small mono">Idempotency-Key: a91f</p>}</div>
      <List rows={rows} name="new bookings in the gym" /></div>
    <div className="row"><button onClick={() => send("request")}>Send, but the request gets lost</button><button onClick={() => send("answer")}>Send, but the answer gets lost</button><button className="go" onClick={() => send("nothing")}>Send, all goes well</button></div>
    {tries > 0 && <div className="row"><span className="small">{tries} {tries === 1 ? "try" : "tries"}{lost === "answer" && !keys && ". Look at the list: the gym has it."}</span><button onClick={again}>Start over</button></div>}
  </div>;
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const bytes = (s: string) => new TextEncoder().encode(s);
const sha = async (s: string) => hex(await crypto.subtle.digest("SHA-256", bytes(s)));
async function slow(password: string, rounds: number) {
  const key = await crypto.subtle.importKey("raw", bytes(password), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes("salt"), iterations: rounds }, key, 256);
}

/** Real hashes, made in this browser. */
export function Hashes({ k }: { k: string }) {
  const { done } = useMine(k);
  const [word, write] = useState("yoga123");
  const [rows, set] = useState<string[][]>([]);
  const [salt, setSalt] = useState(false);
  const make = async (salted: boolean) => {
    const people = ["Sara", "Mia"];
    const random = () => hex(crypto.getRandomValues(new Uint8Array(4)).buffer);
    const out = await Promise.all(people.map(async (p) => { const s = salted ? random() : ""; return [p, ...(salted ? [s] : []), (await sha(s + word)).slice(0, 24) + "..."]; }));
    setSalt(salted); set(out);
    if (salted) done();
  };
  return <div className="panel" data-hashes>
    <label>Sara and Mia both use this password: <input value={word} onChange={(e) => write(e.target.value)} spellCheck={false} autoComplete="off" /></label>
    <div className="row"><button className="go" onClick={() => make(false)}>Hash it</button><button onClick={() => make(true)}>Hash it with a salt</button></div>
    <div aria-live="polite">{rows.length > 0 && <Rows name="members" head={salt ? ["name", "salt", "hash"] : ["name", "hash"]} rows={rows} />}</div>
    <p className="small">Please don&apos;t type a password you really use. Nothing leaves this page, but it&apos;s a good habit.</p>
  </div>;
}

/** How fast can this browser guess? Measured here, on the reader's own machine. */
export function Speed({ k }: { k: string }) {
  const { done } = useMine(k);
  const [r, set] = useState<{ fast: number; slow: number } | "running">();
  const go = async () => {
    set("running");
    const from = performance.now();
    let n = 0;
    while (performance.now() - from < 300) { await Promise.all(Array.from({ length: 200 }, (_, i) => sha(`guess${n + i}`))); n += 200; }
    const fast = n / ((performance.now() - from) / 1000);
    const t = performance.now();
    await slow("guess", 600_000);
    set({ fast, slow: 1000 / (performance.now() - t) });
    done();
  };
  const show = (n: number) => n.toLocaleString("en", { maximumFractionDigits: n < 10 ? 1 : 0 });
  return <div className="panel" data-speed>
    <div className="row"><button className="go" disabled={r === "running"} onClick={go}>{r === "running" ? "Guessing" : "Let my browser guess passwords"}</button></div>
    <div aria-live="polite">{r && r !== "running" && <div className="cols"><div><h3>One round of SHA-256</h3><p className="big">{show(r.fast)}</p><p>guesses in a second</p></div><div><h3>600,000 rounds</h3><p className="big">{show(r.slow)}</p><p>guesses in a second</p></div></div>}</div>
    <p className="small">Measured just now in your browser. Somebody who does this for a living has much faster machines, for both.</p>
  </div>;
}

const work = [
  { name: "Save the booking", ms: 40, must: true },
  { name: "Take the payment", ms: 900, must: true },
  { name: "Send the email", ms: 2100, must: false },
  { name: "Make the PDF bill", ms: 3400, must: false },
  { name: "Tell the trainer's calendar", ms: 4600, must: false },
];
/** Which work has to be finished before Sara gets her answer? */
export function Later({ k }: { k: string }) {
  const { done } = useMine(k);
  const [later, set] = useState<number[]>([]);
  const total = work.reduce((n, w, i) => n + (later.includes(i) ? 0 : w.ms), 0);
  const toggle = (i: number) => { const all = later.includes(i) ? later.filter((x) => x !== i) : [...later, i]; set(all); if ([2, 3, 4].every((x) => all.includes(x)) && ![0, 1].some((x) => all.includes(x))) done(); };
  const wrong = later.filter((i) => work[i]!.must);
  return <div className="panel" data-later>
    <p><b className="big">{(total / 1000).toLocaleString("en", { maximumFractionDigits: 2 })} s</b> until Sara reads &quot;Booked!&quot;</p>
    <div className="bars later">{work.map((w, i) => <div key={w.name}><span>{w.name}</span><i style={{ width: `${(w.ms / 4600) * 100}%`, opacity: later.includes(i) ? 0.3 : 1 }} /><button aria-pressed={later.includes(i)} onClick={() => toggle(i)}>{later.includes(i) ? "afterwards" : "she waits"}</button></div>)}</div>
    <p aria-live="polite">{wrong.length ? (wrong.includes(0) ? "Then you tell her \"Booked!\" and there may be no booking. I'd keep that one in." : "Then the card may be refused after you promised her a place. Some shops accept that risk. Lina doesn't.") : total === 940 ? "Under a second. Everything else can happen while she puts her phone away." : "Press what can happen afterwards."}</p>
    <p className="small">The times are made up, but you&apos;ll meet ones like these.</p>
  </div>;
}

/** Ten people a second arrive, and each one holds a place until the payment service answers. */
export function Waiting({ k }: { k: string }) {
  const { done } = useMine(k);
  const [s, set] = useState(1);
  const busy = Math.min(50, s * 10);
  const move = (v: number) => { set(v); if (v >= 5) done(); };
  return <div className="panel" data-waiting>
    <label>The payment service answers after: <output>{s} {s === 1 ? "second" : "seconds"}</output><input id="waiting" type="range" min={1} max={30} value={s} onChange={(e) => move(+e.target.value)} /></label>
    <div className="slots" role="img" aria-label={`${busy} of 50 places are busy`}>{Array.from({ length: 50 }, (_, i) => <i key={i} className={i < busy ? "on" : ""} />)}</div>
    <p aria-live="polite"><b>{busy} of 50 places are busy.</b> {busy < 50 ? "Everybody else gets through." : "There's no place left, so the server can't even show the timetable. That page doesn't need payments at all."}</p>
    <p className="small">10 bookings arrive in a second. The server can handle 50 requests at the same time. 10 × {s} = {s * 10} people waiting.</p>
  </div>;
}

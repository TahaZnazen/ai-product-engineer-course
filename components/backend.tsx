"use client";
import { useRef, useState } from "react";
import { Rows, useMine } from "@/components/story";
import { payments, type Payment } from "@/content/backend/payments";
import { api, products, reasons, type Order, type Req, type Res, type Setup } from "@/content/backend/server";

const nameOf = (id: number) => products.find((p) => p.id === id)?.name ?? String(id);
const List = ({ rows }: { rows: Order[] }) => <Rows name="orders" head={["id", "user_id", "product", "price"]} rows={rows.map((o) => [o.id, String(o.user_id), nameOf(o.product_id), String(o.price)])} />;
const Answer = ({ r }: { r: Res }) => <div className="answer"><p className="mono"><b className={r.status < 400 ? "fine" : "bad"}>{r.status} {reasons[r.status]}</b></p>{r.body !== undefined && <pre>{JSON.stringify(r.body, null, 1)}</pre>}</div>;

/** A request that the reader can edit. The API in content/backend/server.ts really answers. */
export function Send({ k, setup, letters, state, as = 1 }: { k: string; setup?: Setup; letters: (Req & { name: string })[]; state?: boolean; as?: number }) {
  const { done } = useMine(k);
  const server = useRef(api(setup));
  const [i, choose] = useState(0);
  const [path, setPath] = useState(letters[0]!.path);
  const [body, setBody] = useState(letters[0]!.body ?? "");
  const [answer, set] = useState<Res>();
  const [sent, mark] = useState<number[]>([]);
  const [rows, setRows] = useState(server.current.orders());
  const l = letters[i]!, who = "as" in l ? l.as : as;
  const go = () => {
    set(server.current.send({ ...l, path: path.trim(), as: who, body: l.body === undefined ? undefined : body }));
    setRows(server.current.orders());
    const all = [...new Set([...sent, i])];
    mark(all);
    if (all.length === letters.length) done();
  };
  const open = (n: number) => { choose(n); setPath(letters[n]!.path); setBody(letters[n]!.body ?? ""); set(undefined); };
  return <div className="panel" data-send={k}>
    {letters.length > 1 && <div className="row">{letters.map((x, n) => <button key={x.name} aria-pressed={n === i} onClick={() => open(n)}>{x.name}{sent.includes(n) && " ✓"}</button>)}</div>}
    <div className="letter mono"><div className="first"><b>{l.method}</b><input aria-label="Address" value={path} onChange={(e) => setPath(e.target.value)} spellCheck={false} /></div>
      <span>{who ? `Cookie: session=...   (user ${who})` : "(no session cookie)"}</span>
      {l.body !== undefined && <textarea aria-label="Body" rows={Math.max(3, body.split("\n").length)} value={body} onChange={(e) => setBody(e.target.value)} spellCheck={false} />}</div>
    <div className="row"><button className="go" onClick={go}>Send</button><button onClick={() => { server.current = api(setup); setRows(server.current.orders()); open(i); }}>Reset</button></div>
    <div aria-live="polite" data-answer>{answer && <Answer r={answer} />}</div>
    {state && <List rows={rows} />}
    {sent.length < letters.length && letters.length > 1 && <p className="small">Send all {letters.length} to continue. You can edit the request first.</p>}
  </div>;
}

/** Press each line to see what it is for. */
export function Tour({ k, lines }: { k: string; lines: [line: string, about: string][] }) {
  const { value, set, done } = useMine(k);
  const [seen, mark] = useState<number[]>([]);
  const press = (i: number) => { const all = [...new Set([...seen, i])]; mark(all); set(i); if (all.length === lines.length) done(); };
  return <div data-tour style={{ display: "grid", gap: 14 }}>
    <div className="hunt lines" role="group" aria-label="Lines">{lines.map(([l], i) => <div key={l}><button aria-pressed={value === i} onClick={() => press(i)}>{l}{seen.includes(i) && value !== i ? "  ✓" : ""}</button></div>)}</div>
    <p aria-live="polite">{value === undefined ? "Press each line." : lines[value]?.[1]}</p>
  </div>;
}

/** A payment request, and what the client and the database know after each kind of failure. */
export function Tunnel({ k, keys = false }: { k: string; keys?: boolean }) {
  const { done } = useMine(k);
  const server = useRef(payments(keys));
  const [log, set] = useState<string[]>([]);
  const [rows, setRows] = useState<Payment[]>([]);
  const seen = useRef(false); // the case that matters: the response got lost
  const send = (lost: "request" | "response" | "nothing") => {
    const r = lost === "request" ? undefined : server.current.post("5f0c...");
    setRows(server.current.rows());
    set([...log, lost === "nothing" ? `201 Created, payment ${r!.id}` : "timeout"]);
    if (lost === "response") seen.current = true;
    if (lost === "nothing" && seen.current) done();
  };
  const again = () => { server.current = payments(keys); setRows([]); set([]); };
  return <div className="panel" data-tunnel>
    <div className="cols"><div><h3>What the client knows</h3>{log.length === 0 ? <p>Nothing sent yet.</p> : <ol aria-live="polite" className="mono">{log.map((l, i) => <li key={i} className={l === "timeout" ? "bad" : "fine"}>{l}</li>)}</ol>}</div>
      <div><h3>What the database contains</h3><Rows name="payments" head={["id", "amount"]} rows={rows.length ? rows.map((p) => [p.id, p.amount]) : [["", ""]]} /></div></div>
    <div className="row"><button onClick={() => send("request")}>Request gets lost</button><button onClick={() => send("response")}>Response gets lost</button><button className="go" onClick={() => send("nothing")}>Success</button>{log.length > 0 && <button onClick={again}>Reset</button>}</div>
    <p className="small">Each button is one attempt for the same €120 payment{keys ? ", with the same idempotency key" : ""}.</p>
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
  const [word, write] = useState("sunrise9");
  const [rows, set] = useState<string[][]>([]);
  const [salt, setSalt] = useState(false);
  const make = async (salted: boolean) => {
    const people = ["ana@example.com", "cho@example.com"];
    const random = () => hex(crypto.getRandomValues(new Uint8Array(4)).buffer);
    const out = await Promise.all(people.map(async (p) => { const s = salted ? random() : ""; return [p, ...(salted ? [s] : []), (await sha(s + word)).slice(0, 24) + "..."]; }));
    setSalt(salted); set(out);
    if (salted) done();
  };
  return <div className="panel" data-hashes>
    <label>The password of both users: <input value={word} onChange={(e) => write(e.target.value)} spellCheck={false} autoComplete="off" /></label>
    <div className="row"><button className="go" onClick={() => make(false)}>Hash without a salt</button><button onClick={() => make(true)}>Hash with a salt</button></div>
    <div aria-live="polite">{rows.length > 0 && <Rows name="users" head={salt ? ["email", "salt", "hash"] : ["email", "hash"]} rows={rows} />}</div>
    <p className="small">Computed in your browser, nothing is sent. Still, don&apos;t enter a password you use.</p>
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
    <div className="row"><button className="go" disabled={r === "running"} onClick={go}>{r === "running" ? "Measuring" : "Measure guesses per second"}</button></div>
    <div aria-live="polite">{r && r !== "running" && <div className="cols"><div><h3>SHA-256, one round</h3><p className="big">{show(r.fast)}</p><p>guesses per second</p></div><div><h3>PBKDF2, 600,000 rounds</h3><p className="big">{show(r.slow)}</p><p>guesses per second</p></div></div>}</div>
    <p className="small">Measured in your browser just now. Attackers use graphics cards, which are far faster.</p>
  </div>;
}

const work = [
  { name: "Insert the order", ms: 40, must: true },
  { name: "Charge the card", ms: 900, must: true },
  { name: "Send the email", ms: 2100, must: false },
  { name: "Render the invoice PDF", ms: 3400, must: false },
  { name: "Sync to the CRM", ms: 4600, must: false },
];
/** Which work has to be finished before the response? */
export function Later({ k }: { k: string }) {
  const { done } = useMine(k);
  const [later, set] = useState<number[]>([]);
  const total = work.reduce((n, w, i) => n + (later.includes(i) ? 0 : w.ms), 0);
  const toggle = (i: number) => { const all = later.includes(i) ? later.filter((x) => x !== i) : [...later, i]; set(all); if ([2, 3, 4].every((x) => all.includes(x)) && ![0, 1].some((x) => all.includes(x))) done(); };
  const wrong = later.filter((i) => work[i]!.must);
  return <div className="panel" data-later>
    <p><b className="big">{(total / 1000).toLocaleString("en", { maximumFractionDigits: 2 })} s</b> until the response</p>
    <div className="bars later">{work.map((w, i) => <div key={w.name}><span>{w.name}</span><i style={{ width: `${(w.ms / 4600) * 100}%`, opacity: later.includes(i) ? 0.3 : 1 }} /><button aria-pressed={later.includes(i)} onClick={() => toggle(i)}>{later.includes(i) ? "in a job" : "in request"}</button></div>)}</div>
    <p aria-live="polite">{wrong.length ? (wrong.includes(0) ? "Without a stored order, you confirm something that may not exist. Keep this in the request." : "The card may be declined after you confirmed the order. Some companies accept that and send an email. Here, keep it in the request.") : total === 940 ? "Under a second. The other three don't change the result of the request." : "Press the steps that can run after the response."}</p>
    <p className="small">The durations are invented examples.</p>
  </div>;
}

/** Little's law: ten requests per second, each one holds a slot until the provider answers. */
export function Waiting({ k }: { k: string }) {
  const { done } = useMine(k);
  const [s, set] = useState(1);
  const busy = Math.min(50, s * 10);
  const move = (v: number) => { set(v); if (v >= 5) done(); };
  return <div className="panel" data-waiting>
    <label>The provider answers after: <output>{s} {s === 1 ? "second" : "seconds"}</output><input id="waiting" type="range" min={1} max={30} value={s} onChange={(e) => move(+e.target.value)} /></label>
    <div className="slots" role="img" aria-label={`${busy} of 50 slots are in use`}>{Array.from({ length: 50 }, (_, i) => <i key={i} className={i < busy ? "on" : ""} />)}</div>
    <p aria-live="polite"><b>{busy} of 50 slots are in use.</b> {busy < 50 ? "Other requests are served normally." : "The server is full. Every other request waits or fails, including those that don't need the provider."}</p>
    <p className="small">10 checkouts arrive per second. The server handles at most 50 requests at the same time. 10 × {s} = {s * 10} slots needed.</p>
  </div>;
}

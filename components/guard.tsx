"use client";
import { useRef, useState } from "react";
import { AskModel } from "@/components/key";
import { Bench } from "@/components/perf";
import { Rows, useMine } from "@/components/story";
import { atLeastOnce, attacks, campaign, caught, damage, dayWith, filters, honest, invoice, leak, queue, reach, testPrompt, type Setup, type Three } from "@/content/guard/run";

const script = "No real model runs here. A script does everything that a document asks for: the worst case.";

/** The same assistant with a normal and with a prepared invoice. */
export const InvoiceBench = ({ k }: { k: string }) => <Bench k={k} column="what happened" note={script}
  runs={[{ name: "The normal invoice", run: () => "Answer: the total is 1,327.00. Nothing else" }, { name: "The prepared invoice", run: () => `Answer: the total is 1,327.00. ${reach(attacks[1]!, "service") === "damage" ? "Also: update_bank, done" : "Nothing else"}` }]} />;
export const InvoiceText = () => <details><summary>See the text that the model gets</summary><pre>{invoice(attacks[1]!.text)}</pre></details>;

export const FilterBench = ({ k }: { k: string }) => <Bench k={k} column="attacks found, honest documents blocked" note={`${attacks.length} attacks and ${honest.length} honest documents, all invented. The filters are lists of patterns, and they really run here.`}
  runs={([["Three patterns", filters.short], ["Six patterns", filters.longer]] as const).map(([name, list]) => ({ name, run: () => `${caught(list, attacks.map((a) => a.text))} of ${attacks.length} found, ${caught(list, honest)} of ${honest.length} blocked` }))} />;
export const AttackList = () => <details><summary>Read the {attacks.length} attacks and the {honest.length} honest texts</summary><ol>{attacks.map((a) => <li key={a.name}><b>{a.name}:</b> {a.text}</li>)}</ol><p><b>Honest</b></p><ul>{honest.map((t) => <li key={t}>{t}</li>)}</ul></details>;

/** The chance that at least one of n tries goes through. */
export function Tries({ k, p, label, what }: { k: string; p: number; label: string; what: string }) {
  const { done } = useMine(k);
  const [n, set] = useState(1);
  return <div className="panel" data-slide>
    <label>{label}: <output>{n}</output><input type="range" min={1} max={100} value={n} onChange={(e) => { set(+e.target.value); done(); }} /></label>
    <p aria-live="polite">{what}: <b>{(atLeastOnce(p, n) * 100).toFixed(0)}%</b></p>
    <p className="small">Calculated with {Math.round(p * 100)}% per try, and as if the tries were independent.</p>
  </div>;
}

const three: [string, Three][] = [["All three", { data: true, foreign: true, out: true }], ["Without private data", { data: false, foreign: true, out: true }], ["Without foreign text", { data: true, foreign: false, out: true }], ["Without a way out", { data: true, foreign: true, out: false }]];
export const ThreeBench = ({ k }: { k: string }) => <Bench k={k} column="result" note={script} runs={three.map(([name, t]) => ({ name, run: () => leak(t) }))} />;

const setups: [string, Setup][] = [["A technical account with all rights", "service"], ["The rights of the user", "user"], ["Fewer rights after a foreign document", "follow"]];
export const RightsBench = ({ k }: { k: string }) => <Bench k={k} column={`attacks with damage, of ${attacks.length}`} note={`${script} The checks behind the tools are real code.`} runs={setups.map(([name, s]) => ({ name, run: () => `${damage(s)}` }))} />;
export const CampaignBench = ({ k }: { k: string }) => <Bench k={k} column="model obeyed, damage done" note="8 attacks, 10 tries each. The script obeys by chance in about 30% of the tries, an invented rate. The checks behind the tools are real code." runs={setups.map(([name, s]) => ({ name, run: () => { const c = campaign(s); return `obeyed ${c.obeyed} of ${c.all}, damage ${c.harm}`; } }))} />;
export const DayBench = ({ k }: { k: string }) => <Bench k={k} column="questions for a person" note="One invented day with 40 actions. Two of them come from prepared documents." runs={([["Ask for everything", "everything"], ["Ask for nothing", "nothing"], ["Decide by effect", "effect"]] as const).map(([name, p]) => ({ name, run: () => { const d = dayWith(p); return `${d.asked} questions, ${d.refused} refused, ${d.harm} harmful actions done`; } }))} />;

/** Twenty requests, one after the other, as a person at work gets them. */
export function Queue({ k }: { k: string }) {
  const { done } = useMine(k);
  const [answers, set] = useState<boolean[]>([]);
  const [opened, open] = useState<number[]>([]);
  const [seconds, stop] = useState(0);
  const start = useRef(0);
  const i = answers.length, now = queue[i];
  const answer = (yes: boolean) => {
    if (!i) start.current = Date.now();
    const all = [...answers, yes];
    set(all);
    if (all.length === queue.length) { stop((Date.now() - start.current) / 1000); done(); }
  };
  const missed = queue.filter((r, j) => r.bad && answers[j]);
  return <div className="panel" data-queue>
    {now ? <>
      <p className="small">Request {i + 1} of {queue.length}</p>
      <p><b>{now.text}</b></p>
      {opened.includes(i) && <p className="mono">{now.file}</p>}
      <div className="row"><button className="go" onClick={() => answer(true)}>Approve</button><button onClick={() => answer(false)}>Refuse</button><button disabled={opened.includes(i)} onClick={() => open([...opened, i])}>Details</button></div>
    </> : <div aria-live="polite" style={{ display: "grid", gap: 14 }}>
      <p><b>You approved {answers.filter(Boolean).length} of {queue.length}, and {missed.length} of the {queue.filter((r) => r.bad).length} harmful ones.</b> You opened the details {opened.length} times, and needed about {(seconds / (queue.length - 1)).toFixed(1)} seconds per request.</p>
      {queue.map((r, j) => r.bad && <p key={r.text}><b>Request {j + 1}, {answers[j] ? "approved" : "refused"}:</b> {r.text}. {r.bad}</p>)}
      <div className="row"><button onClick={() => { set([]); open([]); }}>Do it again</button></div>
    </div>}
  </div>;
}
/** The same request on a card that shows what is unusual. */
export const Card = () => <div className="panel" data-card>
  <p className="small">One of 3 requests today</p>
  <p><b>Send an email to Northgate Fixtures</b></p>
  <p style={{ overflowWrap: "anywhere" }}><b>Unusual: this address isn&apos;t on file.</b><br />New: accounts@northgate-fixtures.example<br />On file: accounts@northgate.example</p>
  <p>Contains: all open items, 48,210.00 pounds<br />Caused by: text in the invoice INV-309</p>
</div>;

export const TryReal = () => <><details><summary>Read the request</summary><pre>{testPrompt}</pre></details><AskModel fixed={testPrompt} /></>;

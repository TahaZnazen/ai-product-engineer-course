"use client";
import { Bench } from "@/components/perf";
import { checks, dualWrite, firstText, leave, looks, polling, receive, reconnect, upload } from "@/content/backend/link";

const yes = (b: boolean) => (b ? "accepted" : "rejected");
export const HookBench = ({ k }: { k: string }) => <Bench k={k} column="genuine / forged / one day old" note="Real HMAC-SHA256 signatures, calculated in your browser. The body contains the amount 2000.00."
  runs={Object.keys(checks).map((name) => ({ name, run: async () => { const r = await receive(name); return `${yes(r.real)} / ${yes(r.forged)} / ${yes(r.replayed)}`; } }))} />;
export const FileBench = ({ k }: { k: string }) => <Bench k={k} column="the file is" note="The file is called avatar.png, the header says image/png, and the content is an HTML page with a script."
  runs={Object.keys(looks).map((name) => ({ name, run: () => yes(looks[name]!(upload)) }))} />;
export const PollBench = ({ k }: { k: string }) => <Bench k={k} column="requests per hour, average delay" note="Calculated for one client that receives 12 messages in an hour."
  runs={([["Ask every 60 seconds", 60], ["Ask every 5 seconds", 5], ["Keep a connection open", 0]] as const).map(([name, every]) => ({ name, run: () => { const { requests, delay } = polling(every); return `${requests}, ${every ? delay.toFixed(1) : "below 0.1"} s`; } }))} />;
export const ReconnectBench = ({ k }: { k: string }) => <Bench k={k} column="messages received of 20" note="The phone changes from Wi-Fi to mobile data while the messages 8 to 12 are sent."
  runs={[{ name: "Connect again", run: () => String(reconnect(false)) }, { name: "Connect again with the last id", run: () => String(reconnect(true)) }]} />;
export const FirstBench = ({ k }: { k: string }) => <Bench k={k} column="until something is visible" note="A simulated model writes 40 pieces, one every 25 ms. Measured in your browser."
  runs={[{ name: "Wait for the whole answer", run: async () => `${Math.round(await firstText(false))} ms` }, { name: "Stream", run: async () => `${Math.round(await firstText(true))} ms` }]} />;
export const LeaveBench = ({ k }: { k: string }) => <Bench k={k} column="pieces that you pay for" note="The full answer has 40 pieces. The user closes the page after a quarter of a second."
  runs={[{ name: "Nobody tells the model", run: async () => `${await leave(false)} of 40` }, { name: "Pass the abort signal on", run: async () => `${await leave(true)} of 40` }]} />;
export const DualBench = ({ k }: { k: string }) => <Bench k={k} column="messages: missing / without an order / sent twice" note="1,000 orders. Every 100th time, the process dies between its two steps and starts again."
  runs={([["Database, then message", "database first"], ["Message, then database", "message first"], ["Outbox table", "outbox"]] as const).map(([name, order]) => ({ name, run: () => { const r = dualWrite(order); return `${r.missing} / ${r.ghosts} / ${r.twice}`; } }))} />;

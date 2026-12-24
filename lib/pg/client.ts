import type { Result } from "../runner/run-tests.ts";
import type { Reply } from "./engine.ts";

const LIMIT = 30_000;
type Waiting = { done: (v: any) => void; fail: (e: Error) => void };
let worker: Promise<Worker> | undefined;
let owner: string | undefined; // the playground whose changes are in the database now
let changed = false; // something was written since the last reset
let count = 0;
const onlyReads = (sql: string) => /^(?:\s|--[^\n]*\n)*(?:select|explain)\b/i.test(sql) && !/\b(?:insert|update|delete)\b/i.test(sql);
const waiting = new Map<number, Waiting>();

const load = async (path: string) => { const r = await fetch(path); if (!r.ok) throw new Error(`${path} did not load`); return r.arrayBuffer(); };
function stop(why: Error) {
  void worker?.then((w) => w.terminate(), () => {});
  worker = owner = undefined;
  waiting.forEach((w) => w.fail(why));
  waiting.clear();
}
async function start() {
  const [script, pg, initdb, data] = await Promise.all(["pg/worker.js", "pg/pglite.wasm", "pg/initdb.wasm", "pg/files.bin"].map(load));
  const url = URL.createObjectURL(new Blob([script!], { type: "text/javascript" }));
  const w = new Worker(url);
  w.onmessage = ({ data: { n, reply, failed } }) => { const x = waiting.get(n); waiting.delete(n); if (failed) x?.fail(new Error(failed)); else x?.done(reply); };
  w.onerror = (e) => stop(new Error(e.message || "The database stopped."));
  await send(w, { start: { pg, initdb, data } });
  URL.revokeObjectURL(url);
  return w;
}
function send(w: Worker, ask: object) {
  const n = ++count;
  return new Promise<any>((done, fail) => { waiting.set(n, { done, fail }); w.postMessage({ n, ...ask }); });
}
async function ask(what: object) {
  worker ??= start();
  let w: Worker;
  try { w = await worker; } catch (e) { stop(e as Error); throw e; }
  const timer = setTimeout(() => stop(new Error("Stopped after 30 seconds. The query was too large. The database starts again with fresh data.")), LIMIT);
  try { return await send(w, what); } finally { clearTimeout(timer); }
}
/** Playgrounds share one database. You get fresh data when you come from another one, and with `fresh`. */
export async function runSql(id: string, sql: string, setup = "", fresh = false): Promise<Reply> {
  if (owner !== id || (fresh && changed)) { await ask({ reset: setup }); owner = id; changed = false; }
  const reply: Reply = await ask({ run: sql });
  changed ||= !!reply.error || !reply.answers.every((a) => onlyReads(a.sql));
  return reply;
}
export const forget = () => { owner = undefined; };
export async function runSqlLab(id: string, source: string): Promise<Result> {
  owner = undefined;
  try { return await ask({ lab: [id, source] }); } catch (e) { return { logs: [], tests: [], crash: (e as Error).message }; }
}

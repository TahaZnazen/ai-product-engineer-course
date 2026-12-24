import type { PGlite } from "@electric-sql/pglite";
import { seed } from "../../content/db/seed.ts";
import { sqlLabs } from "../../content/db/labs.ts";
import type { Result } from "../runner/run-tests.ts";
import { split } from "./split.ts";

export type Row = Record<string, unknown>;
export type Answer = { sql: string; fields: string[]; rows: Row[]; count: number; changed: number; ms: number };
export type Reply = { answers: Answer[]; error?: string };
/** What a test of an exercise can use. */
export type Probe = { answer: Answer | undefined; source: string; sql: (q: string) => Promise<Row[]>; plan: (q: string) => Promise<{ text: string; pages: number }> };

const SHOWN = 50;
const show = (v: unknown) => (v instanceof Date ? v.toISOString().replace(".000Z", "Z") : typeof v === "bigint" ? v.toString() : v);

/** Used by the worker in the page and by the tests in Node, so both run the same code. */
export function engine(db: PGlite) {
  const run = async (script: string, limit = SHOWN): Promise<Reply> => {
    const answers: Answer[] = [];
    for (const sql of split(script)) {
      const from = performance.now();
      try {
        const r = (await db.exec(sql)).at(-1);
        const ms = performance.now() - from;
        answers.push({ sql, fields: r?.fields.map((f) => f.name) ?? [], rows: (r?.rows ?? []).slice(0, limit).map((x) => Object.fromEntries(Object.entries(x as Row).map(([k, v]) => [k, show(v)]))), count: r?.rows.length ?? 0, changed: r?.affectedRows ?? 0, ms });
      } catch (e) {
        const { message, hint, detail } = e as { message: string; hint?: string; detail?: string };
        return { answers, error: [message, detail, hint && `Hint: ${hint}`].filter(Boolean).join("\n") };
      }
    }
    return { answers };
  };
  const must = async (script: string) => { const r = await run(script, 1e6); if (r.error) throw new Error(r.error); return r.answers.at(-1); };
  /** Back to the start: end an open transaction, then load the shop again. */
  const reset = async (setup = "") => { await run("rollback"); await must(`reset all; ${seed}; ${setup}`); };
  const plan = async (q: string) => {
    const text = ((await must(`explain (analyze, buffers, costs off, timing off, summary off) ${q}`))?.rows ?? []).map((r) => r["QUERY PLAN"]).join("\n");
    const first = /Buffers: shared([^\n]*)/.exec(text.split("Planning:")[0]!)?.[1] ?? ""; // the top line contains everything below it
    return { text, pages: [...first.matchAll(/(?:hit|read)=(\d+)/g)].reduce((n, m) => n + +m[1]!, 0) };
  };
  const lab = async (id: string, source: string): Promise<Result> => {
    const { setup, tests } = sqlLabs[id]!;
    await reset(setup);
    const r = await run(source, 1e6);
    if (r.error) return { logs: [], tests: [], crash: `The database says: ${r.error}` };
    await run("commit"); // an exercise may leave a transaction open; without one this only gives a warning
    const probe: Probe = { answer: r.answers.at(-1), source, sql: async (q) => (await must(q))?.rows ?? [], plan };
    const result: Result = { logs: [], tests: [] };
    for (const t of tests) {
      try { await t.run(probe); result.tests.push({ name: t.name }); }
      catch (e) { result.tests.push({ name: t.name, error: e instanceof Error ? e.message : String(e) }); }
    }
    return result;
  };
  return { run, reset, plan, lab };
}

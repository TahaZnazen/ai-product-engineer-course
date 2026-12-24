import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, test } from "vitest";
import { sqlLabs } from "../content/db/labs.ts";
import { designs } from "../content/db/designs.ts";
import { playgrounds } from "../content/db/playgrounds.ts";
import { engine } from "../lib/pg/engine.ts";

let db: ReturnType<typeof engine>;
beforeAll(async () => { db = engine(await PGlite.create()); }, 60_000);

describe.each(Object.keys(sqlLabs))("%s", (id) => {
  test("the answer passes every test", async () => {
    const r = await db.lab(id, sqlLabs[id]!.solution);
    expect(r.crash).toBeUndefined();
    expect(r.tests.filter((t) => t.error)).toEqual([]);
  }, 30_000);
  test("the starting text does not pass already", async () => {
    const r = await db.lab(id, sqlLabs[id]!.start);
    expect(r.crash !== undefined || r.tests.some((t) => t.error)).toBe(true);
  }, 30_000);
});

/** Every example in the text runs. The ones that must fail say so. Numbers in the text are checked with `pages` and `shows`. */
describe.each(Object.entries(playgrounds))("playground %s", (_, p) => {
  test("examples", async () => {
    for (const e of p.examples) {
      await db.reset(p.setup);
      const r = await db.run(e.sql);
      if (e.fails) expect(r.error, e.name).toContain(e.fails); else expect(r.error, e.name).toBeUndefined();
      const text = r.answers.map((a) => a.rows.map((x) => Object.values(x).join(" ")).join("\n")).join("\n");
      for (const s of e.shows ?? []) expect(text, e.name).toContain(s);
      if (e.none) expect(r.answers.at(-1)!.count, e.name).toBe(0);
      const pages = r.answers.filter((a) => a.fields[0] === "QUERY PLAN").map((a) => { const t = a.rows.map((x) => String(x["QUERY PLAN"])); const top = t.slice(0, Math.max(1, t.findIndex((l) => l.startsWith("Planning")))).find((l) => l.includes("Buffers: shared")) ?? ""; return [...top.matchAll(/(?:hit|read)=(\d+)/g)].reduce((n, m) => n + +m[1]!, 0); });
      if (e.pages) expect(pages, e.name).toEqual(e.pages);
    }
  }, 60_000);
});

describe.each(Object.entries(designs))("design %s", (_, d) => {
  test("its tables can be created, and each decision has a choice that works", async () => {
    await db.reset();
    expect((await db.run(d.tables)).error).toBeUndefined();
    for (const x of d.decisions) expect(x.o.filter((o) => o[1] === "works"), x.q).toHaveLength(1);
  }, 30_000);
});

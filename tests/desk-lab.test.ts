import { expect, test } from "vitest";
import { measure, type Loop } from "../public/desk-lab.ts";

/** The lab of lesson 4 can be solved, and the page quotes these numbers. */
const naive: Loop = async (id, model, tools) => {
  const results: string[] = [];
  for (;;) {
    const step = model(results);
    if ("done" in step) return step.done;
    results.push(await tools.run(step.call));
  }
};
type Protections = { text: boolean; key: boolean; check: boolean };
const loop = (p: Protections): Loop => async (id, model, tools) => {
  const results: string[] = [];
  for (let n = 0; n < 40; n++) {
    const step = model(results);
    if ("done" in step) {
      if (!p.check || tools.saved(id).length) return step.done;
      results.push(...results.splice(0).filter((r) => !r.startsWith("error"))); // it isn't true, so it goes on with the good results
      continue;
    }
    try { results.push(await tools.run(p.key && step.call.tool === "save_proposal" ? { ...step.call, key: `${id}-proposal` } : step.call)); }
    catch (e) { if (!p.text) throw e; results.push(`error: ${(e as Error).message}`); }
  }
  throw new Error("step limit");
};

test("without failures, the naive loop is right every time", async () => expect((await measure(naive, 0)).casesAlwaysRight).toBe(30));
test("the naive loop crashes, and errors as text alone cause double and missing proposals", async () => {
  const a = await measure(naive), b = await measure(loop({ text: true, key: false, check: false }));
  console.log("naive", a, "errors as text", b);
  expect(a.casesAlwaysRight).toBeLessThan(5);
  expect(a.crashed).toBeGreaterThan(40);
  expect(b.crashed).toBe(0);
  expect(b.twice).toBeGreaterThan(0);
  expect(b.nothing).toBeGreaterThan(0);
});
test("with all protections, 30 of 30 cases are right on all three tries, for many seeds", async () => {
  for (let seed = 1; seed <= 20; seed++) expect(await measure(loop({ text: true, key: true, check: true }), 0.2, 3, seed)).toMatchObject({ right: 90, casesAlwaysRight: 30 });
});

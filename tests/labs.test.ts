import { transform } from "sucrase";
import { describe, expect, test } from "vitest";
import * as zod from "zod";
import { labs } from "../content/labs/index.ts";
import { runTests } from "../lib/runner/run-tests.ts";

const go = (id: string, source: string) =>
  runTests(labs[id]!, new Function("exports", "require", "module", "console", transform(source, { transforms: ["typescript", "imports"], production: true }).code) as never, { zod });

describe.each(Object.keys(labs))("%s", (id) => {
  test("the answer passes every test", async () => {
    const r = await go(id, labs[id]!.solution);
    expect(r.crash).toBeUndefined();
    expect(r.tests.filter((t) => t.error)).toEqual([]);
  });
  test("the starting code runs, and does not pass already", async () => {
    const r = await go(id, labs[id]!.start);
    expect(r.crash).toBeUndefined();
    expect(r.tests.some((t) => t.error)).toBe(true);
  });
});

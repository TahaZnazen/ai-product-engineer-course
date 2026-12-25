import { expect, test } from "vitest";
import { buildTime, careless, caught, deploy, logs, mutants, naive, ordered, pages, search, shipping, shutdown, suites, waits } from "../content/backend/ops.ts";

/** What content/backend/operations.tsx says about the experiments in the page. */
test("settings that are read without a check", async () => {
  const c = naive({ DEBUG: "false", TIMEOUT_MS: "30s" });
  expect([c.debug, c.timeout, c.auth]).toEqual([true, NaN, "Bearer undefined"]);
  expect(await waits(NaN)).toBeLessThan(50);
});
test("all suites pass with the right function, and find 0, 3 and 6 mistakes", () => {
  for (const s of Object.values(suites)) s(shipping);
  expect(mutants).toHaveLength(6);
  expect(Object.keys(suites).map(caught)).toEqual([0, 3, 6]);
});
test("200 tests that fail by chance in 0.5%: 63% of the runs are red", () => expect(Math.round((1 - 0.995 ** 200) * 100)).toBe(63));
test("the order of the layers decides whether dependencies are installed again", () => expect([buildTime(careless, "code"), buildTime(ordered, "code"), buildTime(ordered, "dependencies")]).toEqual([81, 21, 82]));
test("only expand and contract has neither errors nor wrong names", () => {
  expect(deploy("Rename, then deploy").errors).toBeGreaterThan(0);
  expect(deploy("Deploy, then rename").errors).toBeGreaterThan(0);
  const third = deploy("Add a column, switch the code"), fourth = deploy("Expand and contract");
  expect([third.errors, third.wrong > 0, fourth.errors, fourth.wrong]).toEqual([0, true, 0, 0]);
});
test("a graceful shutdown loses nothing", async () => expect([await shutdown(0), (await shutdown(110)) > 0, await shutdown(9999)]).toEqual([20, true, 0]));
test("the logs lead from the error to the Swiss tax service", () => {
  expect(search("r-42").map((x) => x.msg)).toContain("tax provider timed out");
  const failed = [...new Set(search("status 500").filter((x) => x.status === 500).map((x) => x.request_id))];
  expect(failed.map((id) => logs.find((x) => x.request_id === id)!.country)).toEqual(["CH", "CH"]);
  expect(logs.filter((x) => x.country === "CH").map((x) => x.request_id)).toEqual(failed);
});
test("alerts: the CPU rule misses the outage, any error calls all day, the rate calls once", () => {
  expect(pages("CPU above 80%")).toEqual({ calls: 6, after: undefined });
  expect(pages("Any error")).toEqual({ calls: 30, after: 1 });
  expect(pages("Over 2% errors for 5 minutes")).toEqual({ calls: 1, after: 5 });
});

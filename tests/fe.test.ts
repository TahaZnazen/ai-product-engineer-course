import { expect, test } from "vitest";
import { copyUser, loop, pages, search } from "../content/front/fe.ts";

/** What the course "Frontend" says about its experiments. Those that need a page are checked in tests/play.e2e.mjs. */
test("var: one variable for the loop. let: one for each round", async () => expect([await loop("var"), await loop("let")]).toEqual(["3, 3, 3", "0, 1, 2"]));
test("copies: the spread copies one level", () => expect([copyUser("="), copyUser("spread"), copyUser("structuredClone")]).toEqual(["Bo, Rome", "Ada, Rome", "Ada, Bern"]));
test("search: the slowest answer wins, unless old ones are ignored", async () => {
  const [all, ignore, wait] = await Promise.all([search("show every answer"), search("ignore old answers"), search("wait, then cancel")]);
  expect(all).toEqual({ shown: "be", requests: 3 });
  expect(ignore).toEqual({ shown: "bern", requests: 3 });
  expect(wait).toEqual({ shown: "bern", requests: 1 });
});
test("pages: the browser-rendered one is visible last, a static one first", () => {
  const see = Object.values(pages).map((p) => p.see);
  expect(see[0]).toBe(Math.max(...see));
  expect(pages["At build time (SSG)"].see).toBe(Math.min(...see));
});

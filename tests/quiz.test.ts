import { expect, test } from "vitest";
import { backend } from "@/content/backend/course";
import { databases } from "@/content/db/course";
import { frontend } from "@/content/front/course";
import { areas, byId, pool } from "@/content/quiz/pool";
import { system } from "@/content/system/course";
import { questionsOf, resultOf } from "@/lib/level";
import { plan, today } from "@/lib/progress";

const parts = [backend, databases, frontend, system].flatMap((c) => c.sections.flatMap((s) => s.parts.map((p) => p.id)));
const newer = pool.filter((q) => q.id.startsWith("q."));

test("every question has one right answer, an own id and reasons", () => {
  expect(byId.size).toBe(pool.length);
  for (const q of pool) {
    expect(q.o.filter((o) => o[2]), q.id).toHaveLength(1);
    expect(new Set(q.o.map((o) => o[0])).size, q.id).toBe(q.o.length);
    for (const o of q.o) expect(o[1].length, `${q.id}: ${o[0]}`).toBeGreaterThan(8);
  }
});
test("every part of the four courses has a question, and every question a part", () => {
  const asked = new Set(newer.map((q) => q.part));
  expect(parts.filter((id) => !/-(quiz|deep)/.test(id) && !asked.has(id))).toEqual([]);
  expect(newer.filter((q) => !parts.includes(q.part!)).map((q) => q.id)).toEqual([]);
});
test("the length doesn't give the right answer away", () => {
  const right = (o: (typeof pool)[0]["o"]) => o.find((x) => x[2])![0].length;
  const longest = newer.filter((q) => right(q.o) === Math.max(...q.o.map((x) => x[0].length))).length / newer.length;
  const shortest = newer.filter((q) => right(q.o) === Math.min(...q.o.map((x) => x[0].length))).length / newer.length;
  console.log(`right is longest: ${Math.round(longest * 100)}%, shortest: ${Math.round(shortest * 100)}%`);
  expect(longest).toBeLessThan(0.45);
  expect(shortest).toBeLessThan(0.45);
});
test("repeating: 3, 7, 21 and 60 days, and tomorrow after a mistake", () => {
  let now: { n: number; due: number } | undefined;
  const got: number[] = [];
  for (let i = 0; i < 5; i++) { now = plan(now, true, 100); got.push(now.due - 100); }
  expect(got).toEqual([3, 7, 21, 60, 60]);
  expect(plan(now, false, 100)).toEqual({ n: 0, due: 101 });
  expect(today(new Date(2026, 0, 2, 0, 5)) - today(new Date(2026, 0, 1, 23, 55))).toBe(1);
});
test("the level test: two questions, then harder or easier ones", () => {
  const ask = { 1: ["a", "b"], 2: ["c", "d", "e"], 3: ["f", "g"] };
  const say = (yes: string[], all = "abcdefg") => (id: string) => (all.includes(id) ? yes.includes(id) : undefined);
  expect(questionsOf({ ask }, say([], ""))).toEqual(["c", "d"]);
  expect(questionsOf({ ask }, say(["c", "d"]))).toEqual(["c", "d", "f", "g"]);
  expect(questionsOf({ ask }, say(["c"]))).toEqual(["c", "d", "a", "b"]);
  expect([["c", "d", "f", "g"], ["c", "d", "f"], ["c", "a", "b"], ["a"]].map((yes) => resultOf({ ask }, say(yes)))).toEqual(["senior", "solid", "basics", "start"]);
  expect(resultOf({ ask }, say(["c", "d"], "cdf"))).toBeUndefined();
});
test("every area has questions of each level, and all of them exist", () => {
  for (const a of areas) for (const level of [1, 2, 3] as const) {
    expect(a.ask[level].length, `${a.id} ${level}`).toBeGreaterThanOrEqual(2);
    for (const id of a.ask[level]) expect(byId.has(id), id).toBe(true);
    for (const round of [0, 1, 2]) expect(new Set(questionsOf(a, () => true, round)).size, a.id).toBe(4);
  }
});
test("backticks come in pairs", () => {
  for (const q of newer) for (const t of [q.q as string, ...q.o.flatMap((o) => [o[0], o[1]])]) expect(t.split("`").length % 2, t).toBe(1);
});

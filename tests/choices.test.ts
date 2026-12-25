import { readdirSync, readFileSync } from "node:fs";
import { isValidElement, type ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { mixed } from "@/components/blocks";
import { missing } from "@/components/open";
import { firstTries, Guess, Story, type Screen } from "@/components/story";
import { backend } from "@/content/backend/course";
import { databases } from "@/content/db/course";
import { designs } from "@/content/db/designs";
import { frontend } from "@/content/front/course";
import { agentsDeep, evaluation } from "@/content/deep/lessons";
import { lesson5 } from "@/content/lesson5";
import { lesson6 } from "@/content/lesson6";
import { lesson7 } from "@/content/lesson7";
import { system } from "@/content/system/course";

/** Nobody should find the right answer by its length or its place. With three choices, chance is about a third. */
const limit = 0.4;
type Props = Record<string, unknown>;
type Found = { at: string; texts: string[]; right?: number; inOrder?: boolean };

/** Every Guess in the parts in steps, found in the elements themselves, without drawing them. */
function guesses() {
  const found: Found[] = [];
  const walk = (node: ReactNode, at: string): void => {
    if (Array.isArray(node)) return node.forEach((x: ReactNode) => walk(x, at));
    if (!isValidElement<Props>(node)) return;
    const { type, props } = node;
    if (type === Story) return (props.screens as Screen[]).forEach((s) => walk(s.body, props.id as string));
    if (type === Guess) { const p = props as Parameters<typeof Guess>[0]; found.push({ at: `${at}.${p.k}`, texts: p.o.map(([t]) => t), right: p.right, inOrder: p.inOrder }); return; }
    // The body of a part is a small component around its Story. Widgets with state fail here, and have no Guess inside.
    if (typeof type === "function") { try { walk((type as (p: Props) => ReactNode)(props), at); } catch { /* a widget */ } }
    walk(props.children as ReactNode, at);
  };
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
  for (const p of [...[databases, backend, frontend, system].flatMap((c) => c.sections.flatMap((s) => s.parts)), ...lesson5.parts, ...lesson6.parts, ...lesson7.parts, ...evaluation, ...agentsDeep]) walk(p.body, p.id);
  quiet.mockRestore();
  return found;
}
const all = guesses();
const decided = all.filter((g): g is Found & { right: number } => g.right !== undefined);
/** A tie counts as longest, so the measured share is rather too high than too low. */
const longest = (texts: string[], right: number) => texts[right]!.length === Math.max(...texts.map((t) => t.length));
const share = (name: string, list: { at: string; texts: string[]; right: number }[]) => {
  const long = list.filter((x) => longest(x.texts, x.right));
  const text = `${name}: the right choice is the longest in ${long.length} of ${list.length} (${Math.round((long.length / list.length) * 100)}%)`;
  console.log(text);
  expect(long.length / list.length, `${text}. Shorten some of them, and move the detail into the explanation: ${long.map((x) => x.at).join(", ")}`).toBeLessThanOrEqual(limit);
};

test("every Guess in the content is measured", () => {
  const files = readdirSync("content", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx"));
  expect(all.length).toBe(files.reduce((n, f) => n + (readFileSync(`content/${f}`, "utf8").match(/<Guess /g)?.length ?? 0), 0));
  expect(new Set(all.map((g) => g.at)).size).toBe(all.length);
});

test("Guess: length does not give the right choice away", () => share("Guess", decided));

test("decisions: exactly one choice works, and length does not give it away", () => {
  const list = Object.entries(designs).flatMap(([id, d]) => d.decisions.map((x, i) => {
    expect(x.o.filter((o) => o[1] === "works").length, `${id}, decision ${i + 1}`).toBe(1);
    return { at: `${id} ${i + 1}`, texts: x.o.map((o) => o[0]), right: x.o.findIndex((o) => o[1] === "works") };
  }));
  share("decisions", list);
});

test("Guess: the place on the screen does not give the right choice away", () => {
  for (const n of [2, 3]) {
    const list = decided.filter((g) => g.texts.length === n && !g.inOrder);
    const places = Array.from({ length: n }, (_, place) => list.filter((g) => mixed(g.at, n)[place] === g.right).length);
    console.log(`Guess with ${n} choices: the right one is at place 1 to ${n} in`, places.join(", "));
    for (const p of places) expect(p / list.length).toBeLessThan(n === 2 ? 0.7 : 0.5);
  }
});

test("inOrder is only for choices that are a series of numbers", () => {
  for (const g of all.filter((x) => x.inOrder)) for (const t of g.texts) expect(t, g.at).toMatch(/\d|More than/);
});

test("the first tries of a story", () => {
  const picks = { "dbw.a.x": 1, "dbw.a.x.ok": 1, "dbw.a.x.try1": 0, "dbw.a.y.0.try1": 1, "dbw.a.y.1.try1": 1, "dbw.a.old": 2, "dbw.ab.z.try1": 1 };
  expect(firstTries("a", picks)).toEqual([2, 3]);
});

test("the line about what is missing", () => {
  expect(missing({})).toBe("");
  expect(missing({ a: { kind: "question", left: 0 } })).toBe("");
  expect(missing({ a: { kind: "step", left: 1 } })).toBe("1 step is open");
  expect(missing({ a: { kind: "question", left: 2 }, b: { kind: "exercise", left: 1 }, c: { kind: "question", left: 1 } })).toBe("3 questions and 1 exercise are open");
});

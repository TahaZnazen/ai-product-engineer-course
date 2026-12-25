import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { describe, expect, test } from "vitest";
import { asText, contracts, questions, type Kind } from "../content/retrieval/contracts.ts";
import { both, byMeaning, byWords, costs, cut, found, isNeeded, quotes, recall, tokens, withFilter, type Chunk, type Cut } from "../content/retrieval/search.ts";
import { snippets } from "../content/snippets.ts";
import { makeEmbed, pieces } from "../lib/embed.ts";

/** Every measured number in content/lesson6.tsx. */
const vocabulary = readFileSync("public/embed/vocabulary.txt", "utf8").split("\n");
const embed = makeEmbed(vocabulary, new Int8Array(readFileSync("public/embed/table.bin")));
const make = { words: byWords, meaning: (c: Chunk[]) => byMeaning(c, embed), both: (c: Chunk[]) => both(byWords(c), byMeaning(c, embed)) };
const titled = cut("titled"), words = make.words(titled), meaning = make.meaning(titled), hybrid = make.both(titled), filter = withFilter(titled, make.both);
const p = (n: number) => Math.round(n * 100);
const top = (hits: { chunk: Chunk }[], n = 0) => `${hits[n]?.chunk.contract} ${hits[n]?.chunk.has}`;

test("the data: 30 contracts, 60 questions, every needed passage exists", () => {
  expect([contracts.length, titled.length, questions.length]).toEqual([30, 300, 60]);
  expect(new Set(contracts.map((c) => c.id)).size).toBe(30);
  for (const kind of ["number", "supplier", "meaning", "exception", "none"] as Kind[]) expect(questions.filter((q) => q.kind === kind)).toHaveLength(12);
  for (const q of questions) for (const [id, topic] of q.need) expect(titled.some((c) => c.contract === id && c.has.includes(topic)), q.q).toBe(true);
  expect(Math.round(tokens(contracts.map(asText).join("\n")) / 1000)).toBe(15);
  expect(tokens(asText(contracts[0]!))).toBeCloseTo(500, -2);
});
test("the tokenizer: known pieces, and unknown words are left out", () => {
  const known = new Map(vocabulary.map((w, i) => [w, i]));
  expect(pieces("Footwear, café!", known).map((i) => vocabulary[i])).toEqual(["foot", "##wear", ",", "cafe", "!"]);
  expect(vocabulary.length).toBeGreaterThan(29_400);
});
test("first failure: without its number, the clause of another contract wins", () => {
  const hits = make.meaning(cut("section"))("What is the early payment discount in CT-2291?", 3);
  expect(top(hits)).toBe("CT-2702 discount");
  expect(hits[0]!.chunk.text).toContain("1%");
  expect(hits.some((h) => h.chunk.contract === "CT-2291")).toBe(false);
});
test("cutting: 13%, 23% and 75%", () => expect((["size", "section", "titled"] as Cut[]).map((how) => p(recall(make.both(cut(how)), 5)))).toEqual([13, 23, 75]));
test("words 67%, meaning 69%, both 75%, with the filter 77%", () => expect([words, meaning, hybrid, filter].map((s) => p(recall(s, 5)))).toEqual([67, 69, 75, 77]));
test("other words: 42, 58 and 58%. Numbers: 83% and 92% with the filter", () => {
  expect([words, meaning, hybrid].map((s) => p(recall(s, 5, "meaning")))).toEqual([42, 58, 58]);
  expect([meaning, hybrid, filter].map((s) => p(recall(s, 5, "number")))).toEqual([58, 83, 92]);
  expect(p(recall(filter, 5, "meaning"))).toBe(58);
});
test("first 5, 10 and 20: 75, 88 and 92%", () => expect([5, 10, 20].map((k) => p(recall(hybrid, k)))).toEqual([75, 88, 92]));
test("footwear: not found by words, first by meaning, fourth with both", () => {
  const q = questions.find((x) => x.q.includes("footwear"))!;
  expect(found(q, words(q.q, 3))).toBe(false);
  expect(top(meaning(q.q))).toBe("CT-2433 special");
  expect(hybrid(q.q).findIndex((h) => isNeeded(q, h.chunk))).toBe(3);
});
test("the number: first by words, not in the first three by meaning, and an unknown number finds nothing", () => {
  const q = questions.find((x) => x.q.includes("CT-3312"))!;
  expect(top(words(q.q))).toBe("CT-3312 end");
  expect(found(q, meaning(q.q, 3))).toBe(false);
  expect(filter("What does CT-2292 say about discounts?")).toEqual([]);
  expect(filter("What is the early payment discount in CT-2291?").every((h) => h.chunk.contract === "CT-2291")).toBe(true);
});
test("dead flowers: the right contract first, the right clause fourth", () => {
  const hits = meaning("Which supplier exchanges dead flowers?");
  expect([top(hits), top(hits, 3)]).toEqual(["CT-1799 returns", "CT-1799 special"]);
});
test("no score separates questions with and without an answer", () => {
  const best = (none: boolean) => questions.filter((q) => (q.kind === "none") === none).map((q) => meaning(q.q, 1)[0]!.score);
  const [no, yes] = [best(true), best(false)];
  expect([Math.min(...no), Math.max(...no), Math.min(...yes), Math.max(...yes)].map((x) => x.toFixed(2))).toEqual(["0.31", "0.65", "0.30", "0.75"]);
  expect(meaning("Does any contract allow payment in bitcoin?", 1)[0]!.score).toBeGreaterThan(meaning("Who guarantees fair salaries for its workers?", 1)[0]!.score);
});
test("Northgate in Glasgow needs the rule and the exception", () => {
  const q = questions.find((x) => x.q.includes("Glasgow"))!;
  expect(q.need).toEqual([["CT-2291", "late"], ["CT-2291", "special"]]);
  expect(found(q, hybrid(q.q, 1))).toBe(false);
  expect(found(q, filter("Northgate brought the shelving to our shop in Glasgow three days late. Can we deduct something under CT-2291?", 5))).toBe(true);
});
test("costs: 15,000 and 200,000 tokens, and the manual of the quiz", () => {
  expect(costs(15_000, true).cached).toBeCloseTo(0.003, 5);
  expect(costs(200_000, true)).toEqual({ all: 0.8, cached: 0.04, search: 0.024 });
  expect(costs(25_000, true).cached).toBeCloseTo(0.005, 5);
});
test("quotes: only the correct one passes", () => expect(quotes.map((q) => q.check())).toEqual(["quote found", "quote is not in this contract", "quote is not in this contract", "no such contract"]));

describe("hybrid.sql in a real Postgres with pgvector", () => {
  test("runs as shown, respects the permission and the filter, and finds the clauses", async () => {
    const db = new PGlite({ extensions: { vector } });
    const [setup, query] = snippets["hybrid.sql"].split(/^-- The query.*$/m) as [string, string];
    await db.exec(setup);
    const list = (v: Float32Array) => `[${[...v].join(",")}]`;
    for (const c of titled) await db.query("insert into passages (team_id, contract, clause, body, embedding) values ($1, $2, $3, $4, $5)", [contracts.findIndex((x) => x.id === c.contract) % 2, c.contract, c.title, c.text, list(embed(c.text))]);
    const ask = async (q: string, teams: number[], contract: string | null = null) => (await db.query<{ contract: string; clause: string }>(query, [q, list(embed(q)), teams, contract])).rows;
    expect((await ask("What is the early payment discount in CT-2291?", [0, 1], "CT-2291"))[0]).toMatchObject({ contract: "CT-2291", clause: "5. Early payment discount" });
    expect((await ask("Who changes footwear that does not fit?", [0, 1])).map((r) => r.contract)).toContain("CT-2433");
    const mine = await ask("late delivery", [1]);
    expect(mine).toHaveLength(5);
    for (const r of mine) expect(contracts.findIndex((x) => x.id === r.contract) % 2).toBe(1);
  }, 60_000);
});

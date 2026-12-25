import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const doc = "Contract CT-2291\n\n1. Payment terms\nInvoices are due after 45 days.\n\n2. Discount\n3% within 10 days.\nIt counts from receipt.\n";
type Piece = { heading: string; text: string; start: number; end: number };

export const lesson6: Record<string, Lab> = {
  "l6-chunk": {
    title: "one piece per section",
    start: `type Piece = { heading: string; text: string; start: number; end: number };

// Cuts a document into sections. A heading is a line that starts with a number,
// a dot and a space: "3. Late delivery".
// - text: title + "\\n" + heading + "\\n" + body, so the piece is understandable alone.
//   Spaces and empty lines at the ends of the body are removed.
// - start and end: where the section (heading and body) is in the original document.
//   document.slice(start, end) begins with the heading. end is where the next heading starts.
// - What stands before the first heading is left out. A section without a body is left out.
export function chunk(document: string, title: string): Piece[] {
  return [{ heading: "", text: document.slice(0, 100), start: 0, end: 100 }];
}

const text = "Contract\\n\\n1. Payment\\nDue after 45 days.\\n\\n2. Discount\\n3% within 10 days.";
console.log(chunk(text, "CT-2291, Northgate"));
`,
    hints: ["Find all headings with their positions: [...document.matchAll(/^\\d+\\. .+$/gm)]. Each match has an index.", "A section goes from the index of its heading to the index of the next heading, or to document.length.", "The body is document.slice(start + heading.length, end).trim(). If it's empty, skip this section."],
    solution: `type Piece = { heading: string; text: string; start: number; end: number };

export function chunk(document: string, title: string): Piece[] {
  const headings = [...document.matchAll(/^\\d+\\. .+$/gm)];
  return headings.flatMap((h, i) => {
    const heading = h[0];
    const start = h.index;
    const end = headings[i + 1]?.index ?? document.length;
    const body = document.slice(start + heading.length, end).trim();
    return body ? [{ heading, text: title + "\\n" + heading + "\\n" + body, start, end }] : [];
  });
}`,
    tests: [
      { name: "one piece for each section, with the title in front", run: (m) => same((fn(m, "chunk")(doc, "CT-2291, Northgate") as Piece[]).map((p) => p.text), ["CT-2291, Northgate\n1. Payment terms\nInvoices are due after 45 days.", "CT-2291, Northgate\n2. Discount\n3% within 10 days.\nIt counts from receipt."], "Texts") },
      { name: "the heading is known separately", run: (m) => same((fn(m, "chunk")(doc, "x") as Piece[]).map((p) => p.heading), ["1. Payment terms", "2. Discount"], "Headings") },
      { name: "positions lead back to the original", run: (m) => { const p = fn(m, "chunk")(doc, "x") as Piece[]; same(p.map((x) => doc.slice(x.start, x.end).startsWith(x.heading)), [true, true], "slice(start, end) begins with the heading"); same([p[0]!.end === p[1]!.start, p[1]!.end], [true, doc.length], "First end = second start, and the last end"); } },
      { name: "a number inside a sentence is no heading", run: (m) => same((fn(m, "chunk")("1. Terms\nSee clause 2. It says 3% after\n45 days.\n", "x") as Piece[]).length, 1, "Number of pieces") },
      { name: "a section without a body is left out", run: (m) => same((fn(m, "chunk")("1. Reserved\n\n2. Prices\nFixed.", "x") as Piece[]).map((p) => p.heading), ["2. Prices"], "Headings") },
      { name: "a document without headings gives no pieces", run: (m) => same(fn(m, "chunk")("Only one letter.", "x"), [], "Pieces") },
    ],
  },
  "l6-fuse": {
    title: "reciprocal rank fusion",
    start: `// Combines several result lists into one. Each list contains ids, the best first.
// An id gets 1 / (c + place) from every list that contains it. The first place is 1.
// Returns the ids with the highest sums, at most \`k\`, the best first.
// If two sums are equal, the id that appeared first (in list order) stays in front.
// If an id is twice in one list, only its best place counts.
export function fuse(lists: string[][], k: number, c = 60): string[] {
  return lists.flat().slice(0, k);
}

console.log(fuse([["b", "x", "a"], ["y", "z", "w", "a"]], 3)); // a is in both lists, so it wins
`,
    hints: ["Use a Map from the id to its sum. Go through every list with its index i: the place is i + 1.", "To ignore repetitions inside one list, go through [...new Set(list)]... but then the places move. Better: remember the ids that you have seen in this list, and skip them.", "[...sums].sort((a, b) => b[1] - a[1]).slice(0, k).map(([id]) => id). Sorting keeps the order of equal values, and a Map keeps the order of insertion."],
    solution: `export function fuse(lists: string[][], k: number, c = 60): string[] {
  const sums = new Map<string, number>();
  for (const list of lists) {
    const seen = new Set<string>();
    list.forEach((id, i) => {
      if (seen.has(id)) return;
      seen.add(id);
      sums.set(id, (sums.get(id) ?? 0) + 1 / (c + i + 1));
    });
  }
  return [...sums].sort((a, b) => b[1] - a[1]).slice(0, k).map(([id]) => id);
}`,
    tests: [
      { name: "good in both lists beats excellent in one", run: (m) => same(fn(m, "fuse")([["b", "x", "a"], ["y", "z", "w", "a"]], 1), ["a"], "The best id") },
      { name: "one list stays as it is", run: (m) => same(fn(m, "fuse")([["a", "b", "c"]], 3), ["a", "b", "c"], "Ids") },
      { name: "returns at most k", run: (m) => same(fn(m, "fuse")([["a", "b", "c"], ["d", "e"]], 2), ["a", "d"], "Ids") },
      { name: "equal sums keep their order", run: (m) => same(fn(m, "fuse")([["a"], ["b"], ["c"]], 3), ["a", "b", "c"], "Ids") },
      { name: "a small c makes the first place stronger", run: (m) => same([fn(m, "fuse")([["a", "b"], ["c", "b"]], 1, 60), fn(m, "fuse")([["a", "x", "b"], ["c", "y", "b"]], 1, 0)], [["b"], ["a"]], "The best id with c = 60 and with c = 0") },
      { name: "a repeated id counts once per list", run: (m) => same(fn(m, "fuse")([["a", "b", "b", "b", "b"], ["a"]], 2), ["a", "b"], "Ids") },
      { name: "three lists, and an empty one", run: (m) => same(fn(m, "fuse")([["a", "b"], [], ["b", "c"], ["b"]], 3), ["b", "a", "c"], "Ids") },
    ],
  },
  "l6-recall": {
    title: "recall at k, by kind of question",
    start: `type Question = { q: string; kind: string; need: string[] };
type Row = { kind: string; found: number; all: number; missed: string[] };

// Measures a search. \`search(q)\` returns ids of passages, the best first.
// - A question counts as found if ALL ids in \`need\` are among the first k results.
// - Questions without needed passages have no answer. Leave them out.
// - Returns one row per kind, in the order in which the kinds appear.
//   missed: the questions that weren't found, so that somebody can read them.
export function recallAt(questions: Question[], search: (q: string) => string[], k: number): Row[] {
  const found = questions.filter((x) => search(x.q).some((id) => x.need.includes(id))).length;
  return [{ kind: "all", found, all: questions.length, missed: [] }];
}

const results: Record<string, string[]> = { "late in Glasgow?": ["c6", "c1", "c9"], "discount?": ["c5", "c4"] };
console.log(recallAt([
  { q: "late in Glasgow?", kind: "exception", need: ["c6", "c10"] },
  { q: "discount?", kind: "simple", need: ["c5"] },
], (q) => results[q]!, 2));
`,
    hints: ["First remove the questions with an empty need.", "found: const top = search(x.q).slice(0, k); x.need.every((id) => top.includes(id)).", "Collect the rows in a Map from the kind to its row. It keeps the order in which the kinds were added."],
    solution: `type Question = { q: string; kind: string; need: string[] };
type Row = { kind: string; found: number; all: number; missed: string[] };

export function recallAt(questions: Question[], search: (q: string) => string[], k: number): Row[] {
  const rows = new Map<string, Row>();
  for (const { q, kind, need } of questions) {
    if (!need.length) continue;
    const row = rows.get(kind) ?? { kind, found: 0, all: 0, missed: [] };
    rows.set(kind, row);
    row.all++;
    const top = search(q).slice(0, k);
    if (need.every((id) => top.includes(id))) row.found++;
    else row.missed.push(q);
  }
  return [...rows.values()];
}`,
    tests: (() => {
      const results: Record<string, string[]> = { a: ["1", "2", "3"], b: ["9", "8", "4"], c: ["5", "7", "6"], d: ["1"] };
      const search = (q: string) => results[q]!;
      const qs = [{ q: "a", kind: "number", need: ["1"] }, { q: "b", kind: "number", need: ["4"] }, { q: "c", kind: "exception", need: ["5", "6"] }, { q: "d", kind: "none", need: [] }];
      return [
        { name: "one row per kind, with found and all", run: (m: any) => same(fn(m, "recallAt")(qs, search, 3), [{ kind: "number", found: 2, all: 2, missed: [] }, { kind: "exception", found: 1, all: 1, missed: [] }], "Rows") },
        { name: "only the first k results count", run: (m: any) => same((fn(m, "recallAt")(qs, search, 2) as { found: number }[]).map((r) => r.found), [1, 0], "Found at 2") },
        { name: "a rule without its exception isn't found", run: (m: any) => same(fn(m, "recallAt")([qs[2]], search, 2), [{ kind: "exception", found: 0, all: 1, missed: ["c"] }], "Rows") },
        { name: "missed questions are listed", run: (m: any) => same((fn(m, "recallAt")(qs, search, 1) as { missed: string[] }[]).map((r) => r.missed), [["b"], ["c"]], "Missed") },
        { name: "questions without an answer are left out", run: (m: any) => same(fn(m, "recallAt")([qs[3]], search, 5), [], "Rows") },
        { name: "asks the search once per question", run: (m: any) => { let n = 0; fn(m, "recallAt")(qs, (q: string) => { n++; return search(q); }, 3); ok(n <= 4, `The search was called ${n} times for 4 questions.`); } },
      ];
    })(),
  },
};

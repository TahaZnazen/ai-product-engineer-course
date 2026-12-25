import { cosine, type Embed } from "../../lib/embed.ts";
import { asText, contracts, questions, type Kind, type Question, type Section, type Topic } from "./contracts.ts";

/** The searches of lesson 6. They run in the page, and in tests/retrieval.test.ts. */
export type Chunk = { id: number; contract: string; /** What is searched. */ text: string; /** The sections that are completely inside. */ has: Topic[]; title: string };
export type Cut = "size" | "section" | "titled";

/** Three ways to cut the contracts into pieces. */
export function cut(how: Cut): Chunk[] {
  const out: Omit<Chunk, "id">[] = [];
  for (const c of contracts) {
    if (how === "size") {
      const all = asText(c);
      for (let i = 0; i < all.length; i += 400) {
        const text = all.slice(i, i + 400);
        out.push({ contract: c.id, text, has: c.sections.filter((s) => text.includes(s.text)).map((s) => s.topic), title: `characters ${i} to ${i + text.length}` });
      }
    } else for (const s of c.sections) out.push({ contract: c.id, text: `${how === "titled" ? `Contract ${c.id}, ${c.supplier}, ${c.goods}\n` : ""}${s.title}\n${s.text}`, has: [s.topic], title: s.title });
  }
  return out.map((x, id) => ({ id, ...x }));
}

const filler = new Set("a an and any are as at be been but by can could did do does each else for from had has have how i if in into is it its may me must my no nor not of on or our out per say she so such than that the their them then there these they this those to under up us was we were what when where which who whose why will with would you your".split(" "));
/** Words without filler and without the most common endings, so "returned" also finds "returns". Real search engines do the same, more carefully. */
export const terms = (text: string) => (text.toLowerCase().match(/[a-z]+-\d+|[a-z0-9]+/g) ?? []).filter((w) => !filler.has(w)).map((w) => (/\d/.test(w) || w.length < 5 ? w : w.replace(/(ies|ied)$/, "y").replace(/(ing|ed|es|s|e)$/, "")));
export type Hit = { chunk: Chunk; score: number };
export type Search = (q: string, k?: number) => Hit[];
const best = (chunks: Chunk[], scores: number[], k: number) => chunks.map((chunk, i) => ({ chunk, score: scores[i]! })).filter((h) => h.score > 0).sort((a, b) => b.score - a.score || a.chunk.id - b.chunk.id).slice(0, k);

/** BM25: rare words count more, repeated words count less and less, long pieces are not preferred. */
export function byWords(chunks: Chunk[]): Search {
  const docs = chunks.map((c) => { const t = terms(c.text), n = new Map<string, number>(); for (const w of t) n.set(w, (n.get(w) ?? 0) + 1); return { n, length: t.length }; });
  const average = docs.reduce((a, d) => a + d.length, 0) / docs.length, inDocs = new Map<string, number>();
  for (const d of docs) for (const w of d.n.keys()) inDocs.set(w, (inDocs.get(w) ?? 0) + 1);
  return (q, k = 5) => best(chunks, docs.map((d) => [...new Set(terms(q))].reduce((sum, w) => {
    const f = d.n.get(w); if (!f) return sum;
    const x = inDocs.get(w)!, rare = Math.log(1 + (docs.length - x + 0.5) / (x + 0.5));
    return sum + rare * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.length / average));
  }, 0)), k);
}
/** The nearest vectors. With a few hundred pieces, comparing with all of them is quick enough. */
export function byMeaning(chunks: Chunk[], embed: Embed): Search {
  const vectors = chunks.map((c) => embed(c.text));
  return (q, k = 5) => { const v = embed(q); return best(chunks, vectors.map((x) => cosine(v, x)), k); };
}
/** Reciprocal rank fusion: only the places count, because the scores of two searches can't be compared. */
export function both(a: Search, b: Search, depth = 30, c = 60): Search {
  return (q, k = 5) => {
    const sum = new Map<number, Hit>();
    for (const list of [a(q, depth), b(q, depth)]) list.forEach((h, i) => { const old = sum.get(h.chunk.id); sum.set(h.chunk.id, { chunk: h.chunk, score: (old?.score ?? 0) + 1 / (c + i + 1) }); });
    return [...sum.values()].sort((x, y) => y.score - x.score || x.chunk.id - y.chunk.id).slice(0, k);
  };
}
/** A contract number is an exact value, so it is looked up and not searched. An unknown number gives nothing. */
export const numberIn = (q: string) => /\bCT-\d{4}\b/i.exec(q)?.[0].toUpperCase();
export function withFilter(chunks: Chunk[], make: (chunks: Chunk[]) => Search): Search {
  const all = make(chunks), of = new Map<string, Search>();
  return (q, k = 5) => {
    const id = numberIn(q);
    if (!id) return all(q, k);
    if (!of.has(id)) of.set(id, make(chunks.filter((c) => c.contract === id)));
    return of.get(id)!(q, k);
  };
}
export const isNeeded = (q: Question, c: Chunk) => q.need.some(([id, topic]) => c.contract === id && c.has.includes(topic));
/** Are all passages that the answer needs among the first k? */
export const found = (q: Question, hits: Hit[]) => q.need.every(([id, topic]) => hits.some((h) => h.chunk.contract === id && h.chunk.has.includes(topic)));
/** The share of questions whose passages are all found, for one kind or for all that have an answer. */
export function recall(search: Search, k: number, kind?: Kind) {
  const mine = questions.filter((q) => (kind ? q.kind === kind : q.kind !== "none"));
  return mine.filter((q) => found(q, search(q.q, k))).length / mine.length;
}
/** A rough count: about four characters per token in English. */
export const tokens = (text: string) => Math.round(text.length / 4);

/** Input cost of one question in dollars. Prices per million tokens of Claude Opus 5.6, December 2026. */
export function costs(all: number, often: boolean, found = 6000) {
  const million = 1e6;
  return { all: (all * 4) / million, cached: (all * (often ? 0.2 : 5)) / million, search: (found * 4) / million };
}

/** What the model gets: the passages with their source, and the permission to say that it isn't there. */
export const promptFor = (q: string, hits: Hit[]) => `Answer the question only with the passages below.
For each statement, give the contract number and a word-for-word quote.
If the passages don't contain the answer, write exactly: NOT FOUND

${hits.map((h, i) => `<passage id="${i + 1}" contract="${h.chunk.contract}">\n${h.chunk.text}\n</passage>`).join("\n")}

Question: ${q}`;

export type Claim = { contract: string; quote: string };
const plain = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
/** Is the quote really in the contract that the answer names? */
export function checkQuote({ contract, quote }: Claim) {
  const c = contracts.find((x) => x.id === contract);
  if (!c) return "no such contract";
  if (plain(quote).length < 20) return "quote too short to prove anything";
  return plain(asText(c)).includes(plain(quote)) ? "quote found" : "quote is not in this contract";
}
const claim = (name: string, contract: string, quote: string) => ({ name, check: () => checkQuote({ contract, quote }) });
export const quotes = [
  claim("Correct", "CT-2291", "it can deduct 3% from the invoice total"),
  claim("A changed number", "CT-2291", "it can deduct 5% from the invoice total"),
  claim("The right words, the wrong contract", "CT-2219", "it can deduct 3% from the invoice total"),
  claim("An invented contract", "CT-2292", "it can deduct 3% from the invoice total"),
];

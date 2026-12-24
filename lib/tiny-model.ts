/** A real one-layer Transformer, trained offline on 4,000 invented sentences about clients. Small enough to run here. */
import saved from "./tiny-model.json";

type Mat = { r: number; c: number; d: number[] };
const p = Object.fromEntries(Object.entries(saved.p).map(([k, v]) => [k, { r: v[0], c: v[1], d: v[2] } as Mat])) as Record<"E" | "P" | "Wq" | "Wk" | "Wv" | "Wo" | "W1" | "W2" | "U", Mat>;
export const vocab: string[] = saved.vocab;
const D = 16;

const times = (x: number[], m: Mat) => Array.from({ length: m.c }, (_, j) => x.reduce((sum, v, i) => sum + v * m.d[i * m.c + j]!, 0));
const plus = (a: number[], b: number[]) => a.map((v, i) => v + b[i]!);
const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i]!, 0);

export function softmax(x: number[], temperature = 1): number[] {
  if (temperature === 0) { const top = x.indexOf(Math.max(...x)); return x.map((_, i) => (i === top ? 1 : 0)); }
  const top = Math.max(...x);
  const e = x.map((v) => Math.exp((v - top) / temperature));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
}

/** One score for every word in the vocabulary: how well it fits as the next word. */
export function scoresAfter(text: string): number[] {
  const ids = [0, ...text.split(" ").map((w) => vocab.indexOf(w))];
  if (ids.includes(-1)) throw new Error("The tiny model does not know one of these words");
  const x = ids.map((id, t) => Array.from({ length: D }, (_, j) => p.E.d[id * D + j]! + p.P.d[t * D + j]!));
  const last = x.at(-1)!;
  const q = times(last, p.Wq);
  const share = softmax(x.map((v) => dot(q, times(v, p.Wk)) / Math.sqrt(D)));
  const h = x.map((v) => times(v, p.Wv)).reduce((sum, v, t) => plus(sum, v.map((n) => n * share[t]!)), Array<number>(D).fill(0));
  const x1 = plus(last, times(h, p.Wo));
  return times(plus(x1, times(times(x1, p.W1).map((v) => Math.max(0, v)), p.W2)), p.U);
}

export type Chance = { word: string; p: number };
export function nextWords(text: string, temperature = 1, topP = 1): Chance[] {
  const ranked = softmax(scoresAfter(text), temperature).map((n, i) => ({ word: vocab[i]!, p: n })).sort((a, b) => b.p - a.p);
  let before = 0;
  const kept = ranked.filter((c) => { const keep = before < topP; before += c.p; return keep; });
  const total = kept.reduce((s, c) => s + c.p, 0);
  return kept.map((c) => ({ ...c, p: c.p / total }));
}
export function draw(chances: Chance[], random = Math.random): string {
  let r = random();
  return (chances.find((c) => (r -= c.p) < 0) ?? chances[0]!).word;
}

/** Turns text into a vector, in the page and without a key. The table of vectors is potion-base-8M by MinishLab (MIT licence), made smaller by scripts/embed.ts. */
export type Embed = (text: string) => Float32Array;

/** The same steps as the tokenizer of the model: lower case, no accents, single punctuation marks, then the longest known pieces. */
export function pieces(text: string, known: Map<string, number>) {
  const words = text.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "").replace(/([!-/:-@[-`{-~\p{P}])/gu, " $1 ").split(/\s+/).filter(Boolean);
  const out: number[] = [];
  for (const w of words) {
    const mine: number[] = [];
    for (let from = 0; from < w.length;) {
      let to = w.length, id: number | undefined;
      while (to > from && (id = known.get((from ? "##" : "") + w.slice(from, to))) === undefined) to--;
      if (id === undefined) { mine.length = 0; break; } // an unknown word is left out
      mine.push(id); from = to;
    }
    out.push(...mine);
  }
  return out;
}

/** `table` has one row of `size` numbers from -127 to 127 for each piece. A text is the average of its pieces, with length 1. */
export function makeEmbed(vocabulary: string[], table: Int8Array): Embed {
  const known = new Map(vocabulary.map((w, i) => [w, i])), size = table.length / vocabulary.length;
  return (text) => {
    const v = new Float32Array(size);
    for (const id of pieces(text, known)) for (let i = 0; i < size; i++) v[i]! += table[id * size + i]!;
    const length = Math.hypot(...v) || 1;
    return v.map((x) => x / length);
  };
}
export const cosine = (a: Float32Array, b: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!; return s; };

let loading: Promise<Embed> | undefined;
/** Loads about 4 MB, once. */
export const loadEmbed = () => (loading ??= Promise.all(["embed/vocabulary.txt", "embed/table.bin"].map(async (f) => { const r = await fetch(f); if (!r.ok) throw new Error(`${f} did not load`); return r; }))
  .then(async ([v, t]) => makeEmbed((await v!.text()).split("\n"), new Int8Array(await t!.arrayBuffer()))).catch((e) => { loading = undefined; throw e; }));

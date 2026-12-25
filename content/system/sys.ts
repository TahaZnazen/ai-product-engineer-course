/** Experiments of the course "System design". They run in the page (components/sys.tsx), and tests/sys.test.ts checks what the text says. */

/** Random numbers that are the same every time. */
export function random(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return h >>> 0;
}

/** Parts that are all needed, and copies of which one is enough. */
export const chain = (each: number, n: number) => each ** n;
export const copies = (each: number, n: number) => 1 - (1 - each) ** n;
export const minutesPerYear = (availability: number) => (1 - availability) * 365 * 24 * 60;

/** Where do 10,000 keys live, before and after one server is added? */
const keys = Array.from({ length: 10_000 }, (_, i) => `user-${i}`);
export const modulo = (servers: number) => keys.map((k) => hash(k) % servers);
export function ring(servers: number, points: number) {
  const all = Array.from({ length: servers }, (_, s) => Array.from({ length: points }, (_, p) => [hash(`server-${s}#${p}`), s] as const)).flat().sort((a, b) => a[0] - b[0]);
  return keys.map((k) => { const h = hash(k); let lo = 0, hi = all.length; while (lo < hi) { const m = (lo + hi) >> 1; if (all[m]![0] < h) lo = m + 1; else hi = m; } return all[lo % all.length]![1]; });
}
export const moved = (a: number[], b: number[]) => a.filter((s, i) => s !== b[i]).length / a.length;
/** The fullest server compared with the average. */
export function fullest(place: number[], servers: number) { const n = Array<number>(servers).fill(0); for (const s of place) n[s]!++; return Math.max(...n) / (place.length / servers); }

/** Three copies. A write is confirmed after w of them have it, a read asks r at random right after that. */
export function quorum(w: number, r: number, reads = 10_000) {
  const next = random(7);
  const some = (n: number) => { const all = [0, 1, 2]; return Array.from({ length: n }, () => all.splice(Math.floor(next() * all.length), 1)[0]!); };
  let old = 0;
  for (let i = 0; i < reads; i++) { const has = some(w); if (!some(r).some((s) => has.includes(s))) old++; }
  return { old: old / reads, writes: w <= 2, reads: r <= 2 }; // what still works if one of three is down
}

/** 20 servers get 2,000 requests. Most are short, one in ten takes 20 times longer. Returns the work of the busiest server, compared with the average. */
export function balance(method: "random" | "round robin" | "least work" | "two choices") {
  const next = random(3), work = Array<number>(20).fill(0);
  const any = () => Math.floor(next() * 20);
  for (let i = 0; i < 2000; i++) {
    const cost = next() < 0.1 ? 20 : 1;
    let s = any();
    if (method === "round robin") s = i % 20;
    if (method === "least work") s = work.indexOf(Math.min(...work));
    if (method === "two choices") { const t = any(); if (work[t]! < work[s]!) s = t; }
    work[s]! += cost;
  }
  return Math.max(...work) / (work.reduce((a, b) => a + b, 0) / 20);
}

/** Two servers create 5,000 ids each, 50 per millisecond. Are they unique, and do they sort by time? */
export function makeIds(method: "counter" | "time" | "random" | "time, server, number") {
  const next = random(11), ids: { id: bigint; at: number }[] = [];
  for (let i = 0; i < 5000; i++) for (const server of [1n, 2n]) {
    const at = Math.floor(i / 50), t = BigInt(1_798_000_000_000 + at);
    const id = method === "counter" ? BigInt(i) : method === "time" ? t : method === "random" ? (BigInt(Math.floor(next() * 2 ** 32)) << 32n) | BigInt(Math.floor(next() * 2 ** 32)) : (t << 22n) | (server << 12n) | BigInt(i % 50);
    ids.push({ id, at });
  }
  const twice = ids.length - new Set(ids.map((x) => x.id)).size;
  const sorted = [...ids].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).every((x, i, all) => i === 0 || all[i - 1]!.at <= x.at);
  return { twice, sorted };
}

/** 256 answers of different length on a machine with 16 places. A step writes one token for each place. */
export function serve(method: "one by one" | "fixed groups" | "continuous") {
  const next = random(5), lengths = Array.from({ length: 256 }, () => Math.round(20 + 980 * next() ** 3));
  if (method === "one by one") return lengths.reduce((a, b) => a + b, 0);
  if (method === "fixed groups") { let t = 0; for (let i = 0; i < lengths.length; i += 16) t += Math.max(...lengths.slice(i, i + 16)); return t; }
  const free = Array<number>(16).fill(0);
  for (const n of lengths) free[free.indexOf(Math.min(...free))]! += n;
  return Math.max(...free);
}

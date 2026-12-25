import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const HASH = `function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return h >>> 0;
}`;
const keys = Array.from({ length: 5000 }, (_, i) => `key-${i}`);
const names = (n: number) => Array.from({ length: n }, (_, i) => `server-${i}`);

export const system: Record<string, Lab> = {
  "sd-ring": {
    title: "consistent hashing",
    start: `// Given: the same text always gives the same number from 0 to 4294967295.
${HASH}

// Returns a function that says which server is responsible for a key.
// Each server has \`points\` places on the ring: hash(server + "#" + i), i = 0, 1, 2...
// A key belongs to the first place whose number is equal to or larger than hash(key).
// After the last place, the ring starts again with the first one.
export function createRing(servers: string[], points = 100): (key: string) => string {
  return (key) => servers[hash(key) % servers.length]!;
}

const ten = createRing(["a", "b", "c", "d"]);
const more = createRing(["a", "b", "c", "d", "e"]);
const keys = Array.from({ length: 1000 }, (_, i) => "user-" + i);
console.log("moved:", keys.filter((k) => ten(k) !== more(k)).length, "of 1000");
`,
    hints: ["Build a list of [number, server] for all servers and points once, and sort it by the number: sort((a, b) => a[0] - b[0]).", "For a key, find the first entry with number >= hash(key). If there is none, take the entry at index 0.", "A simple find works. In real code, use binary search: lo = 0, hi = length, and while (lo < hi) compare the middle."],
    solution: `${HASH}

export function createRing(servers: string[], points = 100): (key: string) => string {
  const ring: [number, string][] = [];
  for (const s of servers) for (let i = 0; i < points; i++) ring.push([hash(s + "#" + i), s]);
  ring.sort((a, b) => a[0] - b[0]);
  return (key) => {
    const h = hash(key);
    let lo = 0, hi = ring.length;
    while (lo < hi) {
      const middle = (lo + hi) >> 1;
      if (ring[middle]![0] < h) lo = middle + 1;
      else hi = middle;
    }
    return ring[lo % ring.length]![1];
  };
}`,
    tests: [
      { name: "always the same server for a key, also with a new ring", run: (m) => { const [a, b] = [fn(m, "createRing")(names(5)), fn(m, "createRing")(names(5))]; same(keys.slice(0, 200).filter((k) => a(k) !== b(k)).length, 0, "Keys with two different servers"); } },
      { name: "the order of the servers doesn't matter", run: (m) => { const [a, b] = [fn(m, "createRing")(names(5)), fn(m, "createRing")(names(5).reverse())]; same(keys.filter((k) => a(k) !== b(k)).length, 0, "Keys with two different servers"); } },
      { name: "an eleventh server takes only its share", run: (m) => { const [a, b] = [fn(m, "createRing")(names(10)), fn(m, "createRing")(names(11))]; const n = keys.filter((k) => a(k) !== b(k)).length; ok(n > 200 && n < 900, `${n} of 5,000 keys moved. Expected about 450.`); } },
      { name: "keys move only to the new server", run: (m) => { const [a, b] = [fn(m, "createRing")(names(10)), fn(m, "createRing")(names(11))]; same(keys.filter((k) => a(k) !== b(k) && b(k) !== "server-10").length, 0, "Keys that moved between old servers"); } },
      { name: "all servers get keys, none more than twice its share", run: (m) => { const ring = fn(m, "createRing")(names(10)); const n: Record<string, number> = {}; for (const k of keys) n[ring(k)] = (n[ring(k)] ?? 0) + 1; same(Object.keys(n).length, 10, "Servers with keys"); const most = Math.max(...Object.values(n)); ok(most < 1000, `The fullest server has ${most} of 5,000 keys. The average is 500.`); } },
      { name: "a ring with one server works", run: (m) => same(keys.slice(0, 50).every((k) => fn(m, "createRing")(["only"], 1)(k) === "only"), true, "All keys on the only server") },
    ],
  },
  "sd-id": {
    title: "a Snowflake id",
    start: `// Returns a function that creates ids as bigint, 64 bits:
//   time - EPOCH in milliseconds (41 bits) | machine (10 bits) | counter (12 bits)
// - The counter starts at 0 in every new millisecond.
// - After 4,096 ids in one millisecond, continue with the next millisecond.
// - If the clock goes backwards, continue with the last time that was used.
export const EPOCH = 1_700_000_000_000;

export function createIds(machine: number, clock: () => number): () => bigint {
  return () => BigInt(clock() - EPOCH);
}

const next = createIds(7, () => 1_798_000_000_000);
console.log(String(next()), String(next())); // must be different
`,
    hints: ["Remember two values between the calls: the last time and the counter.", "time = Math.max(clock(), last). If time equals last, counter++, otherwise counter = 0. If the counter reaches 4096: time++ and counter = 0.", "Put it together with bigint: (BigInt(time - EPOCH) << 22n) | (BigInt(machine) << 12n) | BigInt(counter)."],
    solution: `export const EPOCH = 1_700_000_000_000;

export function createIds(machine: number, clock: () => number): () => bigint {
  let last = 0;
  let counter = 0;
  return () => {
    let time = Math.max(clock(), last);
    if (time === last) {
      counter++;
      if (counter === 4096) {
        time++;
        counter = 0;
      }
    } else {
      counter = 0;
    }
    last = time;
    return (BigInt(time - EPOCH) << 22n) | (BigInt(machine) << 12n) | BigInt(counter);
  };
}`,
    tests: (() => {
      const T = 1_798_000_000_000, E = 1_700_000_000_000;
      const parts = (id: bigint) => [Number(id >> 22n) + E, Number((id >> 12n) & 1023n), Number(id & 4095n)];
      return [
        { name: "time, machine and counter are at the right place", run: (m: any) => { const next = fn(m, "createIds")(7, () => T); same([parts(next()), parts(next())], [[T, 7, 0], [T, 7, 1]], "Time, machine and counter of two ids"); } },
        { name: "the counter starts again in a new millisecond", run: (m: any) => { let t = T; const next = fn(m, "createIds")(1, () => t); next(); next(); t++; same(parts(next()), [T + 1, 1, 0], "The third id"); } },
        { name: "10,000 ids in one millisecond are unique and sorted", run: (m: any) => { const next = fn(m, "createIds")(1, () => T); const ids = Array.from({ length: 10_000 }, () => next() as bigint); same([new Set(ids).size, ids.every((x, i) => i === 0 || x > ids[i - 1]!)], [10_000, true], "Different ids, and whether they are sorted"); } },
        { name: "a clock that goes backwards does no harm", run: (m: any) => { let t = T; const next = fn(m, "createIds")(1, () => t); const a = next(); t -= 5000; const b = next(); ok(b > a, "The second id is smaller than or equal to the first one, although it was created later."); } },
        { name: "two machines never create the same id", run: (m: any) => { const [a, b] = [fn(m, "createIds")(1, () => T), fn(m, "createIds")(2, () => T)]; const ids = Array.from({ length: 1000 }, () => [a(), b()]).flat(); same(new Set(ids).size, 2000, "Different ids"); } },
      ];
    })(),
  },
  "sd-merge": {
    title: "merge sorted lists into one feed",
    start: `type Post = { id: number; author: string };

// Every list is sorted by id, the largest (newest) first.
// Returns the \`limit\` newest posts of all lists, the newest first.
// - A post that is in several lists appears once.
// - \`before\` is the cursor: only posts with a smaller id.
// - Don't look at more posts than necessary: the lists can be very long.
export function mergeFeeds(lists: Post[][], limit: number, before = Infinity): Post[] {
  return lists.flat().slice(0, limit);
}

console.log(mergeFeeds([[{ id: 9, author: "a" }, { id: 4, author: "a" }], [{ id: 7, author: "b" }]], 2)); // 9, 7
`,
    hints: ["Keep one position for each list. In every round, compare the posts at these positions and take the one with the largest id.", "Loop until you have \`limit\` posts or all lists are at the end. Move the position of the list you took from.", "Skip a post if its id isn't smaller than \`before\`, or if it's the same as the last one in the result: duplicates come directly after each other."],
    solution: `type Post = { id: number; author: string };

export function mergeFeeds(lists: Post[][], limit: number, before = Infinity): Post[] {
  const at = lists.map(() => 0);
  const feed: Post[] = [];
  while (feed.length < limit) {
    let from = -1;
    let newest: Post | undefined;
    for (let i = 0; i < lists.length; i++) {
      const post = lists[i]![at[i]!];
      if (post && (!newest || post.id > newest.id)) {
        from = i;
        newest = post;
      }
    }
    if (!newest) break;
    at[from]!++;
    if (newest.id < before && newest.id !== feed.at(-1)?.id) feed.push(newest);
  }
  return feed;
}`,
    tests: [
      { name: "the newest of all lists, in the right order", run: (m) => same(fn(m, "mergeFeeds")([[{ id: 9, author: "a" }, { id: 4, author: "a" }], [{ id: 7, author: "b" }, { id: 5, author: "b" }]], 3).map((p: { id: number }) => p.id), [9, 7, 5], "Ids") },
      { name: "a post in two lists appears once", run: (m) => { const p = { id: 8, author: "a" }; same(fn(m, "mergeFeeds")([[p, { id: 2, author: "c" }], [p], [{ id: 5, author: "b" }]], 5).map((x: { id: number }) => x.id), [8, 5, 2], "Ids"); } },
      { name: "continues after the cursor", run: (m) => same(fn(m, "mergeFeeds")([[{ id: 9, author: "a" }, { id: 4, author: "a" }], [{ id: 7, author: "b" }, { id: 5, author: "b" }]], 2, 7).map((p: { id: number }) => p.id), [5, 4], "Ids") },
      { name: "empty lists and no lists", run: (m) => same([fn(m, "mergeFeeds")([], 5), fn(m, "mergeFeeds")([[], [{ id: 1, author: "a" }]], 5).length], [[], 1], "Results") },
      { name: "looks only at the beginning of very long lists", run: (m) => {
        let reads = 0;
        const long = (start: number) => new Proxy(Array.from({ length: 20_000 }, (_, i) => ({ id: start - i * 2, author: "x" })), { get: (t, k) => { if (typeof k === "string" && /^\d+$/.test(k)) reads++; return Reflect.get(t, k); } });
        const r = fn(m, "mergeFeeds")([long(90_000), long(90_001)], 20);
        same(r.length, 20, "Number of posts");
        ok(reads < 1000, `It read ${reads.toLocaleString("en")} posts to find 20.`);
      } },
    ],
  },
};

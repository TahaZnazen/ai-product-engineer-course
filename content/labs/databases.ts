import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const error = (code: string) => Object.assign(new Error(code), { code });
/** Fails with the given codes, one for each call, and then returns "ok". */
const flaky = (...codes: string[]) => { const f = { calls: 0, run: async () => { const c = codes[f.calls++]; if (c) throw error(c); return "ok"; } }; return f; };

/** A shop with a cache that can be broken, and a list of what happened. */
const shop = (cents = 4900, broken = false) => {
  const copies = new Map<string, string>(), log: string[] = [];
  let price = cents, asked = 0;
  const check = () => { if (broken) throw new Error("the cache is down"); };
  return {
    log, asked: () => asked,
    cache: { get: async (k: string) => { check(); return copies.get(k) ?? null; }, set: async (k: string, v: string, s: number) => { check(); log.push(`set ${s}`); copies.set(k, v); }, delete: async (k: string) => { check(); log.push("delete"); copies.delete(k); } },
    db: { price: async () => { asked++; return price; }, setPrice: async (_: number, c: number) => { log.push("database"); price = c; } },
  };
};
/** Points of a customer. A transaction that throws leaves nothing behind. `crash`: the first addPoints fails. */
const book = (crash = false) => {
  let state = { points: 0, seen: [] as number[] };
  return {
    points: () => state.points,
    db: { transaction: async (work: (tx: object) => Promise<unknown>) => {
      const next = { points: state.points, seen: [...state.seen] };
      const r = await work({ remember: async (id: number) => { if (next.seen.includes(id)) return false; next.seen.push(id); return true; }, addPoints: async (_: number, p: number) => { if (crash) { crash = false; throw new Error("crash"); } next.points += p; } });
      state = next;
      return r;
    } },
  };
};

export const databases: Record<string, Lab> = {
  "db-retry": {
    title: "try the transaction again",
    start: `// Postgres reports two errors that mean: "Nothing is broken. Another transaction was in the way. Try again."
const AGAIN = ["40001", "40P01"]; // serialization failure, deadlock

// Runs the transaction. After one of these errors, run it again, at most \`tries\` times in total.
// Every other error goes to the caller at once. If the last try fails, its error goes to the caller.
export async function withRetry<T>(transaction: () => Promise<T>, tries = 3): Promise<T> {
  return transaction();
}

let n = 0;
withRetry(async () => { if (++n < 2) throw Object.assign(new Error("deadlock detected"), { code: "40P01" }); return "saved"; })
  .then((r) => console.log(r, "after", n, "tries"), (e) => console.log("failed:", e.message));
`,
    hints: ["A loop from 1 to tries, with try and catch inside. Return the result as soon as it works.", "In the catch: if the code is not in AGAIN, or this was the last try, throw the same error again.", "Use return await transaction(). Without await, the error passes by your catch."],
    solution: `const AGAIN = ["40001", "40P01"];

export async function withRetry<T>(transaction: () => Promise<T>, tries = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await transaction();
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      if (!AGAIN.includes(code) || i >= tries) throw e;
    }
  }
}`,
    tests: [
      { name: "works the first time: one call", run: async (m) => { const f = flaky(); same([await fn(m, "withRetry")(f.run), f.calls], ["ok", 1], "Result and calls"); } },
      { name: "a deadlock, then success", run: async (m) => { const f = flaky("40P01"); same([await fn(m, "withRetry")(f.run), f.calls], ["ok", 2], "Result and calls"); } },
      { name: "a duplicate key is not repeated", run: async (m) => { const f = flaky("23505", "23505"); const e = await fn(m, "withRetry")(f.run).catch((x: { code: string }) => x); same([e?.code, f.calls], ["23505", 1], "Error and calls"); } },
      { name: "gives up after 3 tries, with the real error", run: async (m) => { const f = flaky("40001", "40001", "40001", "40001"); const e = await fn(m, "withRetry")(f.run).catch((x: { code: string }) => x); same([e?.code, f.calls], ["40001", 3], "Error and calls"); } },
      { name: "the number of tries can be changed", run: async (m) => { const f = flaky("40001", "40001", "40001", "40001"); ok((await fn(m, "withRetry")(f.run, 5)) === "ok", "With 5 tries it should succeed."); } },
    ],
  },
  "db-cache": {
    title: "a cache that survives its own failure",
    start: `type Cache = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, seconds: number): Promise<void>;
  delete(key: string): Promise<void>;
};
type Db = { price(id: number): Promise<number>; setPrice(id: number, cents: number): Promise<void> };

// Look in the cache. If it is not there: ask the database, and keep the answer for 60 seconds.
// If the cache is broken (it throws), the customer must still get the price.
export async function getPrice(id: number, cache: Cache, db: Db): Promise<number> {
  return db.price(id);
}

// Change the database first, then delete the copy.
export async function changePrice(id: number, cents: number, cache: Cache, db: Db): Promise<void> {
  await db.setPrice(id, cents);
}

const memory = new Map<string, string>();
const cache: Cache = { get: async (k) => memory.get(k) ?? null, set: async (k, v) => { memory.set(k, v); }, delete: async (k) => { memory.delete(k); } };
let cents = 4900, asked = 0;
const db: Db = { price: async () => { asked++; return cents; }, setPrice: async (_, c) => { cents = c; } };
(async () => {
  await getPrice(7, cache, db);
  console.log(await getPrice(7, cache, db), "cents, the database was asked", asked, "times");
})();
`,
    hints: ["Use a key with the id in it, such as \"price:7\". get returns null when there is nothing.", "Put cache.get in its own try and catch, and cache.set too. After an error, continue with the database.", "In changePrice: first await db.setPrice(...), then cache.delete(...). If the delete fails, the 60 seconds repair it, so catch this error."],
    solution: `type Cache = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, seconds: number): Promise<void>;
  delete(key: string): Promise<void>;
};
type Db = { price(id: number): Promise<number>; setPrice(id: number, cents: number): Promise<void> };
const key = (id: number) => "price:" + id;

export async function getPrice(id: number, cache: Cache, db: Db): Promise<number> {
  try {
    const copy = await cache.get(key(id));
    if (copy !== null) return Number(copy);
  } catch { /* the cache is down: ask the database */ }
  const price = await db.price(id);
  try { await cache.set(key(id), String(price), 60); } catch { /* next time */ }
  return price;
}

export async function changePrice(id: number, cents: number, cache: Cache, db: Db): Promise<void> {
  await db.setPrice(id, cents);
  try { await cache.delete(key(id)); } catch { /* the end time repairs it */ }
}`,
    tests: [
      { name: "the second reader does not ask the database", run: async (m) => { const s = shop(); await fn(m, "getPrice")(7, s.cache, s.db); same([await fn(m, "getPrice")(7, s.cache, s.db), s.asked()], [4900, 1], "Price, and questions to the database"); } },
      { name: "a free product is a price too: 0 comes from the cache", run: async (m) => { const s = shop(0); await fn(m, "getPrice")(7, s.cache, s.db); same([await fn(m, "getPrice")(7, s.cache, s.db), s.asked()], [0, 1], "Price, and questions to the database"); } },
      { name: "each copy ends after 60 seconds", run: async (m) => { const s = shop(); await fn(m, "getPrice")(7, s.cache, s.db); same(s.log.filter((l) => l.startsWith("set")).map((l) => l.split(" ")[1]), ["60"], "Seconds"); } },
      { name: "two products do not share a copy", run: async (m) => { const s = shop(); await fn(m, "getPrice")(7, s.cache, s.db); await fn(m, "getPrice")(8, s.cache, s.db); same(s.asked(), 2, "Questions to the database"); } },
      { name: "after a change, the next reader sees the new price", run: async (m) => { const s = shop(); await fn(m, "getPrice")(7, s.cache, s.db); await fn(m, "changePrice")(7, 3900, s.cache, s.db); same(await fn(m, "getPrice")(7, s.cache, s.db), 3900, "Price"); } },
      { name: "first the database, then the delete", run: async (m) => { const s = shop(); await fn(m, "changePrice")(7, 3900, s.cache, s.db); same(s.log, ["database", "delete"], "Order of the steps"); } },
      { name: "the cache is down: customers still see a price, and the shop can still change it", run: async (m) => { const s = shop(4900, true); same(await fn(m, "getPrice")(7, s.cache, s.db), 4900, "Price"); await fn(m, "changePrice")(7, 3900, s.cache, s.db); same(await fn(m, "getPrice")(7, s.cache, s.db), 3900, "Price after the change"); } },
    ],
  },
  "db-once-only": {
    title: "a message that arrives twice",
    start: `type Message = { id: number; customer: number; points: number };
// Everything you do with \`tx\` is saved together, or not at all.
type Tx = {
  remember(messageId: number): Promise<boolean>; // false: this number is already there
  addPoints(customer: number, points: number): Promise<void>;
};
type Db = { transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> };

// Adds the points of a message. The same message can arrive again. Then nothing may change.
// Return "done" or "already done".
export async function handle(message: Message, db: Db): Promise<"done" | "already done"> {
  await db.transaction((tx) => tx.addPoints(message.customer, message.points));
  return "done";
}

let points = 0;
const seen = new Set<number>();
const db: Db = { transaction: (work) => work({ remember: async (id) => !seen.has(id) && !!seen.add(id), addPoints: async (_, p) => { points += p; } }) };
(async () => {
  const message = { id: 1, customer: 42, points: 10 };
  console.log(await handle(message, db), "/", await handle(message, db), "/ points:", points);
})();
`,
    hints: ["Inside the transaction, first call tx.remember(message.id).", "If it returns false, the work was done before: return \"already done\" and do not add the points.", "Both calls must be in the same transaction. Otherwise a crash between them leaves a remembered message without points."],
    solution: `type Message = { id: number; customer: number; points: number };
type Tx = {
  remember(messageId: number): Promise<boolean>;
  addPoints(customer: number, points: number): Promise<void>;
};
type Db = { transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> };

export async function handle(message: Message, db: Db): Promise<"done" | "already done"> {
  return db.transaction(async (tx) => {
    if (!(await tx.remember(message.id))) return "already done";
    await tx.addPoints(message.customer, message.points);
    return "done";
  });
}`,
    tests: [
      { name: "a new message adds its points", run: async (m) => { const b = book(); same([await fn(m, "handle")({ id: 1, customer: 42, points: 10 }, b.db), b.points()], ["done", 10], "Answer and points"); } },
      { name: "the same message again changes nothing", run: async (m) => { const b = book(), x = { id: 1, customer: 42, points: 10 }; await fn(m, "handle")(x, b.db); same([await fn(m, "handle")(x, b.db), b.points()], ["already done", 10], "Answer and points"); } },
      { name: "two messages with the same content are two messages", run: async (m) => { const b = book(); await fn(m, "handle")({ id: 1, customer: 42, points: 10 }, b.db); await fn(m, "handle")({ id: 2, customer: 42, points: 10 }, b.db); same(b.points(), 20, "Points"); } },
      { name: "a crash in the middle, then the message comes again: the points are there, once", run: async (m) => { const b = book(true), x = { id: 1, customer: 42, points: 10 }; const e = await fn(m, "handle")(x, b.db).catch((y: Error) => y.message); same(e, "crash", "The error goes to the caller"); await fn(m, "handle")(x, b.db); same(b.points(), 10, "Points"); } },
    ],
  },
};

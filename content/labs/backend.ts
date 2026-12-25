import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const parse = async (m: any, body: unknown) => (await fn(m, "parseOrder")(body)) as { ok: boolean; order?: unknown; status?: number };
const refused = async (m: any, body: unknown, why: string) => { const r = await parse(m, body); ok(r?.ok === false && r.status === 400, `${why} Your function returned ${JSON.stringify(r)}. Expected { ok: false, status: 400 }.`); };

/** Two orders, for the exercise about who may cancel. */
const shop = () => {
  const rows = new Map([[7, { id: 7, user_id: 1, status: "open" }], [8, { id: 8, user_id: 2, status: "open" }]]);
  return { status: (id: number) => rows.get(id)!.status, db: { find: async (id: number) => rows.get(id), cancel: async (id: number) => { rows.get(id)!.status = "cancelled"; } } };
};
const user1 = { id: 1, role: "customer" }, user2 = { id: 2, role: "customer" }, support = { id: 99, role: "support" };

const till = () => {
  const saved = new Map<string, unknown>(), paid: number[] = [];
  return { paid, store: { get: async (k: string) => saved.get(k), set: async (k: string, v: unknown) => { saved.set(k, v); } }, charge: async (cents: number) => { paid.push(cents); return { receipt: `R${paid.length}`, cents }; } };
};

/** Fails with the given statuses, one for each call, then answers. */
const service = (...fails: number[]) => { const s = { calls: 0, waits: [] as number[], call: async () => { const f = fails[s.calls++]; if (f) throw Object.assign(new Error(`status ${f}`), { status: f }); return "ok"; }, wait: async (ms: number) => { s.waits.push(ms); } }; return s; };

export const backend: Record<string, Lab> = {
  "be-parse": {
    title: "validate POST /orders",
    start: `import { z } from "zod";

// Allowed fields:
//   product_id    integer above 0
//   quantity      integer from 1 to 10
//   gift_message  optional, at most 200 characters
//
// Return { ok: true, order } with ONLY these fields,
// or     { ok: false, status: 400 }.
// unit_price, user_id and role never come from the body.
export function parseOrder(body: unknown) {
  return { ok: true, order: body };
}

console.log(parseOrder({ product_id: 10, quantity: 1, unit_price: 1 })); // unit_price should be gone
`,
    hints: ["Describe the body with z.object({ ... }) and call safeParse(body).", "z.int().positive(), z.int().min(1).max(10), z.string().max(200).optional().", "z.object drops unknown fields. Return r.data and never the original body."],
    solution: `import { z } from "zod";

const Order = z.object({
  product_id: z.int().positive(),
  quantity: z.int().min(1).max(10),
  gift_message: z.string().max(200).optional(),
});

export function parseOrder(body: unknown) {
  const r = Order.safeParse(body);
  return r.success ? { ok: true, order: r.data } : { ok: false, status: 400 };
}`,
    tests: [
      { name: "accepts a valid order", run: async (m) => same(await parse(m, { product_id: 10, quantity: 2, gift_message: "Hi" }), { ok: true, order: { product_id: 10, quantity: 2, gift_message: "Hi" } }) },
      { name: "gift_message is optional", run: async (m) => same(await parse(m, { product_id: 10, quantity: 1 }), { ok: true, order: { product_id: 10, quantity: 1 } }) },
      { name: "drops unit_price", run: async (m) => same(await parse(m, { product_id: 10, quantity: 1, unit_price: 1 }), { ok: true, order: { product_id: 10, quantity: 1 } }) },
      { name: "drops role and user_id (mass assignment)", run: async (m) => same(await parse(m, { product_id: 10, quantity: 1, role: "admin", user_id: 2 }), { ok: true, order: { product_id: 10, quantity: 1 } }) },
      { name: "rejects a string, a negative and a fractional product_id", run: async (m) => { await refused(m, { product_id: "10", quantity: 1 }, "product_id was a string."); await refused(m, { product_id: -1, quantity: 1 }, "product_id was -1."); await refused(m, { product_id: 1.5, quantity: 1 }, "product_id was 1.5."); } },
      { name: "rejects quantity 0, -5 and 11", run: async (m) => { for (const quantity of [0, -5, 11]) await refused(m, { product_id: 10, quantity }, `quantity was ${quantity}.`); } },
      { name: "rejects a gift_message with 201 characters", run: (m) => refused(m, { product_id: 10, quantity: 1, gift_message: "a".repeat(201) }, "The message was too long.") },
      { name: "rejects a missing body without throwing", run: async (m) => { await refused(m, undefined, "There was no body."); await refused(m, "hello", "The body was a string."); } },
    ],
  },
  "be-owner": {
    title: "authorize a cancellation",
    start: `type User = { id: number; role: "customer" | "support" };
type Order = { id: number; user_id: number; status: string };
type Db = { find(id: number): Promise<Order | undefined>; cancel(id: number): Promise<void> };

// Customers can cancel their own orders. Support can cancel every order.
// Return the status code:
//   204 cancelled
//   401 not authenticated
//   404 the order doesn't exist, or belongs to somebody else
export async function cancelOrder(user: User | null, id: number, db: Db): Promise<number> {
  await db.cancel(id);
  return 204;
}

const db: Db = { find: async () => ({ id: 8, user_id: 2, status: "open" }), cancel: async (id) => console.log("cancelled", id) };
cancelOrder({ id: 1, role: "customer" }, 8, db).then((s) => console.log(s)); // should be 404
`,
    hints: ["Authentication first: no user means 401.", "Load the order with db.find. If there is none, return 404.", "Compare order.user_id with user.id, unless the role is support. Cancel only after all checks."],
    solution: `type User = { id: number; role: "customer" | "support" };
type Order = { id: number; user_id: number; status: string };
type Db = { find(id: number): Promise<Order | undefined>; cancel(id: number): Promise<void> };

export async function cancelOrder(user: User | null, id: number, db: Db): Promise<number> {
  if (!user) return 401;
  const order = await db.find(id);
  if (!order) return 404;
  if (order.user_id !== user.id && user.role !== "support") return 404;
  await db.cancel(id);
  return 204;
}`,
    tests: [
      { name: "a customer cancels their own order", run: async (m) => { const s = shop(); same([await fn(m, "cancelOrder")(user1, 7, s.db), s.status(7)], [204, "cancelled"], "Status code and order status"); } },
      { name: "a customer can't cancel another customer's order, and it stays open", run: async (m) => { const s = shop(); same([await fn(m, "cancelOrder")(user1, 8, s.db), s.status(8)], [404, "open"], "Status code and order status"); } },
      { name: "the owner of that order can", run: async (m) => { const s = shop(); same([await fn(m, "cancelOrder")(user2, 8, s.db), s.status(8)], [204, "cancelled"], "Status code and order status"); } },
      { name: "support can cancel every order", run: async (m) => { const s = shop(); same([await fn(m, "cancelOrder")(support, 8, s.db), s.status(8)], [204, "cancelled"], "Status code and order status"); } },
      { name: "without a session: 401, and nothing changes", run: async (m) => { const s = shop(); same([await fn(m, "cancelOrder")(null, 7, s.db), s.status(7)], [401, "open"], "Status code and order status"); } },
      { name: "an unknown order looks the same as a foreign one", run: async (m) => { const s = shop(); same([await fn(m, "cancelOrder")(user1, 500, s.db), await fn(m, "cancelOrder")(user1, 8, s.db)], [404, 404], "Both status codes"); } },
    ],
  },
  "be-key": {
    title: "an idempotent payment endpoint",
    start: `type Receipt = { receipt: string; cents: number };
type Store = { get(key: string): Promise<{ cents: number; answer: Receipt } | undefined>; set(key: string, value: { cents: number; answer: Receipt }): Promise<void> };

// The client reuses the key for every retry of the same payment.
//   unknown key:                 charge, store the response under the key, return it
//   known key, same amount:      return the stored response, don't charge
//   known key, other amount:     throw an Error, it's a bug in the client
export async function pay(key: string, cents: number, store: Store, charge: (cents: number) => Promise<Receipt>): Promise<Receipt> {
  return charge(cents);
}

const known = new Map();
const store: Store = { get: async (k) => known.get(k), set: async (k, v) => { known.set(k, v); } };
let n = 0;
const charge = async (cents: number) => ({ receipt: "R" + ++n, cents });
(async () => {
  console.log(await pay("a91f", 1200, store, charge));
  console.log(await pay("a91f", 1200, store, charge)); // should be R1 again
})();
`,
    hints: ["Start with const old = await store.get(key).", "If there is an old one, compare old.cents with cents, then return old.answer.", "Otherwise: charge, then store.set(key, { cents, answer }), then return the answer. If charge throws, nothing gets stored, and that's what you want here."],
    solution: `type Receipt = { receipt: string; cents: number };
type Store = { get(key: string): Promise<{ cents: number; answer: Receipt } | undefined>; set(key: string, value: { cents: number; answer: Receipt }): Promise<void> };

export async function pay(key: string, cents: number, store: Store, charge: (cents: number) => Promise<Receipt>): Promise<Receipt> {
  const old = await store.get(key);
  if (old) {
    if (old.cents !== cents) throw new Error("This key was used for another amount.");
    return old.answer;
  }
  const answer = await charge(cents);
  await store.set(key, { cents, answer });
  return answer;
}`,
    tests: [
      { name: "a new key charges the card", run: async (m) => { const t = till(); same([await fn(m, "pay")("a", 1200, t.store, t.charge), t.paid], [{ receipt: "R1", cents: 1200 }, [1200]], "Receipt and payments"); } },
      { name: "a retry returns the same receipt and doesn't charge", run: async (m) => { const t = till(); await fn(m, "pay")("a", 1200, t.store, t.charge); same([await fn(m, "pay")("a", 1200, t.store, t.charge), t.paid], [{ receipt: "R1", cents: 1200 }, [1200]], "Receipt and payments"); } },
      { name: "a different key is a different payment, even for the same amount", run: async (m) => { const t = till(); await fn(m, "pay")("a", 1200, t.store, t.charge); await fn(m, "pay")("b", 1200, t.store, t.charge); same(t.paid, [1200, 1200], "Payments"); } },
      { name: "a known key with another amount is an error, and nothing is charged", run: async (m) => { const t = till(); await fn(m, "pay")("a", 1200, t.store, t.charge); const e = await fn(m, "pay")("a", 9900, t.store, t.charge).then(() => "no error", () => "error"); same([e, t.paid], ["error", [1200]], "Result and payments"); } },
      { name: "a failed charge isn't stored, so it can be retried with the same key", run: async (m) => { const t = till(); let first = true; const charge = async (c: number) => { if (first) { first = false; throw new Error("card refused"); } return t.charge(c); }; await fn(m, "pay")("a", 1200, t.store, charge).catch(() => {}); same(await fn(m, "pay")("a", 1200, t.store, charge), { receipt: "R1", cents: 1200 }, "The second try"); } },
    ],
  },
  "be-again": {
    title: "retry with backoff and jitter",
    start: `// Calls a service. After a transient error, wait and call again, at most 4 calls in total.
// Delays: 100, 200 and 400 ms, each multiplied by random() (jitter).
// Transient errors: status 429, and 500 or higher.
// Every other error goes to the caller at once. After the 4th failure, throw the last error.
export async function withRetry<T>(
  call: () => Promise<T>,
  wait: (ms: number) => Promise<void>,
  random: () => number = Math.random,
): Promise<T> {
  return call();
}

let n = 0;
withRetry(async () => { if (++n < 3) throw Object.assign(new Error("unavailable"), { status: 503 }); return "ok"; }, async (ms) => console.log("waits", Math.round(ms), "ms"))
  .then((r) => console.log(r, "after", n, "calls"), (e) => console.log("failed:", e.message));
`,
    hints: ["A loop over the attempts: for (let i = 0; ; i++), with try { return await call(); } catch inside.", "Read the status in the catch: const s = (e as { status?: number }).status ?? 0. Throw e if it isn't transient, or if i is 3.", "The delay is 100 * 2 ** i * random()."],
    solution: `export async function withRetry<T>(
  call: () => Promise<T>,
  wait: (ms: number) => Promise<void>,
  random: () => number = Math.random,
): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await call();
    } catch (e) {
      const status = (e as { status?: number }).status ?? 0;
      if ((status !== 429 && status < 500) || i === 3) throw e;
      await wait(100 * 2 ** i * random());
    }
  }
}`,
    tests: [
      { name: "success: one call, no delay", run: async (m) => { const s = service(); same([await fn(m, "withRetry")(s.call, s.wait, () => 1), s.calls, s.waits], ["ok", 1, []], "Result, calls and delays"); } },
      { name: "the delay doubles", run: async (m) => { const s = service(503, 503, 503); same([await fn(m, "withRetry")(s.call, s.wait, () => 1), s.waits], ["ok", [100, 200, 400]], "Result and delays"); } },
      { name: "the delay is multiplied by random()", run: async (m) => { const s = service(503, 503); await fn(m, "withRetry")(s.call, s.wait, () => 0.5); same(s.waits, [50, 100], "Delays"); } },
      { name: "400 isn't retried", run: async (m) => { const s = service(400, 400); const e = await fn(m, "withRetry")(s.call, s.wait, () => 1).catch((x: { status: number }) => x.status); same([e, s.calls], [400, 1], "Error and calls"); } },
      { name: "429 is retried", run: async (m) => { const s = service(429); same([await fn(m, "withRetry")(s.call, s.wait, () => 1), s.calls], ["ok", 2], "Result and calls"); } },
      { name: "gives up after 4 calls with the last error", run: async (m) => { const s = service(503, 503, 503, 503, 503); const e = await fn(m, "withRetry")(s.call, s.wait, () => 1).catch((x: { status: number }) => x.status); same([e, s.calls], [503, 4], "Error and calls"); } },
    ],
  },
};

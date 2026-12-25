import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const parse = async (m: any, body: unknown) => (await fn(m, "readBooking")(body)) as { ok: boolean; booking?: unknown; status?: number };
const refused = async (m: any, body: unknown, why: string) => { const r = await parse(m, body); ok(r?.ok === false && r.status === 400, `${why} Your function returned ${JSON.stringify(r)}. Expected { ok: false, status: 400 }.`); };

/** The bookings of the gym, for the exercise about who may cancel. */
const gym = () => {
  const rows = new Map([[7, { id: 7, member: 1, starts: "2026-08-10T18:00:00Z" }], [8, { id: 8, member: 2, starts: "2026-08-10T18:00:00Z" }]]);
  return { rows, db: { find: async (id: number) => rows.get(id), remove: async (id: number) => { rows.delete(id); } } };
};
const sara = { id: 1, role: "member" }, omar = { id: 2, role: "member" }, lina = { id: 99, role: "owner" };

const till = () => {
  const saved = new Map<string, unknown>(), paid: number[] = [];
  return { paid, store: { get: async (k: string) => saved.get(k), set: async (k: string, v: unknown) => { saved.set(k, v); } }, charge: async (cents: number) => { paid.push(cents); return { receipt: `R${paid.length}`, cents }; } };
};

/** Fails with the given statuses, one for each call, then answers. */
const service = (...fails: number[]) => { const s = { calls: 0, waits: [] as number[], call: async () => { const f = fails[s.calls++]; if (f) throw Object.assign(new Error(`status ${f}`), { status: f }); return "paid"; }, wait: async (ms: number) => { s.waits.push(ms); } }; return s; };

export const backend: Record<string, Lab> = {
  "be-parse": {
    title: "read a booking from a stranger",
    start: `import { z } from "zod";

// What the page sends:  { "class_id": 10, "note": "I have a bad knee" }
//   class_id  a whole number above 0
//   note      optional, at most 200 letters
//
// Return { ok: true, booking } with ONLY these fields,
// or     { ok: false, status: 400 } when something is wrong.
// Price, member and role never come from the body. The server knows them.
export function readBooking(body: unknown) {
  return { ok: true, booking: body };
}

console.log(readBooking({ class_id: 10, price: 0 })); // the price should be gone
`,
    hints: ["Describe the body with z.object({ ... }), and use safeParse(body).", "z.int().positive() for the number, z.string().max(200).optional() for the note.", "z.object drops every field you didn't mention. So return r.data and never body."],
    solution: `import { z } from "zod";

const Booking = z.object({ class_id: z.int().positive(), note: z.string().max(200).optional() });

export function readBooking(body: unknown) {
  const r = Booking.safeParse(body);
  return r.success ? { ok: true, booking: r.data } : { ok: false, status: 400 };
}`,
    tests: [
      { name: "a normal booking gets through", run: async (m) => same(await parse(m, { class_id: 10, note: "bad knee" }), { ok: true, booking: { class_id: 10, note: "bad knee" } }) },
      { name: "the note can be left out", run: async (m) => same(await parse(m, { class_id: 10 }), { ok: true, booking: { class_id: 10 } }) },
      { name: "a price from the body is ignored", run: async (m) => same(await parse(m, { class_id: 10, price: 0 }), { ok: true, booking: { class_id: 10 } }) },
      { name: "so is somebody who makes himself the owner", run: async (m) => same(await parse(m, { class_id: 10, role: "owner", member: 99 }), { ok: true, booking: { class_id: 10 } }) },
      { name: "\"10\" as text, -1 and 1.5 are refused", run: async (m) => { await refused(m, { class_id: "10" }, "class_id was text."); await refused(m, { class_id: -1 }, "class_id was -1."); await refused(m, { class_id: 1.5 }, "class_id was 1.5."); } },
      { name: "a whole novel in the note is refused", run: (m) => refused(m, { class_id: 10, note: "a".repeat(201) }, "The note had 201 letters.") },
      { name: "nothing at all is refused, without a crash", run: async (m) => { await refused(m, undefined, "There was no body."); await refused(m, "hello", "The body was only a word."); } },
    ],
  },
  "be-owner": {
    title: "who may cancel this?",
    start: `type User = { id: number; role: "member" | "owner" };
type Booking = { id: number; member: number; starts: string };
type Db = { find(id: number): Promise<Booking | undefined>; remove(id: number): Promise<void> };

// Members cancel their own bookings. Lina has the role "owner" and can cancel any.
// Return the status: 204 cancelled, 401 nobody is logged in,
// 404 there is no such booking, or it is none of your business.
export async function cancelBooking(user: User | null, id: number, db: Db): Promise<number> {
  await db.remove(id);
  return 204;
}

const db: Db = { find: async () => ({ id: 8, member: 2, starts: "2026-08-10" }), remove: async (id) => console.log("removed", id) };
cancelBooking({ id: 1, role: "member" }, 8, db).then((s) => console.log(s)); // should be 404
`,
    hints: ["First ask who it is: no user means 401.", "Get the booking with db.find. If there is none, return 404.", "Compare booking.member with user.id, unless user.role is \"owner\". Remove only after all checks."],
    solution: `type User = { id: number; role: "member" | "owner" };
type Booking = { id: number; member: number; starts: string };
type Db = { find(id: number): Promise<Booking | undefined>; remove(id: number): Promise<void> };

export async function cancelBooking(user: User | null, id: number, db: Db): Promise<number> {
  if (!user) return 401;
  const booking = await db.find(id);
  if (!booking) return 404;
  if (booking.member !== user.id && user.role !== "owner") return 404;
  await db.remove(id);
  return 204;
}`,
    tests: [
      { name: "Sara cancels her own booking", run: async (m) => { const g = gym(); same([await fn(m, "cancelBooking")(sara, 7, g.db), g.rows.has(7)], [204, false], "Status, and is it still there"); } },
      { name: "Sara can't cancel Omar's, and it's still there", run: async (m) => { const g = gym(); same([await fn(m, "cancelBooking")(sara, 8, g.db), g.rows.has(8)], [404, true], "Status, and is it still there"); } },
      { name: "Omar can cancel his", run: async (m) => { const g = gym(); same([await fn(m, "cancelBooking")(omar, 8, g.db), g.rows.has(8)], [204, false], "Status, and is it still there"); } },
      { name: "Lina can cancel any booking", run: async (m) => { const g = gym(); same([await fn(m, "cancelBooking")(lina, 8, g.db), g.rows.has(8)], [204, false], "Status, and is it still there"); } },
      { name: "without a login: 401, and nothing happens", run: async (m) => { const g = gym(); same([await fn(m, "cancelBooking")(null, 7, g.db), g.rows.size], [401, 2], "Status, and number of bookings"); } },
      { name: "a booking that doesn't exist looks the same as somebody else's", run: async (m) => { const g = gym(); same([await fn(m, "cancelBooking")(sara, 500, g.db), await fn(m, "cancelBooking")(sara, 8, g.db)], [404, 404], "Both statuses"); } },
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
    title: "try again, politely",
    start: `// Calls the payment service. When it fails, wait a little and try again, at most 4 calls in total.
// Wait up to 100 ms before the second call, up to 200 before the third, up to 400 before the fourth.
// "Up to" means: that number times random(). So not everybody comes back in the same moment.
// Try again only for 429 and for 500 or higher. Everything else goes to the caller at once.
export async function politely<T>(
  call: () => Promise<T>,
  wait: (ms: number) => Promise<void>,
  random: () => number = Math.random,
): Promise<T> {
  return call();
}

let n = 0;
politely(async () => { if (++n < 3) throw Object.assign(new Error("busy"), { status: 503 }); return "paid"; }, async (ms) => console.log("waits", Math.round(ms), "ms"))
  .then((r) => console.log(r, "after", n, "calls"), (e) => console.log("gave up:", e.message));
`,
    hints: ["A loop for the calls: for (let i = 0; ; i++), with try { return await call(); } catch inside.", "In the catch, read the status: const s = (e as { status?: number }).status ?? 0. If it's not 429 and below 500, or i is 3, throw e.", "The wait is 100 * 2 ** i * random()."],
    solution: `export async function politely<T>(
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
      { name: "when it works, there is one call and no waiting", run: async (m) => { const s = service(); same([await fn(m, "politely")(s.call, s.wait, () => 1), s.calls, s.waits], ["paid", 1, []], "Answer, calls and waits"); } },
      { name: "it waits longer each time", run: async (m) => { const s = service(503, 503, 503); same([await fn(m, "politely")(s.call, s.wait, () => 1), s.waits], ["paid", [100, 200, 400]], "Answer and waits"); } },
      { name: "the wait is mixed with random()", run: async (m) => { const s = service(503, 503); await fn(m, "politely")(s.call, s.wait, () => 0.5); same(s.waits, [50, 100], "Waits"); } },
      { name: "a refused card (402) isn't tried again", run: async (m) => { const s = service(402, 402); const e = await fn(m, "politely")(s.call, s.wait, () => 1).catch((x: { status: number }) => x.status); same([e, s.calls], [402, 1], "Error and calls"); } },
      { name: "\"too many requests\" (429) is", run: async (m) => { const s = service(429); same([await fn(m, "politely")(s.call, s.wait, () => 1), s.calls], ["paid", 2], "Answer and calls"); } },
      { name: "it gives up after 4 calls, with the real error", run: async (m) => { const s = service(503, 503, 503, 503, 503); const e = await fn(m, "politely")(s.call, s.wait, () => 1).catch((x: { status: number }) => x.status); same([e, s.calls], [503, 4], "Error and calls"); } },
    ],
  },
};

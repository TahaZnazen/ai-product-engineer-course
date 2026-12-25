import type { Lab } from "./index.ts";
import { fn, same } from "../../lib/runner/run-tests.ts";

const DAY = 86_400_000, NOW = new Date("2026-12-01T12:00:00Z");
const order = (o: object = {}) => ({ id: "o1", cents: 10_000, status: "paid", paidAt: new Date(NOW.getTime() - 5 * DAY), ...o });

export const architecture: Record<string, Lab> = {
  "be-decide": {
    title: "a decision without I/O",
    start: `type Order = { id: string; cents: number; status: "paid" | "refunded"; paidAt: Date };
type User = { plan: "free" | "pro" };
type Decision =
  | { ok: false; reason: "already_refunded" | "too_late" }
  | { ok: true; cents: number; tellFinance: boolean };

// The rules, checked in this order:
// 1. An order that was refunded before gives "already_refunded".
// 2. A refund is possible up to and including exactly 30 days after the payment. Later: "too_late".
// 3. "pro" gets everything back. Others pay a fee of 500 cents, but never get less than 0.
// 4. Finance is told if more than 100,000 cents are paid back.
export function decideRefund(order: Order, user: User, now: Date): Decision {
  return { ok: true, cents: order.cents, tellFinance: false };
}

const paidAt = new Date("2026-11-01T12:00:00Z");
console.log(decideRefund({ id: "o1", cents: 10_000, status: "paid", paidAt }, { plan: "free" }, new Date("2026-12-24T12:00:00Z")));
`,
    hints: ["Four short steps from top to bottom, each with an early return. No Date.now(): the time is a parameter.", "The difference of two dates is in milliseconds: now.getTime() - order.paidAt.getTime() > 30 * 86_400_000.", "const cents = user.plan === \"pro\" ? order.cents : Math.max(0, order.cents - 500). Compare this amount with 100_000, and not order.cents."],
    solution: `type Order = { id: string; cents: number; status: "paid" | "refunded"; paidAt: Date };
type User = { plan: "free" | "pro" };
type Decision =
  | { ok: false; reason: "already_refunded" | "too_late" }
  | { ok: true; cents: number; tellFinance: boolean };

const LIMIT = 30 * 86_400_000;

export function decideRefund(order: Order, user: User, now: Date): Decision {
  if (order.status === "refunded") return { ok: false, reason: "already_refunded" };
  if (now.getTime() - order.paidAt.getTime() > LIMIT) return { ok: false, reason: "too_late" };
  const cents = user.plan === "pro" ? order.cents : Math.max(0, order.cents - 500);
  return { ok: true, cents, tellFinance: cents > 100_000 };
}`,
    tests: [
      { name: "pro gets everything back, free pays the fee", run: (m) => same([fn(m, "decideRefund")(order(), { plan: "pro" }, NOW), fn(m, "decideRefund")(order(), { plan: "free" }, NOW)], [{ ok: true, cents: 10_000, tellFinance: false }, { ok: true, cents: 9500, tellFinance: false }], "The two decisions") },
      { name: "exactly 30 days is in time, one millisecond more is too late", run: (m) => { const at = (ms: number) => fn(m, "decideRefund")(order({ paidAt: new Date(NOW.getTime() - ms) }), { plan: "pro" }, NOW).ok; same([at(30 * DAY), at(30 * DAY + 1)], [true, false], "ok"); } },
      { name: "says why it refuses, and a refunded order comes first", run: (m) => { const old = new Date(NOW.getTime() - 90 * DAY); same([fn(m, "decideRefund")(order({ paidAt: old }), { plan: "pro" }, NOW), fn(m, "decideRefund")(order({ paidAt: old, status: "refunded" }), { plan: "pro" }, NOW)], [{ ok: false, reason: "too_late" }, { ok: false, reason: "already_refunded" }], "The two decisions"); } },
      { name: "never less than 0", run: (m) => same(fn(m, "decideRefund")(order({ cents: 300 }), { plan: "free" }, NOW).cents, 0, "cents") },
      { name: "finance is told by the amount that is paid back", run: (m) => { const t = (cents: number, plan: string) => fn(m, "decideRefund")(order({ cents }), { plan }, NOW).tellFinance; same([t(100_000, "pro"), t(100_001, "pro"), t(100_200, "free")], [false, true, false], "tellFinance"); } },
      { name: "uses the given time and not the clock", run: (m) => { const paidAt = new Date("2001-01-01T00:00:00Z"); same(fn(m, "decideRefund")(order({ paidAt }), { plan: "pro" }, new Date("2001-01-02T00:00:00Z")).ok, true, "ok"); } },
    ],
  },
};

import { expect, test } from "vitest";
import { payments } from "../content/backend/payments.ts";
import { api, type Req } from "../content/backend/server.ts";

/** What the parts in content/backend/request.tsx say about the API in the page. */
const post = (body: string, more: Partial<Req> = {}): Req => ({ method: "POST", path: "/orders", as: 1, body, ...more });

test("status codes: created, out of stock, not authenticated, unknown product, bad input", () => {
  const s = api();
  expect(s.send(post("{\"product_id\": 10}")).status).toBe(201);
  expect(s.send(post("{\"product_id\": 11}")).status).toBe(409);
  expect(s.send(post("{\"product_id\": 10}", { as: undefined })).status).toBe(401);
  expect(s.send(post("{\"product_id\": 99}")).status).toBe(404);
  for (const bad of ["{\"product_id\": 10", "null", "[]", "{\"product_id\": \"ten\"}", "7"]) expect(s.send(post(bad)).status, bad).toBe(400);
  expect(s.orders()).toHaveLength(3);
});
test("errors with status 200", () => expect(api({ always200: true }).send(post("{\"product_id\": 11}"))).toEqual({ status: 200, body: { error: "Out of stock." } }));
test("an API that trusts the body stores its price and user_id, a good one doesn't", () => {
  const body = "{\"product_id\": 10, \"price\": 1, \"user_id\": 2}";
  const [bad, good] = [api({ trusts: true }), api()];
  bad.send(post(body));
  good.send(post(body));
  expect(bad.orders().at(-1)).toMatchObject({ user_id: 2, price: 1 });
  expect(good.orders().at(-1)).toMatchObject({ user_id: 1, price: 80 });
});
test("GET /orders/7/cancel changes state, and only where it's switched on", () => {
  const s = api({ getCancels: true }), r: Req = { method: "GET", path: "/orders/7/cancel", as: 1 };
  expect(s.send(r).status).toBe(200);
  expect(s.orders().map((o) => o.id)).toEqual([8]);
  expect(api().send(r).status).toBe(404);
});
test("another user's order: readable without the check, and after the repair the same as one that doesn't exist", () => {
  const ask = (id: number): Req => ({ method: "GET", path: `/orders/${id}`, as: 1 });
  expect(api().send(ask(8)).body).toMatchObject({ user_id: 2, ship_to: "17 Station Street" });
  const s = api({ owner: true });
  expect(s.send(ask(7)).status).toBe(200);
  expect(s.send(ask(8))).toEqual(s.send(ask(500)));
});
test("DELETE twice: same state, different status", () => {
  const s = api({ owner: true }), r: Req = { method: "DELETE", path: "/orders/7", as: 1 };
  expect([s.send(r).status, s.send(r).status]).toEqual([204, 404]);
  expect(s.orders()).toHaveLength(1);
});
test("the payment endpoint: a retry pays twice without keys, and once with them", () => {
  for (const [keys, want] of [[false, 2], [true, 1]] as const) { const p = payments(keys); p.post("k"); p.post("k"); expect(p.rows()).toHaveLength(want); }
});

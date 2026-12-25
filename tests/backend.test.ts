import { expect, test } from "vitest";
import { payments } from "../content/backend/payments.ts";
import { gym, type Req } from "../content/backend/server.ts";

/** What the stories in content/backend/request.tsx say about the server in the page. */
const post = (body: string, more: Partial<Req> = {}): Req => ({ method: "POST", path: "/bookings", as: "Sara", body, ...more });

test("the first letters: created, full, not logged in, nonsense", () => {
  const g = gym();
  expect(g.send(post("{\"class_id\": 10}")).status).toBe(201);
  expect(g.send(post("{\"class_id\": 11}")).status).toBe(409);
  expect(g.send(post("{\"class_id\": 10}", { as: undefined })).status).toBe(401);
  expect(g.send(post("{\"class_id\": 99}")).status).toBe(404);
  for (const bad of ["{\"class_id\": 10", "null", "[]", "{\"class_id\": \"ten\"}", "7"]) expect(g.send(post(bad)).status, bad).toBe(400);
  expect(g.bookings()).toHaveLength(3);
});
test("the polite lie", () => expect(gym({ lies: true }).send(post("{\"class_id\": 11}"))).toEqual({ status: 200, body: { error: "This class is full." } }));
test("a server that believes the letter takes the price and the member from it, a good one doesn't", () => {
  const body = "{\"class_id\": 10, \"price\": 0, \"member\": \"Sara\"}";
  const [bad, good] = [gym({ believes: true }), gym()];
  bad.send(post(body, { as: "Rami" }));
  good.send(post(body, { as: "Rami" }));
  expect(bad.bookings().at(-1)).toMatchObject({ member: "Sara", price: 0 });
  expect(good.bookings().at(-1)).toMatchObject({ member: "Rami", price: 12 });
});
test("the link in the mail cancels with a GET, and only where it's switched on", () => {
  const g = gym({ links: true });
  expect(g.send({ method: "GET", path: "/bookings/7/cancel", as: "Sara" }).status).toBe(200);
  expect(g.bookings().map((b) => b.id)).toEqual([8]);
  expect(gym().send({ method: "GET", path: "/bookings/7/cancel", as: "Sara" }).status).toBe(404);
});
test("somebody else's booking: visible with the phone number, and after the repair the same as one that doesn't exist", () => {
  const ask = (id: number): Req => ({ method: "GET", path: `/bookings/${id}`, as: "Sara" });
  expect(gym().send(ask(8)).body).toMatchObject({ member: "Omar", phone: "555-02" });
  const g = gym({ owner: true });
  expect(g.send(ask(7)).status).toBe(200);
  expect(g.send(ask(8))).toEqual(g.send(ask(500)));
});
test("pressed twice: two bookings, and one with a key", () => {
  for (const [keys, want] of [[false, 4], [true, 3]] as const) {
    const g = gym({ keys }), r = post("{\"class_id\": 10}", { key: "a91f" });
    expect(g.send(r).status).toBe(201);
    if (keys) expect(g.send(r)).toEqual(g.send(r)); else g.send(r);
    expect(g.bookings()).toHaveLength(want);
  }
});
test("cancelling twice does no harm", () => {
  const g = gym({ owner: true }), r: Req = { method: "DELETE", path: "/bookings/7", as: "Sara" };
  expect([g.send(r).status, g.send(r).status]).toEqual([204, 404]);
  expect(g.bookings()).toHaveLength(1);
});

test("the payment endpoint: a retry pays twice without keys, and once with them", () => {
  for (const [keys, want] of [[false, 2], [true, 1]] as const) { const p = payments(keys); p.post("k"); p.post("k"); expect(p.rows()).toHaveLength(want); }
});

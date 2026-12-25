/** A small orders API. It runs in the page, and tests/backend.test.ts checks what the text says about it. */
export type Req = { method: string; path: string; /** The user of the session. */ as?: number; /** The body as text, as it arrives. */ body?: string };
export type Res = { status: number; body?: unknown };
/** The mistakes that a part can switch on, and one repair. */
export type Setup = {
  /** Returns 200 for errors. */ always200?: boolean;
  /** Takes price and user_id from the body. */ trusts?: boolean;
  /** Checks that an order belongs to the user who asks. */ owner?: boolean;
  /** Has an endpoint that cancels with GET. */ getCancels?: boolean;
};
export type Order = { id: number; user_id: unknown; product_id: number; price: unknown };

export const reasons: Record<number, string> = { 200: "OK", 201: "Created", 204: "No Content", 400: "Bad Request", 401: "Unauthorized", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict" };
export const products = [{ id: 10, name: "Keyboard", price: 80, stock: 5 }, { id: 11, name: "Monitor", price: 240, stock: 0 }];
const addresses: Record<string, string> = { 1: "4 Hill Road", 2: "17 Station Street" };

export function api(setup: Setup = {}) {
  const orders: Order[] = [{ id: 7, user_id: 1, product_id: 10, price: 80 }, { id: 8, user_id: 2, product_id: 10, price: 80 }];
  let next = 9;
  const error = (status: number, message: string): Res => ({ status, body: { error: message } });

  function create(r: Req): Res {
    if (!r.as) return error(401, "Not authenticated.");
    let body: Record<string, unknown>;
    try { body = JSON.parse(r.body || "{}"); } catch { return error(400, "The body is not valid JSON."); }
    if (!body || typeof body !== "object" || !Number.isInteger(body.product_id)) return error(400, "product_id must be an integer.");
    const p = products.find((x) => x.id === body.product_id);
    if (!p) return error(404, "Product not found.");
    if (p.stock === 0) return setup.always200 ? { status: 200, body: { error: "Out of stock." } } : error(409, "Out of stock.");
    const o: Order = { id: next++, user_id: r.as, product_id: p.id, price: p.price };
    if (setup.trusts) { if ("price" in body) o.price = body.price; if ("user_id" in body) o.user_id = body.user_id; }
    orders.push(o);
    return { status: 201, body: o };
  }

  function one(r: Req, id: number, cancel: boolean): Res {
    if (!r.as) return error(401, "Not authenticated.");
    const i = orders.findIndex((o) => o.id === id), o = orders[i];
    if (!o || (setup.owner && o.user_id !== r.as)) return error(404, "Order not found.");
    if (cancel) { orders.splice(i, 1); return { status: 204 }; }
    return { status: 200, body: { ...o, ship_to: addresses[String(o.user_id)] } };
  }

  return {
    orders: () => orders.map((o) => ({ ...o })),
    send(r: Req): Res {
      const [, what, id, more] = r.path.split("/");
      if (what === "products" && !id) return r.method === "GET" ? { status: 200, body: products } : error(405, "Read only.");
      if (what !== "orders") return error(404, "Unknown path.");
      if (!id) {
        if (r.method === "GET") return r.as ? { status: 200, body: orders.filter((o) => o.user_id === r.as) } : error(401, "Not authenticated.");
        return r.method === "POST" ? create(r) : error(405, "Use GET or POST.");
      }
      if (more === "cancel" && setup.getCancels && r.method === "GET") { const x = one(r, +id, true); return x.status === 204 ? { status: 200, body: "Order cancelled." } : x; }
      if (more) return error(404, "Unknown path.");
      if (r.method === "GET") return one(r, +id, false);
      if (r.method === "DELETE") return one(r, +id, true);
      return error(405, "Use GET or DELETE.");
    },
  };
}

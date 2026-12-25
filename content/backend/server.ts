/** Lina's server. It is small and runs in the page, and tests/backend.test.ts runs what the stories claim. */
export type Req = { method: string; path: string; /** Who the wristband (the session) belongs to. */ as?: string; key?: string; /** The body as text, as it arrives. */ body?: string };
export type Res = { status: number; body?: unknown };
/** The mistakes that a story can switch on, and the repairs. */
export type Setup = {
  /** Says 200 when something went wrong. */ lies?: boolean;
  /** Takes price and member from the body. */ believes?: boolean;
  /** Checks that a booking belongs to the person who asks. */ owner?: boolean;
  /** Remembers the keys of finished requests. */ keys?: boolean;
  /** Can cancel with a GET. */ links?: boolean;
};
export type Booking = { id: number; member: string; class_id: number; price: unknown };

export const reasons: Record<number, string> = { 200: "OK", 201: "Created", 204: "No Content", 400: "Bad Request", 401: "Unauthorized", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict", 500: "Internal Server Error" };
export const classes = [{ id: 10, name: "Yoga", price: 12, free: 5 }, { id: 11, name: "Boxing", price: 15, free: 0 }];
const phones: Record<string, string> = { Sara: "555-77", Omar: "555-02" };

export function gym(setup: Setup = {}) {
  const bookings: Booking[] = [{ id: 7, member: "Sara", class_id: 10, price: 12 }, { id: 8, member: "Omar", class_id: 10, price: 12 }];
  const seen = new Map<string, Res>();
  let next = 9;
  const error = (status: number, message: string): Res => ({ status, body: { error: message } });

  function book(r: Req): Res {
    if (!r.as) return error(401, "Who are you? Please log in.");
    let body: Record<string, unknown>;
    try { body = JSON.parse(r.body || "{}"); } catch { return error(400, "The body is not valid JSON."); }
    if (!body || typeof body !== "object" || !Number.isInteger(body.class_id)) return error(400, "class_id must be a whole number.");
    const c = classes.find((x) => x.id === body.class_id);
    if (!c) return error(404, "There is no such class.");
    if (c.free === 0) return setup.lies ? { status: 200, body: { error: "This class is full." } } : error(409, "This class is full.");
    const b: Booking = { id: next++, member: r.as, class_id: c.id, price: c.price };
    if (setup.believes) { if ("price" in body) b.price = body.price; if (typeof body.member === "string") b.member = body.member; }
    bookings.push(b);
    return { status: 201, body: b };
  }

  function one(r: Req, id: number, cancel: boolean): Res {
    if (!r.as) return error(401, "Who are you? Please log in.");
    const i = bookings.findIndex((b) => b.id === id), b = bookings[i];
    if (!b || (setup.owner && b.member !== r.as)) return error(404, "There is no such booking.");
    if (cancel) { bookings.splice(i, 1); return { status: 204 }; }
    return { status: 200, body: { ...b, phone: phones[b.member] } };
  }

  return {
    bookings: () => bookings.map((b) => ({ ...b })),
    send(r: Req): Res {
      const [, what, id, more] = r.path.split("/");
      if (what === "classes" && !id) return r.method === "GET" ? { status: 200, body: classes } : error(405, "You can only read the classes.");
      if (what !== "bookings") return error(404, "There is nothing at this address.");
      if (!id) {
        if (r.method === "GET") return r.as ? { status: 200, body: bookings.filter((b) => b.member === r.as) } : error(401, "Who are you? Please log in.");
        if (r.method !== "POST") return error(405, "Read the bookings, or send a new one.");
        const old = setup.keys && r.key ? seen.get(r.key) : undefined;
        if (old) return old;
        const answer = book(r);
        if (setup.keys && r.key && answer.status === 201) seen.set(r.key, answer);
        return answer;
      }
      if (more === "cancel" && setup.links && r.method === "GET") { const x = one(r, +id, true); return x.status === 204 ? { status: 200, body: "Your booking is cancelled." } : x; }
      if (more) return error(404, "There is nothing at this address.");
      if (r.method === "GET") return one(r, +id, false);
      if (r.method === "DELETE") return one(r, +id, true);
      return error(405, "Read this booking, or delete it.");
    },
  };
}

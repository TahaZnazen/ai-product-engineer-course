/** Experiments of the section "Integration". They run in the page (components/link.tsx), and tests/link.test.ts checks what the text says. */
const utf8 = new TextEncoder();
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export async function hmac(secret: string, text: string) {
  const key = await crypto.subtle.importKey("raw", utf8.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, utf8.encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A webhook: what the payment provider sends, what an attacker sends, and an old one that is sent again. */
const secret = "whsec_test", now = 1_798_200_000, body = '{"id":"evt_1","type":"payment.succeeded","amount":2000.00}';
type Hook = { body: string; t: number; sig: string };
export const checks: Record<string, (h: Hook) => Promise<boolean>> = {
  "No check": async () => true,
  "Sign the parsed JSON": async (h) => h.sig === (await hmac(secret, `${h.t}.${JSON.stringify(JSON.parse(h.body))}`)),
  "Sign the raw body": async (h) => h.sig === (await hmac(secret, `${h.t}.${h.body}`)),
  "Raw body and time": async (h) => Math.abs(now - h.t) <= 300 && h.sig === (await hmac(secret, `${h.t}.${h.body}`)),
};
export async function receive(check: string) {
  const make = async (t: number, key: string) => ({ body, t, sig: await hmac(key, `${t}.${body}`) });
  const real = await make(now, secret), forged = await make(now, "a guess"), replayed = await make(now - 86_400, secret);
  const f = checks[check]!;
  return { real: await f(real), forged: await f(forged), replayed: await f(replayed) };
}

/** A file from a user. The name and the header are chosen by the sender, the content decides what it is. */
export const upload = { name: "avatar.png", type: "image/png", bytes: utf8.encode("<html><script>steal()</script></html>") };
const png = [0x89, 0x50, 0x4e, 0x47];
export const looks: Record<string, (f: typeof upload) => boolean> = {
  "The file name": (f) => /\.(png|jpe?g)$/i.test(f.name),
  "The Content-Type": (f) => f.type.startsWith("image/"),
  "The first bytes": (f) => png.every((b, i) => f.bytes[i] === b),
};

/** One client waits for an hour. 12 messages arrive, at uneven times. */
export const arrivals = [47, 301, 352, 733, 1104, 1106, 1550, 2003, 2417, 2899, 3112, 3503];
/** `every` seconds between two questions. 0 means: a connection stays open. */
export function polling(every: number) {
  if (!every) return { requests: 1, delay: 0 };
  const delays = arrivals.map((t) => Math.ceil(t / every) * every - t);
  return { requests: 3600 / every, delay: delays.reduce((a, b) => a + b, 0) / delays.length };
}
/** 20 messages, and the connection is gone while 8 to 12 are sent. */
export function reconnect(resume: boolean) {
  const all = Array.from({ length: 20 }, (_, i) => i + 1), got = all.filter((n) => n < 8);
  got.push(...all.filter((n) => n > (resume ? got.at(-1)! : 12)));
  return got.length;
}

/** A model that writes 40 pieces, one every 25 ms. */
async function* model(signal?: AbortSignal, made = { n: 0 }) {
  for (let i = 0; i < 40; i++) { await sleep(25); if (signal?.aborted) return; made.n++; yield "word "; }
}
export async function firstText(stream: boolean) {
  const t = performance.now();
  for await (const _ of model()) if (stream) return performance.now() - t;
  return performance.now() - t;
}
/** The user leaves after 250 ms. How many pieces does the model still produce, and you pay? */
export async function leave(pass: boolean) {
  const stop = new AbortController(), made = { n: 0 };
  setTimeout(() => stop.abort(), 250);
  for await (const _ of model(pass ? stop.signal : undefined, made));
  return made.n;
}

/** 1,000 orders. Every 100th time, the process dies between its two steps and starts again. */
export function dualWrite(order: "database first" | "message first" | "outbox") {
  const saved = new Set<number>(), sent: number[] = [];
  const dies = (n: number) => n % 100 === 0;
  for (let n = 1; n <= 1000; n++) {
    if (order === "database first") { saved.add(n); if (!dies(n)) sent.push(n); }
    else if (order === "message first") { sent.push(n); if (!dies(n)) saved.add(n); }
    // The order and its message are saved in one transaction. The relay may die after sending, before it notes that, and sends again.
    else { saved.add(n); sent.push(n); if (dies(n)) sent.push(n); }
  }
  const got = new Set(sent);
  return { missing: [...saved].filter((n) => !got.has(n)).length, ghosts: [...got].filter((n) => !saved.has(n)).length, twice: sent.length - got.size };
}

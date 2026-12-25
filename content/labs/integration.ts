import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const utf8 = new TextEncoder();
const sign = async (secret: string, text: string) => {
  const key = await crypto.subtle.importKey("raw", utf8.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, utf8.encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
};
const NOW = 1_798_200_000, BODY = '{"id":"evt_1","amount":2000.00}';
const header = async (o: { t?: number; secret?: string; body?: string } = {}) => { const t = o.t ?? NOW; return `t=${t},v1=${await sign(o.secret ?? "s3cret", `${t}.${o.body ?? BODY}`)}`; };

const MB = 1024 * 1024;

export const integration: Record<string, Lab> = {
  "be-verify": {
    title: "check the signature of a webhook",
    start: `// Given: HMAC-SHA256 of the text, as hexadecimal characters.
async function hmac(secret: string, text: string): Promise<string> {
  const utf8 = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", utf8.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, utf8.encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// The header looks like "t=1798200000,v1=5257a8...". It can contain several v1 values.
// The signed text is: t + "." + rawBody
// Returns true if one of the v1 values is right, and t is at most 300 seconds
// away from \`now\` (both in seconds). A broken header gives false, never an error.
export async function verify(rawBody: string, header: string, secret: string, now: number): Promise<boolean> {
  return header.includes("v1=");
}

const body = '{"id":"evt_1"}';
const now = 1798200000;
hmac("s3cret", now + "." + body).then(async (good) => {
  console.log("genuine:", await verify(body, "t=" + now + ",v1=" + good, "s3cret", now));
  console.log("forged: ", await verify(body, "t=" + now + ",v1=" + "0".repeat(64), "s3cret", now));
});
`,
    hints: ["Split the header at commas, then each piece at the first \"=\". Collect all values of v1 in a list.", "Refuse if t isn't a number or if Math.abs(now - t) > 300. Then calculate hmac(secret, t + \".\" + rawBody).", "Compare without stopping early: go through all characters and collect differences, diff |= a.charCodeAt(i) ^ b.charCodeAt(i). Compare the lengths first."],
    solution: `async function hmac(secret: string, text: string): Promise<string> {
  const utf8 = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", utf8.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, utf8.encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Always looks at all characters, so the time says nothing about the content.
function equal(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verify(rawBody: string, header: string, secret: string, now: number): Promise<boolean> {
  const pairs = header.split(",").map((p) => p.trim().split("="));
  const t = pairs.find(([k]) => k === "t")?.[1] ?? "";
  const signatures = pairs.filter(([k]) => k === "v1").map(([, v]) => v ?? "");
  if (!/^\\d+$/.test(t) || Math.abs(now - Number(t)) > 300) return false;
  const expected = await hmac(secret, t + "." + rawBody);
  return signatures.some((s) => equal(s, expected));
}`,
    tests: [
      { name: "accepts a genuine message", run: async (m) => same(await fn(m, "verify")(BODY, await header(), "s3cret", NOW), true, "verify") },
      { name: "refuses a signature made with another secret", run: async (m) => same(await fn(m, "verify")(BODY, await header({ secret: "guess" }), "s3cret", NOW), false, "verify") },
      { name: "refuses a body that was changed", run: async (m) => same(await fn(m, "verify")(BODY.replace("2000", "9000"), await header(), "s3cret", NOW), false, "verify") },
      { name: "refuses a genuine message from yesterday", run: async (m) => same(await fn(m, "verify")(BODY, await header({ t: NOW - 86_400 }), "s3cret", NOW), false, "verify") },
      { name: "refuses a changed time", run: async (m) => { const h = (await header({ t: NOW - 86_400 })).replace(String(NOW - 86_400), String(NOW)); same(await fn(m, "verify")(BODY, h, "s3cret", NOW), false, "verify"); } },
      { name: "accepts if one of two signatures is right (during a change of the secret)", run: async (m) => { const [a, b] = [await header({ secret: "new" }), await header()]; same(await fn(m, "verify")(BODY, `${a},${b.split(",")[1]}`, "s3cret", NOW), true, "verify"); } },
      { name: "a broken header gives false", run: async (m) => { for (const h of ["", "hello", "t=abc,v1=", "v1=00", `t=${NOW}`]) same(await fn(m, "verify")(BODY, h, "s3cret", NOW), false, `verify with the header "${h}"`); } },
    ],
  },
  "be-parts": {
    title: "continue an interrupted upload",
    start: `type Part = { number: number; start: number; end: number }; // start inclusive, end exclusive, in bytes

// Splits a file into parts of \`partSize\` bytes. The last part can be smaller.
// Part numbers start at 1. Returns only the parts whose number isn't in \`done\`.
// If more than 10,000 parts would be needed, partSize is raised to the smallest
// whole number of bytes that gives at most 10,000 parts.
export function missingParts(fileSize: number, partSize: number, done: number[]): Part[] {
  return [{ number: 1, start: 0, end: fileSize }];
}

console.log(missingParts(25, 10, [1])); // part 2: 10 to 20, part 3: 20 to 25
`,
    hints: ["Calculate the number of parts with Math.ceil(fileSize / partSize).", "Part n goes from (n - 1) * size to Math.min(n * size, fileSize).", "The part size is Math.max(partSize, Math.ceil(fileSize / 10000)). Use a Set for done."],
    solution: `type Part = { number: number; start: number; end: number };

export function missingParts(fileSize: number, partSize: number, done: number[]): Part[] {
  const size = Math.max(partSize, Math.ceil(fileSize / 10_000));
  const finished = new Set(done);
  const parts: Part[] = [];
  for (let n = 1; (n - 1) * size < fileSize; n++) {
    if (!finished.has(n)) parts.push({ number: n, start: (n - 1) * size, end: Math.min(n * size, fileSize) });
  }
  return parts;
}`,
    tests: [
      { name: "splits a file, the last part is smaller", run: (m) => same(fn(m, "missingParts")(25, 10, []), [{ number: 1, start: 0, end: 10 }, { number: 2, start: 10, end: 20 }, { number: 3, start: 20, end: 25 }], "Parts") },
      { name: "leaves out what is done, in any order", run: (m) => same(fn(m, "missingParts")(25, 10, [3, 1]), [{ number: 2, start: 10, end: 20 }], "Parts") },
      { name: "no empty part at the end", run: (m) => same(fn(m, "missingParts")(20, 10, []).length, 2, "Number of parts") },
      { name: "nothing is missing: an empty list", run: (m) => same(fn(m, "missingParts")(20, 10, [1, 2]), [], "Parts") },
      { name: "a 100 GB file needs larger parts", run: (m) => { const size = 100 * 1024 * MB, p = fn(m, "missingParts")(size, 5 * MB, []); ok(p.length <= 10_000, `${p.length} parts, at most 10,000 are allowed.`); same([p[0].end, p.at(-1).end], [Math.ceil(size / 10_000), size], "End of the first and of the last part"); } },
    ],
  },
  "be-sse": {
    title: "parse a stream of server-sent events",
    start: `type Event = { event: string; data: string };

// Returns a function that takes the next piece of text and returns the events
// that are complete now. A piece can end anywhere, also inside a line.
// - An event ends with an empty line.
// - "event: x" sets the type. Without it, the type is "message".
// - Several "data:" lines are joined with a line break.
// - One space after the colon is removed. Lines that start with ":" are comments.
// - Line breaks are \\n or \\r\\n. An event without data is ignored.
export function createParser(): (chunk: string) => Event[] {
  return (chunk) => chunk.split("\\n\\n").filter(Boolean).map((e) => ({ event: "message", data: e.replace("data: ", "") }));
}

const feed = createParser();
console.log(feed('event: delta\\ndata: {"text":"Hel'));   // nothing is complete yet
console.log(feed('lo"}\\n\\ndata: second\\n\\n'));          // two events
`,
    hints: ["Keep a buffer outside of the returned function: buffer += chunk. Then take complete lines out of it, one by one, and leave the rest.", "For each line: if it's empty and there is data, push the event and start a new one. If it starts with \"data:\", add the rest to a list.", "\\r\\n can be split between two pieces: remove a \\r from the end of a complete line, not from the piece. slice(5) removes \"data:\", then remove one space if there is one."],
    solution: `type Event = { event: string; data: string };

export function createParser(): (chunk: string) => Event[] {
  let buffer = "";
  let event = "";
  let data: string[] = [];
  return (chunk) => {
    const events: Event[] = [];
    buffer += chunk;
    let end: number;
    while ((end = buffer.indexOf("\\n")) >= 0) {
      const line = buffer.slice(0, end).replace(/\\r$/, "");
      buffer = buffer.slice(end + 1);
      if (line === "") {
        if (data.length) events.push({ event: event || "message", data: data.join("\\n") });
        event = "";
        data = [];
      } else if (!line.startsWith(":")) {
        const colon = line.indexOf(":");
        const field = colon < 0 ? line : line.slice(0, colon);
        const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
        if (field === "event") event = value;
        if (field === "data") data.push(value);
      }
    }
    return events;
  };
}`,
    tests: [
      { name: "two events in one piece", run: (m) => same(fn(m, "createParser")()("event: delta\ndata: a\n\ndata: b\n\n"), [{ event: "delta", data: "a" }, { event: "message", data: "b" }], "Events") },
      { name: "one event, one character at a time", run: (m) => { const feed = fn(m, "createParser")(); same([..."event: delta\r\ndata: {\"text\":\"hi\"}\r\n\r\n"].flatMap((c) => feed(c)), [{ event: "delta", data: "{\"text\":\"hi\"}" }], "Events"); } },
      { name: "an incomplete event waits", run: (m) => { const feed = fn(m, "createParser")(); same([feed("data: a\n"), feed("\n")], [[], [{ event: "message", data: "a" }]], "The two calls"); } },
      { name: "several data lines are joined", run: (m) => same(fn(m, "createParser")()("data: one\ndata: two\n\n"), [{ event: "message", data: "one\ntwo" }], "Events") },
      { name: "comments and events without data are ignored", run: (m) => same(fn(m, "createParser")()(": keep-alive\n\nevent: ping\n\ndata: x\n\n"), [{ event: "message", data: "x" }], "Events") },
      { name: "only one space is removed", run: (m) => same(fn(m, "createParser")()("data:  two spaces\n\ndata:none\n\n").map((e: { data: string }) => e.data), [" two spaces", "none"], "Data") },
      { name: "two parsers don't share their buffer", run: (m) => { const [a, b] = [fn(m, "createParser")(), fn(m, "createParser")()]; a("data: a"); same(b("data: b\n\n"), [{ event: "message", data: "b" }], "Events of the second"); } },
    ],
  },
  "be-saga": {
    title: "a saga: undo what was done",
    start: `type Step = { name: string; run: () => Promise<void>; undo: () => Promise<void> };
type Outcome = { ok: boolean; failed?: string; notUndone: string[] };

// Runs the steps one after the other. If a step fails, the steps that were
// finished before are undone, the last one first. The failed step isn't undone.
// If an undo fails, try it up to 3 times in total, then remember the name in
// notUndone and go on with the others.
export async function runSaga(steps: Step[]): Promise<Outcome> {
  for (const s of steps) await s.run();
  return { ok: true, notUndone: [] };
}

const step = (name: string, fails = false): Step => ({
  name,
  run: async () => { if (fails) throw new Error(name); console.log("run", name); },
  undo: async () => { console.log("undo", name); },
});
runSaga([step("flight"), step("hotel"), step("payment", true)]).then(console.log, (e) => console.log("crashed:", e.message));
`,
    hints: ["Keep a list of finished steps. Put a try/catch around each run.", "In the catch, go through finished in reverse order and call undo.", "Write a small loop for the attempts: for (let i = 0; i < 3; i++) try { await s.undo(); return true; } catch {}. After the loop, return false."],
    solution: `type Step = { name: string; run: () => Promise<void>; undo: () => Promise<void> };
type Outcome = { ok: boolean; failed?: string; notUndone: string[] };

async function undone(step: Step) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { await step.undo(); return true; } catch { /* try again; real code waits in between */ }
  }
  return false;
}

export async function runSaga(steps: Step[]): Promise<Outcome> {
  const finished: Step[] = [];
  for (const step of steps) {
    try {
      await step.run();
      finished.push(step);
    } catch {
      const notUndone: string[] = [];
      for (const s of finished.reverse()) if (!(await undone(s))) notUndone.push(s.name);
      return { ok: false, failed: step.name, notUndone };
    }
  }
  return { ok: true, notUndone: [] };
}`,
    tests: (() => {
      const make = (o: Record<string, { run?: boolean; undo?: number }>) => { const log: string[] = []; const steps = Object.entries(o).map(([name, x]) => { let left = x.undo ?? 0; return { name, run: async () => { log.push(`run ${name}`); if (x.run) throw new Error(name); }, undo: async () => { log.push(`undo ${name}`); if (left-- > 0) throw new Error("undo"); } }; }); return { log, steps }; };
      return [
        { name: "all steps succeed, nothing is undone", run: async (m: any) => { const { log, steps } = make({ a: {}, b: {} }); same([await fn(m, "runSaga")(steps), log], [{ ok: true, notUndone: [] }, ["run a", "run b"]], "Outcome and calls"); } },
        { name: "undoes in reverse order, and not the failed step", run: async (m: any) => { const { log, steps } = make({ a: {}, b: {}, c: { run: true }, d: {} }); const r = await fn(m, "runSaga")(steps); same([r.ok, r.failed, log], [false, "c", ["run a", "run b", "run c", "undo b", "undo a"]], "ok, failed and calls"); } },
        { name: "tries an undo again", run: async (m: any) => { const { log, steps } = make({ a: { undo: 2 }, b: { run: true } }); const r = await fn(m, "runSaga")(steps); same([r.notUndone, log.filter((x) => x === "undo a").length], [[], 3], "notUndone and attempts"); } },
        { name: "after three attempts, it goes on with the others and reports it", run: async (m: any) => { const { log, steps } = make({ a: {}, b: { undo: 9 }, c: { run: true } }); const r = await fn(m, "runSaga")(steps); same([r.notUndone, log.filter((x) => x === "undo b").length, log.includes("undo a")], [["b"], 3, true], "notUndone, attempts for b, and whether a was undone"); } },
        { name: "the first step fails: nothing to undo", run: async (m: any) => { const { log, steps } = make({ a: { run: true }, b: {} }); same([await fn(m, "runSaga")(steps), log], [{ ok: false, failed: "a", notUndone: [] }, ["run a"]], "Outcome and calls"); } },
      ];
    })(),
  },
};

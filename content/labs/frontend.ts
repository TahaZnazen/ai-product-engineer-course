import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const frontend: Record<string, Lab> = {
  "fe-debounce": {
    title: "debounce",
    start: `// Returns a function that calls fn only after \`wait\` milliseconds without a new call.
// fn gets the arguments of the LAST call.
// The returned function has a method cancel() that forgets a waiting call.
export function debounce<A extends unknown[]>(fn: (...args: A) => void, wait: number): ((...args: A) => void) & { cancel: () => void } {
  const later = (...args: A) => { setTimeout(() => fn(...args), wait); };
  return Object.assign(later, { cancel() {} });
}

const search = debounce((text: string) => console.log("search for", text), 20);
search("b"); search("be"); search("bern"); // should search only once
`,
    hints: ["The returned function has to remember its timer between calls: a variable outside of it, inside debounce.", "With each call: clearTimeout(timer), then timer = setTimeout(...).", "cancel only needs clearTimeout(timer). Object.assign(later, { cancel }) puts the method on the function."],
    solution: `export function debounce<A extends unknown[]>(fn: (...args: A) => void, wait: number): ((...args: A) => void) & { cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const later = (...args: A) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
  return Object.assign(later, { cancel: () => clearTimeout(timer) });
}`,
    tests: [
      { name: "three quick calls cause one call, with the last arguments", run: async (m) => { const got: unknown[] = []; const f = fn(m, "debounce")((...a: unknown[]) => got.push(a), 20); f("b"); f("be"); f("bern", 1); await sleep(60); same(got, [["bern", 1]], "Calls"); } },
      { name: "doesn't call at once", run: async (m) => { let n = 0; const f = fn(m, "debounce")(() => n++, 30); f(); same(n, 0, "Calls directly after"); await sleep(70); same(n, 1, "Calls after the wait"); } },
      { name: "a new call starts the waiting time again", run: async (m) => { let n = 0; const f = fn(m, "debounce")(() => n++, 60); f(); await sleep(35); f(); await sleep(35); same(n, 0, "Calls 35 ms after the second one"); await sleep(70); same(n, 1, "Calls at the end"); } },
      { name: "works again after a pause", run: async (m) => { const got: number[] = []; const f = fn(m, "debounce")((x: number) => got.push(x), 10); f(1); await sleep(40); f(2); await sleep(40); same(got, [1, 2], "Calls"); } },
      { name: "cancel forgets the waiting call", run: async (m) => { let n = 0; const f = fn(m, "debounce")(() => n++, 15); f(); f.cancel(); await sleep(45); same(n, 0, "Calls"); } },
      { name: "two debounced functions don't share their timer", run: async (m) => { const got: string[] = []; const a = fn(m, "debounce")(() => got.push("a"), 10), b = fn(m, "debounce")(() => got.push("b"), 10); a(); b(); await sleep(45); same(got, ["a", "b"], "Calls"); } },
    ],
  },
  "fe-latest": {
    title: "only the latest answer counts",
    start: `// Returns a function run(input). It calls load(input, signal) and passes the result
// to onResult(result, input), but only if no newer run was started meanwhile.
// - A new run aborts the signal of the previous one.
// - Errors go to onError(error, input), under the same condition.
// - Results that arrive too late are ignored, even if load doesn't react to the signal.
export function latest<I, R>(
  load: (input: I, signal: AbortSignal) => Promise<R>,
  onResult: (result: R, input: I) => void,
  onError: (error: unknown, input: I) => void = () => {},
): (input: I) => void {
  return (input) => {
    load(input, new AbortController().signal).then((r) => onResult(r, input), (e) => onError(e, input));
  };
}

const wait: Record<string, number> = { be: 40, bern: 5 };
const run = latest((q: string) => new Promise<string>((r) => setTimeout(() => r("results for " + q), wait[q])), (r) => console.log(r));
run("be"); run("bern"); // only the results for bern should appear
`,
    hints: ["Remember the current AbortController in a variable outside of the returned function.", "At the start of a run: current?.abort(), then create a new one and store it.", "Before calling onResult or onError, check whether your own signal was aborted: if (mine.signal.aborted) return."],
    solution: `export function latest<I, R>(
  load: (input: I, signal: AbortSignal) => Promise<R>,
  onResult: (result: R, input: I) => void,
  onError: (error: unknown, input: I) => void = () => {},
): (input: I) => void {
  let current: AbortController | undefined;
  return (input) => {
    current?.abort();
    const mine = (current = new AbortController());
    load(input, mine.signal).then(
      (r) => { if (!mine.signal.aborted) onResult(r, input); },
      (e) => { if (!mine.signal.aborted) onError(e, input); },
    );
  };
}`,
    tests: [
      { name: "a slow old answer doesn't overwrite the new one", run: async (m) => { const got: string[] = []; const run = fn(m, "latest")(async (q: string) => { await sleep(q === "be" ? 40 : 5); return q; }, (r: string) => got.push(r)); run("be"); run("bern"); await sleep(80); same(got, ["bern"], "Results"); } },
      { name: "a new run aborts the signal of the old one", run: async (m) => { const signals: AbortSignal[] = []; const run = fn(m, "latest")(async (_: string, s: AbortSignal) => { signals.push(s); await sleep(5); }, () => {}); run("a"); run("b"); same(signals.map((s) => s.aborted), [true, false], "Aborted signals"); await sleep(15); } },
      { name: "runs one after the other all count", run: async (m) => { const got: unknown[] = []; const run = fn(m, "latest")(async (q: number) => q * 2, (r: number, q: number) => got.push([q, r])); run(1); await sleep(5); run(2); await sleep(5); same(got, [[1, 2], [2, 4]], "Inputs and results"); } },
      { name: "an error of the current run is reported, of an old one it isn't", run: async (m) => { const bad: unknown[] = []; const run = fn(m, "latest")(async (q: string) => { await sleep(q === "old" ? 15 : 5); throw new Error(q); }, () => {}, (e: Error, q: string) => bad.push([e.message, q])); run("old"); run("new"); await sleep(50); same(bad, [["new", "new"]], "Errors"); } },
    ],
  },
  "fe-window": {
    title: "which rows are visible?",
    start: `type View = { scrollTop: number; height: number; rowHeight: number; count: number; extra: number };

// Calculates which rows of a long list have to exist in the page.
// first: index of the first row, end: index after the last one,
// top: distance of the first row from the beginning, total: height of the whole list.
// \`extra\` rows are added above and below, so that quick scrolling shows no gaps.
// first and end stay within 0 and count, also if scrollTop is too large or negative.
export function visibleRows({ scrollTop, height, rowHeight, count, extra }: View): { first: number; end: number; top: number; total: number } {
  return { first: 0, end: count, top: 0, total: count * rowHeight };
}

console.log(visibleRows({ scrollTop: 1000, height: 400, rowHeight: 40, count: 20_000, extra: 3 }));
// first 22, end 38, top 880, total 800000
`,
    hints: ["The first visible row is Math.floor(scrollTop / rowHeight). A row that is visible only in part counts.", "The end is Math.ceil((scrollTop + height) / rowHeight). Then subtract and add extra.", "Limit both: Math.max(0, Math.min(count, x)). top is first * rowHeight."],
    solution: `type View = { scrollTop: number; height: number; rowHeight: number; count: number; extra: number };

export function visibleRows({ scrollTop, height, rowHeight, count, extra }: View): { first: number; end: number; top: number; total: number } {
  const within = (n: number) => Math.max(0, Math.min(count, n));
  const first = within(Math.floor(scrollTop / rowHeight) - extra);
  const end = within(Math.ceil((scrollTop + height) / rowHeight) + extra);
  return { first, end, top: first * rowHeight, total: count * rowHeight };
}`,
    tests: [
      { name: "in the middle of the list", run: (m) => same(fn(m, "visibleRows")({ scrollTop: 1000, height: 400, rowHeight: 40, count: 20_000, extra: 3 }), { first: 22, end: 38, top: 880, total: 800_000 }, "Result") },
      { name: "rows that are visible only in part are included", run: (m) => { const r = fn(m, "visibleRows")({ scrollTop: 30, height: 100, rowHeight: 40, count: 50, extra: 0 }); same([r.first, r.end], [0, 4], "first and end"); } },
      { name: "at the beginning and at the end", run: (m) => { const a = fn(m, "visibleRows")({ scrollTop: 0, height: 400, rowHeight: 40, count: 100, extra: 5 }), b = fn(m, "visibleRows")({ scrollTop: 3600, height: 400, rowHeight: 40, count: 100, extra: 5 }); same([a.first, a.end, b.first, b.end], [0, 15, 85, 100], "first and end at the beginning and at the end"); } },
      { name: "a list that is shorter than the window", run: (m) => { const r = fn(m, "visibleRows")({ scrollTop: 0, height: 400, rowHeight: 40, count: 3, extra: 5 }); same([r.first, r.end, r.total], [0, 3, 120], "first, end and total"); } },
      { name: "scrolling beyond the ends (rubber band on phones, or a list that got shorter)", run: (m) => { const a = fn(m, "visibleRows")({ scrollTop: -80, height: 400, rowHeight: 40, count: 100, extra: 0 }), b = fn(m, "visibleRows")({ scrollTop: 90_000, height: 400, rowHeight: 40, count: 100, extra: 0 }); same([a.first, a.end, b.first, b.end], [0, 8, 100, 100], "first and end"); } },
      { name: "never more than some rows", run: (m) => { const r = fn(m, "visibleRows")({ scrollTop: 123_457, height: 800, rowHeight: 32, count: 1_000_000, extra: 10 }); ok(r.end - r.first <= 46, `${r.end - r.first} rows for a window that shows 25.`); } },
    ],
  },
  "fe-safe": {
    title: "links and pictures from users and models",
    start: `// Decides about an address that comes from a user or a model.
// kind "link":  allowed are https:, http: and mailto:
// kind "image": allowed is only https:, and only for hosts in allowedHosts (exact match)
// Returns the address in its normal form (new URL(...).href), or null if it isn't allowed.
// Relative addresses such as "/help" are not allowed here.
export function safeUrl(value: string, kind: "link" | "image", allowedHosts: string[]): string | null {
  return value.startsWith("javascript:") ? null : value;
}

console.log(safeUrl("https://example.com/a", "link", []));
console.log(safeUrl(" JavaScript:alert(1)", "link", []));                        // must be null
console.log(safeUrl("https://evil.example/x.png?d=secret", "image", ["cdn.shop.example"])); // must be null
`,
    hints: ["Don't search for bad addresses. Parse the value and allow only the good ones.", "new URL(value) throws an error if the value isn't a complete address. Catch it and return null.", "url.protocol contains the colon: \"https:\". Compare url.hostname with the list, and never use includes or endsWith on the whole address. Use url.host if the port matters."],
    solution: `export function safeUrl(value: string, kind: "link" | "image", allowedHosts: string[]): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (kind === "link") return ["https:", "http:", "mailto:"].includes(url.protocol) ? url.href : null;
  return url.protocol === "https:" && allowedHosts.includes(url.hostname) ? url.href : null;
}`,
    tests: [
      { name: "normal links are allowed", run: (m) => same(["https://example.com/a?b=1", "http://example.com/", "mailto:help@example.com"].map((x) => fn(m, "safeUrl")(x, "link", [])), ["https://example.com/a?b=1", "http://example.com/", "mailto:help@example.com"], "Results") },
      { name: "javascript: in all its forms is refused", run: (m) => { for (const x of ["javascript:alert(1)", " JavaScript:alert(1)", "java\nscript:alert(1)", "\u0001javascript:alert(1)"]) same(fn(m, "safeUrl")(x, "link", []), null, `safeUrl(${JSON.stringify(x)})`); } },
      { name: "data:, file: and unknown schemes are refused", run: (m) => { for (const x of ["data:text/html,<script>1</script>", "file:///etc/passwd", "vbscript:x"]) same(fn(m, "safeUrl")(x, "link", []), null, `safeUrl("${x}")`); } },
      { name: "pictures only from allowed hosts", run: (m) => same(["https://cdn.shop.example/a.png", "https://evil.example/x.png?d=secret", "http://cdn.shop.example/a.png"].map((x) => fn(m, "safeUrl")(x, "image", ["cdn.shop.example"])), ["https://cdn.shop.example/a.png", null, null], "Results") },
      { name: "tricks with the host don't work", run: (m) => { for (const x of ["https://cdn.shop.example.evil.example/a.png", "https://cdn.shop.example@evil.example/a.png", "https://evil.example/cdn.shop.example/a.png", "https://evilcdn.shop.example/a.png"]) same(fn(m, "safeUrl")(x, "image", ["cdn.shop.example"]), null, `safeUrl("${x}")`); } },
      { name: "nonsense and relative addresses give null", run: (m) => { for (const x of ["", "hello", "/help", "//evil.example/x"]) same(fn(m, "safeUrl")(x, "link", []), null, `safeUrl("${x}")`); } },
    ],
  },
  "fe-chat": {
    title: "a reducer for a streamed answer",
    start: `type Tool = { id: string; name: string; status: "running" | "done" };
type Answer = { text: string; tools: Tool[]; status: "streaming" | "done" | "stopped" | "failed"; error?: string };
type Event =
  | { type: "text"; text: string }
  | { type: "tool_start"; id: string; name: string }
  | { type: "tool_end"; id: string }
  | { type: "done" }
  | { type: "stop" }                      // the user pressed "Stop"
  | { type: "error"; message: string };

export const empty: Answer = { text: "", tools: [], status: "streaming" };

// Returns the new state. The rules:
// - Never change the old state. If nothing changes, return the same object.
// - After done, stop or error, later events are ignored: they may still be on their way.
// - The text stays in all cases, also after an error.
// - tool_start with an id that is known already is a repetition: ignore it. The same for tool_end with an unknown id.
export function reduce(state: Answer, event: Event): Answer {
  if (event.type === "text") state.text += event.text;
  if (event.type === "done") state.status = "done";
  return state;
}

const events: Event[] = [{ type: "text", text: "Hel" }, { type: "text", text: "lo" }, { type: "stop" }, { type: "text", text: "!!" }];
console.log(events.reduce(reduce, empty)); // text "Hello", status "stopped"
`,
    hints: ["First line: if (state.status !== \"streaming\") return state. Then a switch over event.type.", "Return new objects: { ...state, text: state.text + event.text }.", "For the end of a tool: state.tools.map((t) => (t.id === event.id ? { ...t, status: \"done\" } : t)). Check with some() first whether the id exists."],
    solution: `type Tool = { id: string; name: string; status: "running" | "done" };
type Answer = { text: string; tools: Tool[]; status: "streaming" | "done" | "stopped" | "failed"; error?: string };
type Event =
  | { type: "text"; text: string }
  | { type: "tool_start"; id: string; name: string }
  | { type: "tool_end"; id: string }
  | { type: "done" }
  | { type: "stop" }
  | { type: "error"; message: string };

export const empty: Answer = { text: "", tools: [], status: "streaming" };

export function reduce(state: Answer, event: Event): Answer {
  if (state.status !== "streaming") return state;
  switch (event.type) {
    case "text":
      return { ...state, text: state.text + event.text };
    case "tool_start":
      if (state.tools.some((t) => t.id === event.id)) return state;
      return { ...state, tools: [...state.tools, { id: event.id, name: event.name, status: "running" }] };
    case "tool_end":
      if (!state.tools.some((t) => t.id === event.id)) return state;
      return { ...state, tools: state.tools.map((t) => (t.id === event.id ? { ...t, status: "done" as const } : t)) };
    case "done":
      return { ...state, status: "done" };
    case "stop":
      return { ...state, status: "stopped" };
    case "error":
      return { ...state, status: "failed", error: event.message };
    default:
      return state;
  }
}`,
    tests: (() => {
      const start = () => ({ text: "", tools: [], status: "streaming" });
      const run = (m: any, events: object[]) => events.reduce((s, e) => fn(m, "reduce")(s, e), start() as object);
      const text = (t: string) => ({ type: "text", text: t });
      return [
        { name: "collects text until it's done", run: (m: any) => same(run(m, [text("Hel"), text("lo"), { type: "done" }]), { text: "Hello", tools: [], status: "done" }, "State") },
        { name: "doesn't change the old state", run: (m: any) => { const old = Object.freeze({ text: "a", tools: Object.freeze([]), status: "streaming" }); const next = fn(m, "reduce")(old, text("b")); same([old.text, next.text], ["a", "ab"], "Old and new text"); } },
        { name: "text after stop is ignored, and what was written stays", run: (m: any) => same(run(m, [text("Hel"), { type: "stop" }, text("lo"), { type: "done" }]), { text: "Hel", tools: [], status: "stopped" }, "State") },
        { name: "an error keeps the text", run: (m: any) => same(run(m, [text("Hel"), { type: "error", message: "overloaded" }]), { text: "Hel", tools: [], status: "failed", error: "overloaded" }, "State") },
        { name: "two tools at the same time", run: (m: any) => same(run(m, [{ type: "tool_start", id: "1", name: "search" }, { type: "tool_start", id: "2", name: "read" }, { type: "tool_end", id: "1" }]), { text: "", tools: [{ id: "1", name: "search", status: "done" }, { id: "2", name: "read", status: "running" }], status: "streaming" }, "State") },
        { name: "a repeated tool_start and an unknown tool_end return the same object", run: (m: any) => { const s = run(m, [{ type: "tool_start", id: "1", name: "search" }]); ok(fn(m, "reduce")(s, { type: "tool_start", id: "1", name: "search" }) === s, "tool_start with a known id created a new object."); ok(fn(m, "reduce")(s, { type: "tool_end", id: "9" }) === s, "tool_end with an unknown id created a new object."); } },
        { name: "nothing changes after the end: the same object", run: (m: any) => { const s = run(m, [text("x"), { type: "done" }]); ok(fn(m, "reduce")(s, { type: "error", message: "late" }) === s, "An event after done created a new object."); } },
      ];
    })(),
  },
};

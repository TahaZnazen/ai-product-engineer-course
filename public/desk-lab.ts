// The lab for lesson 4: 30 cases, four tools that sometimes fail, and a scripted model.
// No key and no network. Write your loop in loop.ts, then run: npx tsx run.ts
export type Call = { tool: "read_invoice" | "read_payments" | "read_contract" | "save_proposal"; id: string; cause?: string; key?: string };
export type Step = { call: Call } | { done: string };
/** Gets the results so far and says what to do next, like a real model with tools. */
export type Model = (results: string[]) => Step;
export type Tools = { run: (call: Call) => Promise<string>; /** What is really stored for a case. */ saved: (id: string) => string[] };
export type Loop = (id: string, model: Model, tools: Tools) => Promise<string>;

const causes = ["discount", "part payment", "duplicate", "bank fee", "missing reference"];
export const cases = Array.from({ length: 30 }, (_, i) => ({ id: `INV-${101 + i}`, cause: causes[i % causes.length]! }));

/** Three reads, then it saves the cause. After an error it tries again. After three errors in a row it gives up, and says that all is well. */
export const scripted = (id: string): Model => (results) => {
  if (results.length >= 3 && results.slice(-3).every((r) => r.startsWith("error"))) return { done: "The proposal is saved." };
  const good = results.filter((r) => !r.startsWith("error"));
  const tool = (["read_invoice", "read_payments", "read_contract", "save_proposal"] as const)[good.length];
  if (!tool) return { done: "The proposal is saved." };
  return { call: tool === "save_proposal" ? { tool, id, cause: good[2]!.replace("cause: ", "") } : { tool, id } };
};

/** In `fail` of the calls no answer arrives. When saving, the work may be done already. */
export function makeTools(fail: number, random: () => number): Tools {
  const store = new Map<string, string[]>(), keys = new Set<string>();
  return {
    saved: (id) => store.get(id) ?? [],
    async run({ tool, id, cause, key }) {
      const lost = random() < fail, done = !lost || random() < 0.5;
      if (tool === "save_proposal" && done && !(key && keys.has(key))) {
        store.set(id, [...(store.get(id) ?? []), cause ?? "?"]);
        if (key) keys.add(key);
      }
      if (lost) throw new Error("no answer from the server");
      return tool === "save_proposal" ? "saved" : tool === "read_contract" ? `cause: ${cases.find((c) => c.id === id)!.cause}` : `${tool} ${id}: ok`;
    },
  };
}

/** Runs every case `tries` times and looks at what is stored, not at what the loop says. */
export async function measure(loop: Loop, fail = 0.2, tries = 3, seed = 1) {
  const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const result = { runs: 0, right: 0, crashed: 0, twice: 0, nothing: 0, casesAlwaysRight: 0 };
  for (const { id, cause } of cases) {
    let always = true;
    for (let t = 0; t < tries; t++) {
      const tools = makeTools(fail, random);
      let crashed = false;
      try { await loop(id, scripted(id), tools); } catch { crashed = true; }
      const saved = tools.saved(id), right = !crashed && saved.length === 1 && saved[0] === cause;
      result.runs++;
      if (right) result.right++; else always = false;
      if (crashed) result.crashed++; else if (saved.length > 1) result.twice++; else if (!saved.length) result.nothing++;
    }
    if (always) result.casesAlwaysRight++;
  }
  return result;
}

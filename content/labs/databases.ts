import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const error = (code: string) => Object.assign(new Error(code), { code });
/** Fails with the given codes, one for each call, and then returns "ok". */
const flaky = (...codes: string[]) => { const f = { calls: 0, run: async () => { const c = codes[f.calls++]; if (c) throw error(c); return "ok"; } }; return f; };

export const databases: Record<string, Lab> = {
  "db-retry": {
    title: "try the transaction again",
    start: `// Postgres reports two errors that mean: "Nothing is broken. Another transaction was in the way. Try again."
const AGAIN = ["40001", "40P01"]; // serialization failure, deadlock

// Runs the transaction. After one of these errors, run it again, at most \`tries\` times in total.
// Every other error goes to the caller at once. If the last try fails, its error goes to the caller.
export async function withRetry<T>(transaction: () => Promise<T>, tries = 3): Promise<T> {
  return transaction();
}

let n = 0;
withRetry(async () => { if (++n < 2) throw Object.assign(new Error("deadlock detected"), { code: "40P01" }); return "saved"; })
  .then((r) => console.log(r, "after", n, "tries"), (e) => console.log("failed:", e.message));
`,
    hints: ["A loop from 1 to tries, with try and catch inside. Return the result as soon as it works.", "In the catch: if the code is not in AGAIN, or this was the last try, throw the same error again.", "Use return await transaction(). Without await, the error passes by your catch."],
    solution: `const AGAIN = ["40001", "40P01"];

export async function withRetry<T>(transaction: () => Promise<T>, tries = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await transaction();
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      if (!AGAIN.includes(code) || i >= tries) throw e;
    }
  }
}`,
    tests: [
      { name: "works the first time: one call", run: async (m) => { const f = flaky(); same([await fn(m, "withRetry")(f.run), f.calls], ["ok", 1], "Result and calls"); } },
      { name: "a deadlock, then success", run: async (m) => { const f = flaky("40P01"); same([await fn(m, "withRetry")(f.run), f.calls], ["ok", 2], "Result and calls"); } },
      { name: "a duplicate key is not repeated", run: async (m) => { const f = flaky("23505", "23505"); const e = await fn(m, "withRetry")(f.run).catch((x: { code: string }) => x); same([e?.code, f.calls], ["23505", 1], "Error and calls"); } },
      { name: "gives up after 3 tries, with the real error", run: async (m) => { const f = flaky("40001", "40001", "40001", "40001"); const e = await fn(m, "withRetry")(f.run).catch((x: { code: string }) => x); same([e?.code, f.calls], ["40001", 3], "Error and calls"); } },
      { name: "the number of tries can be changed", run: async (m) => { const f = flaky("40001", "40001", "40001", "40001"); ok((await fn(m, "withRetry")(f.run, 5)) === "ok", "With 5 tries it should succeed."); } },
    ],
  },
};

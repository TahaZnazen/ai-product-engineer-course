import type { Lab } from "../../content/labs/index.ts";

export type Result = { logs: string[]; tests: { name: string; error?: string }[]; crash?: string };
type Factory = (exports: any, require: (name: string) => unknown, module: { exports: any }, console: object) => void;

export async function runTests(lab: Lab, factory: Factory, packages: Record<string, unknown>): Promise<Result> {
  const logs: string[] = [];
  const show = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v, null, 1) ?? String(v));
  const log = (...args: unknown[]) => { if (logs.length < 50) logs.push(args.map(show).join(" ")); };
  const module = { exports: {} as any };
  try {
    factory(module.exports, (name) => {
      if (!(name in packages)) throw new Error(`"${name}" is not available here. You can import: ${Object.keys(packages).join(", ")}`);
      return packages[name];
    }, module, { log, info: log, warn: log, error: log, table: log });
  } catch (e) {
    return { logs, tests: [], crash: String(e) };
  }
  const tests: Result["tests"] = [];
  for (const t of lab.tests) {
    try { await t.run(module.exports); tests.push({ name: t.name }); }
    catch (e) { tests.push({ name: t.name, error: e instanceof Error ? e.message : String(e) }); }
  }
  return { logs, tests };
}

export function same(got: unknown, want: unknown, what = "Your function") {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  if (a !== b) throw new Error(`${what} returned ${a}. The test wanted ${b}.`);
}
export function near(got: unknown, want: number, what = "Your function") {
  if (typeof got !== "number" || !(Math.abs(got - want) < 1e-6)) throw new Error(`${what} returned ${JSON.stringify(got)}. The test wanted ${+want.toFixed(6)}.`);
}
export function ok(fact: unknown, message: string) { if (!fact) throw new Error(message); }
export function fn(m: any, name: string): (...args: any[]) => any {
  if (typeof m[name] !== "function") throw new Error(`No exported function called ${name}. Keep the word "export" in front of it.`);
  return m[name];
}

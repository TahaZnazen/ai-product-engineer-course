import type { Result } from "./runner/run-tests.ts";

let runner: Promise<string> | undefined;
/** Turn the TypeScript into JavaScript, then run it with its tests in a fresh worker. */
export async function run(labId: string, source: string, limit = 5000): Promise<Result> {
  const { transform } = await import("sucrase");
  let code: string;
  try { code = transform(source, { transforms: ["typescript", "imports"], production: true }).code; }
  catch (e) { return { logs: [], tests: [], crash: `The code has a typing mistake. ${String(e instanceof Error ? e.message : e).replace("Error transforming undefined: ", "")}` }; }
  runner ??= fetch("runner.js").then((r) => { if (!r.ok) throw new Error("runner.js did not load"); return r.text(); });
  let script: string;
  try { script = await runner; } catch (e) { runner = undefined; throw e; }
  const url = URL.createObjectURL(new Blob([script, `\n;self.__start(${JSON.stringify(labId)}, function (exports, require, module, console) {\n${code}\n});`], { type: "text/javascript" }));
  const worker = new Worker(url);
  return new Promise<Result>((resolve) => {
    const end = (r: Result) => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); resolve(r); };
    const timer = setTimeout(() => end({ logs: [], tests: [], crash: "Stopped after 5 seconds. Is there a loop that never ends?" }), limit);
    worker.onmessage = (e) => end(e.data);
    worker.onerror = (e) => end({ logs: [], tests: [], crash: e.message || "The code could not start." });
  });
}

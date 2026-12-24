/** Postgres in a Web Worker. The page sends the files, because a worker from a blob cannot load them by a relative address. */
import { PGlite } from "@electric-sql/pglite";
import { engine } from "./engine.ts";

type Ask = { n: number; start?: { pg: ArrayBuffer; initdb: ArrayBuffer; data: ArrayBuffer }; run?: string; reset?: string; lab?: [string, string] };
let db: ReturnType<typeof engine>;
self.onmessage = async ({ data: ask }: MessageEvent<Ask>) => {
  try {
    let reply: unknown;
    if (ask.start) {
      const [pgliteWasmModule, initdbWasmModule] = await Promise.all([WebAssembly.compile(ask.start.pg), WebAssembly.compile(ask.start.initdb)]);
      db = engine(await PGlite.create({ pgliteWasmModule, initdbWasmModule, fsBundle: new Blob([ask.start.data]) }));
    } else if (ask.run !== undefined) reply = await db.run(ask.run);
    else if (ask.reset !== undefined) await db.reset(ask.reset);
    else if (ask.lab) reply = await db.lab(...ask.lab);
    self.postMessage({ n: ask.n, reply });
  } catch (e) { self.postMessage({ n: ask.n, failed: e instanceof Error ? e.message : String(e) }); }
};

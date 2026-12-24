/** Puts Postgres (PGlite) where the page can load it: public/pg. Runs before `dev` and `build`. */
import { build } from "esbuild";
import { copyFileSync, mkdirSync } from "node:fs";

const from = new URL("../node_modules/@electric-sql/pglite/dist/", import.meta.url);
const to = new URL("../public/pg/", import.meta.url);
mkdirSync(to, { recursive: true });
copyFileSync(new URL("pglite.wasm", from), new URL("pglite.wasm", to));
copyFileSync(new URL("initdb.wasm", from), new URL("initdb.wasm", to));
copyFileSync(new URL("pglite.data", from), new URL("files.bin", to));
await build({
  entryPoints: [new URL("../lib/pg/worker.ts", import.meta.url).pathname], outfile: new URL("worker.js", to).pathname,
  bundle: true, minify: true, format: "iife", target: "es2022", platform: "browser",
  // PGlite can also run in Node and mentions its modules. In the browser those lines never run, so they get an empty module.
  plugins: [{ name: "no-node", setup(b) { b.onResolve({ filter: /^(node:.*|fs|path|url|module|crypto|os|util|worker_threads)(\/.*)?$/ }, (a) => ({ path: a.path, namespace: "empty" })); b.onLoad({ filter: /.*/, namespace: "empty" }, () => ({ contents: "module.exports = {}", loader: "js" })); } }],
  define: { "import.meta.url": '"http://localhost/"' }, logLevel: "error",
});

/** Writes the lesson code samples to a temporary folder in this project and type-checks them. Run: node scripts/check-snippets.ts */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { snippets } from "../content/snippets.ts";

const dir = new URL("../.snippets/", import.meta.url);
mkdirSync(dir, { recursive: true });
try {
  for (const [name, text] of Object.entries(snippets)) if (name.endsWith(".ts")) writeFileSync(new URL(name, dir), text);
  writeFileSync(new URL("tsconfig.json", dir), JSON.stringify({ compilerOptions: { target: "ES2022", lib: ["esnext", "dom"], module: "esnext", moduleResolution: "bundler", strict: true, noEmit: true, skipLibCheck: true, types: ["node"] }, include: ["*.ts"] }));
  execFileSync("npx", ["tsc", "-p", new URL("tsconfig.json", dir).pathname], { stdio: "inherit" });
  console.log("All code samples type-check.");
} finally { rmSync(dir, { recursive: true, force: true }); }

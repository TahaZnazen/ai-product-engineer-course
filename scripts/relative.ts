/** Makes the built site in out/ work from any folder, not only from the root of a domain. Run after `npm run build`. */
import { readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = new URL("../out/", import.meta.url).pathname;
for (const file of readdirSync(out, { recursive: true, encoding: "utf8" })) {
  if (!/\.(html|js|txt)$/.test(file)) continue;
  const text = readFileSync(join(out, file), "utf8");
  const fixed = text.replace(/(["'`\\])\/_next\//g, "$1./assets/").replaceAll("/_next/", "/assets/");
  if (fixed !== text) writeFileSync(join(out, file), fixed);
}
renameSync(join(out, "_next"), join(out, "assets")); // some hosts do not serve names that start with _

/** Measures the contrast of every text and background pair in both modes. 4.5 is the WCAG AA minimum for text, 3 for borders and bars. */
import { readFileSync } from "node:fs";

const pairs: [string, string, number][] = [
  ...["ink", "soft", "red", "blue", "ok", "str", "num", "fn"].flatMap((t) => ["bg", "card", "glass"].map((b): [string, string, number] => [t, b, 4.5])),
  ...["goodbg", "badbg"].flatMap((b): [string, string, number][] => [["ink", b, 4.5]]),
  ["ongo", "go", 4.5], ["onpick", "pick", 4.5], ["onwash", "wash", 4.5], ["bg", "ok", 4.5], ["bg", "red", 4.5], ["bg", "blue", 4.5],
  ["line", "bg", 3], ["line", "card", 3], ["fill", "card", 3],
];
const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
let weak = 0;
for (const file of ["app/globals.css", "public/lesson-4.html"]) {
  const css = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  const colours = Object.fromEntries([...css.matchAll(/--(\w+):light-dark\((#\w{6}),(#\w{6})\)/g)].map((m) => [m[1], [m[2]!, m[3]!]]));
  let lowest = 99;
  for (const [a, b, min] of pairs) for (const mode of [0, 1]) {
    if (!colours[a] || !colours[b]) { weak++; console.log(`${file}: --${colours[a] ? b : a} is missing`); continue; }
    const [x, y] = [light(colours[a][mode]!), light(colours[b][mode]!)];
    const ratio = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    if (min === 4.5) lowest = Math.min(lowest, ratio);
    if (ratio < min) { weak++; console.log(`${file} ${mode ? "dark" : "light"}: ${a} on ${b} is ${ratio.toFixed(2)}, needs ${min}`); }
  }
  console.log(`${file}: lowest text contrast ${lowest.toFixed(2)}`);
}
process.exit(weak ? 1 : 0);

/** Makes public/embed from the original files of potion-base-8M (model.safetensors and vocab.txt). Only needed when the model changes.
 * Run: node scripts/embed.ts <folder with the two files> [numbers per vector] */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [folder = ".", wanted = "128"] = process.argv.slice(2);
const file = readFileSync(join(folder, "model.safetensors")), words = readFileSync(join(folder, "vocab.txt"), "utf8").replace(/\n$/, "").split("\n");
const start = 8 + Number(file.readBigUInt64LE(0)), head = JSON.parse(file.subarray(8, start).toString());
const { shape: [rows, full], data_offsets: [from, to], dtype } = head.embeddings;
if (dtype !== "F32" || rows !== words.length) throw new Error("unexpected file");
const all = new Float32Array(file.buffer.slice(file.byteOffset + start + from, file.byteOffset + start + to)), size = Math.min(+wanted, full);
// The model was made with a principal component analysis, so the first numbers of a vector matter most.
const small = new Float32Array(rows * size);
for (let r = 0; r < rows; r++) for (let c = 0; c < size; c++) small[r * size + c] = all[r * full + c]!;
const sorted = Float32Array.from(small, Math.abs).sort(), most = sorted[Math.floor(sorted.length * 0.9999)]!;
const table = Int8Array.from(small, (x) => Math.max(-127, Math.min(127, Math.round((x / most) * 127))));
const out = new URL("../public/embed/", import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL("table.bin", out), table);
writeFileSync(new URL("vocabulary.txt", out), words.join("\n"));
console.log(`${rows} pieces, ${size} numbers each, ${(table.length / 1e6).toFixed(1)} MB`);

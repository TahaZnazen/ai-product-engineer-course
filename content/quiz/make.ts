import type { Option, Question } from "@/components/blocks";

/** 1: every engineer should know it. 2: needed for independent work. 3: a senior interview. */
export type Level = 1 | 2 | 3;
export type Asked = Question & { part: string; level: Level };
type Answer = [text: string, why: string];
/** One question about a part. The first answer is the right one, and the page mixes them. A second question about the same part needs a name. */
export const ask = (part: string, level: Level, q: string, right: Answer, a: Answer, b: Answer, name = ""): Asked =>
  ({ id: `q.${part}${name && `.${name}`}`, part, level, q, o: [[...right, true] as Option, a, b] });

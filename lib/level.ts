import type { Level } from "@/content/quiz/make";

/** The level test asks four questions per area: two of the middle level, then two harder or two easier ones. */
export const NOIDEA = 99;
export type Result = "start" | "basics" | "solid" | "senior";
type Known = { ask: Record<Level, string[]> };

/** Two ids out of a list. Another round of the test begins at another place. */
const two = (ids: string[], round: number) => [ids[(round * 2) % ids.length]!, ids[(round * 2 + 1) % ids.length]!];
/** The ids to ask so far. `right` says for each asked id if it was right, or undefined when it's still open. */
export function questionsOf(area: Known, right: (id: string) => boolean | undefined, round = 0) {
  const middle = two(area.ask[2], round), answers = middle.map(right);
  if (answers.includes(undefined)) return middle;
  return [...middle, ...two(area.ask[answers.every(Boolean) ? 3 : 1], round)];
}
export function resultOf(area: Known, right: (id: string) => boolean | undefined, round = 0): Result | undefined {
  const ids = questionsOf(area, right, round), answers = ids.map(right);
  if (ids.length < 4 || answers.includes(undefined)) return;
  const [a, b, c, d] = answers;
  if (a && b) return c && d ? "senior" : "solid";
  return c && d ? "basics" : "start";
}

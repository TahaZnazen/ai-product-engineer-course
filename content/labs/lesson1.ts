import type { Lab } from "./index.ts";
import { fn, near, ok, same } from "../../lib/runner/run-tests.ts";

export const lesson1: Record<string, Lab> = {
  chances: {
    title: "turn scores into chances",
    start: `// scores: one number per word, any size, can be negative
// temperature: 0 means "always the top word"
export function toChances(scores: number[], temperature: number): number[] {
  // 1. temperature 0: give the top score 1 and the others 0
  // 2. otherwise: divide each score by the temperature,
  //    raise e to that power (Math.exp), then divide by the total
  return scores;
}

console.log(toChances([2, 1, 0], 1));
`,
    hints: [
      "Start with step 2 and forget temperature 0. You need two passes: one to compute Math.exp(score / temperature) for each score, one to divide each result by their sum.",
      "For temperature 0, find the place of the top score with scores.indexOf(Math.max(...scores)).",
      "The last test uses scores near 1,000. Math.exp(1000) is Infinity. Subtract the top score from every score first: the chances stay the same.",
    ],
    solution: `export function toChances(scores: number[], temperature: number): number[] {
  const top = Math.max(...scores);
  if (temperature === 0) {
    const winner = scores.indexOf(top);
    return scores.map((_, i) => (i === winner ? 1 : 0));
  }
  const powers = scores.map((s) => Math.exp((s - top) / temperature));
  const total = powers.reduce((a, b) => a + b, 0);
  return powers.map((p) => p / total);
}`,
    tests: [
      { name: "the chances add up to 1", run: (m) => near(fn(m, "toChances")([2, 1, 0], 1).reduce((a: number, b: number) => a + b, 0), 1, "The sum") },
      { name: "[2, 1, 0] at temperature 1 gives about 67%, 24%, 9%", run: (m) => same(fn(m, "toChances")([2, 1, 0], 1).map((n: number) => Math.round(n * 100)), [67, 24, 9]) },
      { name: "a lower temperature makes the top word more likely", run: (m) => { const f = fn(m, "toChances"); ok(f([2, 1, 0], 0.5)[0] > f([2, 1, 0], 1)[0] + 0.1, "At 0.5 the top word should be clearly more likely than at 1."); } },
      { name: "temperature 0 always picks the top word", run: (m) => same(fn(m, "toChances")([1, 5, 3], 0), [0, 1, 0]) },
      { name: "very large scores do not break it", run: (m) => same(fn(m, "toChances")([1000, 999], 1).map((n: number) => Math.round(n * 100)), [73, 27]) },
    ],
  },
  cost: {
    title: "the price of one call",
    start: `type Usage = {
  input: number;   // all input tokens, including the cached ones
  cached: number;  // the part of the input that was read from the cache
  output: number;
};
type Price = { input: number; cached: number; output: number }; // dollars per 1,000,000 tokens

export function costOfCall(usage: Usage, price: Price): number {
  return 0;
}

const price = { input: 4, cached: 0.2, output: 20 };
console.log(costOfCall({ input: 3000, cached: 0, output: 500 }, price)); // 0.022
`,
    hints: [
      "Three parts: input that was not cached, input that was cached, and output. Each part is tokens × price.",
      "usage.input already includes the cached tokens. Take them away before you use the full input price, or you charge for them twice.",
    ],
    solution: `type Usage = { input: number; cached: number; output: number };
type Price = { input: number; cached: number; output: number };

export function costOfCall(usage: Usage, price: Price): number {
  const fresh = usage.input - usage.cached;
  return (fresh * price.input + usage.cached * price.cached + usage.output * price.output) / 1_000_000;
}`,
    tests: [
      { name: "3,000 in and 500 out costs $0.022", run: (m) => near(fn(m, "costOfCall")({ input: 3000, cached: 0, output: 500 }, { input: 4, cached: 0.2, output: 20 }), 0.022) },
      { name: "cached input uses the cached price", run: (m) => near(fn(m, "costOfCall")({ input: 10000, cached: 8000, output: 0 }, { input: 4, cached: 0.2, output: 20 }), 0.0096) },
      { name: "a call with no tokens is free", run: (m) => near(fn(m, "costOfCall")({ input: 0, cached: 0, output: 0 }, { input: 4, cached: 0.2, output: 20 }), 0) },
    ],
  },
  chat: {
    title: "what a long chat really sends",
    start: `type Turn = { user: number; reply: number }; // tokens in each message

// Return the total input tokens for the whole chat.
// Every call sends: the instructions + everything said so far + the new user message.
export function inputTokens(instructions: number, turns: Turn[]): number {
  return 0;
}

const turn = { user: 100, reply: 200 };
console.log(inputTokens(500, [turn]));             // 600
console.log(inputTokens(500, [turn, turn]));       // 600 + 900
`,
    hints: [
      "Keep two numbers while you go through the turns: the history so far, and the total sent.",
      "For each turn: add the user message to the history, add the history to the total, and only then add the reply to the history. A reply is output first. It becomes input on the next call.",
    ],
    solution: `type Turn = { user: number; reply: number };

export function inputTokens(instructions: number, turns: Turn[]): number {
  let history = instructions;
  let total = 0;
  for (const turn of turns) {
    history += turn.user;
    total += history;
    history += turn.reply;
  }
  return total;
}`,
    tests: [
      { name: "one turn: instructions + message", run: (m) => same(fn(m, "inputTokens")(500, [{ user: 100, reply: 200 }]), 600) },
      { name: "two turns: the second call sends the first one again", run: (m) => same(fn(m, "inputTokens")(500, Array(2).fill({ user: 100, reply: 200 })), 1500) },
      { name: "ten turns send 19,500 tokens, not 6,000", run: (m) => same(fn(m, "inputTokens")(500, Array(10).fill({ user: 100, reply: 200 })), 19500) },
      { name: "an empty chat sends nothing", run: (m) => same(fn(m, "inputTokens")(500, []), 0) },
    ],
  },
};

import type { Lab } from "./index.ts";
import { fn, ok, same } from "../../lib/runner/run-tests.ts";

const good = { DATABASE_URL: "postgres://db/shop", API_KEY: "sk-1", PORT: "8080", DEBUG: "false", TIMEOUT_MS: "3000" };
const message = (f: () => unknown) => { try { f(); } catch (e) { return String((e as Error).message); } return ""; };

export const operations: Record<string, Lab> = {
  "be-config": {
    title: "load the configuration, or refuse to start",
    start: `import { z } from "zod";

// Reads the environment and returns { databaseUrl, apiKey, port, debug, timeoutMs }.
//   DATABASE_URL  required, starts with "postgres://"
//   API_KEY       required, not empty
//   PORT          whole number from 1 to 65535, default 3000
//   DEBUG         "true" or "false", default false
//   TIMEOUT_MS    whole number above 0, default 5000
// If something is wrong: throw ONE error whose message names every bad variable,
// and never contains the value of a variable.
export function loadConfig(env: Record<string, string | undefined>) {
  return {
    databaseUrl: env.DATABASE_URL,
    apiKey: env.API_KEY,
    port: Number(env.PORT ?? 3000),
    debug: Boolean(env.DEBUG),
    timeoutMs: Number(env.TIMEOUT_MS ?? 5000),
  };
}

console.log(loadConfig({ DATABASE_URL: "postgres://db/shop", API_KEY: "sk-1", DEBUG: "false", TIMEOUT_MS: "30s" }));
`,
    hints: ["Describe the environment with z.object and use safeParse, so that you get all problems at once.", "z.coerce.number() turns \"8080\" into 8080 and \"30s\" into an error. For DEBUG, use z.enum([\"true\", \"false\"]).default(\"false\"), and compare with \"true\" at the end.", "On failure: throw new Error(\"Bad configuration: \" + r.error.issues.map((i) => i.path.join(\".\") + \" is missing or invalid\").join(\", \"))."],
    solution: `import { z } from "zod";

const Env = z.object({
  DATABASE_URL: z.string().startsWith("postgres://"),
  API_KEY: z.string().min(1),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DEBUG: z.enum(["true", "false"]).default("false"),
  TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
});

export function loadConfig(env: Record<string, string | undefined>) {
  const r = Env.safeParse(env);
  if (!r.success) {
    const names = [...new Set(r.error.issues.map((i) => i.path.join(".")))];
    throw new Error("Bad configuration, missing or invalid: " + names.join(", "));
  }
  const e = r.data;
  return { databaseUrl: e.DATABASE_URL, apiKey: e.API_KEY, port: e.PORT, debug: e.DEBUG === "true", timeoutMs: e.TIMEOUT_MS };
}`,
    tests: [
      { name: "a complete environment gives typed values", run: (m) => same(fn(m, "loadConfig")(good), { databaseUrl: "postgres://db/shop", apiKey: "sk-1", port: 8080, debug: false, timeoutMs: 3000 }, "Configuration") },
      { name: "optional settings have defaults", run: (m) => { const c = fn(m, "loadConfig")({ DATABASE_URL: good.DATABASE_URL, API_KEY: "k" }); same([c.port, c.debug, c.timeoutMs], [3000, false, 5000], "port, debug and timeoutMs"); } },
      { name: "DEBUG=true switches debug on, DEBUG=yes is an error", run: (m) => { same(fn(m, "loadConfig")({ ...good, DEBUG: "true" }).debug, true, "debug"); ok(message(() => fn(m, "loadConfig")({ ...good, DEBUG: "yes" })).includes("DEBUG"), "DEBUG=yes should throw an error that names DEBUG."); } },
      { name: "TIMEOUT_MS=30s is an error", run: (m) => ok(message(() => fn(m, "loadConfig")({ ...good, TIMEOUT_MS: "30s" })).includes("TIMEOUT_MS"), "It should throw an error that names TIMEOUT_MS.") },
      { name: "port 0 and port 70000 are errors", run: (m) => { for (const PORT of ["0", "70000"]) ok(message(() => fn(m, "loadConfig")({ ...good, PORT })).includes("PORT"), `PORT=${PORT} should throw an error that names PORT.`); } },
      { name: "one error names all bad variables", run: (m) => { const e = message(() => fn(m, "loadConfig")({ API_KEY: "", TIMEOUT_MS: "x" })); same(["DATABASE_URL", "API_KEY", "TIMEOUT_MS"].filter((n) => !e.includes(n)), [], "Names missing in the message"); } },
      { name: "the message never shows a value", run: (m) => { const e = message(() => fn(m, "loadConfig")({ ...good, DATABASE_URL: "mysql://root:hunter2@db" })); ok(e.length > 0, "It should throw."); ok(!e.includes("hunter2"), "The message contains the password from DATABASE_URL."); } },
    ],
  },
  "be-flag": {
    title: "a feature flag for a part of the users",
    start: `// A simple hash: the same text always gives the same number from 0 to 4294967295.
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}

// Is the flag on for this user? \`percent\` goes from 0 to 100, with steps of 0.1.
// - The same user always gets the same answer.
// - When percent rises, nobody loses the feature.
// - Different flags choose different users.
export function isOn(flag: string, userId: string, percent: number): boolean {
  return Math.random() * 100 < percent;
}

console.log([1, 2, 3].map(() => isOn("new-checkout", "user-7", 50)));
`,
    hints: ["Give each user a fixed place between 0 and 100, and compare it with percent.", "The place comes from the hash of the user id. Take hash(...) % 1000 / 10 to get steps of 0.1.", "Put the name of the flag into the hashed text: hash(flag + \":\" + userId). Otherwise the same people test everything."],
    solution: `function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}

export function isOn(flag: string, userId: string, percent: number): boolean {
  const place = (hash(flag + ":" + userId) % 1000) / 10; // 0 to 99.9, fixed for this flag and user
  return place < percent;
}`,
    tests: [
      { name: "a user always gets the same answer", run: (m) => { const on = fn(m, "isOn"); for (let u = 0; u < 50; u++) same(new Set(Array.from({ length: 20 }, () => on("a", `user-${u}`, 50))).size, 1, `Different answers for user-${u}`); } },
      { name: "0 is nobody, 100 is everybody", run: (m) => { const on = fn(m, "isOn"), n = (p: number) => Array.from({ length: 2000 }, (_, u) => on("a", `user-${u}`, p)).filter(Boolean).length; same([n(0), n(100)], [0, 2000], "Users with the feature at 0 and at 100"); } },
      { name: "10 percent is about 10 percent", run: (m) => { const n = Array.from({ length: 10_000 }, (_, u) => fn(m, "isOn")("a", `user-${u}`, 10)).filter(Boolean).length; ok(n > 850 && n < 1150, `${n} of 10,000 users have the feature, expected about 1,000.`); } },
      { name: "from 10 to 50 percent, nobody loses the feature", run: (m) => { const on = fn(m, "isOn"); const lost = Array.from({ length: 3000 }, (_, u) => `user-${u}`).filter((u) => on("a", u, 10) && !on("a", u, 50)); same(lost.length, 0, "Users who lost it"); } },
      { name: "two flags choose different users", run: (m) => { const on = fn(m, "isOn"); const both = Array.from({ length: 10_000 }, (_, u) => `user-${u}`).filter((u) => on("a", u, 10) && on("b", u, 10)).length; ok(both < 200, `${both} users have both flags at 10%. If the choice is independent, it's about 100.`); } },
    ],
  },
  "be-redact": {
    title: "remove secrets from log data",
    start: `// Returns a copy in which the values of secret fields are "[redacted]".
// Secret fields: password, token, authorization, apiKey, also written as
// API_KEY, api-key or X-Api-Key, and names that contain them, like accessToken.
// It works at any depth, also in lists. The original stays unchanged.
export function redact(value: unknown): unknown {
  const copy = { ...(value as any) };
  if (copy.password) copy.password = "[redacted]";
  return copy;
}

console.log(redact({ user: 7, password: "hunter2", headers: { Authorization: "Bearer abc" } }));
`,
    hints: ["Write a recursive function: a list is mapped, an object is rebuilt field by field, everything else is returned as it is.", "Compare names in one form: name.toLowerCase().replace(/[-_]/g, \"\"), so API_KEY and api-key both become apikey.", "Object.fromEntries(Object.entries(value).map(([k, v]) => [k, secret(k) ? \"[redacted]\" : redact(v)])). Remember that typeof null is \"object\"."],
    solution: `const words = ["password", "token", "authorization", "apikey"];
const secret = (name: string) => {
  const plain = name.toLowerCase().replace(/[-_]/g, "");
  // "tokens" as a count (inputTokens) is no secret
  return words.some((w) => plain.includes(w)) && !plain.endsWith("tokens");
};

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, secret(k) ? "[redacted]" : redact(v)]));
}`,
    tests: [
      { name: "a password at the top", run: (m) => same(fn(m, "redact")({ user: 7, password: "x" }), { user: 7, password: "[redacted]" }, "Result") },
      { name: "at any depth, also in lists", run: (m) => same(fn(m, "redact")({ calls: [{ req: { headers: { authorization: "Bearer abc", accept: "json" } } }] }), { calls: [{ req: { headers: { authorization: "[redacted]", accept: "json" } } }] }, "Result") },
      { name: "all ways to write the name", run: (m) => same(fn(m, "redact")({ API_KEY: "1", "X-Api-Key": "2", apiKey: "3", accessToken: "4", Authorization: "5" }), { API_KEY: "[redacted]", "X-Api-Key": "[redacted]", apiKey: "[redacted]", accessToken: "[redacted]", Authorization: "[redacted]" }, "Result") },
      { name: "the token count of a model call stays: inputTokens is a number you need", run: (m) => same(fn(m, "redact")({ inputTokens: 812, outputTokens: 90, token: "abc" }), { inputTokens: 812, outputTokens: 90, token: "[redacted]" }, "Result") },
      { name: "null, numbers and text survive", run: (m) => same(fn(m, "redact")({ a: null, b: 0, c: "", d: [1, null] }), { a: null, b: 0, c: "", d: [1, null] }, "Result") },
      { name: "the original isn't changed", run: (m) => { const x = { a: { password: "x" } }; fn(m, "redact")(x); same(x, { a: { password: "x" } }, "Original"); } },
    ],
  },
};

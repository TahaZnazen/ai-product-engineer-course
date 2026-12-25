/** Experiments of the section "Operations". They run in the page (components/ops.tsx), and tests/ops.test.ts checks what the text says. */
export type Env = Record<string, string | undefined>;

/** Reads settings the way many projects do. Nothing complains. */
export const naive = (env: Env) => ({ debug: Boolean(env.DEBUG), timeout: Number(env.TIMEOUT_MS), auth: `Bearer ${env.API_KEY}` });
/** How long a timeout really takes, in ms. */
export const waits = (timeout: number) => new Promise<number>((r) => { const t = performance.now(); setTimeout(() => r(performance.now() - t), timeout); });

/** Shipping in cents. Free in Germany from 50 euros, abroad always 15 euros. */
export type Shipping = (total: number, country: string) => number;
export const shipping: Shipping = (total, country) => {
  if (total < 0) throw new Error("negative total");
  if (country !== "DE") return 1500;
  return total >= 5000 ? 0 : 490;
};
/** The same function with one mistake in each. */
export const mutants: [string, Shipping][] = [
  ["> in place of >=", (t, c) => { if (t < 0) throw new Error("negative total"); return c !== "DE" ? 1500 : t > 5000 ? 0 : 490; }],
  ["never free", (t, c) => { if (t < 0) throw new Error("negative total"); return c !== "DE" ? 1500 : 490; }],
  ["the country is ignored", (t) => { if (t < 0) throw new Error("negative total"); return t >= 5000 ? 0 : 490; }],
  ["negative totals are accepted", (t, c) => (c !== "DE" ? 1500 : t >= 5000 ? 0 : 490)],
  ["49 in place of 490", (t, c) => { if (t < 0) throw new Error("negative total"); return c !== "DE" ? 1500 : t >= 5000 ? 0 : 49; }],
  ["free abroad as well", (t, c) => { if (t < 0) throw new Error("negative total"); return t >= 5000 ? 0 : c !== "DE" ? 1500 : 490; }],
];
const is = (a: number, b: number) => { if (a !== b) throw new Error(`${a} is not ${b}`); };
const fails = (f: () => unknown) => { try { f(); } catch { return; } throw new Error("no error"); };
export const suites: Record<string, (f: Shipping) => void> = {
  "Calls without checks": (f) => { f(1000, "DE"); f(6000, "DE"); f(1000, "FR"); try { f(-1, "DE"); } catch { /* covered */ } },
  "One normal case per branch": (f) => { is(f(1000, "DE"), 490); is(f(6000, "DE"), 0); is(f(1000, "FR"), 1500); },
  "With limits and errors": (f) => { is(f(4999, "DE"), 490); is(f(5000, "DE"), 0); is(f(1000, "FR"), 1500); is(f(6000, "FR"), 1500); fails(() => f(-1, "DE")); },
};
/** How many of the mistakes a suite notices. */
export const caught = (suite: string) => mutants.filter(([, f]) => { try { suites[suite]!(f); return false; } catch { return true; } }).length;

/** An image build. A layer is reused until the first step whose input changed. */
export type Layer = { step: string; needs: "nothing" | "dependencies" | "code"; seconds: number };
export const careless: Layer[] = [{ step: "FROM node", needs: "nothing", seconds: 15 }, { step: "COPY . .", needs: "code", seconds: 1 }, { step: "RUN npm ci", needs: "code", seconds: 60 }, { step: "RUN npm run build", needs: "code", seconds: 20 }];
export const ordered: Layer[] = [{ step: "FROM node", needs: "nothing", seconds: 15 }, { step: "COPY package*.json ./", needs: "dependencies", seconds: 1 }, { step: "RUN npm ci", needs: "dependencies", seconds: 60 }, { step: "COPY . .", needs: "code", seconds: 1 }, { step: "RUN npm run build", needs: "code", seconds: 20 }];
export function buildTime(layers: Layer[], changed: "code" | "dependencies") {
  const first = layers.findIndex((l) => l.needs === "code" || l.needs === changed);
  return layers.slice(first).reduce((n, l) => n + l.seconds, 0);
}

/** A rolling deployment: 4 servers, one database, 100 requests in each phase. A request saves a name on one server and reads it on the next one. */
type Code = { read: string; write: string[] };
type Phase = { columns: string[]; servers: Code[]; copy?: boolean };
const old: Code = { read: "name", write: ["name"] }, fresh: Code = { read: "full_name", write: ["full_name"] }, both: Code = { read: "name", write: ["name", "full_name"] }, reads: Code = { read: "full_name", write: ["name", "full_name"] };
/** One phase for each server that changes from a to b. */
const roll = (columns: string[], a: Code, b: Code): Phase[] => [1, 2, 3, 4].map((n) => ({ columns, servers: [0, 1, 2, 3].map((i) => (i < n ? b : a)) }));
const all = (columns: string[], c: Code, copy = false): Phase => ({ columns, servers: [c, c, c, c], copy });
export const plans: Record<string, Phase[]> = {
  "Rename, then deploy": [all(["full_name"], old), ...roll(["full_name"], old, fresh)],
  "Deploy, then rename": [...roll(["name"], old, fresh), all(["full_name"], fresh)],
  "Add a column, switch the code": [all(["name", "full_name"], old, true), ...roll(["name", "full_name"], old, fresh)],
  "Expand and contract": [all(["name", "full_name"], old), ...roll(["name", "full_name"], old, both), all(["name", "full_name"], both, true), ...roll(["name", "full_name"], both, reads), ...roll(["name", "full_name"], reads, fresh), all(["full_name"], fresh)],
};
export function deploy(plan: string) {
  let errors = 0, wrong = 0, requests = 0;
  for (const { columns, servers } of plans[plan]!) for (let n = 0; n < 100; n++) {
    requests++;
    const [writer, reader] = [servers[n % 4]!, servers[(n + 1) % 4]!];
    if (!writer.write.every((c) => columns.includes(c)) || !columns.includes(reader.read)) errors++;
    else if (!writer.write.includes(reader.read)) wrong++;
  }
  return { requests, errors, wrong };
}

/** 20 requests are running when the process has to stop. Returns how many get no answer. */
export async function shutdown(grace: number) {
  let answered = 0;
  const running = Array.from({ length: 20 }, (_, i) => new Promise<void>((r) => setTimeout(() => { answered++; r(); }, 20 * (i + 1))));
  await Promise.race([Promise.all(running), new Promise((r) => setTimeout(r, grace))]);
  return 20 - answered;
}

/** Log lines of a few seconds. Several requests run at the same time, so their lines are mixed. */
export type Line = { time: string; level: "info" | "warn" | "error"; request_id: string; msg: string; [field: string]: string | number };
const l = (time: string, level: Line["level"], request_id: string, msg: string, rest: Record<string, string | number> = {}): Line => ({ time, level, request_id, msg, ...rest });
export const logs: Line[] = [
  l("14:02:01.010", "info", "r-41", "request started", { route: "POST /checkout", country: "DE" }),
  l("14:02:01.022", "info", "r-42", "request started", { route: "POST /checkout", country: "CH" }),
  l("14:02:01.030", "info", "r-41", "tax calculated", { provider: "internal", ms: 4 }),
  l("14:02:01.041", "info", "r-43", "request started", { route: "GET /orders", country: "DE" }),
  l("14:02:01.044", "info", "r-42", "calling tax provider", { provider: "swisstax", timeout_ms: 2000 }),
  l("14:02:01.058", "info", "r-43", "request finished", { status: 200, ms: 17 }),
  l("14:02:01.390", "info", "r-41", "payment accepted", { provider: "payments", ms: 350 }),
  l("14:02:01.402", "info", "r-41", "request finished", { status: 201, ms: 392 }),
  l("14:02:02.115", "info", "r-44", "request started", { route: "POST /checkout", country: "FR" }),
  l("14:02:02.121", "info", "r-44", "tax calculated", { provider: "internal", ms: 5 }),
  l("14:02:02.300", "info", "r-45", "request started", { route: "POST /checkout", country: "CH" }),
  l("14:02:02.318", "info", "r-45", "calling tax provider", { provider: "swisstax", timeout_ms: 2000 }),
  l("14:02:02.502", "error", "r-44", "card declined", { provider: "payments", code: "insufficient_funds" }),
  l("14:02:02.505", "info", "r-44", "request finished", { status: 402, ms: 390 }),
  l("14:02:03.046", "warn", "r-42", "tax provider timed out", { provider: "swisstax", ms: 2002 }),
  l("14:02:03.047", "warn", "r-42", "using tax rate 0", { reason: "fallback" }),
  l("14:02:03.052", "error", "r-42", "checkout failed", { error: "tax_rate must be positive" }),
  l("14:02:03.053", "info", "r-42", "request finished", { status: 500, ms: 2031 }),
  l("14:02:04.320", "warn", "r-45", "tax provider timed out", { provider: "swisstax", ms: 2002 }),
  l("14:02:04.321", "warn", "r-45", "using tax rate 0", { reason: "fallback" }),
  l("14:02:04.326", "error", "r-45", "checkout failed", { error: "tax_rate must be positive" }),
  l("14:02:04.327", "info", "r-45", "request finished", { status: 500, ms: 2027 }),
];
export const search = (words: string) => logs.filter((x) => words.toLowerCase().split(/\s+/).every((w) => JSON.stringify(x).toLowerCase().includes(w)));

/** One day, minute by minute. Between 14:00 and 14:40, 8% of the requests fail. Batch jobs use the CPU six times at night. */
export const day = Array.from({ length: 1440 }, (_, m) => {
  const outage = m >= 840 && m < 880, batch = m < 360 && m % 60 >= 10 && m % 60 < 25;
  return { requests: 1000, errors: outage ? 80 : m % 48 === 7 ? 1 : 0, cpu: batch ? 92 : 45 };
});
export const rules: Record<string, (minute: number) => boolean> = {
  "CPU above 80%": (m) => day[m]!.cpu > 80,
  "Any error": (m) => day[m]!.errors > 0,
  "Over 2% errors for 5 minutes": (m) => m >= 4 && [0, 1, 2, 3, 4].every((i) => day[m - i]!.errors / day[m - i]!.requests > 0.02),
};
/** Somebody is called each time a rule starts to be true. */
export function pages(rule: string) {
  const fires = rules[rule]!, calls = day.flatMap((_, m) => (fires(m) && !(m > 0 && fires(m - 1)) ? [m] : []));
  const found = calls.find((m) => m >= 840 && m < 880);
  return { calls: calls.length, after: found === undefined ? undefined : found - 840 + 1 };
}

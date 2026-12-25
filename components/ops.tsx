"use client";
import { useState } from "react";
import { Bench } from "@/components/perf";
import { useMine } from "@/components/story";
import { buildTime, careless, caught, deploy, logs, mutants, naive, ordered, pages, plans, rules, search, shutdown, suites, waits } from "@/content/backend/ops";

export const ConfigBench = ({ k }: { k: string }) => <Bench k={k} column="what the program uses" note="Real JavaScript. The timeout is measured with setTimeout in your browser."
  runs={[
    { name: "DEBUG=false", run: () => `debug: ${naive({ DEBUG: "false" }).debug}` },
    { name: "TIMEOUT_MS=30s", run: async () => { const { timeout } = naive({ TIMEOUT_MS: "30s" }); return `${timeout}, fires after ${Math.round(await waits(timeout))} ms`; } },
    { name: "API_KEY is missing", run: () => naive({}).auth }]} />;

export const SuiteBench = ({ k }: { k: string }) => <Bench k={k} column={`mistakes found of ${mutants.length}`} note="Each suite really runs against six versions of the function, with one mistake in each."
  runs={Object.keys(suites).map((name) => ({ name, run: () => String(caught(name)) }))} />;

export const LayerBench = ({ k }: { k: string }) => <Bench k={k} column="build time" note="Calculated with the cache rule of image layers and assumed times: 60 seconds for npm ci, 20 for the build."
  runs={[
    { name: "A: code changed", run: () => `${buildTime(careless, "code")} s` },
    { name: "B: code changed", run: () => `${buildTime(ordered, "code")} s` },
    { name: "B: dependency added", run: () => `${buildTime(ordered, "dependencies")} s` }]} />;

export const DeployBench = ({ k }: { k: string }) => <Bench k={k} column="result" note="Simulated: four servers are replaced one at a time, with 100 requests in every phase. Each request saves a name on one server and reads it on the next."
  runs={Object.keys(plans).map((name) => ({ name, run: () => { const { requests, errors, wrong } = deploy(name); return `${errors} errors, ${wrong} wrong names in ${requests}`; } }))} />;

export const ShutdownBench = ({ k }: { k: string }) => <Bench k={k} column="requests without an answer" note="20 requests are in progress and need up to 400 ms. The process is asked to stop."
  runs={[{ name: "Exit at once", run: async () => String(await shutdown(0)) }, { name: "Exit after 100 ms", run: async () => String(await shutdown(110)) }, { name: "Finish, then exit", run: async () => String(await shutdown(10_000)) }]} />;

export const AlertBench = ({ k }: { k: string }) => <Bench k={k} column="calls, and when the outage is noticed" note="A made-up day with 1,440 minutes. From 14:00 to 14:40, 8% of the requests fail. At night, batch jobs use a lot of CPU six times."
  runs={Object.keys(rules).map((name) => ({ name, run: () => { const { calls, after } = pages(name); return `${calls} calls, outage ${after ? `noticed in minute ${after}` : "not noticed"}`; } }))} />;

/** Search in structured logs. Done when the reader follows one request. */
export function Logs({ k }: { k: string }) {
  const { done } = useMine(k);
  const [words, set] = useState("");
  const found = search(words);
  const ask = (w: string) => { set(w); if (/\br-4[25]\b/.test(w)) done(); };
  return <div className="panel" data-logs>
    <label>Search in the logs<input type="text" className="mono" value={words} onChange={(e) => ask(e.target.value)} placeholder="error" /></label>
    <div className="row">{["error", "status 500", "r-42", "swisstax", "\"country\":\"CH\""].map((w) => <button key={w} aria-pressed={words === w} onClick={() => ask(w)}>{w}</button>)}</div>
    <p className="small" aria-live="polite">{found.length} of {logs.length} lines</p>
    <div className="log" tabIndex={0} role="region" aria-label="Log lines">{found.map((x) => { const { time, level, msg, request_id, ...rest } = x; return <p key={time + msg}><span>{time}</span> <b className={level === "error" ? "bad" : ""}>{level}</b> {msg} <button onClick={() => ask(request_id)}>{request_id}</button> <span>{Object.entries(rest).map(([a, b]) => `${a}=${b}`).join(" ")}</span></p>; })}</div>
  </div>;
}

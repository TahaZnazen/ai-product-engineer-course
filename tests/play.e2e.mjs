/** Plays the whole course like a learner. Run: node tests/play.e2e.mjs <folder with the built site> <1 | 2 | 3 | agents | claude | senior | interview | db1 | db2 | db3 | db4 | stories1 | stories2 | stories3 | be1 | be2 | be3 | be4 | misc> */
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { designs } from "../content/db/designs.ts";
import { sqlLabs } from "../content/db/labs.ts";
import { playgrounds as sqlExamples } from "../content/db/playgrounds.ts";
import { labs } from "../content/labs/index.ts";

const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { pw = require(execSync("npm root -g").toString().trim() + "/playwright"); }
const [dir = "out", what = "1"] = process.argv.slice(2);
const shots = process.env.SHOTS;
const type = { html: "text/html", js: "text/javascript", css: "text/css", woff2: "font/woff2", wasm: "application/wasm" };
// The same limits as a sandboxed host: own files only, workers from blob, no eval, no outside calls.
const csp = "default-src 'self' blob: data:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; worker-src 'self' blob:";
const server = createServer((q, r) => {
  const f = `${dir}/${q.url.replace("/base/", "").split("?")[0] || "index.html"}`;
  if (!q.url.startsWith("/base/") || !existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": type[f.split(".").pop()] ?? "text/plain", ...(process.env.CSP ? { "content-security-policy": csp } : {}) }).end(readFileSync(f));
}).listen(0);
const base = `http://localhost:${server.address().port}/base/`;
const browser = await pw.chromium.launch();
const errors = [];

async function open(options = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 800 }, ...options })).newPage();
  page.setDefaultTimeout(7000);
  page.on("pageerror", (e) => errors.push(`page: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(`console: ${m.text().slice(0, 300)}`); });
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("favicon")) errors.push(`${r.status()} ${r.url()}`); });
  return page;
}
const tooWide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const partIds = (p) => p.$$eval(".parts a", (a) => a.map((x) => x.getAttribute("href").slice(1)));
const arrived = (p, id) => p.waitForFunction((x) => document.querySelector(".parts [aria-current]")?.getAttribute("href") === `#${x}`, id);

const progress = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("course-v1") ?? "{}"));
/** The line next to the last link says what is open, or is not there. */
const left = async (p) => ((await p.locator("[data-left]").count()) ? p.innerText("[data-left]") : "");
/** Presses the last link and says whether the part was marked. */
async function leave(p, id) {
  await p.click(".turn .go");
  await p.waitForFunction((x) => location.hash !== `#${x}`, id);
  return !!(await progress(p)).done?.[id];
}

async function lesson(first, only = () => true) {
  const p = await open();
  await p.goto(`${base}#${first}`);
  await p.waitForSelector("#part");
  const ids = await partIds(p);
  let questions = 0, sorts = 0;
  for (const id of ids.filter(only)) {
    if (!ids.every(only)) await p.goto(`${base}#${id}`);
    await arrived(p, id);
    if (await tooWide(p) > 0) errors.push(`${id} is too wide`);
    for (const q of await p.$$("[data-q]")) {
      await (await q.$("button")).click();
      questions++;
      if (!(await q.$(".good"))) errors.push(`${id}: no right answer shown`);
    }
    if (await p.locator("[data-play=selftest]").count()) for (let i = 0; i < 20; i++) {
      await p.locator("[data-play=selftest] .opts button").first().click();
      if (i < 19) await p.click("text=Next situation");
    }
    for (const s of await p.$$("[data-sort]")) {
      for (const item of await s.$$(".q")) await (await item.$("button")).click();
      sorts++;
    }
    for (const el of await p.$$("[data-design]")) await designer(p, el);
    for (const el of await p.$$("[data-sql]")) await sql(p, el);
    for (const el of await p.$$("[data-lab]")) await lab(p, el);
    for (const el of await p.$$("[data-play]:has(.sessions)")) for (let n = 0; await el.$("button.go:not([disabled])") && n < 9; n++) await (await el.$("button.go")).click();
    if (shots) await p.screenshot({ path: `${shots}/d-${id}.png`, fullPage: true });
    if (id.endsWith("quiz")) console.log("score", await p.innerText("#score"));
    if (await left(p)) errors.push(`${id}: everything was tried, but it says "${await left(p)}"`);
    if (!(await leave(p, id))) errors.push(`${id}: finished, but not marked as done`);
  }
  console.log(`${first}: ${ids.length} parts, ${questions} questions, ${sorts} sorting games, next is`, await p.evaluate(() => location.hash));
}

/** The track "Working with agents": the self-test with fixed answers, its result, then the parts like a lesson. */
async function agents() {
  const p = await open();
  await p.goto(`${base}#wa-result`);
  await p.click("text=Take the self-test");
  await arrived(p, "wa-test");
  for (let i = 0; i < 20; i++) {
    const buttons = await p.$$("[data-play=selftest] .opts button");
    if (buttons.length !== 4) errors.push(`situation ${i + 1}: ${buttons.length} answers`);
    await buttons[i % 5 === 4 ? 3 : i % 3].click();
    if (await tooWide(p) > 0) errors.push(`situation ${i + 1} is too wide`);
    if (i < 19) await p.click("text=Next situation");
  }
  await p.reload();
  await p.waitForSelector("text=See your result");
  await p.click("text=See your result");
  await arrived(p, "wa-result");
  const text = await p.locator("[data-play=selfresult] pre").textContent();
  console.log("result:", text.split("\n").slice(1, 5).join(" | "));
  const [good, bad, never, left] = text.split("\n")[1].match(/\d+/g).map(Number);
  if (good + bad + never + left !== 20 || never !== 4 || left !== 0) errors.push(`the result does not add up: ${text.split("\n")[1]}`);
  if (!(await p.innerText("[data-play=selfresult] .big")).startsWith(`${good} of ${good + bad}`)) errors.push("the large number does not match the text");
  const listed = await p.locator("[data-play=selfresult] .q").count();
  if (listed !== bad) errors.push(`${bad} habits cost something, ${listed} are listed`);
  if (shots) await p.screenshot({ path: `${shots}/d-wa-result-full.png`, fullPage: true });
  await p.click("text=Clear my answers");
  await p.waitForSelector("text=There is no result yet");
  await lesson("wa-start");
  await lesson("wa-task");
  await p.goto(`${base}#wa-task`);
  for (const n of ["What happens", "Where to look", "The finish line", "The limits"]) { console.log("brief:", await p.innerText("[data-play=brief] [aria-live] h3")); await p.click(`[data-play=brief] button:text-is("${n}")`); }
  await p.waitForSelector("text=Nothing important is left to guess");
  await p.goto(`${base}#wa-context`);
  await p.waitForSelector("[data-play=rereading]");
  const reread = () => p.innerText("[data-play=rereading] [aria-live]").then((t) => t.replace(/\n+/g, " "));
  console.log("rereading:", await reread());
  await p.click("text=Lunch break after the second task");
  console.log("after lunch:", await reread());
  await p.goto(base);
  await p.waitForSelector(".courses");
  const hero = await p.innerText(".hero .row");
  console.log("home:", hero);
  if (!/Continue: Context/.test(hero)) errors.push("the front page does not continue where you stopped");
}

/** The front page and the course pages: counts, "continue", and the way there and back. */
async function front() {
  const p = await open();
  const says = async (selector, want) => { const got = (await p.innerText(selector)).replace(/\s+/g, " "); if (!got.includes(want)) errors.push(`front page, ${selector}: "${got}", expected "${want}"`); };
  const home = async () => { await p.click("header a:text-is('Home')"); await p.waitForSelector(".courses"); };
  await p.goto(base);
  await says(".hero", "Start with lesson 1");
  const total = +(await p.innerText(".total")).match(/of (\d+)/)[1];
  await says(".total", `0 of ${total} parts`);
  let listed = 0;
  for (const page of ["lessons", "agents", "databases", "backend", "frontend", "system"]) {
    await p.click(`.courses h3 a[href="#${page}"]`);
    await p.waitForSelector(".section");
    const links = await p.$$eval(".section li a", (a) => a.map((x) => x.getAttribute("href")));
    listed += links.length + (page === "lessons" ? 10 : 0); // lesson 4 is one link with 11 parts
    if (await tooWide(p) > 0) errors.push(`${page} is too wide`);
    await home();
  }
  if (listed !== total) errors.push(`the course pages list ${listed} parts, the front page says ${total}`);
  await p.click(".courses li:nth-child(3) >> text=Start");
  await arrived(p, "db-why");
  // The part has steps. Somebody who reached the last one can finish it.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("course-v1") ?? "{}"); s.picks = { ...s.picks, "dbw.p-db-why.end": 1 }; localStorage.setItem("course-v1", JSON.stringify(s)); });
  await p.reload();
  await arrived(p, "db-why");
  await p.click(".turn .go");
  await arrived(p, "db-tables");
  await p.click("header a:text-is('Databases')");
  await says(".section li:nth-child(1)", "Done");
  await says(".section li:nth-child(2)", "You are here");
  await home();
  await says(".total", `1 of ${total} parts`);
  await says(".hero .row", "Continue: ");
  await says(".courses li:nth-child(3)", "1 of 53 parts, 0 of 18 exercises");
  await says(".courses li:nth-child(1)", "Start");
  // Lesson 4 counts its own parts.
  await p.goto(`${base}#lesson-4`);
  await p.frameLocator("iframe").locator("h1:visible").first().waitFor();
  await p.frameLocator("iframe").locator("#al1").click();
  await home();
  await says(".total", `2 of ${total} parts`);
  await says(".hero .row", "Lesson 4: The agent loop");
  await p.reload();
  await says(".total", `2 of ${total} parts`);
  // Someone who used the app before this page existed has no "recent".
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("course-v1")); delete s.recent; delete s.last; localStorage.setItem("course-v1", JSON.stringify(s)); });
  await p.reload();
  await says(".hero .row", "Databases");
  // A finished course does not offer "continue".
  const ids = await p.evaluate(() => { location.hash = "databases"; return new Promise((r) => setTimeout(() => r([...document.querySelectorAll(".section li a")].map((a) => a.hash.slice(1))), 300)); });
  await p.evaluate((x) => { const s = JSON.parse(localStorage.getItem("course-v1")); s.done = Object.fromEntries(x.map((i) => [i, true])); localStorage.setItem("course-v1", JSON.stringify(s)); }, ids);
  await p.reload();
  await says("main", "You finished this course");
  await home();
  await says(".courses li:nth-child(3)", "Read again");
  await says(".hero .row", "AI lessons");
  console.log(`front page: ${total} parts, checked`);
}

/** A part with something open: the link goes on, and the part is not marked. An earlier mark stays. */
async function unfinished() {
  const p = await open();
  for (const [id, want] of [["be-wire", "steps are open"], ["l1-quiz", "10 questions are open"], ["db-shop", "steps are open"], ["wa-test", "20 questions are open"]]) {
    await p.goto(`${base}#${id}`);
    await arrived(p, id);
    if (!(await left(p)).includes(want)) errors.push(`${id}: the line at the end says "${await left(p)}", expected "${want}"`);
    if (shots) await p.screenshot({ path: `${shots}/left-${id}.png`, fullPage: true });
    if (await leave(p, id)) errors.push(`${id}: marked as done with something open`);
  }
  await p.goto(base);
  await p.waitForSelector(".courses");
  if (!(await p.innerText(".total")).startsWith("0 of")) errors.push(`unfinished parts are counted: ${await p.innerText(".total")}`);
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("course-v1")); s.done["be-wire"] = true; localStorage.setItem("course-v1", JSON.stringify(s)); });
  await p.reload();
  await p.waitForSelector(".courses");
  if (!(await p.innerText(".total")).startsWith("1 of")) errors.push(`an earlier mark is not counted: ${await p.innerText(".total")}`);
  await p.goto(`${base}#be-wire`);
  await arrived(p, "be-wire");
  if (await left(p)) errors.push("be-wire: marked before, but the line says that something is open");
  if (!(await leave(p, "be-wire"))) errors.push("be-wire: an earlier mark was lost");
  console.log("unfinished parts: checked");
}

/** The other sections of the track: played like a lesson, then their widgets. */
const trackSections = {
  /** The page for the API key. The two providers are replaced by a stand-in, so this needs no key and no network. */
  async key() {
    for (const [i, colorScheme] of ["light", "dark"].entries()) {
      const p = await open({ viewport: i ? { width: 375, height: 740 } : { width: 1000, height: 800 }, colorScheme });
      const seen = [], cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
      let up = true;
      const answer = (route) => {
        const q = route.request(), json = (body) => route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify(body) });
        if (!up) return route.abort();
        if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
        seen.push(q.headers()["authorization"]?.replace("Bearer ", "") ?? q.headers()["x-goog-api-key"]);
        if (q.url().includes("anthropic")) return json(q.method() === "GET" ? { data: [{ id: "claude-a" }, { id: "claude-opus-5-6" }], has_more: false } : { model: q.postDataJSON().model, content: [{ type: "text", text: "A <b>token</b> is a piece." }], stop_reason: "end_turn", usage: { input_tokens: 12, output_tokens: 9 } });
        return json(q.method() === "GET" ? { models: [{ name: "models/gemini-9.9-flash", supportedGenerationMethods: ["generateContent"] }] } : { candidates: [{ content: { parts: [{ text: "Gemini says hello." }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: 8, candidatesTokenCount: 4 } });
      };
      await p.route(/api\.anthropic\.com|generativelanguage\.googleapis\.com/, answer);
      const stored = () => p.evaluate(() => [localStorage.getItem("course-keys"), sessionStorage.getItem("course-keys"), localStorage.getItem("course-v1")].map((x) => (x ?? "").includes("fake-key")));
      const want = (what, got, x) => { if (JSON.stringify(got) !== JSON.stringify(x)) errors.push(`key, ${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(x)}`); };
      await p.goto(base);
      await p.click("text=Add a key");
      await p.waitForSelector("[data-key=claude]");
      up = false;
      await p.fill("[data-key=claude] input[type=password]", "fake-key-claude-1234");
      await p.click("[data-key=claude] .go");
      await p.waitForSelector("text=This page can't reach api.anthropic.com", { timeout: 15000 });
      want("a key that failed is not kept", await stored(), [false, false, false]);
      up = true;
      await p.click("[data-key=claude] .go");
      await p.waitForSelector("[data-key=claude] >> text=Connected.");
      want("the suggested model", await p.inputValue("[data-key=claude] select"), "claude-opus-5-6");
      want("kept only in the tab", await stored(), [false, true, false]);
      await p.fill("[data-key=gemini] input[type=password]", "fake-key-gemini-5678");
      await p.check("[data-key=gemini] input[type=checkbox]");
      await p.click("[data-key=gemini] .go");
      await p.waitForSelector("[data-key=gemini] >> text=Connected.");
      want("one in the browser, one in the tab, none in the progress", await stored(), [true, true, false]);
      await p.click("text=Ask Claude");
      await p.waitForSelector("[data-answer=claude]");
      await p.click("text=Ask Gemini");
      await p.waitForSelector("[data-answer=gemini]");
      want("the answer is shown as text", await p.innerText("[data-answer=claude] pre"), "A <b>token</b> is a piece.");
      want("each key goes to its own provider", [...new Set(seen)], ["fake-key-claude-1234", "fake-key-gemini-5678"]);
      if (await p.getByText("fake-key").count()) errors.push("key: the page shows a key");
      if (await tooWide(p) > 0) errors.push("the key page is too wide");
      if (shots) await p.screenshot({ path: `${shots}/key-${i}.png`, fullPage: true });
      await p.reload();
      await p.waitForSelector("[data-key=claude] >> text=Connected.");
      await p.click("[data-key=claude] button");
      await p.click("[data-key=gemini] button");
      want("removed", await stored(), [false, false, false]);
      console.log("key page:", colorScheme, "checked");
    }
  },
  review,
  deep: () => Promise.all(deep.slice(0, 6).map((id) => story(id, 0))),
  deep2: () => Promise.all(deep.slice(6).map((id) => story(id, 0))),
  deep3: () => Promise.all(deep.slice(0, 6).map((id) => story(id, 1))),
  deep4: () => Promise.all(deep.slice(6).map((id) => story(id, 1))),
  quizzes: () => Promise.all(["be-wire", "be-latency", "be-config", "be-webhooks", "be-styles", "fe-paint", "fe-render", "fe-vitals", "fe-search", "sd-method", "sd-short", "db-gym"].map((id) => lesson(id, (x) => x.includes("-quiz")))),
  // Each part loads its own Postgres, so only four of them run at the same time.
  db1: () => some(databases.slice(0, 7), 0),
  db1b: () => some(databases.slice(7, 12), 0),
  db1p: () => some(databases.slice(0, 12), 1),
  db2p: () => some(databases.slice(12, 24), 1),
  db3p: () => some(databases.slice(24), 1),
  stories1: () => Promise.all(stories.slice(0, 4).map((id) => story(id, 0))),
  stories2: () => Promise.all(stories.slice(4).map((id) => story(id, 0))),
  stories3: () => Promise.all(stories.map((id) => story(id, 1))),
  be1: () => Promise.all(backend.map((id) => story(id, 0))),
  be2: () => Promise.all(backend.map((id) => story(id, 1))),
  be3: () => Promise.all(performance.map((id) => story(id, 0))),
  be4: () => Promise.all(performance.map((id) => story(id, 1))),
  be5: () => Promise.all(operations.map((id) => story(id, 0))),
  be6: () => Promise.all(operations.map((id) => story(id, 1))),
  be7: () => Promise.all(integration.map((id) => story(id, 0))),
  be8: () => Promise.all(integration.map((id) => story(id, 1))),
  be9: () => Promise.all(architecture.map((id) => story(id, 0))),
  be10: () => Promise.all(architecture.map((id) => story(id, 1))),
  sd1: () => Promise.all(systemBlocks.map((id) => story(id, 0))),
  sd2: () => Promise.all(systemBlocks.map((id) => story(id, 1))),
  sd3: () => Promise.all(systemCases.map((id) => story(id, 0))),
  sd4: () => Promise.all(systemCases.map((id) => story(id, 1))),
  fe1: () => Promise.all(frontend.slice(0, 7).map((id) => story(id, 0))),
  fe2: () => Promise.all(frontend.slice(7).map((id) => story(id, 0))),
  fe3: () => Promise.all(frontend.map((id) => story(id, 1))),
  /** The experiments that need a real page. */
  async fe4() {
    const p = await open();
    const measure = async (id, step, button) => {
      await p.goto(`${base}#${id}`);
      await p.waitForSelector("[data-walk]");
      await p.evaluate(([story, n]) => localStorage.setItem("course-v1", JSON.stringify({ done: {}, code: {}, passed: {}, picks: { [`dbw.${story}.step`]: n } })), step);
      await p.reload();
      await p.waitForSelector("[data-bench]");
      await p.click(`[data-bench] button:text-is("${button}")`);
      await p.waitForSelector("[data-bench] td");
      return p.innerText("[data-bench] td:nth-child(2)");
    };
    const is = (what, got, want) => { console.log(what, got); if (got !== want) errors.push(`${what}: ${got}, expected ${want}`); };
    const time = async (...a) => parseFloat(await measure(...a));
    const paint = ["p-paint", 0], render = ["p-render", 0], list = ["p-vitals", 2], control = ["p-access", 0], xss = ["p-fsec", 0], event = ["p-fevents", 0], rows = ["p-fevents", 2];
    const [slow, fast] = [await time("fe-paint", paint, "Read, write, read, write"), await time("fe-paint", paint, "Read all, then write all")];
    console.log("layout", slow, fast);
    if (slow < fast * 3) errors.push(`layout thrashing is not clearly slower: ${slow} and ${fast}`);
    const [many, few] = [await time("fe-vitals", list, "20,000 rows"), await time("fe-vitals", list, "40 visible rows")];
    console.log("list", many, few);
    if (many < few * 10) errors.push(`the long list is not clearly slower: ${many} and ${few}`);
    is("state above", await measure("fe-render", render, "State above the list"), "2,000");
    is("memo", await measure("fe-render", render, "Rows with memo"), "0");
    is("state in the input", await measure("fe-render", render, "State in the input"), "0");
    is("bubbling", await measure("fe-events", event, "Normal"), "button, card, page");
    is("stopped", await measure("fe-events", event, "stopPropagation in the card"), "button, card");
    is("capture", await measure("fe-events", event, "With { capture: true }"), "page, card, button");
    is("handler per row", await measure("fe-events", rows, "A handler for each row"), "old");
    is("delegation", await measure("fe-events", rows, "One handler on the list"), "old, new");
    is("div", await measure("fe-access", control, "<div onClick>"), "no / nothing / no");
    is("button", await measure("fe-access", control, "<button>"), "yes / button / yes");
    is("innerHTML", await measure("fe-security", xss, "innerHTML = comment"), "1 element that runs code");
    is("React", await measure("fe-security", xss, "React: {comment}"), "only text");
    await p.goto(`${base}#fe-state`);
    await p.click("[data-press] .go");
    is("key index", (await p.innerText("[data-press] ul")).split("\n")[0], "Ben: note for Anna");
    await p.click('[data-press] button:text-is("key={person.id}")');
    await p.click("[data-press] .go");
    is("key id", (await p.innerText("[data-press] ul")).split("\n")[0], "Ben: note for Ben");
  },
  l5: () => Promise.all([...lesson5.slice(0, 4).map((id) => story(id, 0)), lesson("l5-why", (id) => /quiz|project/.test(id))]),
  l5b: () => Promise.all(lesson5.slice(4).map((id) => story(id, 0))),
  l5p: () => Promise.all(lesson5.map((id) => story(id, 1))),
  l7: () => Promise.all([...lesson7.slice(0, 4).map((id) => story(id, 0)), lesson("l7-why", (id) => /quiz|project/.test(id))]),
  l7b: () => Promise.all(lesson7.slice(4).map((id) => story(id, 0))),
  l7p: () => Promise.all(lesson7.map((id) => story(id, 1))),
  l6: () => Promise.all([...lesson6.slice(0, 4).map((id) => story(id, 0)), lesson("l6-why", (id) => /quiz|project/.test(id))]),
  l6b: () => Promise.all(lesson6.slice(4).map((id) => story(id, 0))),
  l6p: () => Promise.all(lesson6.map((id) => story(id, 1))),
  db2: () => some(databases.slice(12, 17), 0),
  db3: () => Promise.all([some(databases.slice(17, 24), 0), lesson("db-slow", (id) => /project|quiz/.test(id))]),
  db5: () => some(databases.slice(24), 0),
  async db4() {
    await Promise.all(["db-why", "db-pages", "db-ask"].map((first) => lesson(first, (id) => /yours|quiz/.test(id))));
    const p = await open();
    // Opens a part at the step that has the widget.
    const at = async (id, widget, step = 0) => { await p.goto(`${base}#${id}`); await p.waitForSelector("[data-walk]"); await p.evaluate(([k, n]) => { const s = JSON.parse(localStorage.getItem("course-v1") ?? "{}"); s.picks = { ...s.picks, [k]: n }; localStorage.setItem("course-v1", JSON.stringify(s)); }, [`dbw.p-${id}.step`, step]); await p.reload(); await p.waitForSelector(`[data-play=${widget}]`); };
    const says = async (widget, want) => { const got = (await p.innerText(`[data-play=${widget}]`)).replace(/\s+/g, " "); if (!got.includes(want)) errors.push(`${widget}: "${got}", expected "${want}"`); };
    const press = (widget, ...names) => names.reduce((x, n) => x.then(() => p.click(`[data-play=${widget}] button:text-is("${n}")`)), Promise.resolve());
    await at("db-ask", "load", 2);
    await says("load", "255 requests in a second");
    await at("db-cached", "cache");
    const [view, change, wait] = ["A customer opens the page", "The shop changes the price", "30 seconds pass"];
    await press("cache", view, change, view);
    await says("cache", "2 views, 1 questions to the database, 1 old prices");
    await press("cache", wait, wait, view);
    await says("cache", "3 views, 2 questions to the database, 1 old prices");
    await press("cache", "Delete the copy after a change", view, change, view);
    await says("cache", "2 views, 2 questions to the database, 0 old prices");
    await at("db-fresh", "lag");
    await p.fill("#lag", "0");
    if (await p.locator("[data-play=lag] .bad").count()) errors.push("lag: something hurts without a delay");
    await p.fill("#lag", "3000");
    if (await p.locator("[data-play=lag] .bad").count() !== 3) errors.push("lag: three screens should hurt");
    await at("db-sync", "crash");
    await press("crash", "Crash in the middle");
    await says("crash", "missing");
    await press("crash", "Outbox");
    await says("crash", "found a moment later");
  },
  async claude() {
    await lesson("wa-where");
    const p = await open();
    await p.goto(`${base}#wa-allow`);
    const says = async (call, want) => {
      await p.click(`[data-play=rules] button:text-is("${call}")`);
      const got = await p.innerText("[data-play=rules] [aria-live]");
      if (!got.startsWith(want)) errors.push(`rules: ${call} gives "${got}", expected ${want}`);
    };
    await says("npm test", "It runs");
    await says("git push origin main", "It asks");
    await says("git push --force origin main", "Blocked");
    await says("git push origin main --force", "It asks");
    await says("rm -rf dist", "No rule");
    await p.click("[data-play=rules] button:has-text('Bash(git push *)')");
    await says("git push origin main", "It runs");
  },
  async senior() {
    await lesson("wa-harness");
    const p = await open();
    await p.goto(`${base}#wa-harness`);
    for (const n of ["A check", "Brakes", "Notes in files", "A fence", "A person at the end"]) await p.click(`[data-play=harness] button:text-is("${n}")`);
    await p.waitForSelector("text=Now you can leave it alone");
    const bars = async (id, widget) => { await p.goto(`${base}#${id}`); await p.waitForSelector(`[data-play=${widget}]`); return p.$$eval(`[data-play=${widget}] .bars b`, (x) => x.map((e) => e.textContent).join(" ")); };
    const expect = (what, got, want) => { console.log(what, got); if (got !== want) errors.push(`${what}: ${got}, expected ${want}`); };
    expect("vote", await bars("wa-models", "vote"), "70% 78% 84%");
    await p.fill("#vote-same", "100");
    expect("vote, all the same", await bars("wa-models", "vote"), "70% 70% 70%");
    expect("repeat", await bars("wa-measure", "repeat"), "98% 42%");
  },
  async interview() {
    await lesson("wa-ivstart");
    const p = await open();
    await p.goto(`${base}#wa-drill`);
    const answer = async (button) => { await p.click("[data-play=drill] >> text=Show the answer"); await p.click(`[data-play=drill] button:text-is("${button}")`); };
    await answer("Not yet");
    for (let i = 0; i < 28; i++) await answer("I could say it");
    console.log("drill:", (await p.innerText("[data-play=drill]")).split("\n")[0]);
    await p.click("[data-play=drill] >> text=Start again");
    await p.waitForSelector("text=0 of 28 terms");
  },
};

/** Every part in steps, on a computer and on a phone: each choice is pressed, and the reader can go on only after that. */
const databases = ["db-why", "db-tables", "db-read", "db-join", "db-group", "db-write", "db-model", "db-pages", "db-index", "db-unused", "db-pair", "db-plan", "db-loops", "db-tx", "db-iso", "db-locks", "db-versions",
  "db-slow", "db-offset", "db-change", "db-conn", "db-grow", "db-choose", "db-safe", "db-ask", "db-when", "db-shape", "db-cached", "db-fresh", "db-sync", "db-ai", "db-shop", "db-chat", "db-booking", "db-assistant"];
async function some(ids, i) {
  const list = [...ids];
  await Promise.all([1, 2, 3, 4].map(async () => { for (let id; (id = list.shift());) await story(id, i); }));
}
const stories = ["db-gym", "db-leave", "db-twice", "db-totals", "db-strict", "db-years", "db-review", "db-vet"];
const backend = ["be-wire", "be-address", "be-trust", "be-login", "be-mine", "be-twice", "be-wait", "be-down"];
const performance = ["be-latency", "be-loop", "be-limits", "be-races", "be-pools", "be-caching", "be-ratelimit", "be-scaling"];
const operations = ["be-config", "be-tests", "be-pipeline", "be-deploy", "be-observe", "be-incident"];
const integration = ["be-webhooks", "be-uploads", "be-realtime", "be-stream", "be-events"];
const architecture = ["be-styles", "be-structure", "be-case-pay", "be-case-notify", "be-case-docs"];
const systemBlocks = ["sd-method", "sd-estimate", "sd-available", "sd-replicate", "sd-shard", "sd-ids", "sd-edge"];
const systemCases = ["sd-short", "sd-feed", "sd-drive", "sd-gateway", "sd-runner"];
const frontend = ["fe-paint", "fe-js", "fe-events", "fe-css", "fe-render", "fe-state", "fe-fetch", "fe-where", "fe-vitals", "fe-access", "fe-security", "fe-search", "fe-chat"];
const lesson5 = ["l5-why", "l5-cache", "l5-pay", "l5-budget", "l5-tools", "l5-long", "l5-price", "l5-job"];
const deep = ["gd-evalfail", "gd-evalfix", "gd-evaltalk", "gd-ragfail", "gd-agentfix", "gd-agenttalk", "db-deepfail", "db-deepfix", "db-deeptalk", "sd-deepfail", "sd-deepfix", "sd-deeptalk"];
const lesson7 = ["l7-why", "l7-filter", "l7-three", "l7-follow", "l7-decide", "l7-approve", "l7-attack", "l7-job"];
const lesson6 = ["l6-why", "l6-skip", "l6-chunk", "l6-words", "l6-hybrid", "l6-rerank", "l6-measure", "l6-job"];
async function story(id, i) {
  const p = await open({ viewport: i ? { width: 375, height: 740 } : { width: 1000, height: 800 }, colorScheme: i ? "dark" : "light" });
  await p.goto(`${base}#${id}`);
  await p.waitForSelector("[data-walk]");
  if (await p.locator(".keep").count()) errors.push(`${id}: the answer is visible on the first screen`);
  const count = await p.locator(".steps i").count();
  const walk = await p.getAttribute("[data-walk]", "data-walk");
  const picks = async () => (await progress(p)).picks ?? {};
  if (!(await left(p)).includes(`${count - 1} steps are open`)) errors.push(`${id}: on the first step it says "${await left(p)}"`);
  if (await leave(p, id)) errors.push(`${id}: marked as done on the first step`);
  await p.goto(`${base}#${id}`);
  await p.waitForSelector(`[data-walk="${walk}"]`);
  const firsts = [];
  for (let n = 0; n < count; n++) {
    const next = p.locator("[data-next]");
    const waits = await p.locator(".screen [data-guess], .screen [data-buckets], .screen [data-hunt], .screen [data-both], .screen [data-halve], .screen [data-tour], .screen [data-later], .screen [data-waiting], .screen [data-tunnel], .screen [data-hashes], .screen [data-speed], .screen [data-bench], .screen [data-slide], .screen [data-logs], .screen [data-press], .screen [data-search], .screen [data-queue]").count();
    if (n < count - 1 && waits && await next.isEnabled()) errors.push(`${id}, screen ${n + 1}: goes on without a try`);
    const wide = async (what) => { if (await tooWide(p) > 0) errors.push(`${id}, screen ${n + 1}: too wide after ${what}`); };
    await wide("opening");
    // The first choice is remembered, and the later ones don't change it. A guess is "ok" as soon as the right choice was pressed.
    for (const g of await p.$$(".screen [data-guess]")) {
      const before = await picks();
      await (await g.$(".row button")).click();
      const now = await picks(), key = Object.keys(now).find((k) => k.endsWith(".try1") && !(k in before));
      if (key && now[key] !== (now[key.replace(/try1$/, "ok")] ?? 0)) errors.push(`${id}, screen ${n + 1}: the first try is remembered wrongly`);
      if (key) firsts.push(now[key]);
    }
    for (const x of await p.$$(".screen [data-buckets] .q")) { await (await x.$("button")).click(); firsts.push((await x.$eval("[aria-live] b", (e) => e.textContent)) === "Correct." ? 1 : 0); }
    for (const g of await p.$$(".screen [data-guess]")) for (const b of await g.$$(".row button")) { await b.click(); if ((await g.$eval("[aria-live]", (e) => e.textContent)).length < 15) errors.push(`${id}, screen ${n + 1}: a choice says nothing`); await wide("a guess"); }
    for (const x of await p.$$(".screen [data-buckets] .q")) for (const b of await x.$$("button")) await b.click();
    for (const x of await p.$$(".screen [data-both] .yesno")) for (const b of (await x.$$("button")).reverse()) await b.click();
    for (const x of await p.$$(".screen [data-hunt] button")) await x.click();
    for (let k = 0; k < 40 && await p.locator(".screen [data-halve] button").count(); k++) await p.locator(".screen [data-halve] button").nth(k % 2).click();
    for (const x of await p.$$(".screen [data-tour] button")) await x.click();
    for (const x of await p.$$(".screen [data-send]")) {
      const names = await x.$$(".row:first-child > button:not(.go)");
      const several = await x.evaluate((e) => e.firstElementChild.classList.contains("row"));
      for (let k = 0; k < (several ? names.length : 1); k++) {
        if (several) await (await x.$$(".row:first-child > button"))[k].click();
        await (await x.$("button.go")).click();
        if (!/^\d{3} \w/.test(await x.$eval("[data-answer]", (e) => e.textContent))) errors.push(`${id}, screen ${n + 1}: the server doesn't answer`);
      }
      await wide("a letter");
    }
    for (const x of await p.$$(".screen [data-tunnel]")) for (const b of await x.$$(".row:nth-of-type(2) button")) await b.click();
    for (const x of await p.$$(".screen [data-hashes] button")) { await x.click(); await p.waitForSelector("[data-hashes] td"); }
    if (await p.locator(".screen [data-hashes]").count()) await p.waitForSelector("[data-hashes] th:nth-child(3)");
    if (await p.locator(".screen [data-speed]").count()) { await p.click("[data-speed] button"); await p.waitForSelector("[data-speed] .big", { timeout: 30000 }); }
    if (await p.locator(".screen [data-later]").count()) for (const k of [2, 3, 4]) await p.locator("[data-later] .bars button").nth(k).click();
    for (const x of await p.$$(".screen [data-bench]")) for (const b of await x.$$("button")) { await b.click(); await p.waitForFunction(() => document.querySelector("[data-bench]").dataset.busy === "false" && document.querySelector("[data-bench] td"), null, { timeout: 30000 }); }
    for (const x of await p.$$(".screen [data-search]")) for (const b of await x.$$("button")) { await b.click(); await p.waitForFunction(() => document.querySelector("[data-search]").dataset.busy === "false", null, { timeout: 30000 }); await wide("a search"); }
    for (const x of await p.$$(".screen [data-press]")) for (const b of await x.$$("button:not([disabled])")) { await b.click(); await wide("a press"); }
    for (const x of await p.$$(".screen [data-logs]")) { for (const b of await x.$$(".row button")) await b.click(); await (await x.$("input")).fill("r-42"); await wide("the logs"); }
    // Everything is approved, one request after the other, and the two harmful ones are shown at the end.
    if (await p.locator(".screen [data-queue]").count()) {
      await p.click("[data-queue] >> text=Details");
      for (let k = 0; k < 20; k++) await p.click("[data-queue] button.go");
      if (!(await p.innerText("[data-queue]")).includes("You approved 20 of 20, and 2 of the 2 harmful ones")) errors.push(`${id}: the queue counts wrongly`);
    }
    for (const x of await p.$$(".screen [data-slide] input")) await x.fill(await x.getAttribute("max"));
    if (await p.locator(".screen [data-waiting]").count()) await p.fill("#waiting", "30");
    for (const x of await p.$$(".screen [data-design]")) await designer(p, x);
    for (const x of await p.$$(".screen [data-reveal] button")) await x.click();
    for (const el of await p.$$(".screen [data-play]:has(.sessions)")) for (const b of (await el.$$(":scope > .row:first-child button")).slice(0, 9)) {
      await b.click();
      for (let k = 0; await el.$("button.go:not([disabled])") && k < 9; k++) await (await el.$("button.go")).click();
      await wide("a session");
    }
    if (!i) for (const el of await p.$$(".screen [data-sql]")) await sql(p, el);
    if (!i) for (const el of await p.$$(".screen [data-lab]")) await lab(p, el);
    for (const x of await p.$$(".screen [data-explain]")) { await (await x.$("textarea")).fill("This is my own way to say it."); await (await x.$("button")).click(); await x.waitForSelector(".says"); }
    await wide("everything");
    if (shots) { await p.waitForTimeout(350); await p.locator("[data-walk]").screenshot({ path: `${shots}/s${i}-${id}-${n}.png` }); }
    if (n < count - 1) await next.click({ timeout: 3000 }).catch(() => { throw new Error(`${id}, screen ${n + 1}: cannot go on`); });
  }
  if (await p.locator(".keep").count() !== 1) errors.push(`${id}: the sentence to remember is missing at the end`);
  const tries = (await p.locator("[data-first]").count()) ? await p.innerText("[data-first]") : "";
  const want = firsts.length ? `Right at the first try: ${firsts.filter((x) => x === 1).length} of ${firsts.length}` : "";
  if (tries !== want) errors.push(`${id}: the last step says "${tries}", expected "${want}"`);
  if (await left(p)) errors.push(`${id}: on the last step it says "${await left(p)}"`);
  // One step back from the end is still finished.
  await p.click(".walk > .row:last-child button");
  if (await left(p)) errors.push(`${id}: one step back it says "${await left(p)}"`);
  await p.click("[data-next]");
  if (!(await leave(p, id))) errors.push(`${id}: finished, but not marked as done`);
  await p.goto(`${base}#${id}`);
  await p.waitForSelector(".keep");
  await p.reload();
  await p.waitForSelector(".keep");
  await p.click("[data-again]");
  await p.waitForFunction(() => document.querySelectorAll(".steps i.on").length === 1);
  if (Object.keys(await picks()).some((k) => k.startsWith(`dbw.${walk}.`))) errors.push(`${id}: "Start again" keeps something`);
  if (!(await progress(p)).done[id]) errors.push(`${id}: "Start again" removes the mark`);
  console.log(`${id}, ${i ? "phone" : "computer"}: ${count} screens`);
}

/** Tries every choice of a design. The good ones come last, so at the end nothing may break. */
async function designer(p, el) {
  const { decisions } = designs[await el.getAttribute("data-design")];
  const boxes = await el.$$(".q");
  for (const grade of ["breaks", "price", "works"]) {
    for (const [i, d] of decisions.entries()) for (const [text, , then] of d.o.filter((x) => x[1] === grade)) {
      for (const b of await boxes[i].$$("button")) if ((await b.innerText()).startsWith(text)) { await b.click(); break; }
      if (!(await boxes[i].innerText()).includes(then)) errors.push(`design: "${text}" does not say what happens`);
    }
    if (await tooWide(p) > 0) errors.push("a design is too wide");
  }
  const end = await (await el.$("[data-verdict]")).innerText();
  if (!end.startsWith("Your design holds.")) errors.push(`design: ${end}`);
  await p.waitForSelector("text=One good design");
}

/** Runs every example of a playground. Only those that must fail may show an error. */
async function sql(p, el) {
  const id = await el.getAttribute("data-sql");
  await el.waitForSelector(".cm-content");
  const { examples } = sqlExamples[id];
  // The first example runs twice: a second run must give the same result.
  for (const e of [examples[0], ...examples]) {
    if (examples.length > 1) await (await el.$(`.row button:text-is("${e.name}")`)).click();
    await (await el.$("button.go")).click();
    await p.waitForFunction((i) => { const box = document.querySelector(`[data-sql=${i}]`); return box.querySelector("button.go").textContent === "Run" && box.querySelector("[data-out]").textContent; }, id, { timeout: 40000 });
    const error = await el.$("[data-out] .bad");
    const text = error ? await error.innerText() : "";
    if (e.fails ? !text.includes(e.fails) : text) errors.push(`${id}, ${e.name}: ${text || "no error"}`);
    const pages = await el.$$eval("[data-out] .pages", (x) => x.map((b) => +b.textContent.replace(/\D/g, "")));
    if (e.pages && String(e.pages) !== String(pages)) errors.push(`${id}, ${e.name}: ${pages} pages, the text says ${e.pages}`);
    if (await tooWide(p) > 0) errors.push(`${id}, ${e.name}: too wide`);
  }
}

async function lab(p, el) {
  const id = await el.getAttribute("data-lab");
  await el.waitForSelector(".cm-content");
  const write = async (code) => {
    await (await el.$(".cm-content")).click();
    await p.keyboard.press("Control+a");
    await p.evaluate((t) => {
      const d = new DataTransfer();
      d.setData("text/plain", t);
      document.activeElement.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true }));
    }, code);
  };
  const run = async () => {
    await (await el.$(".go")).click();
    await p.waitForFunction((l) => document.querySelector(`[data-lab=${l}] .go`).textContent === "Run the tests" && document.querySelector(`[data-lab=${l}] [data-result]`).textContent, id, { timeout: 40000 });
    return (await el.$("[data-result]")).innerText();
  };
  const start = await run();
  if (/All tests pass/.test(start) || !/tests pass|The database says/.test(start)) errors.push(`${id}: odd result for the starting code: ${start.slice(0, 160)}`);
  if (id === "chances") {
    await write("export const x = ;");
    console.log("typo:", (await run()).slice(0, 110));
    await write("while (true) {}");
    console.log("endless loop:", (await run()).slice(0, 80));
  }
  await write((labs[id] ?? sqlLabs[id]).solution);
  const end = await run();
  if (!/All tests pass/.test(end)) errors.push(`${id}: the answer failed in the page: ${end.slice(0, 300)}`);
}

async function playgrounds() {
  const p = await open();
  const at = async (id, selector) => { await p.goto(`${base}#${id}`); await p.waitForSelector(selector); };
  await at("l1-why", "[data-play=next]");
  for (let i = 0; i < 12 && await p.isEnabled("[data-play=next] .go"); i++) await p.click("[data-play=next] .go");
  console.log("sentence:", await p.innerText("[data-play=next] .lead"));
  await at("l1-invent", "[data-play=next]");
  await p.click("text=client plim is in");
  console.log("plim:", (await p.innerText("[data-play=next] .bars")).split("\n").slice(0, 2).join(" "));
  await at("l1-tokens", ".toks");
  for (const n of ["English", "French", "Japanese", "Reference", "JSON"]) { await p.click(`button:text-is("${n}")`); console.log(n, await p.innerText("[data-play=tokens] > p >> nth=0")); }
  await at("l1-choice", "#temperature");
  await p.click("text=client wexa is in");
  await p.fill("#temperature", "0");
  await p.click("text=Ask 20 times");
  console.log("temperature 0:", await p.innerText("[data-play=sampling] p[aria-live]"));
  await at("l1-cost", "[data-play=costs]");
  console.log("cost:", await p.innerText("[data-play=costs] .big"));
  await at("l1-memory", "[data-play=memory]");
  await p.click("text=Send only the new message");
  for (let i = 0; i < 3; i++) await p.click("[data-play=memory] .go");
  console.log("memory:", await p.innerText("[data-play=memory] .msgs >> nth=1"));
  await at("l2-why", "[data-play=parse]");
  for (let i = 1; i < 5; i++) await p.click(`text=Give reply ${i} to`);
  console.log("parse:", await p.$$eval("[data-play=parse] p", (x) => x.map((e) => e.textContent.slice(0, 70))));
  await at("l2-how", "[data-play=mask]");
  for (let i = 0; i < 3; i++) await p.click("[data-play=mask] .go");
  await at("l2-valid", "[data-play=errors]");
  for (const f of ["number", "date", "totalMinor"]) await p.click(`.fields button:has-text("${f}")`);
  console.log(await p.innerText("[data-play=errors] > p"));
  await at("l3-why", "[data-play=before]");
  await p.click("text=What changed");
  console.log(await p.innerText("[data-play=before] > p"));
  await at("l3-luck", "[data-play=luck]");
  await p.click("text=Test 8 more");
  console.log("luck:", await p.innerText("[data-play=luck] .big"), await p.innerText("[data-play=luck] p[aria-live]"));
  await at("l3-project", "[type=checkbox]");
  await p.click("[type=checkbox] >> nth=0");
  await p.reload();
  await p.waitForSelector("[type=checkbox]");
  console.log("tick kept after reload:", await p.isChecked("[type=checkbox] >> nth=0"));
  await at("", ".hero");
  console.log("home:", (await p.innerText(".hero .row")).replace(/\n/g, " | "));
  await p.goto(`${base}#lesson-4`);
  console.log("lesson 4:", await p.frameLocator("iframe").locator("h1:visible").first().innerText());
}

async function theme() {
  const p = await open({ colorScheme: "light" });
  const bg = (f) => f.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const expect = async (where, f, want) => { const got = await bg(f); if (got !== want) errors.push(`${where}: background ${got}, expected ${want}`); };
  const [paper, black] = ["rgb(255, 252, 240)", "rgb(16, 15, 15)"];
  await p.goto(base);
  await expect("follows a light device", p, paper);
  await p.click(".theme");
  await expect("after the switch", p, black);
  await p.reload();
  await expect("after a reload", p, black);
  await p.goto(`${base}#lesson-4`);
  await p.frameLocator("iframe").locator("h1:visible").first().waitFor();
  const inside = p.frames()[1];
  await expect("lesson 4", inside, black);
  if (shots) await p.screenshot({ path: `${shots}/l4-dark.png` });
  await p.click(".theme");
  await p.waitForTimeout(200);
  await expect("lesson 4 after the switch", inside, paper);
  if (shots) await p.screenshot({ path: `${shots}/l4-light.png` });
  const dark = await open({ colorScheme: "dark" });
  await dark.goto(base);
  await expect("follows a dark device", dark, black);
  await dark.click(".theme");
  await expect("a dark device switched to light", dark, paper);
  console.log("light and dark mode: checked");
}

/** The pages "Repeat" and "Where do you start?". */
async function review() {
  const p = await open(), small = await open({ viewport: { width: 375, height: 740 }, colorScheme: "dark" });
  const text = (sel) => p.innerText(sel).then((t) => t.replace(/\s+/g, " "));
  const want = async (sel, w) => { const got = await text(sel); if (!got.includes(w)) errors.push(`${sel}: "${got.slice(0, 200)}", expected "${w}"`); };
  await p.goto(`${base}#repeat`);
  await want("[data-repeat]", "nothing here yet");
  // One wrong and one right answer in a quiz. Both are planned, and none is due today.
  await p.goto(`${base}#sd-quizcases`);
  await p.waitForSelector("[data-q]");
  for (const [n, kind] of [[0, "right"], [1, "wrong"]]) {
    const q = p.locator("[data-q]").nth(n), count = await q.locator("button").count();
    for (let i = 0; i < count; i++) {
      await q.locator("button").nth(i).click();
      if ((await q.locator("button").nth(i).getAttribute("class") === "good") === (kind === "right")) break;
      await p.evaluate((id) => { const s = JSON.parse(localStorage.getItem("course-v1")); delete s.picks[id]; delete s.review[id]; localStorage.setItem("course-v1", JSON.stringify(s)); }, await q.getAttribute("data-q"));
      await p.reload(); await p.waitForSelector("[data-q]");
    }
  }
  const plan = Object.values((await progress(p)).review).map((r) => r.n).sort().join();
  if (plan !== "0,1") errors.push(`the plan is ${plan}`);
  await p.goto(`${base}#repeat`);
  await want("[data-repeat]", "Nothing to repeat today. The next question comes back tomorrow");
  // Some days later.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("course-v1")); for (const r of Object.values(s.review)) r.due -= 10; localStorage.setItem("course-v1", JSON.stringify(s)); });
  await p.goto(base); await p.reload();
  await want(".hero", "Repeat 2 questions");
  await p.click("text=Repeat 2 questions");
  await p.click("[data-repeat] button.go");
  for (let i = 0; i < 2; i++) {
    if (await p.locator("[data-one] .why").count()) errors.push("repeat: the answer is visible before the choice");
    await p.locator("[data-one] button").first().click();
    await p.waitForSelector("[data-one] .why");
    if (shots) await p.screenshot({ path: `${shots}/repeat-${i}.png`, fullPage: true });
    await p.click("[data-repeat] button.go");
  }
  await want("[data-repeat]", "of 2 right");
  await p.click("[data-repeat] button.go");
  await want("[data-repeat]", "Nothing to repeat today");
  // The level test: once everything right, once "I don't know".
  for (const [page, know] of [[p, true], [small, false]]) {
    await page.goto(`${base}#level`);
    await page.waitForSelector("[data-level]");
    let n = 0;
    while (await page.locator("[data-one]").count()) {
      const id = await page.getAttribute("[data-one]", "data-one");
      // Tries the answers until one is right. A wrong one is taken out of the progress again.
      if (know) for (let i = 0; i < 3; i++) {
        const button = page.locator("[data-one] button").nth(i);
        await button.click();
        if (await button.getAttribute("class") === "good") break;
        await page.evaluate((x) => { const s = JSON.parse(localStorage.getItem("course-v1")); for (const k of Object.keys(s.picks)) if (k.startsWith("lv.") && k.endsWith(`.${x}`)) delete s.picks[k]; localStorage.setItem("course-v1", JSON.stringify(s)); }, id);
        await page.reload(); await page.waitForSelector("[data-one]");
      }
      else await page.click("[data-one] button:has-text(\"I don't know\")");
      if (await tooWide(page) > 0) errors.push(`level: too wide at ${id}`);
      await page.click("[data-level] button.go");
      if (++n > 30) { errors.push("level: it never ends"); break; }
    }
    const result = await page.innerText("[data-level]");
    const count = result.split(know ? "Senior level" : "Start here").length - 1;
    // "Senior level" is also the link text of the area Agents.
    if (n !== 24 || count !== (know ? 7 : 6)) errors.push(`level: ${n} questions, ${count} areas: ${result}`);
    if (shots) await page.screenshot({ path: `${shots}/level-${know}.png`, fullPage: true });
  }
  await p.click("text=Take it again");
  await p.click("text=Skip this area");
  await want("[data-level]", "Working with agents, question 1 of 4. Area 2 of 6");
  console.log("repeat and level test: checked");
}

async function phone(colorScheme) {
  const p = await open({ viewport: { width: 375, height: 740 }, colorScheme });
  await p.goto(base);
  await p.waitForSelector(".courses");
  if (await tooWide(p) > 0) errors.push("home is too wide on a phone");
  if (shots) await p.screenshot({ path: `${shots}/m-${colorScheme}-home.png`, fullPage: true });
  for (const page of ["lessons", "agents", "databases", "backend", "frontend", "system"]) {
    await p.goto(`${base}#${page}`);
    await p.waitForSelector(".section");
    if (await tooWide(p) > 0) errors.push(`${page} is too wide on a phone`);
  }
  for (const first of ["l1-why", "l2-why", "l3-why", "l5-why", "l6-why", "l7-why", "gd-evalfail", "gd-ragfail", "db-deepfail", "sd-deepfail", "wa-start", "wa-task", "wa-where", "wa-harness", "wa-ivstart", "db-why", "db-gym", "db-pages", "db-slow", "db-ask", "be-wire", "be-latency", "be-config", "be-webhooks", "be-styles", "sd-method", "sd-short", "fe-paint", "fe-render", "fe-vitals", "fe-search"]) {
    await p.goto(`${base}#${first}`);
    await p.waitForSelector("#part");
    for (const id of await partIds(p)) {
      await p.evaluate((h) => { location.hash = h; }, id);
      await arrived(p, id);
      if (await p.$("[data-lab]")) await p.waitForSelector(".cm-content");
      const w = await tooWide(p);
      if (w > 0) errors.push(`${id} is ${w}px too wide on a phone`);
      if (shots && colorScheme === "dark") await p.screenshot({ path: `${shots}/m-${id}.png`, fullPage: true });
    }
  }
}

try {
  if (what === "misc") await Promise.all([front(), unfinished(), playgrounds(), phone("light"), phone("dark"), theme()]);
  else if (what === "agents") await agents();
  else if (what in trackSections) await trackSections[what]();
  else await lesson(`l${what}-why`);
} catch (e) { errors.push(`stopped: ${e.message.slice(0, 400)}`); }
console.log("errors", [...new Set(errors)]);
await browser.close();
server.close();
process.exit(errors.length ? 1 : 0);

/** Experiments of the course "Frontend" that need no page. The others are in components/fe.tsx. tests/fe.test.ts checks what the text says. */
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Three functions made in a loop. Which number does each one see later? */
export async function loop(kind: "var" | "let") {
  const seen: number[] = [], jobs: (() => void)[] = [];
  if (kind === "var") { for (var i = 0; i < 3; i++) jobs.push(() => seen.push(i)); } else for (let j = 0; j < 3; j++) jobs.push(() => seen.push(j));
  await sleep(1);
  jobs.forEach((f) => f());
  return seen.join(", ");
}
/** Change the city in the "copy", then look at the original. */
export function copyUser(how: "=" | "spread" | "structuredClone") {
  const user = { name: "Ada", address: { city: "Bern" } };
  const copy = how === "=" ? user : how === "spread" ? { ...user } : structuredClone(user);
  copy.name = "Bo"; copy.address.city = "Rome";
  return `${user.name}, ${user.address.city}`;
}

/** Somebody types "be", "ber", "bern". The first answer is the slowest. */
const typed = [{ q: "be", at: 0, takes: 260 }, { q: "ber", at: 60, takes: 120 }, { q: "bern", at: 120, takes: 50 }];
export async function search(method: "show every answer" | "ignore old answers" | "wait, then cancel") {
  let shown = "", requests = 0, current = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const ask = async (q: string, takes: number) => { const mine = ++current; requests++; await sleep(takes); if (method === "show every answer" || mine === current) shown = q; };
  for (const t of typed) setTimeout(() => {
    if (method !== "wait, then cancel") return void ask(t.q, t.takes);
    clearTimeout(timer); timer = setTimeout(() => void ask(t.q, t.takes), 100);
  }, t.at);
  await sleep(420);
  return { shown, requests };
}

/** When does the user see and use the page? Times in ms: a trip to the server, loading and running the JavaScript, asking for the data. */
const html = 100, script = 600, data = 200;
export const pages = {
  "In the browser (SPA)": { see: html + script + data, use: html + script + data },
  "On the server (SSR)": { see: html + data, use: html + data + script },
  "At build time (SSG)": { see: html, use: html + script },
  "Server Components, little JavaScript": { see: html + data, use: html + data + script / 3 },
};

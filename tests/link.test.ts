import { expect, test } from "vitest";
import { dualWrite, firstText, leave, looks, polling, receive, reconnect, upload } from "../content/backend/link.ts";

/** What content/backend/integration.tsx says about the experiments in the page. */
test("webhooks: only the raw body with the time refuses forged and old messages and accepts genuine ones", async () => {
  expect(await receive("No check")).toEqual({ real: true, forged: true, replayed: true });
  expect(await receive("Sign the parsed JSON")).toEqual({ real: false, forged: false, replayed: false });
  expect(await receive("Sign the raw body")).toEqual({ real: true, forged: false, replayed: true });
  expect(await receive("Raw body and time")).toEqual({ real: true, forged: false, replayed: false });
});
test("only the content shows what a file is", () => {
  expect(Object.values(looks).map((f) => f(upload))).toEqual([true, true, false]);
  expect(looks["The first bytes"]!({ ...upload, bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1]) })).toBe(true);
});
test("polling: 720 requests with a short delay, or 60 with a long one", () => {
  expect(polling(5).requests).toBe(720);
  expect(polling(5).delay).toBeLessThan(5);
  expect(polling(60).requests).toBe(60);
  expect(polling(60).delay).toBeGreaterThan(15);
});
test("without the last id, five messages are missing", () => expect([reconnect(false), reconnect(true)]).toEqual([15, 20]));
test("streaming shows the first piece much sooner, and an abort saves most of the answer", async () => {
  const [whole, first, all, stopped] = await Promise.all([firstText(false), firstText(true), leave(false), leave(true)]);
  expect(whole / first).toBeGreaterThan(10);
  expect(all).toBe(40);
  expect(stopped).toBeLessThan(15);
});
test("four services with 99.5% give 98%, and 45 give 80%", () => expect([Math.round(0.995 ** 4 * 100), Math.round(0.995 ** 45 * 100)]).toEqual([98, 80]));
test("dual write: something is missing or too much, the outbox only sends twice", () => {
  expect(dualWrite("database first")).toEqual({ missing: 10, ghosts: 0, twice: 0 });
  expect(dualWrite("message first")).toEqual({ missing: 0, ghosts: 10, twice: 0 });
  expect(dualWrite("outbox")).toEqual({ missing: 0, ghosts: 0, twice: 10 });
});

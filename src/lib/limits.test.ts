import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { serve } from "./serve.ts";

// Its own file, so the counts start at nothing: serve.ts keeps them in memory for as long as the server runs.
const HOUR = 3_600_000;
const parse = (body: unknown) => (body as { request?: string }).request ?? null;
const ask = (from: string) => serve(
  new Request("http://localhost/api/analyse", { method: "POST", headers: { "x-forwarded-for": `${from}, 10.0.0.1` }, body: JSON.stringify({ request: "We need a logo" }) }),
  "analyse", 100, parse, async () => "done",
);

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-18T10:00:00Z")); });
afterEach(() => vi.useRealTimers());

test("one visitor is stopped after 40 AI jobs in an hour, told how long to wait, and let back in when the hour is over", async () => {
  for (let i = 0; i < 40; i++) expect((await ask("1.1.1.1")).status).toBe(200);
  vi.advanceTimersByTime(20 * 60_000);
  const stopped = await ask("1.1.1.1");
  expect(stopped.status).toBe(429);
  // The first of the 40 was 20 minutes ago, so a place frees up in 40.
  expect(await stopped.json()).toEqual({ error: "limit", minutes: 40 });
  expect(stopped.headers.get("retry-after")).toBe(String(40 * 60));
  // Someone else at another address is not held up by it.
  expect((await ask("2.2.2.2")).status).toBe(200);
  vi.advanceTimersByTime(40 * 60_000);
  expect((await ask("1.1.1.1")).status).toBe(200);
});

test("after 500 AI jobs in a day from everyone together, the next visitor waits for the new day, which starts the counts again", async () => {
  // Two days on, so the jobs of the test above belong to another day.
  vi.setSystemTime(new Date("2026-12-20T10:00:00Z"));
  // 500 different visitors, so no one reaches their own hourly limit first.
  for (let i = 0; i < 500; i++) expect((await ask(`3.3.${i >> 8}.${i & 255}`)).status).toBe(200);
  vi.advanceTimersByTime(2 * HOUR);
  const stopped = await ask("4.4.4.4");
  expect(stopped.status).toBe(429);
  expect(await stopped.json()).toEqual({ error: "limit", minutes: 22 * 60 });
  vi.advanceTimersByTime(22 * HOUR + 60_000);
  expect((await ask("4.4.4.4")).status).toBe(200);
});

test("requests the server refuses do not use up a visitor's hour", async () => {
  vi.setSystemTime(new Date("2026-12-22T10:00:00Z"));
  const refused = (headers: Record<string, string>, body: string) =>
    serve(new Request("http://localhost/api/analyse", { method: "POST", headers: { "x-forwarded-for": "5.5.5.5", ...headers }, body }), "analyse", 100, parse, async () => "done");
  for (let i = 0; i < 50; i++) {
    // Sent from another site, too long, and not a request at all.
    expect((await refused({ "sec-fetch-site": "cross-site" }, JSON.stringify({ request: "We need a logo" }))).status).toBe(403);
    expect((await refused({}, JSON.stringify({ request: "a".repeat(2000) }))).status).toBe(413);
    expect((await refused({}, "{not json")).status).toBe(400);
  }
  // All 40 of the visitor's jobs are still there.
  for (let i = 0; i < 40; i++) expect((await ask("5.5.5.5")).status).toBe(200);
  expect((await ask("5.5.5.5")).status).toBe(429);
});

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
  // Someone else at another address is not held up by it.
  expect((await ask("2.2.2.2")).status).toBe(200);
  vi.advanceTimersByTime(40 * 60_000);
  expect((await ask("1.1.1.1")).status).toBe(200);
});

import { expect, test, vi } from "vitest";
import { AI_LIMIT, serve } from "./serve.ts";

const ask = () => new Request("http://localhost/api/analyse", { method: "POST", body: JSON.stringify({ request: "We need a logo" }) });
const parse = (body: unknown) => (body as { request?: string }).request ?? null;

test("a read that only the browser can do does not use up the hourly limit", async () => {
  // The default limit is 40 an hour. Twice that many are all sent back to the browser's own reader.
  for (let i = 0; i < 80; i++) {
    const res = await serve(ask(), "analyse", 100, parse, async () => "never", () => false);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "own" });
  }
  // The limit is still whole for a job the server can do.
  const res = await serve(ask(), "analyse", 100, parse, async () => "done");
  expect(res.status).toBe(200);
  expect(await res.text()).toContain('"result":"done"');
});

test("an AI job that never finishes is ended at the time limit, and the visitor hears the AI is busy", async () => {
  vi.useFakeTimers();
  try {
    let told = false;
    const hangs = (_: string, signal: AbortSignal) => new Promise<never>(() => signal.addEventListener("abort", () => { told = true; }));
    const text = serve(ask(), "report", 100, parse, hangs).then((res) => res.text());
    await vi.advanceTimersByTimeAsync(AI_LIMIT);
    const last = JSON.parse((await text).trim().split("\n").at(-1)!);
    expect(last).toEqual({ error: "busy" });
    // The job was asked to stop too, so a call to Groq does not run on after the answer.
    expect(told).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

test("an AI job that finishes in time is not cut short", async () => {
  vi.useFakeTimers();
  try {
    const slow = () => new Promise<string>((done) => setTimeout(() => done("written"), AI_LIMIT - 1000));
    const text = serve(ask(), "report", 100, parse, slow).then((res) => res.text());
    await vi.advanceTimersByTimeAsync(AI_LIMIT);
    expect(await text).toContain('"result":"written"');
  } finally {
    vi.useRealTimers();
  }
});

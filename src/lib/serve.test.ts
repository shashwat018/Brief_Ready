import { expect, test, vi } from "vitest";
import { ReadError } from "./model.ts";
import { AI_LIMIT, logged, serve } from "./serve.ts";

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

test("a failed AI job leaves no part of the client's message in the server log", async () => {
  const said = "My bakery in Pune, call 98470 12345";
  const failures = [
    () => Promise.reject(`Groq could not read: ${said}`),
    () => Promise.reject({ message: said }),
    () => Promise.reject(new ReadError("failed", new Error(said))),
    () => Promise.reject(new ReadError("failed", said)),
  ];
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    for (const fail of failures) {
      const res = await serve(ask(), "report", 100, parse, fail);
      expect(await res.text()).toContain('"error":"failed"');
    }
    expect(log).toHaveBeenCalledTimes(failures.length);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/Pune|98470/);
  } finally {
    log.mockRestore();
  }
});

test("the log still says which of our own reasons ended a job", () => {
  expect(logged(new ReadError("busy", "time limit").cause)).toBe("time limit");
  expect(logged(429)).toBe(429);
  expect(logged(new SyntaxError("Unexpected token in the client's words"))).toBe("SyntaxError");
  expect(logged("max_tokens")).toBe("max_tokens");
  // Any other text is only its kind, however short or plain it looks.
  for (const text of ["The client wrote: we need a logo", "we need a logo", "need a site by may"]) expect(logged(text)).toBe("string");
});

test("a job that fails leaves no timer running", async () => {
  vi.useFakeTimers();
  try {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await serve(ask(), "report", 100, parse, () => Promise.reject(new ReadError("busy", 503)));
    expect(await res.text()).toContain('"error":"busy"');
    expect(vi.getTimerCount()).toBe(0);
    log.mockRestore();
  } finally {
    vi.useRealTimers();
  }
});

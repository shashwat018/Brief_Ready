import { expect, test } from "vitest";
import { serve } from "./serve.ts";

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

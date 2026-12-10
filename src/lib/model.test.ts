import assert from "node:assert/strict";
import { test } from "vitest";
import { analyse } from "./analyse.ts";
import { writeReport } from "./model.ts";
import { reportInput } from "./report.ts";

test("when Groq is busy Gemini writes, and without its key nothing goes to Google", async () => {
  const real = globalThis.fetch, env = { ...process.env }, asked: string[] = [];
  const answer = { summary: "The client runs a bakery.", picks: [] };
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const google = String(url).includes("googleapis");
    asked.push(google ? "gemini" : JSON.parse(String(init.body)).model);
    return google ? Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] }) : new Response("", { status: 429 });
  }) as typeof fetch;
  try {
    delete process.env.ANTHROPIC_API_KEY; delete process.env.GROQ_MODEL; delete process.env.GEMINI_API_KEY;
    process.env.GROQ_API_KEY = "test";
    const input = reportInput(await analyse("I run a small bakery in Pune and need a website. Budget is ₹25,000."), "email", "", []);
    const write = () => writeReport(input, new AbortController().signal, () => {});
    await assert.rejects(write, { code: "busy" });
    assert.deepEqual(asked.splice(0), ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
    process.env.GEMINI_API_KEY = "test";
    assert.deepEqual(await write(), answer);
    assert.deepEqual(asked, ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "gemini"]);
  } finally { globalThis.fetch = real; process.env = env; }
});

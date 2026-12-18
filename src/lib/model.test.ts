import assert from "node:assert/strict";
import { test } from "vitest";
import { analyse, canRetry, finish } from "./analyse.ts";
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

// A client writing on WhatsApp often sends one run-on line with no full stops. linesOf splits on
// . ! ? newlines and semicolons, so such a message leaves nothing the AI is allowed to quote. That is
// the message, not a fault in the AI, and the built-in report is already complete: the visitor is told
// what happened instead of being shown a failure and a Try again that cannot succeed.
test("a message with no full stops leaves nothing to quote, and no model is asked", async () => {
  const real = globalThis.fetch, env = { ...process.env };
  const runOn = "hi i need a website for my college club at VIT pune where we want to show all the events we have conducted over the years and also the trips and workshops plus we conduct an annual tech fest every year so students should be able to book tickets from the site itself and we also want a gallery for photos";
  globalThis.fetch = (() => { throw new Error("no model may be asked when there is nothing to quote"); }) as typeof fetch;
  try {
    delete process.env.ANTHROPIC_API_KEY;
    process.env.GROQ_API_KEY = "test-key";
    const input = reportInput(await analyse(runOn), "email", "50% advance", []);
    await assert.rejects(
      writeReport(input, AbortSignal.timeout(5_000), () => {}),
      (e: { code?: string }) => e.code === "noquote",
    );
    // The same words with full stops do have lines, so the reader gets past this check and asks a model.
    const sentences = "Hi, I need a website for my college club at VIT Pune. We want to show the events we have conducted over the years. We also run an annual tech fest. Students should be able to book tickets from the site.";
    await assert.rejects(
      writeReport(reportInput(await analyse(sentences), "email", "50% advance", []), AbortSignal.timeout(5_000), () => {}),
      (e: { code?: string; message?: string }) => e.code !== "noquote",
    );
  } finally {
    globalThis.fetch = real; process.env = env;
  }
});

// The page offers Try again beside a failure. For a message with no sentences to quote, asking again
// would fail the same way, so the button is not shown: canRetry is what the workspace reads to decide.
test("asking again is offered for a passing trouble, not for a message that cannot be read", () => {
  // These can come out differently next time, even the ones a visitor can do nothing about.
  for (const code of ["busy", "failed", "off", "credit", "limit", "unmatched"]) assert.equal(canRetry(code), true, code);
  // Try again sends the same draft, so these two would fail in exactly the same way.
  for (const code of ["noquote", "long"]) assert.equal(canRetry(code), false, code);
});

// Found on the live site, and the cause was not the AI. Groq answered; checkShort threw every sentence
// and every pick away because none could be traced to the client's own words, makeReport returned null,
// and the page said the AI could not finish. It could: our own check discarded the answer. The two are
// different things to a reader deciding whether to press Try again, so they get different sentences.
test("an AI answer that cannot be traced to the client's words is reported as unmatched, not as a failure", async () => {
  const real = globalThis.fetch;
  const runOn = "Build me a website for my college club VIT pune Club name is IEEE , we want this website to share our progress, achievements, and also share the memories we have , our club also conducts events every year so it should be able to take event bookings";
  // What a model can send back: fluent, and about nothing the client wrote. checkShort refuses all of it.
  const answer = { summary: "The client runs a bakery in Mumbai and wants online payments.", picks: [{ id: "web-google", quote: "we deliver cakes across the city" }] };
  globalThis.fetch = (async () => new Response(`${JSON.stringify({ result: answer })}\n`, { status: 200 })) as typeof fetch;
  try {
    const d = await analyse(runOn);
    await assert.rejects(
      finish(d, "email", "50% advance", [], { signal: AbortSignal.timeout(5_000) }),
      (e: Error) => e.message === "The AI's answer could not be matched to the client's words.",
    );
    // A second try can word it differently, so the page keeps offering one.
    assert.equal(canRetry("unmatched"), true);
  } finally {
    globalThis.fetch = real;
  }
});

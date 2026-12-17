// Scores the second reader (Round 3, I2) against its proof targets. Needs GROQ_API_KEY and costs Groq tokens.
// Run: GROQ_API_KEY=... node training/second-check.ts
// The held out messages are scored once, after the change is frozen, as check.ts asks.
import { readFileSync } from "node:fs";
import { readSecond } from "../src/lib/model.ts";
import { readOwn } from "../src/lib/own.ts";
import { createDraft, mask } from "../src/lib/review.ts";
import { merge } from "../src/lib/second.ts";
import { MESSAGES } from "./check.ts";

if (!process.env.GROQ_API_KEY) throw new Error("Set GROQ_API_KEY first.");
const { notRequests, shortRequests }: { notRequests: string[]; shortRequests: string[] } = JSON.parse(readFileSync(new URL("second.json", import.meta.url), "utf8"));
// The free plan allows a few reads a minute, so wait between them.
const pause = () => new Promise((r) => setTimeout(r, 25_000));
async function second(text: string) {
  for (let tries = 0; ; tries++) {
    try { return await readSecond(mask(text), new AbortController().signal); } catch (e) { if (tries > 2) throw e; await pause(); }
  }
}

let flagged = 0, wrongly = 0;
for (const text of notRequests) { if (!(await second(text)).request) flagged++; else console.log(`  not flagged: ${text}`); await pause(); }
for (const text of shortRequests) { if (!(await second(text)).request) { wrongly++; console.log(`  flagged a request: ${text}`); } await pause(); }
console.log(`Not requests flagged: ${flagged} of ${notRequests.length}. Real requests flagged by mistake: ${wrongly} of ${shortRequests.length}.`);

let own = 0, ai = 0, offered = 0, changed = 0, added = 0;
const held = MESSAGES.filter((m) => m.set === "test");
for (const m of held) {
  const d = createDraft(m.text, await readOwn(m.text));
  const s = await second(m.text);
  const merged = merge(d, s);
  if (d.type === m.type) own++;
  if (s.projectType === m.type) ai++;
  // Right when our type is right, or when it is wrong and the AI offers the right one to switch to.
  if (d.type === m.type || merged.second?.type === m.type) offered++;
  changed += merged.second?.changed ?? 0;
  added += merged.second?.added ?? 0;
  await pause();
}
console.log(`Project type on ${held.length} held out messages: ours ${own}, the AI's ${ai}, right or offered ${offered}.`);
console.log(`Points made Unclear by a disagreement: ${changed}. Parts only the AI found: ${added}.`);

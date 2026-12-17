// Scores the reader on whole messages it was not trained on. Run: npm run check. Add "show" to list its mistakes.
// check.json holds the messages. A Llama model wrote most of them, and Claude labelled the right topics.
// "tune" messages were read while writing the training phrases, so that score flatters the reader.
// "test" messages were written after the reader was frozen, and scored once. Quote only that score.
// After improving the reader with the test mistakes, move those messages to "tune" and collect new ones.
// On 15 December 2026 the reader was trained on the test mistakes (training/phrases.txt). Since then the "test" score
// shows messages it has learned from, not unseen ones. Unseen messages need a new set.
import { readFileSync } from "node:fs";
import { NO_LESSONS, projectType, segments, type Reader } from "../src/lib/brain.ts";
import { SCALE, VALUES } from "../src/lib/brain-weights.ts";
import { clientOnly } from "../src/lib/lexicon.ts";
import { mask } from "../src/lib/review.ts";

interface Message { set: string; type: string; text: string; parts: [string, string][] }
export const MESSAGES: Message[] = JSON.parse(readFileSync(new URL("check.json", import.meta.url), "utf8"));

export function check(set: string, reader: Reader, show = false) {
  let right = 0, total = 0, types = 0, sureRight = 0, sure = 0;
  const messages = MESSAGES.filter((m) => m.set === set);
  for (const m of messages) {
    const text = clientOnly(mask(m.text)), found = segments(text, reader), type = projectType(found, reader).type;
    if (type === m.type) types++; else if (show) console.log(`  type ${type}, should be ${m.type}: ${m.text.slice(0, 60)}`);
    for (const [part, topics] of m.parts) {
      const start = text.indexOf(part), end = start + part.length;
      const overlap = (s: { start: number; end: number }) => Math.min(end, s.end) - Math.max(start, s.start);
      const hit = found.reduce((a, b) => (overlap(b) > overlap(a) ? b : a));
      const ok = topics.split("|").includes(hit.topic);
      total++; if (ok) right++;
      if (hit.sure >= 0.5) { sure++; if (ok) sureRight++; }
      if (!ok && show) console.log(`  ${hit.topic} ${hit.sure.toFixed(2)}, should be ${topics}: "${part}" in "${hit.text}"`);
    }
  }
  return { right, total, types, messages: messages.length, sureRight, sure };
}

if (process.argv[1]?.endsWith("check.ts")) {
  const reader = { weights: { scale: SCALE, values: new Int8Array(Buffer.from(VALUES, "base64")) }, lessons: NO_LESSONS };
  for (const set of ["tune", "test"]) {
    const s = check(set, reader, process.argv.includes("show") && (set === "tune" || process.argv.includes("test")));
    if (s.messages) console.log(`${set}: ${s.right} of ${s.total} parts filed right (${Math.round((100 * s.right) / s.total)}%), ${s.sureRight} of the ${s.sure} it was sure about, ${s.types} of ${s.messages} project types`);
  }
}

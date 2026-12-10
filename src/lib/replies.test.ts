import assert from "node:assert/strict";
import { test } from "vitest";
import { createDraft, matchReply } from "./review.ts";
import { SAMPLES } from "./samples.ts";

// The promise in our proposal for the client reply merge (I2): 15 replies, none matched to the wrong question.
// Questions sent: 1 online ordering (a to c), 2 purpose (a to c), 3 budget, 4 deadline, 5 style (a to d), 6 who writes (a to c), 7 domain (yes or no).
// Each answer is [question, what it means, whether it settles the question].
const REPLIES: [string, [number, string, boolean][]][] = [
  ["1. b\n4. 20 October\n6. a", [[1, "A later phase, quoted separately", true], [4, "20 October", true], [6, "We will send it", true]]],
  ["1) a 2) c 3) INR, fixed", [[1, "Yes, at launch", true], [2, "Both", true], [3, "INR, fixed", true]]],
  ["1 - a\n4 - 15 October", [[1, "Yes, at launch", true], [4, "15 October", true]]],
  ["Q1: b\nQ7: yes", [[1, "A later phase, quoted separately", true], [7, "yes", true]]],
  ["7. no\n6. b\n1. c", [[1, "Not needed", true], [6, "You write it", true], [7, "no", true]]],
  ["yes", []],
  ["ok", []],
  ["2", []],
  ["haan", []],
  ["4. yes", [[4, "yes", false]]],
  ["4. maybe", [[4, "maybe", false]]],
  ["5-6 pages is fine", []],
  ["Budget is 3.5 lakh", []],
  ["9. yes", []],
  ["1. a\n1. b", [[1, "Yes, at launch", true]]],
];

test("15 of 15 client replies are matched to the right question or to none", () => {
  const sent = createDraft(SAMPLES[0].text, SAMPLES[0].extraction).questions.filter((q) => q.on);
  assert.deepEqual([REPLIES.length, sent.map((q) => q.slot)], [15, ["features", "purpose", "budget", "deadline", "style", "text", "domain"]]);
  for (const [reply, want] of REPLIES) assert.deepEqual(matchReply(reply, sent).matches.map((m) => [m.n, m.value, m.firm]), want, reply);
});

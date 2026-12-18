import assert from "node:assert/strict";
import { test } from "vitest";
import { choicesOf, NOT_SURE, sheetKey, sheetOf, toMatches } from "./answers.ts";
import { LONGEST, packAnswers, packSheet, unpackAnswers, unpackSheet } from "./code.ts";
import { applyReply, createDraft, outgoing } from "./review.ts";
import { SAMPLES } from "./samples.ts";

// The bakery sample sends: 1 online ordering (a to c), 2 purpose (a to c), 3 budget, 4 deadline, 5 style, 6 who writes (a to c), 7 domain.
const draft = createDraft(SAMPLES[0].text, SAMPLES[0].extraction);
const sent = outgoing(draft);

test("the questions travel in the link with their choices, and come out the same", async () => {
  const link = await packSheet(sheetOf(sent));
  assert.match(link, /^BRQ1\.[\w-]+$/);
  const back = await unpackSheet(`https://brief-ready.example/answer#${link}`);
  assert.deepEqual(back?.questions.map((q) => q.text), sent.map((q) => q.text));
  assert.deepEqual(choicesOf(back!.questions[0]).map((c) => c.label), sent[0].options);
  assert.equal(back?.key, sheetKey(sent));
});

test("phone numbers, emails and links in a question are left out of the link", () => {
  const q = { ...sent[0], text: "Should we call 98470 12345 or write to cakes@example.com?" };
  assert.doesNotMatch(JSON.stringify(sheetOf([q])), /98470|cakes@/);
});

test("a ticked choice is Confirmed, Not sure leaves the point open, and vague words stay Unclear", () => {
  const matches = toMatches(sent, { key: sheetKey(sent), answers: [{ n: 1, pick: 1 }, { n: 2 }, { n: 4, text: "maybe end of October" }, { n: 6, pick: 0 }] });
  assert.deepEqual(matches.map((m) => [m.n, m.value, m.firm]), [[1, "A later phase, quoted separately", true], [4, "maybe end of October", false], [6, "We will send it", true]]);
  const after = applyReply(draft, matches);
  const ordering = after.points.find((p) => p.slot === "features" && p.source === "reply");
  assert.equal(ordering?.status, "confirmed");
  assert.equal(after.points.find((p) => p.slot === "deadline" && p.source === "reply")?.status, "unclear");
  // Question 2 was answered "Not sure", so it is still asked.
  assert.ok(after.questions.some((q) => q.slot === "purpose" && q.on));
});

test("an answer to a question that was not sent, a second answer and a choice that is not there are all dropped", () => {
  const matches = toMatches(sent, { key: sheetKey(sent), answers: [{ n: 9, pick: 0 }, { n: 1, pick: 0 }, { n: 1, pick: 2 }, { n: 6, pick: 7 }] });
  assert.deepEqual(matches.map((m) => [m.n, m.value]), [[1, "Yes, at launch"]]);
});

test("a changed list of questions gets a different key, so old answers cannot land in the wrong place", () => {
  assert.notEqual(sheetKey(sent), sheetKey([sent[1], sent[0], ...sent.slice(2)]));
  assert.equal(NOT_SURE, "Not sure");
});

test("a damaged or edited link opens nothing", async () => {
  const good = await packAnswers({ key: sheetKey(sent), answers: [{ n: 1, pick: 0 }] });
  assert.deepEqual((await unpackAnswers(good))?.answers, [{ n: 1, pick: 0 }]);
  assert.equal(await unpackAnswers(good.slice(0, -6) + "AAAAAA"), null);
  assert.equal(await unpackAnswers(await packAnswers({ key: "x", answers: [{ n: 50, pick: 0 }] })), null);
  assert.equal(await unpackSheet("BRQ1.nonsense"), null);
});

test("words written next to a ticked choice are kept with it, and a vague word keeps the point open", () => {
  const matches = toMatches(sent, { key: sheetKey(sent), answers: [{ n: 1, pick: 0, text: "with cake orders" }, { n: 6, pick: 0, text: "maybe only some of it" }] });
  assert.deepEqual(matches.map((m) => [m.n, m.value, m.answer, m.firm]), [
    [1, "Yes, at launch", "Yes, at launch. with cake orders", true],
    [6, "We will send it", "We will send it. maybe only some of it", false],
  ]);
  assert.match(matches[1].reason!, /still leaves this open/);
});

test("a ticked Yes or No reaches the brief as the client ticked it, capital and all", () => {
  const n = sent.findIndex((q) => q.yesNo && !q.options?.length) + 1;
  assert.ok(n > 0, "the sample has a yes or no question");
  const key = sheetKey(sent);
  for (const [pick, said] of [[0, "Yes"], [1, "No"]] as const) {
    const [m] = toMatches(sent, { key, answers: [{ n, pick }] });
    assert.equal(m.value, said);
    assert.equal(m.answer, said);
    assert.equal(m.firm, true);
  }
});

// Found while testing the live site: the client's box took any length, but the link holds 1,000 characters an answer,
// so a long answer made a link the freelancer's side called damaged, and the answers were lost.
test("a 1,000 character answer and a 1,000 character question survive the trip through the links", async () => {
  const words = "We sell cakes, breads and cookies in Pune. ".repeat(30).slice(0, LONGEST);
  assert.equal(words.length, 1000);
  const back = await unpackAnswers(await packAnswers({ key: sheetKey(sent), answers: [{ n: 1, text: words }] }));
  assert.equal(back?.answers[0].text, words);
  const asked = await unpackSheet(await packSheet({ key: "k", questions: [{ text: "q".repeat(LONGEST) }] }));
  assert.equal(asked?.questions[0].text.length, LONGEST);
});

import assert from "node:assert/strict";
import { test } from "vitest";
import { analyse } from "./analyse.ts";
import { packDraft, unpackDraft } from "./code.ts";
import { checkReport, checkShort, freeWork, letterOf, makeReport, notesFor, ReportInput, reportInput, type Written } from "./report.ts";
import { factsKey, addPoint, guideOf, planText } from "./review.ts";
import { replyText } from "./reply.ts";

const TEXT = "Hi, I run a small bakery in Pune and need a 5 page website so people can order cakes. Budget is 25k. Call me on 98470 12345. Last site was never finished.";
const TERMS = "50% advance, rest on delivery";
const draft = () => analyse(TEXT);
const good = (reply: string, more: Partial<Written> = {}): Written => ({
  title: "Bakery website, Pune", summary: "A bakery in Pune wants a website with 5 pages. People should be able to order cakes on it.",
  risks: [{ title: "Unfinished before", why: "It went wrong once.", action: "Agree stages.", quotes: ["Last site was never finished", "I never wrote this"] }],
  plan: [{ stage: "Agree the cakes", tasks: ["List each cake"] }, { stage: "Build", tasks: ["Make the order page"] }],
  needs: ["Photos of the cakes"], excluded: ["Delivery"], checks: ["A test order arrives"], letter: reply, used: [], ...more,
});

test("phone numbers are hidden from the model, and the server accepts what the browser sends", async () => {
  const input = reportInput(await draft(), "email", TERMS, []);
  assert.ok(!JSON.stringify(input).includes("98470"));
  assert.ok(ReportInput.safeParse(input).success);
  assert.ok(!ReportInput.safeParse({ ...input, type: "spaceship" }).success);
  assert.ok(!ReportInput.safeParse({ ...input, message: "x".repeat(1e6) }).success);
});

test("a report keeps only real quotes, known prices and notes that were looked up", async () => {
  const d = await draft(), input = reportInput(d, "email", TERMS, []), real = notesFor(input)[0].id;
  const { guide, used } = checkReport(d, good(input.reply, {
    summary: "A bakery in Pune wants a website with 5 pages for cake orders. Dr. Rao has 40 branches.",
    needs: ["Photos of the cakes", "₹9,000 for hosting", "The “premium look” they like"], used: [real, "made-up"],
  }), input);
  assert.deepEqual(guide.risks[0].quotes, ["Last site was never finished"]);
  assert.equal(guide.summary, "A bakery in Pune wants a website with 5 pages for cake orders.");
  assert.deepEqual(guide.needs, ["Photos of the cakes", "The premium look they like"]);
  assert.deepEqual(used, [real]);
});

test("a letter with a new figure, a gap to fill or a lost price is not used", async () => {
  const d = await draft(), packs = [{ name: "Basic", price: "₹22,000", summary: "5 pages" }], offer = { ...d, quote: "0" };
  const input = reportInput(offer, "email", TERMS, packs);
  assert.ok(input.reply.includes("22,000"), "the draft reply names the package price");
  const letter = (text: string) => checkReport(offer, good(text), input).letter;
  assert.ok(letter(input.reply));
  assert.equal(letter(`${input.reply}\nReady in 12 days.`), undefined);
  assert.equal(letter(`${input.reply}\nRegards, [Your name]`), undefined);
  assert.equal(letter(input.reply.replaceAll("22,000", "")), undefined);
});

test("a report is shown only for the facts and terms it was written for, and travels in a brief link", async () => {
  const d = await draft(), input = reportInput(d, "email", TERMS, []), words = `${input.reply}\nI look forward to it.`;
  const report = makeReport(d, "email", TERMS, [], good(words), input)!, done = { ...d, report };
  assert.equal(guideOf(done)!.plan[0].stage, "Agree the cakes");
  assert.ok(planText(done, TERMS).includes("List each cake"));
  assert.equal(letterOf(done, "email", TERMS, []), words);
  assert.equal(letterOf(done, "email", "Other terms", []), replyText(done, "email", "Other terms", []));
  assert.equal(letterOf({ ...done, letter: "Mine" }, "email", TERMS, []), "Mine");
  const changed = addPoint(done, "own:features", "Extra", "Gift cards");
  assert.notEqual(guideOf(changed)!.plan[0].stage, "Agree the cakes");
  const sent = await unpackDraft(await packDraft(done, true));
  assert.equal(guideOf(sent!)!.plan[0].stage, "Agree the cakes");
});

test("a free model can only repeat what the client plainly said, and needs their words for each note", async () => {
  const d = await analyse("I run a small bakery in Pune and need a website. Maybe a blog later. Budget is ₹25,000."), input = reportInput(d, "email", TERMS, []);
  const [a, b] = notesFor(input, 12).map((n) => n.id);
  const c = checkShort(d, {
    summary: "The client runs a small bakery in Pune. They want a blog. They have a shop in Mumbai. The budget is ₹25,000. The budget is ₹40,000. The client has not given a deadline.",
    picks: [{ id: a, quote: "small bakery in Pune" }, { id: b, quote: "we love cakes" }, { id: "made-up", quote: "need a website" }],
  }, input)!;
  assert.equal(c.guide.summary, "The client runs a small bakery in Pune. The budget is ₹25,000.");
  assert.deepEqual(c.proof, { [a]: "small bakery in Pune" });
  assert.deepEqual(c.guide.plan, d.guide!.plan);
  assert.equal(checkShort(d, { summary: "A hotel in Goa.", picks: [] }, input), null);
});

test("advice about an old website needs more than the word website", async () => {
  const pick = async (text: string) => {
    const d = await analyse(text), input = reportInput(d, "email", TERMS, []);
    return { d, c: checkShort(d, { summary: "The client needs a website.", picks: [{ id: "web-redesign", quote: text }] }, input)! };
  };
  const fresh = await pick("I need a website for my bakery");
  assert.deepEqual(fresh.c.used, []);
  assert.deepEqual((await pick("Please redesign our old website for the bakery")).c.used, ["web-redesign"]);
  assert.match(freeWork({ ...fresh.d, report: { ...fresh.c, key: factsKey(fresh.d), reply: "" } }), /summary was written by an AI and checked/);
});

test("joining words such as featuring do not cost a true summary sentence", async () => {
  const d = await analyse("Hi, I run a small bakery in Pune. We need a website with our menu, a gallery and a contact page. Budget around 25k. Can you finish before Diwali?");
  const input = reportInput(d, "plain", "", []);
  const said = (summary: string) => checkShort(d, { summary, picks: [] }, input)?.guide.summary ?? "";
  assert.equal(said("The client needs a website featuring their menu, a gallery and a contact page."), "The client needs a website featuring their menu, a gallery and a contact page.");
  // What the client did not say is still left out.
  assert.equal(said("The client needs a website featuring online orders."), "");
});

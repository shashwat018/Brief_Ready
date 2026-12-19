import assert from "node:assert/strict";
import { test } from "vitest";
import { check } from "../../training/check.ts";
import { analyse } from "./analyse.ts";
import { learn, mergeLessons, NO_LESSONS, topicOdds } from "./brain.ts";
import { isBriefCode, packDraft, packLessons, unpackDraft, unpackLessons } from "./code.ts";
import { lessonsFrom } from "./learn.ts";
import { loadWeights } from "./own.ts";
import { applyReply, confirmPlain, matchReply, missingPoints, movePoint, outgoing, relabel, setLenient, setType, unused } from "./review.ts";
import { TOPIC_IDS } from "./topics.ts";
import type { Draft } from "./types.ts";

const weights = await loadWeights();
const fresh = { weights, lessons: NO_LESSONS };
const MESSAGE = "Hi, I run a small bakery in Pune. We need a website with our menu, a gallery and a contact page. Customers should be able to order cakes online. Maybe a blog. Budget is ₹30,000. We need it by 5 March. Call me on 98765 43210";
const of = (d: Draft, slot: string) => d.points.filter((p) => p.slot === slot);

test("it reads a message without a key or a server", async () => {
  const d = await analyse(MESSAGE);
  assert.deepEqual([d.engine, d.type, d.dropped], ["own", "website", 0]);
  assert.deepEqual(["budget", "deadline", "pages"].map((s) => of(d, s)[0]?.status), ["confirmed", "confirmed", "confirmed"]);
  assert.ok(d.points.every((p) => p.quotes.every((q) => MESSAGE.includes(q))));
  assert.equal(d.points.find((p) => p.quotes.some((q) => /blog/.test(q)))!.status, "unclear");
  assert.deepEqual(unused(d), []);
  assert.ok(d.guide!.plan.some((s) => s.tasks.some((t) => t.startsWith("Ordering"))) && d.gaps!.some((g) => g.label === "Delivery and pickup"));
  assert.ok(!JSON.stringify(d.guide).includes("98765"));
});

test("open wording is never confirmed, and lenient accepts only an approximate figure", async () => {
  const d = await analyse("Need a clean website. Budget around ₹30,000. Maybe online payment later. We need it ASAP. Can you do 5 pages?");
  for (const word of ["clean", "around", "Maybe", "ASAP", "5 pages"]) assert.ok(d.points.filter((p) => p.quotes.some((q) => q.includes(word))).every((p) => p.status === "unclear"), word);
  assert.deepEqual(setLenient(d, true).points.filter((p) => p.approx && p.status === "confirmed").map((p) => p.value), ["around ₹30,000"]);
  const two = await analyse("Need a website. The budget is ₹20,000. Our total budget is ₹45,000.");
  assert.ok(of(two, "budget").every((p) => p.status === "unclear" && /also write/.test(p.reason!)));
});

test("the freelancer's own lines are never evidence", async () => {
  const d = await analyse("Client: need a website for my shop\nMe: 5 pages for ₹20,000?\nClient: yes, we need it by 5 March");
  assert.ok(!d.points.some((p) => p.quotes.some((q) => /20,000|5 pages/.test(q))));
  assert.equal(of(d, "deadline").length, 1);
});

test("odd input does not break it", async () => {
  for (const t of ["?", "😀😀", "नमस्ते, मुझे वेबसाइट चाहिए", "a ".repeat(7000), "site,".repeat(2500), "1. 2. 3."]) assert.equal((await analyse(t)).dropped, 0, t.slice(0, 20));
}, 20_000);

test("moving a point teaches it, and the next reading gets it right", async () => {
  const said = "Everything must go through the pooja dates of the mandir";
  const guess = TOPIC_IDS[topicOdds(said, fresh).indexOf(Math.max(...topicOdds(said, fresh)))];
  assert.notEqual(guess, "deadline");
  const d = await analyse(said);
  const moved = movePoint(d, d.points[0], "deadline");
  const taught = lessonsFrom(d, moved);
  assert.deepEqual(taught.map((l) => l.topic), ["deadline"]);
  const lessons = taught.reduce((l, t) => learn(t, { weights, lessons: l }), NO_LESSONS);
  assert.equal(of(await analyse(said, { lessons }), "deadline").length, 1);
  const near = "all of it must go through the pooja dates", at = TOPIC_IDS.indexOf("deadline");
  assert.ok(topicOdds(near, { weights, lessons })[at] > topicOdds(near, fresh)[at] + 0.2, "similar wording improves too");
  assert.ok(!/mandir|pooja/.test(JSON.stringify(lessons)), "no client text is kept");
});

test("what teaches and what does not", async () => {
  const d = await analyse(MESSAGE);
  assert.deepEqual(lessonsFrom(d, setLenient(d, true)), []);
  assert.deepEqual(lessonsFrom(d, confirmPlain(d)).length, d.points.filter((p) => p.plain).length);
  assert.ok(lessonsFrom(d, setType(d, "mobile")).every((l) => l.type === "mobile"));
  const maybe = d.points.find((p) => p.quotes.some((q) => /Maybe/.test(q)))!;
  assert.ok(lessonsFrom(d, relabel(d, maybe, "confirmed")).every((l) => l.firm === undefined), "a hedge stays a hedge");
  const list = outgoing(d), n = list.findIndex((q) => q.slot === "domain") + 1;
  if (n) assert.deepEqual(lessonsFrom(d, applyReply(d, matchReply(`${n}. we bought it on GoDaddy last year`, list).matches)).map((l) => l.topic), ["domain"]);
  assert.deepEqual(lessonsFrom(d, await analyse("Another message")), []);
});

test("two hundred corrections, some of them wrong, do not undo the training", () => {
  const before = check("tune", fresh);
  let lessons = NO_LESSONS;
  for (let i = 0; i < 200; i++) lessons = learn({ text: `special wording number ${i} about the zari work of shop ${i % 17}`, topic: TOPIC_IDS[(i * 7) % 12] }, { weights, lessons });
  const after = check("tune", { weights, lessons });
  assert.ok(after.right >= before.right - before.total * 0.05, `${before.right} to ${after.right}`);
});

test("it has not got worse at the messages used while building it", () => {
  const s = check("tune", fresh);
  assert.ok(s.right / s.total > 0.85 && s.types / s.messages > 0.85, JSON.stringify(s));
});

// Found on the live site: "Happy Diwali!" at the top of a logo request became the deadline, with a warning that the date cannot move.
test("a festival greeting is not a deadline, and a festival named as the day still is", async () => {
  const GREETED = ["Happy Diwali! Need a logo for my shop by Friday.", "Happy Diwali", "Eid Mubarak bhai. Need a poster for our shop, budget 2k.", "Merry Christmas! Can you make a 30 second reel for our cafe?", "Happy Holi to all. Need a website for my gym."];
  for (const text of GREETED) {
    const d = await analyse(text);
    assert.deepEqual(of(d, "deadline").flatMap((p) => p.quotes).filter((q) => /happy|merry|mubarak/i.test(q)), [], text);
    assert.ok(!d.guide?.risks.some((r) => r.title === "The date cannot move"), text);
  }
  for (const [text, quote] of [["Need the website before Diwali, budget 25k.", "before Diwali"], ["Can you finish the video by Eid?", "by Eid"]]) {
    assert.ok(of(await analyse(text), "deadline").some((p) => p.quotes.some((q) => q.includes(quote))), text);
  }
});

// Found in a user test: a requirement the reader filed as an aside never reached the brief, and was not offered as left over either.
test("an aside that asks for something is offered as text left over, and a pleasantry is not", async () => {
  const ASK = "It would also help if you are able to identify the common areas they are found in";
  const text = `Hi! I hope this email finds you well. I need a small web tool for my pest control business that lists the bugs people report. It should show each report on a map. ${ASK}. Thanks so much and have a lovely day!`;
  const d = await analyse(text);
  const left = unused(d).map((s) => d.text.slice(s.start, s.end));
  assert.ok(left.some((l) => l.includes("identify the common areas")), JSON.stringify(left));
  assert.ok(!left.some((l) => /hope this email|lovely day/i.test(l)), JSON.stringify(left));
  // Across the check set and the examples, only asides phrased as an ask come back: 4 of them, each a real ask.
  const { readFileSync } = await import("node:fs");
  const { SAMPLES } = await import("./samples.ts");
  const real = [...JSON.parse(readFileSync("training/check.json", "utf8")).map((m: { text: string }) => m.text), ...SAMPLES.map((x) => x.text)];
  const asked: string[] = [];
  for (const t of real) {
    const r = await analyse(t);
    for (const s of r.asides ?? []) if (unused(r).some((u) => u.start < s.end && u.end > s.start)) asked.push(t.slice(s.start, s.end));
  }
  assert.equal(asked.length, 4, JSON.stringify(asked));
  assert.ok(asked.every((a) => /\b(?:you|I'd|I would)\b/.test(a)), JSON.stringify(asked));
});

test("a brief survives the trip through a code", async () => {
  const d = await analyse(MESSAGE);
  const code = await packDraft(d, false);
  assert.ok(isBriefCode(code) && isBriefCode(`https://x.app/workspace#${code}`) && !isBriefCode(MESSAGE));
  const back = await unpackDraft(` https://x.app/workspace#${code.slice(0, 60)}\n${code.slice(60)} `);
  assert.deepEqual(JSON.parse(JSON.stringify(back)), JSON.parse(JSON.stringify(d)));
  const hidden = await unpackDraft(await packDraft(d, true));
  assert.ok(!JSON.stringify(hidden).includes("98765") && hidden!.points.length === d.points.length);
});

test("a damaged or forged code cannot pass as the client's words", async () => {
  const d = await analyse(MESSAGE);
  const code = await packDraft(d, false);
  for (const bad of ["BR1.", "BR1.aaaaaaaaaaaaaaaaaaaaaaaaaaaa", code.slice(0, 200), await packDraft({ ...d, type: "x" } as never, false), await packDraft({ ...d, text: "a".repeat(2_500_000) }, false)]) assert.equal(await unpackDraft(bad), null);
  const budget = of(d, "budget")[0];
  const forge = async (p: object) => (await unpackDraft(await packDraft({ ...d, points: [{ ...budget, ...p }] }, false)))!;
  assert.deepEqual((await forge({ quotes: ["₹90,000"], value: "₹90,000" })).points.map((p) => [p.value, p.quotes]), [[budget.quotes[0], budget.quotes]]);
  assert.equal((await forge({ spans: [{ start: 9000, end: 9010 }] })).points.length, 0);
  assert.equal((await forge({ source: "you", status: "confirmed" })).points.length, 0);
});

test("lessons travel as a code, and nonsense is refused", async () => {
  const one = learn({ text: "our guruji will bless the launch", topic: "revisions" }, fresh);
  assert.deepEqual(await unpackLessons(await packLessons(one)), one);
  assert.equal(mergeLessons(one, one).count, 2);
  assert.equal(await unpackLessons(await packLessons({ count: 1, change: { 99999999: 1 } })), null);
  assert.equal(await unpackLessons("hello"), null);
});

test("points chained with commas are read one by one, so one maybe does not hide the rest", async () => {
  const line = "Need a logo and a simple website for my yoga studio in Baner, budget 15k, want it in 2 weeks, maybe Instagram posts too.";
  const d = await analyse(line);
  const budget = of(d, "budget");
  assert.deepEqual([budget.length, budget[0]?.status, budget[0]?.quotes[0]], [1, "confirmed", "budget 15k"]);
  assert.equal(of(d, "deadline")[0]?.status, "unclear");
  // The maybe stays with the posts, and no quote is the whole line.
  assert.ok(d.points.filter((p) => p.quotes.some((q) => /maybe/i.test(q))).every((p) => p.status === "unclear" && !p.quotes.includes(line.slice(0, -1))));
});

test("a settled statement with an open wish on the end becomes two points", async () => {
  const d = await analyse("We need a website with a menu, a gallery and a contact page, maybe online orders later");
  const pages = d.points.find((p) => p.status === "confirmed" && p.quotes.join(" ").includes("contact page"));
  const wish = d.points.find((p) => p.status === "unclear");
  assert.ok(pages, JSON.stringify(d.points.map((p) => [p.status, p.quotes])));
  assert.deepEqual(wish?.quotes, ["maybe online orders later"]);
  // The open part asks about itself, not about the whole sentence.
  assert.ok(!/contact page/.test(JSON.stringify(d.questions.filter((q) => q.on))));
});

test("a figure stays settled when only the part after it is open", async () => {
  const d = await analyse("Budget is 25k, maybe a bit more");
  assert.deepEqual(d.points.map((p) => [p.status, p.quotes[0]]), [["confirmed", "Budget is 25k"], ["unclear", "maybe a bit more"]]);
});

test("a hedge in the middle of one statement still leaves the whole of it open", async () => {
  for (const m of ["We are thinking 25k for this", "Maybe a blog"]) {
    const d = await analyse(m);
    assert.ok(d.points.every((p) => p.status === "unclear"), m);
  }
});

test("the bakery request reports the six missing decisions the proposal names", async () => {
  const d = await analyse("Hi! We run a small bakery in Pune. Need a modern website ASAP, something simple like Starbucks. Menu, gallery and a contact page, maybe online orders later. We'll share photos. Budget around 25k. Finish before Diwali?");
  const open = missingPoints(d).map((p) => p.slot);
  for (const slot of ["text", "domain", "updates", "revisions", "done", "contact"]) assert.ok(open.includes(slot), `${slot} in ${open.join(", ")}`);
  assert.ok(d.questions.filter((q) => q.on).length <= 7);
});

test("a page named after \"with\" joins the list of pages that follows it", async () => {
  const d = await analyse("We need a website with our menu, a gallery and a contact page.");
  assert.deepEqual(of(d, "deliverable").map((p) => p.quotes[0]), ["We need a website"]);
  assert.deepEqual(of(d, "pages")[0]?.items, ["Menu", "Gallery", "Contact page"]);
  // Without a list of pages after it, the sentence stays as it was.
  assert.match(of(await analyse("We need a website with online booking, and a logo too."), "deliverable")[0]?.quotes[0] ?? "", /with online booking/);
});

// The freelancer's own decision is not the reader's guess. An aside worded as an ask is offered as text left
// over, which is the point of this change; but once the freelancer puts that part aside themselves, offering it
// again would undo their decision on every render, with no way to make it stop.
test("a part the freelancer puts aside stays aside, even when it is worded as an ask", async () => {
  const { unused, ignorePart } = await import("./review.ts");
  const d = await analyse("I need a website for my bakery with a menu page. Can you please send me an update by the end of the day. Budget is 25k.");
  const left = unused(d).map((s) => d.text.slice(s.start, s.end).trim());
  assert.deepEqual(left, ["Can you please send me an update by the end of the day"]);
  assert.deepEqual(unused(ignorePart(d, unused(d)[0])), []);
});

// Asides are read in four places and the split has to reach all of them, or the freelancer's decision holds
// in one and not the others. This covers the learning path; the AI path is a one-line guard in second.ts.
test("the freelancer's dismissal still teaches the reader", async () => {
  const { unused, ignorePart } = await import("./review.ts");
  const { lessonsFrom } = await import("./learn.ts");
  const before = await analyse("I need a website for my bakery with a menu page. Can you please send me an update by the end of the day. Budget is 25k.");
  const after = ignorePart(before, unused(before)[0]);
  // learn.ts reads what the freelancer newly set aside, which now lives in ignored rather than asides.
  assert.deepEqual(lessonsFrom(before, after).filter((l) => l.topic === "aside").length, 1);
  // And it stays out of the leftover text, which is the whole point of separating the two.
  assert.deepEqual(unused(after), []);
});

test("a one sentence message that plainly asks for something is not asked back to the freelancer", async () => {
  // Found on the live site: "What is being made" for "I need an advertisement for Coca Cola" waited for a tick.
  for (const text of ["I need an advertisement for Coca Cola", "I need an advertisemenft for Coca-Cola.", "Hi, I want a poster for my shop"]) {
    const made = (await analyse(text)).points.find((p) => p.slot === "deliverable");
    assert.equal(made?.status, "confirmed", text);
    assert.equal(made?.plain, undefined, text);
  }
  // An ask that names no thing to make keeps the reader's doubt (found by Stuti in review).
  for (const text of ["We need help", "We need some help.", "I want something"]) {
    const made = (await analyse(text)).points.find((p) => p.slot === "deliverable");
    assert.ok(made?.status !== "confirmed" || made.plain, text);
  }
  // A longer message keeps the reader's own doubt: the rule is for one short ask, not for every sentence that starts with "we need".
  const long = await analyse("Requirement: We need someone. Our team of five works on many things and the timing is open.");
  assert.ok(!long.points.some((p) => p.slot === "deliverable" && p.status === "confirmed" && /Requirement/.test(p.quotes[0])));
});

// Round 3, from Stuti's incognito pass on 19 December: "doctor profiles" was read as Accounts and login.
test("a profile that is a page about people is not confirmed as a login", async () => {
  const { readOwn } = await import("./own.ts");
  const { createDraft } = await import("./review.ts");
  const doctors = createDraft("Build a web app with doctor profiles.", await readOwn("Build a web app with doctor profiles."));
  const asked = doctors.points.find((p) => p.slot === "accounts");
  assert.equal(asked?.status, "unclear", "a page of people is a question, not a settled login");
  const users = "We need user profiles so customers can edit their details.";
  const real = createDraft(users, await readOwn(users)).points.find((p) => p.slot === "accounts");
  assert.equal(real?.status, "confirmed", "a profile the user owns is still an account");
});

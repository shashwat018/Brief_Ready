import assert from "node:assert/strict";
import { test } from "vitest";
import { analyse } from "./analyse.ts";
import { packDraft, unpackDraft } from "./code.ts";
import { askedOfYou, priceOf, replyText, turn } from "./reply.ts";
import { addPoint, applyReply, confirmPlain, matchReply, outgoing, setType, unused, type Style } from "./review.ts";
import { TYPE_IDS } from "./topics.ts";
import type { Draft } from "./types.ts";

const TEXT = "Hi, I run a small bakery in Pune. We need a website with our menu, a gallery and a contact page. Customers should be able to order cakes online. Maybe a blog. Budget is ₹30,000. We need it by 5 March. Call me on 98765 43210";
const PACKS = [{ name: "Taster", summary: "3 pages and a contact form", price: "₹14,500" }, { name: "Full bake", summary: "6 pages with online orders", price: "₹32,000" }];
const TERMS = "2 rounds of changes included\nNot included: Photography\nNot included: Domain fees";

test("the client's words are turned around", () => {
  assert.equal(turn("We sell our cakes and I'm the owner"), "you sell your cakes and you are the owner");
  assert.equal(turn("you can pick the music and send it to me"), "I can pick the music and send it to you");
  assert.equal(turn("we'll pay you in the US"), "you will pay me in the US");
});

test("the reply says what was understood, how it is made and the terms", async () => {
  const r = replyText(await analyse(TEXT), "whatsapp", TERMS, PACKS);
  for (const s of ["You run a small bakery in Pune.", "You need it by 5 March.", "*How I will make it*", "For orders,", "2 rounds of changes included.", "Not included: photography and domain fees.", "still open"]) assert.ok(r.includes(s), s);
  // What is open is not promised, and the phone number is not repeated.
  assert.doesNotMatch(r, /blog|98765|undefined|\[object/);
});

test("a price appears only when the freelancer or the client chose a package", async () => {
  const d = await analyse(TEXT);
  const say = (x: Draft) => replyText(x, "plain", "", PACKS);
  assert.equal(priceOf(d, PACKS), "none");
  assert.doesNotMatch(say(d), /14,500|32,000/);
  assert.match(say({ ...d, quote: "1" }), /package B, Full bake\. It includes: 6 pages with online orders\. The price is ₹32,000\..*/);
  assert.match(say({ ...d, quote: "all" }), /Package A: Taster, ₹14,500[^]*Package B: Full bake, ₹32,000/);
  assert.equal(priceOf({ ...d, quote: "4" }, PACKS), "none");
  const { matches, picked } = matchReply("Package B please", outgoing(d), { packages: PACKS });
  const chosen = applyReply({ ...d, quote: "0" }, matches, picked);
  assert.equal(priceOf(chosen, PACKS), "picked");
  // The agreed price stays, even after the freelancer changes the package.
  assert.match(replyText(chosen, "plain", "", []), /You chose package B: Full bake, 6 pages with online orders\. The price is ₹32,000\./);
});

test("every type and style gives a complete reply, with additions marked as a proposal", async () => {
  const d = addPoint(await analyse(TEXT), "own:done", "Finished when", "A test order arrives");
  for (const type of TYPE_IDS) for (const style of ["whatsapp", "hinglish", "email", "plain"] as Style[]) {
    const r = replyText(setType(d, type), style, TERMS, PACKS);
    assert.ok(r.length > 900 && !/undefined|null|\.\.|\s,|,,|“”/.test(r), `${type} ${style}: ${r}`);
    assert.match(r, /(?:I also propose|Hamara suggestion) finished when: a test order arrives/);
  }
});

test("only exact words are put in quote marks", async () => {
  const text = "Hi, I'm looking for someone to build a simple website for my bakery. We're looking for something with an online ordering system, a menu, and some basic photos, and we're thinking a budget of $2,000 would cover it.";
  const r = replyText(await analyse(text), "plain", "", []);
  for (const [, q] of r.matchAll(/“([^”]+)”/g)) assert.ok(text.includes(q), q);
});

test("what is said back is not called open, and is part of how it is made", async () => {
  const r = replyText(await analyse("Hi, we run a small pottery studio in Jaipur called Mitti House. We need a website where people can book a weekend class and see our gallery. We need it by 20 January."), "plain", "", []);
  assert.match(r, /You need a website where people can book/);
  assert.match(r, /For bookings,/);
  assert.match(r, /around your date/);
  assert.doesNotMatch(r, /still open:[^.]*(?:what is being made|deadline)/);
  const tea = replyText(await analyse("I need a logo and labels for 4 tins. The labels must reach the printer by 10 February."), "plain", "", []);
  assert.doesNotMatch(tea, /You need a logo\./);
});

test("a sentence read as two points is said back as one", async () => {
  const packs = [{ name: "Attendance", summary: "Attendance on phones", price: "₹55,000" }, { name: "Both", summary: "Everything in A, fees and reports", price: "₹1,10,000" }];
  const d = await analyse("Hi, I manage a coaching centre in Indore with 240 students. We need a system where teachers mark attendance on their phone and parents get a WhatsApp message when a child is absent. Budget is 1.2 lakh.");
  const r = replyText({ ...d, quote: "1" }, "plain", "Not included: WhatsApp charges", packs);
  for (const s of ["You manage a coaching centre in Indore with 240 students.", "You need a system where teachers mark attendance on their phone and parents get a WhatsApp message when a child is absent.", "For attendance and fees,", "It includes: Attendance on phones, fees and reports.", "Not included: WhatsApp charges."]) assert.ok(r.includes(s), s + "\n" + r);
});

test("the edited reply and the price choice travel with the brief link", async () => {
  const d = { ...(await analyse(TEXT)), quote: "1", letter: "My own words" };
  const back = await unpackDraft(await packDraft(d, true));
  assert.deepEqual([back?.quote, back?.letter], ["1", "My own words"]);
  assert.equal(await unpackDraft(await packDraft({ ...d, quote: "anything" }, true)), null);
});

const YOGA = "Hi, I run a yoga studio in Rishikesh. We need a website where people can book a class and see our gallery. I want it to look modern and peaceful. We have our own photos. We need it by 15 February. Budget is ₹35,000. Maybe a blog later. How long will it take you?";

test("a question about the freelancer's time is not an open deadline", async () => {
  const d = await analyse(YOGA);
  assert.deepEqual(askedOfYou(d), ["How long will it take you?"]);
  assert.ok(!d.questions.some((q) => q.slot === "deadline"));
  assert.match(replyText(d, "plain", "", []), /around your date/);
  for (const q of ["How much will it cost?", "When can you start?", "Kitna time lagega?"]) {
    const asked = await analyse(`We need a website for our shop. Budget is ₹35,000. We need it by 15 February. ${q}`);
    assert.ok(!asked.points.some((p) => /^(?:budget|deadline)$/.test(p.slot) && p.status === "unclear"), q);
  }
  // This one is about the client's own date, so it stays open.
  assert.ok((await analyse("We need a website for our shop. Can you finish before Diwali?")).points.some((p) => p.slot === "deadline" && p.status === "unclear"));
});

test("a removed question stays out until it is added again", async () => {
  const d = await analyse(YOGA);
  const gone = d.questions.find((q) => q.on && q.slot === "pages")!;
  const without = { ...d, questions: d.questions.map((q) => (q === gone ? { ...q, on: false, removed: true } : q)) };
  const on = (x: Draft) => x.questions.find((q) => q.slot === "pages")?.on;
  assert.equal(on(confirmPlain(without)), false);
  const { matches } = matchReply("1. later", outgoing(without));
  assert.equal(on(applyReply(without, matches)), false);
  assert.equal(on((await unpackDraft(await packDraft(without, true)))!), false);
  assert.equal(on(confirmPlain(d)), true);
});

test("“later”, “no” and “yes” keep the thing they are about", async () => {
  const d = await analyse(YOGA);
  const n = outgoing(d).findIndex((q) => q.text.includes("Maybe a blog later")) + 1;
  assert.ok(n);
  const after = (answer: string) => applyReply(d, matchReply(`${n}. ${answer}`, outgoing(d)).matches);
  const has = (x: Draft, label: string) => x.points.some((p) => p.label === label && p.value === "A blog" && p.status === "confirmed");
  assert.ok(has(after("b"), "For later"));
  assert.match(replyText(after("b"), "plain", "", []), /For later: a blog\./);
  assert.ok(after("b").guide!.excluded.includes("Left for later by the client: A blog"));
  assert.doesNotMatch(after("b").guide!.summary, /“b”/);
  assert.ok(has(after("no"), "Not wanted"));
  assert.doesNotMatch(replyText(after("no"), "plain", "", []), /For the blog/);
  assert.match(replyText(after("yes"), "plain", "", []), /It should have: a blog.[^]*For the blog,/);
  // What they said about bookings is untouched, and "not sure" leaves the blog open.
  assert.ok(after("b").points.some((p) => p.quotes[0]?.includes("book a class") && p.status === "confirmed"));
  assert.ok(after("not sure").questions.some((q) => q.text.includes("Maybe a blog later")));
  assert.ok(!unused(after("b")).some((s) => d.text.slice(s.start, s.end).includes("blog")));
});

test("with two open wishes, answering one leaves the other to ask", async () => {
  const d = await analyse("We need a website for our shop. Maybe a blog later. Perhaps online payments. We need it by 15 February.");
  const n = outgoing(d).findIndex((q) => /blog/.test(q.text)) + 1;
  const next = applyReply(d, matchReply(`${n}. later`, outgoing(d)).matches);
  assert.ok(next.questions.some((q) => /online payments/.test(q.text)), JSON.stringify(next.questions.map((q) => q.text)));
});

test("a greeting without a comma is not said back", async () => {
  const r = replyText(await analyse("Hey I need a logo for my bakery"), "plain", "", []);
  assert.match(r, /You need a logo for your bakery\./);
  assert.doesNotMatch(r, /hey/i);
});

// Found on the live site: a greeting made into a brief anyway got a plan, a list of what to send and a price promise.
test("with nothing understood and nothing named to make, the reply only asks what they want", async () => {
  for (const text of ["Happy Diwali", "appy iwali", "Thank you so much ji", "asdfgh"]) {
    const d = await analyse(text);
    for (const style of ["whatsapp", "plain", "hinglish", "email"] as Style[]) {
      const r = replyText(d, style, TERMS, PACKS);
      assert.match(r, /what you would like me to make|kya banwana chahte hain/, `${text} ${style}`);
      assert.doesNotMatch(r, /How I will make it|Kaam kaise hoga|^\*?Price\*?$|Package|₹|To start, I need|Start karne|Photography/m, `${text} ${style}`);
    }
  }
  // Every real request in the check set and every example still gets the whole reply, even one where everything is Unclear.
  const { readFileSync } = await import("node:fs");
  const { SAMPLES } = await import("./samples.ts");
  const real = [...JSON.parse(readFileSync("training/check.json", "utf8")).map((m: { text: string }) => m.text), ...SAMPLES.map((s) => s.text)];
  for (const text of real) assert.match(replyText(await analyse(text), "plain", "", []), /How I will make it/, text);
});

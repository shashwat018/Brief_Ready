import assert from "node:assert/strict";
import { test } from "vitest";
import { addedThing } from "./evidence.ts";
import { createDraft } from "./review.ts";
import { SAMPLES } from "./samples.ts";

/**
 * I1a, the key noun check, on its own. It answers one question: does this value name a deliverable
 * or feature that the client's message never mentions? The vocabulary is the checklists' own cues,
 * so the check knows exactly the things this product knows how to ask about, and no list is kept by
 * hand beside them.
 */

test("I1a: a thing the client never mentioned is named", () => {
  assert.equal(addedThing("A menu page and a blog", "We need a website with a menu page"), "blog");
  assert.equal(addedThing("A logo and a brochure", "I want a logo for my cafe"), "brochure");
  assert.equal(addedThing("An explainer video with a voiceover", "Need an explainer video"), "voiceover");
  assert.equal(addedThing("WordPress site with Razorpay checkout", "Set up a WordPress site for us"), "razorpay");
});

test("I1a: a value that names only the client's own things passes", () => {
  assert.equal(addedThing("A menu page", "We need a website with a menu page"), undefined);
  assert.equal(addedThing("A website with a gallery", "I need a website and a gallery"), undefined);
  assert.equal(addedThing("Logo and packaging", "We need a logo and packaging"), undefined);
});

/** Money and dates are held exact by sameFigures, so their cues are not read here. */
test("I1a: a budget or a deadline is never called an added thing", () => {
  assert.equal(addedThing("₹25,000 by March", "The budget is ₹25,000 and we launch in March"), undefined);
  assert.equal(addedThing("5 pages", "We need 5 pages"), undefined);
  assert.equal(addedThing("500 upon completion", "We will pay 500 upon completion"), undefined);
});

/** Correcting the client's spelling is not inventing a thing. The Evidence Lock's typo rule decides. */
test("I1a: a corrected spelling is not an added thing", () => {
  assert.equal(addedThing("A website with 5 pages", "we need a websit with 5 pages"), undefined);
  assert.equal(addedThing("A gallery page", "we want a gallary page"), undefined);
  assert.equal(addedThing("A brochure", "we want a borchure"), undefined);
});

/**
 * A known limit, kept visible. The cues group a slot's words together but cannot say which of them
 * mean the same thing, so renaming the client's own "photos" as "pictures" is refused, even though
 * both sit in the same slot. The cost is one point the freelancer glances at, against a false
 * Confirmed, which is the harm the README promises to prevent. The own reader never trips it,
 * because it builds every value out of the client's own quote.
 */
test("I1a: known limit, a synonym inside one slot is refused", () => {
  assert.equal(addedThing("Product pictures", "I need photos of my products"), "picture");
});

/** Wired into a draft: one reading of one request, as the large model reader hands it over. */
const only = (text: string, quote: string, value: string) =>
  createDraft(text, { engine: "model", projectType: "website",
    points: [{ slot: "deliverable", label: "Deliverable", value, status: "confirmed", quotes: [quote] }] }).points[0];

/**
 * The proof named in the Round 2 plan: twenty readings, each adding one thing the client never asked
 * for. Every one must leave Confirmed, and the card must fall back to the client's own words.
 */
const SEEDED: [message: string, quote: string, value: string][] = [
  ["We need a website with a menu page", "a menu page", "A menu page and a blog"],
  ["Please build our bakery website", "bakery website", "Bakery website with online payments"],
  ["A site for the clinic", "A site for the clinic", "A site for the clinic with a booking system"],
  ["I want a logo for my cafe", "a logo", "A logo and a brochure"],
  ["We need product photos for the store", "product photos", "Product photos and a video"],
  ["Write five articles about travel", "five articles", "Five articles and a blog"],
  ["Our shop needs a catalogue", "a catalogue", "A catalogue and a login"],
  ["Build an app for drivers", "an app for drivers", "An app for drivers with notifications"],
  ["Redesign the homepage", "Redesign the homepage", "Redesign the homepage and the contact form"],
  ["We want a video for our anniversary", "a video", "A video with subtitles"],
  ["Need an explainer video", "explainer video", "An explainer video with a voiceover"],
  ["Make a poster for the festival", "a poster", "A poster and a banner"],
  ["We need help with our Facebook ads", "Facebook ads", "Facebook ads and a blog"],
  ["A dashboard to see our sales", "A dashboard", "A dashboard with reports"],
  ["Translate our manual into Hindi", "Translate our manual into Hindi", "Translate the manual into Hindi with subtitles"],
  ["I run a salon and need a new website", "a new website", "A new website with a gallery"],
  ["We want product descriptions", "product descriptions", "Product descriptions and product photos"],
  ["Please design our wedding invite", "wedding invite", "Wedding invite and a website"],
  ["We need a brochure for the expo", "a brochure", "A brochure and a logo"],
  ["Set up a WordPress site for us", "WordPress site", "WordPress site with Razorpay checkout"],
];

test("I1a: twenty added things all leave Confirmed, and the value falls back to the request", () => {
  assert.equal(SEEDED.length, 20);
  for (const [message, quote, value] of SEEDED) {
    const p = only(message, quote, value);
    assert.equal(p.status, "unclear", `${value} should not be confirmed`);
    assert.match(p.reason ?? "", /^The request does not mention "/, value);
    assert.equal(p.value, quote, `${value} should fall back to the client's words`);
  }
});

/** The own reader builds every value out of the quote, so no sample reading may be refused. */
test("I1a: no sample reading is refused", () => {
  for (const s of SAMPLES)
    for (const p of createDraft(s.text, s.extraction).points)
      assert.ok(!p.reason?.startsWith("The request does not mention"), `${s.id}: ${p.value}`);
});

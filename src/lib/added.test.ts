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
  assert.equal(addedThing("A one page site and a booking system", "Can you sort out a one page site for my yoga studio"), "booking");
  assert.equal(addedThing("The about page and a blog", "Please write the about page for us"), "blog");
  assert.equal(addedThing("A new website with a gallery", "Our gym wants a new website"), "gallery");
  assert.equal(addedThing("A delivery app with payments", "We need a mobile app for deliveries"), "payment");
});

test("I1a: a value that names only the client's own things passes", () => {
  assert.equal(addedThing("A one page site", "Can you sort out a one page site for my yoga studio"), undefined);
  assert.equal(addedThing("A website and a gallery", "Our gym wants a website and a gallery"), undefined);
  assert.equal(addedThing("Letterhead and brochure", "Please design our letterhead and a brochure"), undefined);
});

/**
 * A cue can match a longer phrase in one text and a shorter one in the other: "mobile app" in the
 * client's message, "app" in the value. One naming part of the other is the same thing.
 */
test("I1a: a shorter name for the client's own thing is not an added thing", () => {
  assert.equal(addedThing("A delivery app", "We need a mobile app for deliveries"), undefined);
  assert.equal(addedThing("A site for the studio", "Can you sort out a one page site for my yoga studio"), undefined);
});

/** Money and dates are held exact by sameFigures, so their cues are not read here. */
test("I1a: a budget or a deadline is never called an added thing", () => {
  assert.equal(addedThing("12,000 by October", "Our budget is 12,000 and we want it live in October"), undefined);
  assert.equal(addedThing("3 pages", "We need 3 pages"), undefined);
  assert.equal(addedThing("200 on signing", "We will pay 200 on signing"), undefined);
});

/** Correcting the client's spelling is not inventing a thing. The Evidence Lock's typo rule decides. */
test("I1a: a corrected spelling is not an added thing", () => {
  assert.equal(addedThing("A website with 3 pages", "we need a wesbite with 3 pages"), undefined);
  assert.equal(addedThing("A contact form", "please add a contct form"), undefined);
  assert.equal(addedThing("A gallery", "we want a gallary"), undefined);
});

/**
 * A known limit, kept visible. The cues group a slot's words together but cannot say which of them
 * mean the same thing, so renaming the client's own "photos" as "images" is refused. The cost is one
 * point the freelancer glances at, against a false Confirmed, which is the harm the README promises
 * to prevent. The own reader never trips it, because it builds every value out of the client's quote.
 */
test("I1a: known limit, a synonym inside one slot is refused", () => {
  assert.equal(addedThing("Product images", "I need photos of our products"), "image");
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
  ["Can you sort out a one page site for my yoga studio", "a one page site", "A one page site and a booking system"],
  ["I need a logo for a new tea brand", "a logo for a new tea brand", "A logo and business cards"],
  ["We want a short reel for Diwali", "a short reel", "A short reel with captions"],
  ["Please write the about page for us", "the about page", "The about page and a blog"],
  ["Our dental clinic needs a website", "a website", "A website with online payments"],
  ["I run a tuition centre and want an app", "want an app", "An app with a login"],
  ["Need product photos for our spice range", "product photos", "Product photos and a video"],
  ["Looking for someone to redesign our brochure", "redesign our brochure", "Redesign the brochure and the packaging"],
  ["We need a landing page for the new course", "a landing page", "A landing page with a contact form"],
  ["Can you edit our wedding clips", "edit our wedding clips", "Edit the wedding clips and add music"],
  ["My bakery needs a menu designed", "a menu designed", "A menu and an online orders form"],
  ["We want to hire someone for our Instagram", "someone for our Instagram", "Instagram work and a blog"],
  ["Please build a portal for our staff", "a portal for our staff", "A staff portal with notifications"],
  ["I need someone to write our company profile", "write our company profile", "A company profile and a blog"],
  ["We need a mobile app for deliveries", "a mobile app for deliveries", "A delivery app with payments"],
  ["Our gym wants a new website", "a new website", "A new website with a gallery"],
  ["Can you make a poster for the school fete", "a poster for the school fete", "A poster and a banner"],
  ["We need subtitles on our training videos", "subtitles on our training videos", "Subtitles and a voiceover"],
  ["I want a shop online for our sarees", "a shop online", "An online shop with a login"],
  ["Please design our letterhead", "design our letterhead", "A letterhead and a brochure"],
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

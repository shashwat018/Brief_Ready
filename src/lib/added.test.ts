import assert from "node:assert/strict";
import { test } from "vitest";
import { addedThing } from "./evidence.ts";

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

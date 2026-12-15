import assert from "node:assert/strict";
import { test } from "vitest";
import { addsThing } from "./evidence.ts";
import { createDraft } from "./review.ts";
import { SAMPLES } from "./samples.ts";

/** One reading of one request, as the large model reader would hand it over. */
const read = (text: string, quote: string, value: string) =>
  createDraft(text, { engine: "model", projectType: "website", points: [{ slot: "deliverable", label: "Deliverable", value, status: "confirmed", quotes: [quote] }] });

const only = (text: string, quote: string, value: string) => read(text, quote, value).points[0];

/**
 * I1a. Twenty readings, each adding exactly one thing the client never asked for. Every one of them
 * must leave Confirmed, and the card must fall back to the client's own words.
 */
const SEEDED: [message: string, quote: string, value: string, invented: string][] = [
  ["We need a website with a menu page", "a menu page", "A menu page and a blog", "blog"],
  ["Please build our bakery website", "bakery website", "Bakery website with online payments", "payments"],
  ["A site for the clinic", "A site for the clinic", "A site for the clinic with a booking calendar", "booking"],
  ["I want a logo for my cafe", "a logo", "A logo and a brochure", "brochure"],
  ["We need product photos for the store", "product photos", "Product photos and a video", "video"],
  ["Write five articles about travel", "five articles", "Five articles and Instagram posts", "instagram"],
  ["Our shop needs a catalogue", "a catalogue", "A catalogue and a login", "login"],
  ["Build an app for drivers", "an app for drivers", "An app for drivers with tracking", "tracking"],
  ["Redesign the homepage", "Redesign the homepage", "Redesign the homepage and the contact form", "form"],
  ["We want a video for our anniversary", "a video", "A video with subtitles", "subtitles"],
  ["Need an explainer video", "explainer video", "An explainer video with a voiceover", "voiceover"],
  ["Make a poster for the festival", "a poster", "A poster and a banner", "banner"],
  ["We need help with our Facebook ads", "Facebook ads", "Facebook ads and a newsletter", "newsletter"],
  ["A dashboard to see our sales", "A dashboard", "A dashboard with reports", "reports"],
  ["Translate our manual into Hindi", "Translate our manual into Hindi", "Translate the manual into Hindi and record audio", "audio"],
  ["I run a salon and need a new website", "a new website", "A new website with a gallery", "gallery"],
  ["We want 10 product descriptions", "10 product descriptions", "10 product descriptions and product photos", "photos"],
  ["Please design our wedding invite", "wedding invite", "Wedding invite and a website", "website"],
  ["We need a brochure for the expo", "a brochure", "A brochure and a presentation", "presentation"],
  ["Set up a WordPress site for us", "WordPress site", "WordPress site with Razorpay checkout", "razorpay"],
];

test("I1a: twenty invented deliverables are all demoted, and the value falls back to the request", () => {
  assert.equal(SEEDED.length, 20);
  for (const [message, quote, value, invented] of SEEDED) {
    const p = only(message, quote, value);
    assert.equal(p.status, "unclear", `${value} should not be confirmed`);
    assert.equal(p.reason, `The request does not mention "${invented}".`, value);
    assert.equal(p.value, quote, `${value} should fall back to the client's words`);
  }
});

/** The check is family level, so a reading that renames the client's own thing is left alone. */
test("I1a: an honest paraphrase of the client's own words stays confirmed", () => {
  const fine: [string, string, string][] = [
    ["We need a website with articles about baking", "a website", "A website and a blog"],
    ["Build a webapp with a dashboard", "a dashboard", "A dashboard panel"],
    ["I need photos of my products", "photos of my products", "Product pictures"],
    ["Need reminders for patients", "reminders for patients", "Notifications for patients"],
    ["Our restaurant needs a menu card redesign", "menu card redesign", "Menu card and signboard redesign"],
  ];
  for (const [message, quote, value] of fine) {
    const p = only(message, quote, value);
    assert.equal(p.status, "confirmed", `${value} should stand`);
    assert.equal(p.value, value, value);
  }
});

/**
 * A known limit, kept visible. "store" and "shop" sit in the business family, not the site family,
 * so renaming the client's own online store an "ecommerce storefront" is demoted. The cost is a
 * point the freelancer glances at. Widening the site family needs npm run train, so it is not done here.
 */
test("I1a: known limit, a renamed online store is demoted", () => {
  assert.equal(addsThing("An ecommerce storefront", "We want an online store"), "ecommerce");
});

test("I1a: ordinary English inside a deliverable family never demotes on its own", () => {
  for (const w of ["about", "home", "services", "list", "contact", "data", "content", "card"])
    assert.equal(addsThing(`A page ${w} us`, "We need a page"), undefined, w);
});

/** The own reader builds every value out of the quote, so the guard must stay silent on all of them. */
test("I1a: no sample reading is demoted by the key noun check", () => {
  for (const s of SAMPLES)
    for (const p of createDraft(s.text, s.extraction).points)
      assert.ok(!p.reason?.startsWith("The request does not mention"), `${s.id}: ${p.value}`);
});

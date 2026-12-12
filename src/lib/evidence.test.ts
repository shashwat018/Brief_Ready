import assert from "node:assert/strict";
import { test } from "vitest";
import { closeMatch, leftOutNot, saysMore } from "./evidence.ts";
import { createDraft, evidenceAt, locate, mask } from "./review.ts";

const TEXT = `Hi, I run a small bakry in Pune and we need a websit with 5 pages, a gallary and a contact form.
The budget is 25000 and we do not want a blog. Please finish it before 10 March.
We will send three photos every week. Delivery is not included. Customers should recieve an email after each order.
We have 2 shops and 15 staff members. The old site cost $400 last year. Online payment is needed but no subscription.
Hamein Hindi aur English dono chahiye, lekin chat support nahi chahiye. Show 25-30 products on the home page.`;

const point = (quote: string, value = quote, text = TEXT) =>
  createDraft(text, { engine: "model", projectType: "website", points: [{ slot: "pages", label: "x", value, status: "confirmed", quotes: [quote] }] });

// The promise in our proposal: 20 tampered quotes, all rejected.
const TAMPERED = [
  "we need a website with 6 pages",
  "we need a website with 50 pages",
  "The budget is 35000",
  "The budget is 2500",
  "The budget is ₹25000",
  "we do want a blog",
  "we now want a blog",
  "finish it before 10 April",
  "finish it before 11 March",
  "finish it after 10 March",
  "send three photos every month",
  "send seven photos every week",
  "Delivery is now included",
  "Delivery is also included",
  "We have 2 shop and 15 staff members",
  "We have 2 shops and 25 staff members",
  "The old site cost ₹400 last year",
  "Online payment is needed and a subscription",
  "lekin chat support bhi chahiye",
  "Show 25-50 products on the home page",
];

test("20 of 20 tampered quotes are rejected", () => {
  assert.equal(TAMPERED.length, 20);
  for (const q of TAMPERED) {
    assert.equal(closeMatch(q, TEXT), null, q);
    assert.deepEqual([point(q).points.length, point(q).dropped], [0, 1], q);
  }
});

test("a corrected typo is found, and the client's own spelling is shown", () => {
  for (const [q, own] of [
    ["I run a small bakery in Pune", "I run a small bakry in Pune"],
    ["we need a website with 5 pages", "we need a websit with 5 pages"],
    ["5 pages, a gallery and a contact form", "5 pages, a gallary and a contact form"],
    ["Customers should receive an email", "Customers should recieve an email"],
    ["Hamein Hindi aur English dono chaiye", "Hamein Hindi aur English dono chahiye"],
  ]) {
    const [p] = point(q).points;
    assert.deepEqual([p.quotes, p.status], [[own], "confirmed"], q);
    assert.equal(TEXT.slice(p.spans[0].start, p.spans[0].end), own);
  }
});

test("words that only look alike are not typos", () => {
  for (const [q, t] of [
    ["please design two logo ideas", "please design two logos ideas"],
    ["this should enable the login", "this should unable the login"],
    ["we need it by June please", "we need it by July please"],
    ["we need posts weekly from you", "we need posts yearly from you"],
    ["site needs a shop", "We like your site. Needs a shop"],
    ["need websites", "need websitess"],
  ]) assert.equal(closeMatch(q, t), null, q);
});

test("a typo cannot hide a vague word", () => {
  assert.equal(point("need a modern website design", undefined, "We need a modren website design").points[0].status, "unclear");
});

test("a quote cut out beside a “not” is never confirmed", () => {
  assert.equal(leftOutNot(TEXT, { start: TEXT.indexOf("want a blog"), end: TEXT.indexOf("want a blog") + 11 }), "not");
  for (const q of ["want a blog", "included", "subscription", "chat support"]) {
    const [p] = point(q).points;
    assert.equal(p.status, "unclear", q);
    assert.match(p.reason!, /not|no|nahi/);
  }
  // A "no" in another sentence or clause changes nothing.
  for (const t of ["No, we need 5 pages.", "Why not? We need 5 pages.", "We have no logo. We need 5 pages."]) assert.equal(point("we need 5 pages", undefined, t).points[0].status, "confirmed", t);
  assert.equal(point("we do not want a blog", "No blog").points[0].status, "confirmed");
});

test("a value that says more than its quote is replaced by the client's words", () => {
  for (const [q, value] of [
    ["The budget is 25000", "25000 rupees"],
    ["The budget is 25000", "$25000"],
    ["finish it before 10 March", "Before 10 April"],
    ["we do not want a blog", "A blog"],
    ["we need a websit with 5 pages", "15 pages"],
  ]) assert.equal(point(q, value).points[0].value, q, value);
  assert.ok(!saysMore("10 March", "before 10th march"));
  assert.ok(!saysMore("Market stall, monthly", "a monthly market stall"));
  assert.ok(!saysMore("₹25,000", "Rs. 25,000"));
});

// The edge cases the Round 2 build plan lists for the rules engine, section 9.

test("every way a client writes money is found as a quote", () => {
  for (const [text, quote] of [
    ["Budget is \u20B925,000 for this", "\u20B925,000"],
    ["Budget is Rs 25000 for this", "Rs 25000"],
    ["Budget is Rs. 25,000 for this", "Rs. 25,000"],
    ["Budget is INR 25000 for this", "INR 25000"],
    ["Budget is 25000 rupees for this", "25000 rupees"],
    ["Budget is 25k for this", "25k"],
    ["Budget is 25K for this", "25K"],
    ["Budget is 1.5 lakh for this", "1.5 lakh"],
    ["Budget is 1.5L for this", "1.5L"],
  ]) assert.ok(locate(quote, text), quote);
  // A figure never matches inside a longer one.
  assert.equal(locate("25", "Budget is 250"), null);
  assert.equal(locate("35", "Budget is 25,000"), null);
});

test("the six verifier cases", () => {
  const t = "We need a modern website with a gallery, budget 25k, by 5 March";
  assert.ok(locate("a gallery", t), "exact");
  assert.ok(locate("A GALLERY", t), "different case");
  assert.ok(locate("a    gallery", t), "extra spaces");
  assert.ok(evidenceAt("a \u201Cmodern\u201D website", "We need a \"modern\" website here"), "curly quotes");
  assert.equal(evidenceAt("a booking form", t), null, "quote not present");
  assert.equal(evidenceAt("budget 35k", t), null, "changed number");
});

test("curly marks, repeated spaces and a line break do not hide a quote", () => {
  assert.ok(evidenceAt("the client's logo", "We will send the client\u2019s logo"));
  assert.ok(evidenceAt("the client\u2019s logo", "We will send the client's logo"));
  assert.ok(evidenceAt("a contact page", "we need a    contact     page"));
  assert.ok(evidenceAt("menu and a gallery", "we need a\nmenu and a\ngallery here"));
});

test("an emoji does not move a quote", () => {
  for (const [text, quote] of [
    ["\u{1F389} we need a contact page", "we need a contact page"],
    ["we need a \u{1F680} contact page today", "contact page"],
  ]) {
    const at = evidenceAt(quote, text);
    assert.ok(at, quote);
    assert.equal(text.slice(at.start, at.end), quote);
  }
});

test("Devanagari passes through untouched and never breaks the verifier", () => {
  const text = "\u0939\u092E\u0947\u0902 \u090F\u0915 \u0935\u0947\u092C\u0938\u093E\u0907\u091F \u091A\u093E\u0939\u093F\u090F, budget 25k";
  assert.equal(mask(text), text);
  assert.ok(evidenceAt("\u090F\u0915 \u0935\u0947\u092C\u0938\u093E\u0907\u091F \u091A\u093E\u0939\u093F\u090F", text));
  assert.ok(locate("budget 25k", text));
});

test("a quote that appears twice lights up the first place", () => {
  const text = "we need a contact page and later another contact page";
  assert.equal(evidenceAt("contact page", text)?.start, text.indexOf("contact page"));
});

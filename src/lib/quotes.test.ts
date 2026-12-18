import assert from "node:assert/strict";
import { test } from "vitest";
import { shortMatch } from "./evidence.ts";
import { createDraft, everyAt, nearest } from "./review.ts";
import type { ExtractedPoint } from "./types.ts";

/**
 * I1c, first half. A typo was forgiven only from three words up, so a two word quote was dropped
 * rather than matched. One of the two words must match exactly: it anchors the pair, and only its
 * neighbour may differ.
 */
const at = (text: string, quote: string) => {
  const s = shortMatch(quote, text);
  return s && text.slice(s.start, s.end);
};

test("I1c: a two word quote with one corrected word is found", () => {
  const pairs: [quote: string, text: string, found: string][] = [
    ["servces page", "we want a services page", "services page"],
    ["portflio site", "build a portfolio site", "portfolio site"],
    ["newsltter signup", "add a newsletter signup", "newsletter signup"],
    ["checkut page", "fix the checkout page", "checkout page"],
    ["testimonals section", "a testimonials section please", "testimonials section"],
    ["subscripton plan", "set up a subscription plan", "subscription plan"],
    ["inventry list", "we need an inventory list", "inventory list"],
    ["deliviery charges", "add delivery charges", "delivery charges"],
  ];
  for (const [quote, text, found] of pairs) assert.equal(at(text, quote), found, quote);
});

test("I1c: numbers, dates and negations stay exact", () => {
  for (const [quote, text] of [
    ["two pages", "we need three pages"],
    ["seven videos", "we need eight videos"],
    ["no captions", "we do not want captions"],
    ["40k budget", "our 45k budget is set"],
    ["June launch", "a July launch please"],
  ] as [string, string][]) assert.equal(at(text, quote), null, quote);
});

test("I1c: both words must sit in one sentence, as the client wrote them", () => {
  assert.equal(at("we want a services page. Pages matter", "servces pages"), null);
});

test("I1c: only one word may differ, and a quote of another length is left to closeMatch", () => {
  assert.equal(at("we want a servces pag", "services page"), null);
  assert.equal(at("we want a services page", "services"), null);
  assert.equal(at("we want a services page here", "a servces page"), null);
});

/**
 * I1c, second half. A quote the client wrote twice always lit up the first place, even when the
 * point meant the second.
 */
const point = (slot: string, label: string, quotes: string[]): ExtractedPoint =>
  ({ slot, label, value: label, status: "confirmed", quotes });
const draft = (text: string, points: ExtractedPoint[]) =>
  createDraft(text, { engine: "model", projectType: "website", points });

test("I1c: every place the client wrote the same words is found", () => {
  const text = "A booking form on the home page, and a booking form on the classes page.";
  assert.deepEqual(everyAt("a booking form", text).map((s) => s.start), [0, 37]);
  assert.deepEqual(everyAt("a sitemap", text), []);
});

test("I1c: of several places, the one after the quote before it", () => {
  const places = [{ start: 0, end: 12 }, { start: 45, end: 57 }, { start: 90, end: 102 }];
  assert.equal(nearest(places, 0).start, 0);
  assert.equal(nearest(places, 13).start, 45);
  assert.equal(nearest(places, 58).start, 90);
  // Nothing after it, so the nearest rather than nothing: a reading out of order still lands.
  assert.equal(nearest(places, 300).start, 90);
});

test("I1c: two quotes inside one point take the first place and then the second", () => {
  const text = "A booking form on the home page, and a booking form on the classes page.";
  const d = draft(text, [point("features", "Both forms", ["a booking form", "a booking form"])]);
  assert.deepEqual(d.points[0].spans.map((s) => s.start), [0, 37]);
});

test("I1c: a reading given out of order keeps every span", () => {
  const text = "A services page and a booking form.";
  const d = draft(text, [point("features", "Form", ["a booking form"]), point("pages", "Services", ["A services page"])]);
  assert.deepEqual(d.points.map((p) => p.spans.length), [1, 1]);
  assert.equal(d.dropped, 0);
});

/**
 * A known limit, kept visible. The choice is deliberately not carried from one point to the next.
 * Carried across points it moved spans onto the email signature, where a company name appears a
 * second time, and off a start date onto a reply deadline. So two separate points quoting the same
 * words still share the first place. Telling a real second mention from a signature needs the
 * reader's own segment position carried into createDraft, which it holds and does not pass on.
 */
test("I1c: known limit, two points quoting the same words share the first place", () => {
  const text = "Three videos for the launch, and three videos for the follow up.";
  const d = draft(text, [point("pages", "Launch videos", ["three videos"]), point("features", "Follow up videos", ["three videos"])]);
  assert.deepEqual(d.points.map((p) => p.spans[0].start), [0, 0]);
});

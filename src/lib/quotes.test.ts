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
    ["gallary page", "We want a gallery page", "gallery page"],
    ["contct form", "Please add a contact form", "contact form"],
    ["bokking system", "a booking system for the clinic", "booking system"],
    ["paymnt gateway", "set up a payment gateway", "payment gateway"],
    ["produt photos", "we need product photos", "product photos"],
    ["wedding invte", "design our wedding invite", "wedding invite"],
    ["online strore", "build an online store", "online store"],
    ["logo desgin", "the logo design is urgent", "logo design"],
  ];
  for (const [quote, text, found] of pairs) assert.equal(at(text, quote), found, quote);
});

test("I1c: numbers, dates and negations stay exact", () => {
  for (const [quote, text] of [
    ["no blog", "we do not need a blog"],
    ["four pages", "we need five pages"],
    ["five pages", "we need four pages"],
    ["30k budget", "our 25k budget is fixed"],
    ["March launch", "a May launch please"],
  ] as [string, string][]) assert.equal(at(text, quote), null, quote);
});

test("I1c: both words must sit in one sentence, as the client wrote them", () => {
  assert.equal(at("We want a gallery page. Pages matter", "gallary pages"), null);
});

test("I1c: only one word may differ, and a quote of another length is left to closeMatch", () => {
  assert.equal(at("we want a galery pag", "gallery page"), null);
  assert.equal(at("We want a gallery page", "gallery"), null);
  assert.equal(at("We want a gallery page here", "a gallary page"), null);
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
  const text = "A contact form on the about page, and a contact form on the services page.";
  assert.deepEqual(everyAt("a contact form", text).map((s) => s.start), [0, 38]);
  assert.deepEqual(everyAt("a sitemap", text), []);
});

test("I1c: of several places, the one after the quote before it", () => {
  const places = [{ start: 0, end: 10 }, { start: 40, end: 50 }, { start: 80, end: 90 }];
  assert.equal(nearest(places, 0).start, 0);
  assert.equal(nearest(places, 11).start, 40);
  assert.equal(nearest(places, 51).start, 80);
  // Nothing after it, so the nearest rather than nothing: a reading out of order still lands.
  assert.equal(nearest(places, 200).start, 80);
});

test("I1c: two quotes inside one point take the first place and then the second", () => {
  const text = "A contact form on the about page, and a contact form on the services page.";
  const d = draft(text, [point("features", "Both forms", ["a contact form", "a contact form"])]);
  assert.deepEqual(d.points[0].spans.map((s) => s.start), [0, 38]);
});

test("I1c: a reading given out of order keeps every span", () => {
  const text = "A gallery page and a contact form.";
  const d = draft(text, [point("features", "Form", ["a contact form"]), point("pages", "Gallery", ["A gallery page"])]);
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
  const text = "Five pages for the shop, and five pages for the blog.";
  const d = draft(text, [point("pages", "Shop pages", ["five pages"]), point("features", "Blog pages", ["five pages"])]);
  assert.deepEqual(d.points.map((p) => p.spans[0].start), [0, 0]);
});

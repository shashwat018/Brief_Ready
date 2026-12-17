import assert from "node:assert/strict";
import { test } from "vitest";
import { shortMatch } from "./evidence.ts";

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

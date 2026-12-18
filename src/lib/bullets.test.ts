import assert from "node:assert/strict";
import { test } from "vitest";
import { analyse } from "./analyse.ts";

// From a real message pasted into the live site during user testing. The client typed a bullet with no space
// after it, the way a phone keyboard leaves one, and it was carried into the brief and from there into the
// letter: "You need •For that you will need an aesthetic website."
const LISTED = `Example coffee cafe website!
\u2022For that I will need an aesthetic website
Targeting the youth!
Must be dynamic... So to each person their own preference will be viewed first!`;

test("a bullet the client typed does not reach the brief", async () => {
  const d = await analyse(LISTED);
  const carried = d.points.filter((p) => (p.value ?? "").includes("\u2022") || p.quotes.some((q) => q.includes("\u2022")));
  assert.deepEqual(carried.map((p) => `${p.label}: ${p.value}`), []);
  // The words themselves are still found, only the bullet is gone.
  assert.ok(d.points.some((p) => p.quotes.some((q) => q.startsWith("For that I will need"))), "the line is still quoted");
});

// A run of bullets is not punctuation: it is where masking hid an email, a phone number or a link, one
// character for one, so the brief can still quote the words around it and the spans stay valid.
test("a masked run is still quotable, which is why one bullet differs from several", async () => {
  const d = await analyse("I need a website for my bakery. Call me on 98470 12345 or write to me at hi@bakery.example.");
  const masked = d.points.flatMap((p) => p.quotes).join(" ");
  assert.ok(!masked.includes("98470"), "the number is hidden");
  assert.ok(!masked.includes("hi@bakery.example"), "the address is hidden");
  assert.ok(d.points.length > 0, "the message still produces a brief");
});

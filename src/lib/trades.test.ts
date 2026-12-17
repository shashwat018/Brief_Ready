import assert from "node:assert/strict";
import { test } from "vitest";
import { readOwn } from "./own.ts";
import { tradeGaps, tradesIn } from "./trades.ts";

const labels = (text: string, app = false) => tradeGaps(text, app).map((g) => g.label);

test("each kind of business brings its own questions", () => {
  assert.ok(labels("I run a cafe in Pune").includes("Menu on the site"));
  assert.ok(labels("I run a cafe in Pune").includes("Table booking"));
  assert.ok(labels("website for my barber shop").includes("Price list"));
  assert.ok(labels("we have a homestay in Goa").includes("How rooms are booked"));
  assert.ok(labels("dental clinic in Kochi").includes("Booking appointments"));
});

test("what the client already said is not asked again", () => {
  const l = labels("barber shop, people should see our prices and book on WhatsApp, open 10am to 9pm");
  for (const said of ["Price list", "Appointments", "Opening hours"]) assert.ok(!l.includes(said), said);
});

test("words that only look like a business do not count", () => {
  for (const t of ["Of course we need it soon", "logo for our app store listing", "it is a mess right now", "we want to build trust with buyers"]) assert.deepEqual(tradesIn(t), [], t);
  assert.deepEqual(tradesIn("website for my barber shop").map((t) => t.id), ["beauty"]);
});

test("on an app the questions say the app", () => {
  const q = tradeGaps("an app for our gym", true).map((g) => g.question.text).join(" ");
  assert.ok(!/\bthe site\b/.test(q) && /\bthe app\b/.test(q));
});

test("the reader adds them as missing decisions", async () => {
  const gaps = (await readOwn("Hi, I run a small cafe in Pune and need a website. Budget 25k.")).gaps!.map((g) => g.label);
  assert.ok(gaps.includes("Menu on the site") && gaps.includes("Opening hours"));
  // A logo has no menu.
  assert.deepEqual((await readOwn("I need a logo for my cafe")).gaps ?? [], []);
});

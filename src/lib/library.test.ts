import assert from "node:assert/strict";
import { test } from "vitest";
import { TYPES } from "./checklists.ts";
import { LIBRARY, lookUp } from "./library.ts";
import type { ProjectType } from "./types.ts";

const CASES: [ProjectType, string, string[]][] = [
  ["website", "Hi! I run a small bakery in Pune and want a website so people can order cakes online. Budget around 25k, need it before Diwali.", ["food", "do-ordering", "rush"]],
  ["website", "Our old site was built by a developer who left. Please redesign it, we don't know the domain password.", ["web-redesign", "rescue", "web-domain"]],
  ["webapp", "Hamare school ke liye system chahiye, teachers attendance lagaye aur fees track ho. Abhi sab Excel mein hai.", ["school", "app-sheet"]],
  ["mobile", "An app for our drivers to update deliveries, often with no network in villages, on Android.", ["mob-offline", "mob-both"]],
  ["branding", "We need a logo and labels for our pickle jars. The printer needs the files next month.", ["brand-pack", "brand-files"]],
  ["video", "Edit 3 hours of raw wedding footage into reels with a Bollywood song", ["vid-footage", "vid-hook", "vid-music", "events"]],
  ["content", "We want 4 blog articles a month about medical topics, no AI please", ["con-plan", "con-facts", "con-ai"]],
  ["marketing", "Run Facebook ads for our gym, we want more leads, page is with the old agency", ["mkt-ads", "mkt-measure", "wellness"]],
  ["other", "Translate 40 pages of court documents from Hindi to English, certified", ["oth-translate"]],
];

test("the notes that fit a message are found, also in Hinglish", () => {
  for (const [type, text, want] of CASES) {
    const got = lookUp(text, type).map((n) => n.id);
    for (const id of want) assert.ok(got.includes(id), `${type}: wanted ${id}, got ${got}`);
    assert.ok(got.length <= 8);
  }
});

test("a note for another kind of project never comes up, and nonsense finds nothing", () => {
  for (const type of Object.keys(TYPES) as ProjectType[]) {
    const got = lookUp(LIBRARY.map((n) => `${n.title} ${n.words}`).join(" "), type, 99);
    assert.ok(got.length > 8 && got.every((n) => !n.types || n.types.includes(type)), type);
  }
  assert.deepEqual(lookUp("zzz qqq", "website"), []);
  assert.deepEqual(lookUp("", "website"), []);
});

test("every note has its own id and fits in a prompt", () => {
  assert.equal(new Set(LIBRARY.map((n) => n.id)).size, LIBRARY.length);
  for (const n of LIBRARY) assert.ok(n.title && n.text.length > 40 && n.text.length < 700, n.id);
});

import assert from "node:assert/strict";
import { test } from "vitest";
import { analyse } from "./analyse.ts";
import { askOf, CHECKLISTS, SLOTS } from "./checklists.ts";
import { packDraft, unpackDraft } from "./code.ts";
import { agree, answer, reform, startForm, stepsOf, ticksFor, toggle } from "./form.ts";
import { briefText, createDraft, readiness, scopeText, setType } from "./review.ts";
import { replyText } from "./reply.ts";
import { SAMPLES } from "./samples.ts";
import type { Draft, ProjectType } from "./types.ts";

const YOGA = "Hi, I run a yoga studio in Rishikesh. We need a website where people can book a class and see our gallery. I want it to look modern and peaceful. We have our own photos. We need it by 15 February. Budget is around ₹35,000. Maybe a blog later. Perhaps online payments.";
const begin = async (text: string): Promise<Draft> => { const d = await analyse(text); return { ...d, form: startForm(d) }; };
const ask = (d: Draft, part: string | RegExp) => d.form!.list.find((q) => q.slot === part || (part instanceof RegExp && part.test(q.text)))!;
const give = (d: Draft, part: string | RegExp, picked: string[], text = "") => answer(d, d.form!, ask(d, part), picked, text);
const facts = (d: Draft) => d.points.map((p) => `${p.slot}|${p.status}|${p.value}|${p.quotes}`).sort();

test("a tick settles a decision, and taking it back restores what was there", async () => {
  const d = await begin(YOGA);
  const pages = give(d, "pages", ["Home", "Contact"]);
  const point = pages.points.find((p) => p.slot === "pages")!;
  assert.equal(point.value, "Home, Contact");
  assert.equal(point.status, "confirmed");
  assert.deepEqual(point.quotes, []);
  assert.ok(readiness(pages).settled > readiness(d).settled);
  assert.deepEqual(facts(give(pages, "pages", [])), facts(d));
  // The same for something the client wrote
  const budget = give(d, "budget", [], "₹40,000 fixed");
  assert.ok(budget.points.some((p) => p.slot === "budget" && p.status === "confirmed" && p.value === "₹40,000 fixed"));
  assert.deepEqual(facts(give(budget, "budget", [], "")), facts(d));
  assert.equal(give(d, "budget", [], "maybe 40k").points.find((p) => p.slot === "budget")!.status, "unclear");
});

test("ticked answers are never quoted as the client's words", async () => {
  let d = await begin(YOGA);
  d = give(give(d, "pages", ["Home", "Prices"]), "budget", [], "maybe 40k");
  const [step] = stepsOf(d, d.form!);
  d = answer(d, d.form!, step.note, [], "They open a second studio in May");
  for (const text of [briefText(d, ""), scopeText(d, ""), replyText(d, "plain", "", [])]) assert.doesNotMatch(text, /“[^”]*(?:Prices|40k|second studio)/);
  assert.match(briefText(d, ""), /Also mentioned: They open a second studio in May \(Client’s answer, noted by you\)/);
  assert.match(replyText(d, "plain", "", []), /You open a second studio in May./);
  const opened = (await unpackDraft(await packDraft(d, true)))!;
  assert.deepEqual(facts(opened), facts(d));
  assert.equal(opened.form, undefined);
});

test("two wishes are two questions, and an answer never removes a question from the page", async () => {
  let d = await begin(YOGA);
  const list = () => stepsOf(d, d.form!).flatMap((s) => s.items.map((q) => q.id));
  const before = list();
  d = give(d, /payments/, ["No"]);
  d = give(d, /blog/, ["Later"]);
  assert.ok(d.points.some((p) => p.label === "For later" && p.value === "A blog"));
  assert.ok(d.points.some((p) => p.label === "Not wanted" && /payments/i.test(p.value!)));
  for (const q of d.form!.list.filter((q) => q.slot !== "features")) { const t = ticksFor(q); d = answer(d, d.form!, q, t.options.slice(0, 1), t.options.length ? "" : t.date ? "2027-05-15" : "Twelve"); }
  assert.deepEqual(list(), before);
});

test("a question with its own answers takes one of them", () => {
  const own = { id: "x", on: true, text: "Should online ordering be part of this project?", options: ["Yes", "Later", "Not needed"] };
  assert.ok(!ticksFor({ ...own, slot: "features" }).many);
  assert.ok(ticksFor({ ...own, slot: "style" }).many);
});

test("a yes keeps the question it answers", async () => {
  const { text, extraction } = SAMPLES.find((s) => s.id === "cakes")!;
  const read = createDraft(text, extraction);
  const d = give({ ...read, form: startForm(read) }, "budget", ["Yes"]);
  assert.match(briefText(d, ""), /Is ₹30,000 the most you want to spend[?] Yes/);
  assert.match(replyText(d, "plain", "", []), /Is ₹30,000 the most you want to spend\? Yes\./);
  assert.deepEqual(ticksFor({ id: "x", on: true, slot: "style", text: "Can you send one reel that has the energy you want?" }).options, []);
});

test("a date is written out and counts as exact, also in May", async () => {
  const d = give(await begin("We need a website for our shop."), "deadline", [], "2027-05-15");
  const p = d.points.find((p) => p.slot === "deadline")!;
  assert.deepEqual([p.value, p.status], ["15 May 2027", "confirmed"]);
});

test("every standard question can be ticked or written, on pages of five at most", async () => {
  for (const type of Object.keys(CHECKLISTS) as ProjectType[]) {
    let d = setType(await analyse("Hello, we need some help."), type);
    d = { ...d, form: startForm(d) };
    const steps = stepsOf(d, d.form!);
    assert.equal(new Set(steps.flatMap((s) => s.items.map((q) => q.slot))).size, d.questions.filter((q) => q.slot).length, type);
    for (const { items } of steps) { assert.ok(items.length <= 5); for (const q of items) { const t = ticksFor(q); assert.ok(t.options.length || t.write || t.date, q.text); } }
  }
});

test("“none” stands alone, answers survive a new type, and agreeing can be undone", async () => {
  const many = { options: ["Form", "Email", "None"], many: true };
  assert.deepEqual(toggle(many, ["Form", "Email"], "None"), ["None"]);
  assert.deepEqual(toggle(many, ["None"], "Form"), ["Form"]);
  assert.deepEqual(toggle({ options: ["A", "B"] }, ["A"], "B"), ["B"]);
  assert.deepEqual(toggle(many, ["Form"], "Form"), []);
  const d = give(await begin("We need a website for our shop."), "revisions", ["One person approves"]);
  const other = reform(setType(d, "video"));
  assert.deepEqual(other.form!.answers, d.form!.answers);
  assert.ok(other.form!.list.some((q) => q.slot === "footage") && !other.form!.list.some((q) => q.slot === "pages"));
  const p = { ...d.points[0], plain: true, status: "unclear" as const };
  const base = { ...d, points: [p] }, yes = agree(base, d.form!, p, true);
  assert.equal(yes.points[0].status, "confirmed");
  assert.equal(agree(yes, d.form!, yes.points[0], false).points[0].status, "unclear");
});

test("each kind of project has questions that no other kind has", () => {
  const types = Object.keys(CHECKLISTS) as ProjectType[];
  for (const t of types) {
    const only = CHECKLISTS[t].filter((s) => types.every((o) => o === t || !CHECKLISTS[o].includes(s)));
    assert.ok(only.length >= 3, `${t}: ${only}`);
    assert.ok(CHECKLISTS[t].every((s) => SLOTS[s]) && new Set(CHECKLISTS[t]).size === CHECKLISTS[t].length, t);
  }
});

test("a question the client already answered in passing is not asked", async () => {
  const d = await analyse("We need a mobile app for our delivery staff. Drivers must be able to update orders offline. It should run on Android.");
  assert.equal(d.type, "mobile");
  assert.match(d.points.find((p) => p.slot === "offline")!.quotes[0], /offline/);
  assert.ok(!d.questions.some((q) => q.slot === "offline") && d.questions.some((q) => q.slot === "admin"));
});

test("no two fields ask the same question", () => {
  const seen = new Map<string, string>();
  for (const t of Object.keys(CHECKLISTS) as (keyof typeof CHECKLISTS)[]) for (const s of CHECKLISTS[t]) {
    const { text } = askOf(t, s);
    assert.ok(!seen.has(text), `${t} and ${seen.get(text)}: ${text}`);
    seen.set(text, t);
  }
});

test("changing the field changes the wording, but not a question the freelancer wrote", async () => {
  const d = setType(await analyse("We need help with a project for our shop."), "video");
  const mine = { ...d, questions: d.questions.map((q) => (q.slot === "deadline" ? { ...q, text: "When is the wedding?" } : q)) };
  const app = setType(mine, "mobile"), of = (slot: string) => app.questions.find((q) => q.slot === slot)!;
  assert.equal(of("budget").text, askOf("mobile", "budget").text);
  assert.equal(of("deadline").text, "When is the wedding?");
  assert.ok(ticksFor(of("done")).options.includes("The app in the store"));
});

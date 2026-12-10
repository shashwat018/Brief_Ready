import assert from "node:assert/strict";
import { test } from "node:test";
import { analyse, scan } from "./analyse.ts";
import { clientOnly } from "./lexicon.ts";
import { addPoint, applyReply, briefText, confirmPlain, createDraft, editPoint, isSparse, locate, mask, matchReply, missingPoints, outgoing, plainPoints, questionsText, readiness, relabel, removePoint, restorePoint, scopeText, setLenient, setType, suggest, unwatchWord, watchWord } from "./review.ts";
import { SAMPLES } from "./samples.ts";

const bakery = () => analyse(SAMPLES[0].text);
const on = (d: Awaited<ReturnType<typeof bakery>>) => d.questions.filter((q) => q.on);

test("the bakery example matches the proposal: 4 confirmed, 6 unclear, 6 missing", async () => {
  const d = await bakery();
  const count = (s: string) => d.points.filter((p) => p.status === s).length;
  assert.deepEqual([count("confirmed"), count("unclear"), missingPoints(d).length, d.dropped], [4, 6, 6, 0]);
  assert.deepEqual(readiness(d), { settled: 3, total: 14, percent: 21 });
});

test("every sample quote is really in its request, and no confirmed one is vague", () => {
  for (const s of SAMPLES) {
    const d = createDraft(s.text, s.extraction);
    assert.equal(d.dropped, 0, s.id);
    assert.deepEqual(d.points.map((p) => p.status), s.extraction.points.map((p) => p.status), s.id);
  }
});

test("a quote with a changed number, or one that is not there, is refused", () => {
  assert.equal(locate("25", "Budget 250"), null);
  assert.equal(locate("2", "costs 2.5 lakh"), null);
  assert.equal(locate("30k", "Budget 25k"), null);
  assert.ok(locate("we'll  SHARE photos", "We’ll share photos."));
  const d = createDraft("Need a site", { engine: "model", projectType: "website", points: [
    { slot: "pages", label: "Pages", value: "5", status: "confirmed", quotes: ["5 pages"] },
    { slot: "deliverable", label: "Deliverable", value: "Site", status: "confirmed", quotes: ["site"] },
  ] });
  assert.deepEqual([d.points.length, d.dropped], [1, 1]);
});

test("masking hides personal data and keeps every position", () => {
  const t = "Mail a@b.com or +91 98765 43210, see https://x.in/a. Budget 25k";
  const m = mask(t);
  assert.equal(m.length, t.length);
  assert.ok(!/a@b|98765|x\.in/.test(m));
  assert.ok(m.endsWith("Budget 25k"));
});

test("rules only mode never confirms anything", () => {
  const e = scan("Need a clean website by 5 March, 5 pages, budget around ₹30k, we have photos");
  assert.ok(e.points.length >= 5);
  assert.ok(e.points.every((p) => p.status === "unclear"));
  assert.equal(createDraft("Need a clean website by 5 March, 5 pages, budget around ₹30k, we have photos", e).dropped, 0);
});

test("at most seven questions, and a one line request asks about its vague word", async () => {
  const d = await analyse(SAMPLES[1].text);
  assert.ok(isSparse(d));
  assert.equal(on(d).length, 7);
  assert.ok(on(d).some((q) => q.slot === "style"));
});

test("a numbered reply settles seven decisions and keeps the evidence", async () => {
  const d = await bakery();
  const sent = on(d);
  const reply = sent.map((q, i) => `${i + 1}. ${q.options ? "a" : q.yesNo ? "yes" : "15 October, rupees, fixed"}`).join("\n");
  const { matches, unmatched } = matchReply(reply, sent);
  assert.equal(unmatched.length, 0);
  const after = applyReply(d, matches);
  assert.deepEqual(readiness(after), { settled: 10, total: 14, percent: 71 });
  assert.ok(after.points.filter((p) => p.source === "reply").every((p) => p.answer));
  assert.equal(after.points.find((p) => p.value === "25k")?.status, "confirmed");
});

test("replies are never matched by guesswork", async () => {
  const sent = on(await bakery());
  const r = (s: string) => matchReply(s, sent);
  assert.deepEqual(r("5-6 pages is fine").matches, []);
  assert.deepEqual(r("3.5 lakh").matches, []);
  assert.deepEqual(r("sounds good!").unmatched, ["sounds good!"]);
  assert.deepEqual(r("1. a 2) b 3. INR").matches.map((m) => [m.n, m.answer]), [[1, "a"], [2, "b"], [3, "INR"]]);
  assert.equal(r("12. yes").matches.length, 0);
  const deadline = sent.findIndex((q) => q.slot === "deadline") + 1;
  assert.equal(r(`${deadline}. yes`).matches[0].firm, false);
  assert.equal(r(`${deadline}. maybe March`).matches[0].firm, false);
  const domain = sent.findIndex((q) => q.slot === "domain") + 1;
  assert.equal(r(`${domain}. yes`).matches[0].firm, true);
});

test("what the freelancer writes never counts as the client's", async () => {
  let d = await bakery();
  d = addPoint(d, "domain", "Domain and hosting", "I set it up");
  assert.equal(readiness(d).settled, 3);
  assert.match(briefText(d, ""), /I set it up \(Added by you\)/);
  const pages = d.points.find((p) => p.slot === "pages")!;
  d = editPoint(d, pages, "Five pages");
  assert.equal(readiness(d).settled, 2);
  d = restorePoint(d, d.points.find((p) => p.id === pages.id)!);
  assert.equal(readiness(d).settled, 3);
});

test("relabel, skip and change of type keep the question list in step", async () => {
  let d = await bakery();
  d = relabel(d, d.points.find((p) => p.slot === "features")!, "confirmed");
  assert.ok(!d.questions.some((q) => q.slot === "features"));
  d = removePoint(d, missingPoints(d).find((p) => p.slot === "domain")!);
  assert.equal(readiness(d).total, 13);
  d = setType(d, "mobile");
  assert.ok(d.questions.some((q) => q.slot === "platforms") && on(d).length <= 7);
});

test("lines the freelancer wrote are never evidence, and nothing moves", () => {
  const t = "Client: need a site\nMe: 5 pages for ₹20k?\nand a blog\nClient: yes, by 5 March";
  assert.equal(clientOnly(t).length, t.length);
  assert.equal(locate("5 pages", clientOnly(t)), null);
  assert.equal(locate("a blog", clientOnly(t)), null);
  assert.deepEqual(createDraft(t, scan(t)).points.flatMap((p) => p.quotes), ["site", "by 5 March"]);
  assert.equal(clientOnly("no tags: here"), "no tags: here");
});

test("plain facts wait for one click, and doubtful ones are left out of it", () => {
  const facts = (t: string) => plainPoints(createDraft(t, scan(t))).flatMap((p) => p.quotes);
  assert.deepEqual(facts("Need a clean website by 5 March. 5 pages. Budget is ₹45,000 fixed."), ["5 pages", "₹45,000", "website", "by 5 March"]);
  assert.deepEqual(facts("Can you make a site with 5 pages? We don't have ₹45,000. Maybe a blog."), []);
  const t = "Need a website by 5 March";
  const d = confirmPlain(createDraft(t, scan(t)));
  assert.equal(d.points.filter((p) => p.status === "confirmed").length, 2);
  assert.equal(on(d).length, 7);
});

test("lenient accepts an approximate figure, says so, and can be undone", async () => {
  const d = await bakery();
  const easy = setLenient(d, true);
  assert.equal(readiness(easy).settled, 4);
  assert.match(briefText(easy, ""), /around 25k \(From request, approximate\)/);
  assert.equal(readiness(setLenient(easy, false)).settled, 3);
  const t = "Need a site, budget around ₹30,000 and maybe a blog";
  assert.deepEqual(setLenient(createDraft(t, scan(t)), true).points.filter((p) => p.status === "confirmed").map((p) => p.value), ["around ₹30,000"]);
  const n = on(d).findIndex((q) => q.slot === "budget") + 1;
  assert.deepEqual([false, true].map((lenient) => matchReply(`${n}. around 30k`, on(d), { lenient }).matches[0].firm), [false, true]);
  assert.equal(matchReply(`${n}. maybe around 30k`, on(d), { lenient: true }).matches[0].firm, false);
});

test("an assumption is confirmed only when the client accepts it", async () => {
  const sent = outgoing({ ...(await bakery()), assuming: true });
  const assumed = sent.filter((q) => q.assume);
  assert.ok(assumed.length && assumed.length < sent.length);
  assert.ok(!assumed.some((q) => ["budget", "deadline"].includes(q.slot!)));
  assert.ok(!assumed.some((q) => ["style", "features"].includes(q.slot!)), "never assume over something the client raised");
  const all = matchReply("Looks good!", sent).matches;
  assert.deepEqual(all.map((m) => m.value), assumed.map((q) => q.assume));
  assert.ok(all.every((m) => m.firm));
  assert.equal(matchReply("Looks good except the text", sent).matches.length, 0);
  const n = sent.indexOf(assumed[0]) + 1;
  const mixed = matchReply(`Looks good\n${n}. no`, sent).matches;
  assert.deepEqual([mixed.length, mixed.find((m) => m.n === n)!.firm], [assumed.length, false]);
});

test("a package is chosen only when one is named plainly", async () => {
  const packages = [{ name: "Starter", summary: "3 pages", price: "₹12,000" }, { name: "Standard", summary: "5 pages", price: "₹25,000" }];
  const d = await bakery();
  const r = (s: string, p = packages) => matchReply(s, on(d), { packages: p });
  const reply = r("Option B looks great! We bought our domain on GoDaddy, and we want to launch in 3 weeks.");
  assert.deepEqual([reply.picked?.code, reply.picked?.text], ["B", "Option B looks great!"]);
  assert.deepEqual(suggest(reply.unmatched, on(d), []).map((s) => s.text).sort(), ["We bought our domain on GoDaddy", "we want to launch in 3 weeks"]);
  for (const s of ["Option B is too expensive", "package A or package B?", "a site is fine", "Option Z", "maybe option B"]) assert.equal(r(s).picked, null, s);
  assert.equal(r("Option B", []).picked, null);
  const after = applyReply(d, [], reply.picked);
  assert.ok(after.points.some((p) => p.slot === "budget" && p.value === "₹25,000 for package B" && p.status === "confirmed"));
  assert.match(questionsText(on(d), "whatsapp", packages), /Package B: Standard, ₹25,000. 5 pages/);
});

test("the freelancer's own watch list adds and removes a flag", async () => {
  const d = await bakery();
  const w = watchWord(d, "gallery");
  assert.equal(w.points.length, d.points.length + 1);
  assert.equal(watchWord(d, "sleek"), d);
  assert.equal(unwatchWord(w, "gallery").points.length, d.points.length);
  assert.match(scopeText(d, "50% in advance"), /Proposed by me\n- 50% in advance/);
});

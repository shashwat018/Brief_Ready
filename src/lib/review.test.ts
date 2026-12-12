import assert from "node:assert/strict";
import { test } from "vitest";
import { clientOnly, softWord } from "./lexicon.ts";
import { addPoint, applyReply, briefText, createDraft, editPoint, isSparse, locate, mask, matchReply, missingPoints, outgoing, questionsText, readiness, relabel, removePoint, restorePoint, scopeText, setLenient, setType, suggest, unwatchWord, watchWord, ignorePart, includePart, planText, sameFigures, unused } from "./review.ts";
import { SAMPLES } from "./samples.ts";

const sample = async (i: number) => createDraft(SAMPLES[i].text, SAMPLES[i].extraction);
const bakery = () => sample(0);
const on = (d: Awaited<ReturnType<typeof bakery>>) => d.questions.filter((q) => q.on);

test("the bakery example: 4 confirmed, 6 unclear, 9 missing", async () => {
  const d = await bakery();
  const count = (s: string) => d.points.filter((p) => p.status === s).length;
  assert.deepEqual([count("confirmed"), count("unclear"), missingPoints(d).length, d.dropped], [4, 6, 9, 0]);
  assert.deepEqual(readiness(d), { settled: 3, total: 17, percent: 18 });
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

test("a very long quote is found or refused, and never crashes", () => {
  const long = "site,".repeat(2500);
  assert.deepEqual(locate(long, `A ${long}`), { start: 2, end: 2 + long.length });
  assert.equal(locate(long, `web${long}`), null);
  assert.equal(locate(long, `${long}5`), null);
  assert.equal(locate(long, "site"), null);
});

test("masking hides personal data and keeps every position", () => {
  const t = "Mail a@b.com or +91 98765 43210, see https://x.in/a. Budget 25k";
  const m = mask(t);
  assert.equal(m.length, t.length);
  assert.ok(!/a@b|98765|x\.in/.test(m));
  assert.ok(m.endsWith("Budget 25k"));
});

test("masking hides a link written without http or www", () => {
  const t = "Our old site is mybakery.com/menu and we also sell on Zomato.in, budget 25k by 5 March";
  const m = mask(t);
  assert.equal(m.length, t.length);
  assert.ok(!/mybakery|Zomato\.in/.test(m));
  assert.ok(m.endsWith("budget 25k by 5 March"));
});

test("masking leaves ordinary words and figures alone", () => {
  for (const t of ["We sell cakes.In Pune we have two shops", "Budget is 1.5 lakh, approx 2.25 lakh with photos", "Send the logo.png and the brief.pdf", "No. 12, Main Road"])
    assert.equal(mask(t), t, t);
});

test("at most seven questions, and a one line request asks about its vague word", async () => {
  const d = await sample(1);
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
  assert.deepEqual(readiness(after), { settled: 10, total: 17, percent: 59 });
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
  assert.equal(readiness(d).total, 16);
  d = setType(d, "mobile");
  assert.ok(d.questions.some((q) => q.slot === "platforms") && on(d).length <= 7);
});

test("lines the freelancer wrote are never evidence, and nothing moves", () => {
  const t = "Client: need a site\nMe: 5 pages for ₹20k?\nand a blog\nClient: yes, by 5 March";
  assert.equal(clientOnly(t).length, t.length);
  assert.equal(locate("5 pages", clientOnly(t)), null);
  assert.equal(locate("a blog", clientOnly(t)), null);
  assert.equal(clientOnly("no tags: here"), "no tags: here");
});

test("lenient accepts an approximate figure, says so, and can be undone", async () => {
  const d = await bakery();
  const easy = setLenient(d, true);
  assert.equal(readiness(easy).settled, 4);
  assert.match(briefText(easy, ""), /around 25k \(From request, approximate\)/);
  assert.equal(readiness(setLenient(easy, false)).settled, 3);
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

// ---------- Model readings ----------

const note = "Hi! I run a cafe. Need a site with 5 pages and Hindi text. We had 18,000 last time. Dr. Rao will approve. My number is 98470 12345.";
const read = () => createDraft(note, {
  engine: "model", projectType: "website", asides: ["Hi"],
  points: [
    { slot: "pages", label: "Pages", value: "15 pages", status: "confirmed", quotes: ["5 pages"] },
    { slot: "own:features", label: "Hindi", status: "unclear", quotes: ["Hindi text"], question: { text: "Only Hindi, or English too?", options: ["Only Hindi", "Both"] } },
    { slot: "own:features", label: "Second extra", value: "Rao approves", status: "confirmed", quotes: ["Dr. Rao will approve"] },
    { slot: "own:nonsense", label: "Bad section", value: "x", status: "confirmed", quotes: ["cafe"] },
  ],
  gaps: [{ section: "features", label: "Table booking", affects: "price", why: "It changes the size of the job.", question: { text: "Can people book a table?", yesNo: true } }],
  guide: { title: "Cafe site", summary: "A cafe wants 5 pages. The budget is 50,000.", plan: [{ stage: "Ask", tasks: ["Send questions"] }], needs: [], excluded: ["Photos"], checks: [], risks: [{ title: "Old price", why: "It was a smaller job.", action: "Explain.", quotes: ["18,000 last time", "never said"] }] },
});

test("a figure the client never wrote cannot get into a value or the summary", () => {
  const d = read();
  assert.equal(d.points[0].value, "5 pages");
  assert.equal(d.guide!.summary, "A cafe wants 5 pages.");
  assert.ok(sameFigures("5 pages for 18000", "five pages, 18,000"));
  assert.ok(!sameFigures("₹25,000", "25k"));
});

test("details outside the checklist get their own question and answer, and an unknown section is refused", () => {
  const d = read();
  assert.equal(d.dropped, 1);
  const [, hindi, rao] = d.points;
  assert.notEqual(hindi.slot, rao.slot);
  assert.ok(missingPoints(d).some((p) => p.label === "Table booking" && p.reason));
  const list = outgoing({ ...d, questions: d.questions.map((q) => ({ ...q, on: q.slot === hindi.slot || q.text.includes("table") })) });
  assert.equal(list.length, 2);
  const at = (t: string) => list.findIndex((q) => q.text.includes(t)) + 1;
  const before = readiness(d);
  const vague = applyReply(d, matchReply(`${at("Hindi")}. maybe both`, list).matches);
  assert.ok(vague.questions.some((q) => q.slot === hindi.slot), "a vague answer is asked again");
  const done = applyReply(d, matchReply(`${at("Hindi")}. b\n${at("table")}. yes`, list).matches);
  assert.deepEqual([readiness(done).settled, readiness(done).total], [before.settled + 2, before.total]);
  assert.ok(done.points.some((p) => p.label === "Table booking" && p.status === "confirmed"));
  assert.ok(!done.questions.some((q) => q.slot === hindi.slot));
});

test("every part of the message is in the brief, set aside or listed as left out", () => {
  const d = read();
  const left = () => unused(d).map((s) => note.slice(s.start, s.end));
  assert.deepEqual(left(), ["I run a cafe", "We had 18,000 last time", "My number is 98470 12345"]);
  const [cafe, price] = unused(d);
  const next = ignorePart(includePart(d, cafe), price);
  assert.equal(unused(next).length, 1);
  assert.ok(briefText(next, "").includes("“I run a cafe”"));
  // A short clause can be a whole requirement.
  const short = "Need 5 pages and a booking form. delivery app nahi chahiye, bas list print ho jaye. I would like 5 pages please";
  const part = createDraft(short, { engine: "model", projectType: "website", points: ["Need 5 pages", "delivery app nahi chahiye", "like 5 pages"].map((q) => ({ slot: "pages", label: "x", status: "unclear" as const, quotes: [q] })) });
  assert.deepEqual(unused(part).map((s) => short.slice(s.start, s.end)), ["and a booking form", "bas list print ho jaye"]);
  // The freelancer's own lines are not the client's message.
  const chat = "Client: I want a red logo\nMe: I charge a lot for red logos";
  assert.deepEqual(unused(createDraft(chat, { engine: "model", projectType: "branding", points: [] })).map((s) => chat.slice(s.start, s.end)), ["I want a red logo"]);
});

test("advice stays out of the brief, and personal details stay out of both", () => {
  const d = read();
  assert.ok(!briefText(d, "").includes("Old price"));
  assert.ok(planText(d, "").includes("The client has not agreed"));
  const shown = briefText(includePart(d, unused(d)[2]), "");
  assert.ok(shown.includes("My number is") && !shown.includes("98470"));
});

test("sample plans only quote what the client wrote", () => {
  for (const s of SAMPLES) {
    const g = createDraft(s.text, s.extraction).guide!;
    assert.equal(g.summary, s.extraction.guide!.summary, s.id);
    assert.deepEqual(g.risks.map((r) => r.quotes.length), s.extraction.guide!.risks.map((r) => r.quotes.length), s.id);
  }
});

test("the masker hides every shape of personal data, and nothing moves", () => {
  const cases: [string, RegExp][] = [
    ["Mail me at a@b.com", /a@b\.com/],
    ["Two mails a@b.com and c@d.org", /a@b|c@d/],
    ["Call 98765 43210", /98765/],
    ["Call +91 98765 43210", /98765/],
    ["Call 9876543210", /9876543210/],
    ["Call 020-1234-5678 at work", /1234/],
    ["See https://x.in/a", /x\.in/],
    ["See www.example.com", /example/],
    ["Our site mybakery.com is old", /mybakery/],
    ["We sell on Zomato.in now", /Zomato/],
    ["Mail a@b.com and call 98765 43210", /a@b|98765/],
    ["Mail a@b.com, c@d.org and call 98765 43210 today", /a@b|c@d|98765/],
  ];
  for (const [text, leak] of cases) {
    const m = mask(text);
    assert.equal(m.length, text.length, text);
    assert.ok(!leak.test(m), text);
  }
  // Positions after two emails and a phone number.
  const two = "Mail a@b.com, c@d.org and call 98765 43210, budget 25k";
  assert.ok(mask(two).endsWith("budget 25k"));
});

test("a point that says \u20B925,000 where the client wrote 25k keeps the client's words", () => {
  const text = "We need a modern website with a gallery, budget 25k, by 5 March";
  const d = createDraft(text, { engine: "own", projectType: "website",
    points: [{ slot: "budget", label: "Budget", status: "confirmed", quotes: ["budget 25k"], value: "\u20B925,000" }] });
  assert.equal(d.points[0].value, "budget 25k");
});

test("the words the labelled messages showed the lexicon was missing", () => {
  for (const t of [
    "We already have a rough concept for the logo",
    "we would like to see a comprehensive collection",
    "with regular check-ins to ensure the project is on track",
    "a design that is easy to navigate",
    "easy-to-understand content",
    "they all seem a bit high",
  ]) assert.ok(softWord(t), t);
  // The same messages showed these are not requirements, so they must stay quiet.
  for (const t of [
    "Best regards,",
    "We would aim to complete the redesign within the next 8-10 weeks",
    "we agreed on a total of $5,000 for both the cover design",
    "I hope you are doing great",
    "We will provide a detailed brief with our requirements",
    "The ideal candidate should have experience in writing about finance",
  ]) assert.equal(softWord(t), undefined, t);
});

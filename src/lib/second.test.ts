import assert from "node:assert/strict";
import { test } from "vitest";
import { analyse, secondReading } from "./analyse.ts";
import type { SecondReading } from "./model.ts";
import { relabel } from "./review.ts";
import { merge } from "./second.ts";
import type { Draft } from "./types.ts";

const CAFE = "Hi, I run a cafe in Pune. We need a website with a menu page. Budget is 25k. We need it by 5 March. Maybe online orders later.";
type P = SecondReading["points"][number];
const said = (slot: string, quote: string, value = quote, status: P["status"] = "confirmed"): P => ({ slot, status, quotes: [quote], value: status === "unclear" ? "" : value });
const AGREES: P[] = [said("purpose", "I run a cafe in Pune"), said("deliverable", "We need a website", "Website"), said("pages", "with a menu page", "A menu page"), said("budget", "Budget is 25k", "25k"), said("deadline", "We need it by 5 March", "By 5 March"), said("features", "Maybe online orders later", "", "unclear")];
const read = (points: P[], more: Partial<SecondReading> = {}): SecondReading => ({ request: true, projectType: "website", points, ...more });
const of = (d: Draft, slot: string) => d.points.find((p) => p.slot === slot && p.source === "request" && !p.id.startsWith("ai"))!;

test("where both readers agree, nothing changes", async () => {
  const d = await analyse(CAFE), m = merge(d, read(AGREES));
  assert.deepEqual(m.points.map((p) => [p.slot, p.status]), d.points.map((p) => [p.slot, p.status]));
  assert.deepEqual(m.second, { changed: 0, added: 0 });
});

test("a figure the AI made up is caught by the Evidence Lock before it can cast doubt", async () => {
  const d = await analyse(CAFE), m = merge(d, read(AGREES.map((p) => (p.slot === "budget" ? said("budget", "Budget is 25k", "35k") : p))));
  assert.equal(of(m, "budget").status, "confirmed");
  assert.ok(!m.points.some((p) => /35k/.test(p.value ?? "")));
  assert.equal(m.second!.changed, 0);
});

test("where the AI reads the same words differently, the point is Unclear and asked about", async () => {
  const d = await analyse(CAFE), m = merge(d, read(AGREES.map((p) => (p.slot === "budget" ? said("budget", "Budget is 25k", "", "unclear") : p))));
  assert.equal(of(m, "budget").status, "unclear");
  assert.match(of(m, "budget").reason!, /AI/);
  assert.ok(m.questions.some((q) => q.slot === "budget"));
  assert.equal(m.second!.changed, 1);
});

test("words the AI calls open become Unclear, and words it files elsewhere only need a check", async () => {
  const d = await analyse(CAFE);
  const open = merge(d, read(AGREES.map((p) => (p.slot === "deadline" ? said("deadline", "We need it by 5 March", "", "unclear") : p))));
  assert.equal(of(open, "deadline").status, "unclear");
  const moved = merge(d, read(AGREES.map((p) => (p.slot === "pages" ? said("features", "with a menu page") : p))));
  assert.equal(of(moved, "pages").status, "unclear");
  assert.equal(of(moved, "pages").plain, true);
});

test("the AI never confirms anything, and never overrules the freelancer", async () => {
  const d = await analyse(CAFE);
  // Our reader left "maybe online orders" open. The AI calling it settled changes nothing.
  assert.equal(of(merge(d, read(AGREES.map((p) => (p.slot === "features" ? said("features", "Maybe online orders later") : p)))), "features").status, "unclear");
  // The freelancer confirmed the budget by hand: the AI's other figure does not reopen it.
  const mine = relabel(d, of(d, "budget"), "confirmed");
  assert.equal(of(merge(mine, read([said("budget", "Budget is 25k", "35k")])), "budget").status, "confirmed");
});

test("the AI's points pass the same Evidence Lock: an invented quote or an unknown slot is dropped", async () => {
  const d = await analyse(CAFE);
  const m = merge(d, read([...AGREES, said("payments", "Customers pay by UPI"), { ...said("budget", "Budget is 25k"), slot: "money" }]));
  assert.equal(m.second!.added, 0);
  assert.ok(!m.points.some((p) => /UPI/.test(p.quotes.join(" "))));
});

test("what only the AI found is added for the freelancer to check, never as Confirmed", async () => {
  const text = "We need a website for our cafe. Budget is 25k. Our hours are 8am to 11pm.";
  const d = await analyse(text);
  const m = merge(d, read([said("contact", "Our hours are 8am to 11pm")]));
  const found = m.points.filter((p) => p.id.startsWith("ai"));
  assert.ok(found.length <= 1);
  for (const p of found) assert.equal(p.status, "unclear");
});

test("it flags a message that is not a request, and another kind of project", async () => {
  const d = await analyse("asdkj qwe lorem ipsum dolor sit amet, bla bla zxcv mnbv poiuy");
  const m = merge(d, read([], { request: false, projectType: "other" }));
  assert.equal(m.second!.notRequest, true);
  assert.equal(m.second!.type, d.type === "other" ? undefined : "other");
  assert.equal(merge(d, read([], { projectType: "spaceship" })).second!.type, undefined);
});

test("without the AI the draft stays exactly as it is", async () => {
  // ON_SERVER is off here, as on a site without a key: no request is made at all.
  assert.equal(await secondReading(await analyse(CAFE)), null);
});

test("the server asks Groq with the masked message only, and gives up on a bad answer", async () => {
  const { readSecond } = await import("./model.ts");
  const { mask } = await import("./review.ts");
  const was = { key: process.env.GROQ_API_KEY, fetch: globalThis.fetch };
  const sent: string[] = [];
  process.env.GROQ_API_KEY = "test";
  try {
    const answer = (content: string) => { globalThis.fetch = (async (_url: string, init: RequestInit) => { sent.push(String(init.body)); return Response.json({ choices: [{ message: { content } }] }); }) as typeof fetch; };
    answer(JSON.stringify(read(AGREES)));
    const got = await readSecond(mask("Mail me at priya@example.com. " + CAFE), new AbortController().signal);
    assert.equal(got.points.length, AGREES.length);
    assert.ok(!sent[0].includes("priya@example.com") && sent[0].includes("json_schema"));
    answer("not json");
    await assert.rejects(readSecond(CAFE, new AbortController().signal));
  } finally {
    if (was.key === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = was.key;
    globalThis.fetch = was.fetch;
  }
});

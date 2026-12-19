import assert from "node:assert/strict";
import { afterEach, beforeEach, test, vi } from "vitest";
import { compare, toExtraction, type SecondReading } from "./second.ts";
import type { Draft } from "./types.ts";

// Round 3, I2. The AI reads the masked message on the server, and the browser never waits for it.

const BAKERY = "Hi, I run a bakery in Pune and need a website. Budget is ₹25,000. Mail me at asha@example.com or call 9876543210.";
const READING: SecondReading = {
  projectType: "website",
  points: [{ slot: "budget", status: "confirmed", quotes: ["Budget is ₹25,000"], value: "₹25,000", reason: "" }],
  asides: ["Hi"],
  request: true,
};

const real = globalThis.fetch;
let env: NodeJS.ProcessEnv;
beforeEach(() => {
  env = { ...process.env };
  for (const k of ["NEXT_PUBLIC_READER", "ANTHROPIC_API_KEY", "GROQ_API_KEY", "GROQ_MODEL", "GEMINI_API_KEY", "OLLAMA_MODEL"]) delete process.env[k];
  process.env.READS_PER_HOUR = "9999";
});
afterEach(() => { globalThis.fetch = real; process.env = env; vi.resetModules(); });

/** Groq answers each model in turn from `answers`, and every request body is kept. */
function groq(...answers: (object | number)[]) {
  const sent: { model: string; text: string }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    assert.match(String(url), /groq\.com/);
    const body = JSON.parse(String(init.body));
    sent.push({ model: body.model, text: JSON.stringify(body.messages) });
    const next = answers.shift() ?? 500;
    return typeof next === "number" ? new Response("", { status: next }) : Response.json({ choices: [{ message: { content: JSON.stringify(next) } }] });
  }) as typeof fetch;
  return sent;
}

const post = async (request: string) => {
  const { POST } = await import("@/app/api/analyse/route");
  const res = await POST(new Request("http://localhost/api/analyse", { method: "POST", headers: { "sec-fetch-site": "same-origin" }, body: JSON.stringify({ request }) }));
  return { status: res.status, lines: (await res.text()).trim().split("\n").map((l) => JSON.parse(l)) };
};

test("without any AI key the route still sends the browser to its own reader", async () => {
  const { status, lines } = await post(BAKERY);
  assert.equal(status, 503);
  assert.deepEqual(lines, [{ error: "own" }]);
});

test("with a Groq key the route reads the message, and Groq never sees the email or the phone number", async () => {
  process.env.GROQ_API_KEY = "test";
  const sent = groq(READING);
  const { status, lines } = await post(BAKERY);
  assert.equal(status, 200);
  assert.deepEqual(lines.at(-1), { result: READING });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].model, "openai/gpt-oss-120b");
  assert.ok(!sent[0].text.includes("asha@example.com") && !sent[0].text.includes("9876543210"));
  assert.ok(sent[0].text.includes("Budget is ₹25,000"));
});

test("when the first Groq model is busy the second reads, and when both are busy the visitor hears it is busy", async () => {
  process.env.GROQ_API_KEY = "test";
  let sent = groq(429, READING);
  assert.deepEqual((await post(BAKERY)).lines.at(-1), { result: READING });
  assert.deepEqual(sent.map((s) => s.model), ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
  sent = groq(429, 503);
  assert.deepEqual((await post(BAKERY)).lines.at(-1), { error: "busy" });
  assert.equal(sent.length, 2);
});

test("an answer that is not a reading counts as a failure, never as a reading", async () => {
  process.env.GROQ_API_KEY = "test";
  groq({ projectType: "spaceship", points: [], asides: [] }, { summary: "nothing" });
  assert.deepEqual((await post(BAKERY)).lines.at(-1), { error: "failed" });
});

test("the route keeps its other checks: another site is refused and an empty request is not read", async () => {
  process.env.GROQ_API_KEY = "test";
  const sent = groq(READING);
  const { POST } = await import("@/app/api/analyse/route");
  const other = await POST(new Request("http://localhost/api/analyse", { method: "POST", headers: { "sec-fetch-site": "cross-site" }, body: JSON.stringify({ request: BAKERY }) }));
  assert.equal(other.status, 403);
  assert.equal((await post("   ")).status, 400);
  assert.equal(sent.length, 0);
});

/** The browser's side, with the site set to ask its server. */
async function browser(answer: (init: RequestInit) => Promise<Response>) {
  process.env.NEXT_PUBLIC_READER = "server";
  vi.resetModules();
  const asked: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => { asked.push(String(init.body)); return answer(init); }) as typeof fetch;
  return { ...(await import("./analyse.ts")), asked };
}
const stream = (...lines: object[]) => new Response(lines.map((l) => JSON.stringify(l)).join("\n") + "\n");

test("the brief comes from our own reader at once, and asks nothing of the server", async () => {
  const { analyse, asked } = await browser(async () => stream({ result: READING }));
  const d = await analyse(BAKERY);
  assert.equal(d.engine, "own");
  assert.ok(d.points.length > 0);
  assert.equal(asked.length, 0);
});

test("the second reading is masked in the browser before it is sent, and comes back in the shape the Evidence Lock checks", async () => {
  const { secondRead, asked } = await browser(async () => stream({ started: true }, { result: READING }));
  const read = await secondRead(BAKERY);
  assert.ok(!asked[0].includes("asha@example.com") && !asked[0].includes("9876543210"));
  assert.equal(read?.engine, "model");
  assert.deepEqual(read?.points, [{ slot: "budget", label: "Budget", status: "confirmed", quotes: ["Budget is ₹25,000"], value: "₹25,000" }]);
});

test("when the AI is off, busy, at its limit, wrong or slow, the second reading is simply not there", async () => {
  const answers: ((init: RequestInit) => Promise<Response>)[] = [
    async () => Response.json({ error: "own" }, { status: 503 }),
    async () => Response.json({ error: "limit", minutes: 12 }, { status: 429 }),
    async () => stream({ started: true }, { error: "busy" }),
    async () => stream({ result: { projectType: "website", points: "lots", asides: [], request: true } }),
    async () => { throw new TypeError("offline"); },
    // Never answers, until the browser gives up.
    (init) => new Promise((_, fail) => init.signal?.addEventListener("abort", () => fail(init.signal!.reason))),
  ];
  for (const answer of answers) {
    const { secondRead } = await browser(answer);
    const started = Date.now();
    assert.equal(await secondRead(BAKERY, undefined, 100), null);
    assert.ok(Date.now() - started < 2000);
  }
});

test("examples, and a site with no AI, send nothing", async () => {
  const { secondRead, asked } = await browser(async () => stream({ result: READING }));
  const { SAMPLES } = await import("./samples.ts");
  assert.equal(await secondRead(SAMPLES[0].text), null);
  assert.equal(asked.length, 0);
  delete process.env.NEXT_PUBLIC_READER;
  vi.resetModules();
  const off = await import("./analyse.ts");
  assert.equal(await off.secondRead(BAKERY), null);
  assert.equal(asked.length, 0);
});

// ---------- Step 2: where the two readers disagree ----------

const SHOP = "I run a bakery in Pune and need a website with a menu, a gallery and a contact page. Budget is ₹25,000. Need it by 15 March. Also maybe 30000 for ads later, and we want online orders.";
const own = async (text = SHOP) => { const { analyse } = await import("./analyse.ts"); return analyse(text); };
const ai = (points: SecondReading["points"], projectType: SecondReading["projectType"] = "website", request = true) => toExtraction({ projectType, points, asides: [], request });
const pt = (slot: string, status: "confirmed" | "unclear", quote: string, value = "", reason = "") => ({ slot, status, quotes: [quote], value, reason });
const confirmed = (d: Draft) => d.points.filter((p) => p.status === "confirmed").map((p) => p.id).sort();
const byQuote = (d: Draft, q: string) => d.points.find((p) => p.quotes.join(" ").includes(q))!;

test("where the AI agrees, nothing changes", async () => {
  const d = await own();
  const next = compare(d, ai([pt("budget", "confirmed", "Budget is ₹25,000", "₹25,000"), pt("deadline", "confirmed", "Need it by 15 March", "15 March")]));
  assert.deepEqual(next.second, { differ: [] });
  assert.deepEqual(next.points.map((p) => [p.id, p.status]), d.points.map((p) => [p.id, p.status]));
});

test("where the AI reads a Confirmed point as open, it becomes Unclear and the client is asked", async () => {
  const d = await own();
  assert.equal(byQuote(d, "15 March").status, "confirmed");
  const next = compare(d, ai([pt("deadline", "unclear", "Need it by 15 March", "", "The year is not given.")]));
  const p = byQuote(next, "15 March");
  assert.equal(p.status, "unclear");
  assert.match(p.reason!, /AI reader/);
  assert.ok(next.questions.some((q) => q.slot === "deadline" && q.on), "the question is in the list to send");
  assert.deepEqual(next.second!.differ.map((x) => x.id), [p.id]);
  // The AI's own words never reach the client or the screen. Only the client's quote does.
  assert.ok(!JSON.stringify(next).includes("The year is not given"));
});

test("a second figure for the same decision makes the first one Unclear", async () => {
  // Our reader files the second sentence under approvals, the AI under the budget.
  const d = await own("I need a website for my bakery. Budget is ₹25,000. My partner would rather spend 40,000 on it.");
  assert.equal(byQuote(d, "₹25,000").status, "confirmed");
  const next = compare(d, ai([pt("budget", "confirmed", "My partner would rather spend 40,000 on it", "40,000")]));
  const p = byQuote(next, "₹25,000");
  assert.equal(p.status, "unclear");
  assert.match(p.reason!, /“My partner would rather spend 40,000 on it”/);
});

test("the AI's points pass the same Evidence Lock: an invented quote changes nothing", async () => {
  const d = await own();
  const next = compare(d, ai([pt("deadline", "unclear", "Need it by 20 March"), pt("features", "unclear", "a loyalty programme for regulars")]));
  assert.deepEqual(next.second, { differ: [] });
  assert.deepEqual(confirmed(next), confirmed(d));
});

test("the AI can never make anything Confirmed, not even a point it calls plain", async () => {
  const d = await own();
  const open = d.points.filter((p) => p.status !== "confirmed");
  assert.ok(open.length > 0);
  const next = compare(d, ai(d.points.map((p) => pt(p.slot, "confirmed", p.quotes[0], p.quotes[0]))));
  for (const p of open) assert.notEqual(next.points.find((x) => x.id === p.id)!.status, "confirmed");
  assert.ok(confirmed(next).every((id) => confirmed(d).includes(id)));
});

test("a detail only the AI found comes in as Unclear, with BriefReady's own question", async () => {
  const d = await own("Need a logo for my cafe. The colours must match the old signboard outside the shop.");
  const quote = "match the old signboard outside the shop";
  // As if our reader had passed over the sentence.
  const next = compare({ ...d, points: d.points.filter((p) => !p.quotes.join(" ").includes("signboard")) }, ai([pt("own:constraints", "confirmed", quote, "Must match the signboard")], "branding"));
  const p = byQuote(next, "signboard");
  assert.equal(p.status, "unclear");
  assert.equal(p.value, undefined);
  assert.equal(next.questions.find((q) => q.slot === p.slot)?.text, `You wrote “${quote}”. Can you tell me exactly what you need here?`);
});

test("the freelancer's own changes and the client's answers are never touched", async () => {
  const { relabel } = await import("./review.ts");
  const d = await own();
  const kept = relabel(d, byQuote(d, "15 March"), "confirmed");
  const next = compare(kept, ai([pt("deadline", "unclear", "Need it by 15 March"), pt("budget", "unclear", "Budget is ₹25,000")]));
  assert.equal(byQuote(next, "15 March").status, "confirmed");
  assert.equal(byQuote(next, "₹25,000").status, "unclear");
});

test("on every message in the check set, the AI's doubts never add a Confirmed point, and every disagreement is Unclear with a question", async () => {
  const { slotInfo } = await import("./review.ts");
  const { readFileSync } = await import("node:fs");
  const all: { text: string }[] = JSON.parse(readFileSync("training/check.json", "utf8"));
  for (const { text } of all) {
    const d = await own(text);
    // A contrary AI: every point the other way round, read from the same words.
    const next = compare(d, ai(d.points.map((p) => pt(p.slot, p.status === "confirmed" ? "unclear" : "confirmed", p.quotes[0], p.quotes[0]))));
    assert.ok(confirmed(next).every((id) => confirmed(d).includes(id)), text);
    for (const x of next.second!.differ) {
      const p = next.points.find((q) => q.id === x.id)!;
      assert.equal(p.status, "unclear");
      assert.ok(slotInfo(next, p.slot), `${p.label} has a question`);
    }
  }
});

// ---------- Step 3: not a request ----------

/** Messages a freelancer gets that ask for no work. None of them may turn into a brief. */
const NOT_REQUESTS = [
  "asdkjh qwe zxcv lkjh poiuy",
  "hgfdsa jkl; mnbv cxz",
  "aaaaaaaaaaaaaaaaaaaaa",
  "123 456 789 000",
  "Hi! How are you doing? Long time no see.",
  "Good morning sir",
  "Happy Diwali to you and your family!",
  "ok thanks",
  "Thank you so much, see you tomorrow.",
  "lol 😂😂",
  "Bhai kaise ho? Sab theek?",
  "Did you watch the match last night? What a finish!",
  "I'm running late, will call you in 10 minutes.",
  "BIG SALE!!! 50% off on all shoes this Diwali at Metro Mall. Hurry, offer ends Sunday.",
  "Forwarded as received: drink warm water every morning to stay healthy.",
  "Congratulations! You have won a free holiday to Goa. Reply YES to claim.",
  "Your OTP for login is 482913. Do not share it with anyone.",
  "Meeting moved to 4 pm, same room.",
  "Please find attached the minutes of yesterday's call.",
  "Ha ha, that photo of the dog is so funny",
];

test("our own reader says it plainly for 20 messages that are not requests, and none of them is taken for a brief", async () => {
  const { ownSaysNotRequest } = await import("./second.ts");
  const missed: string[] = [];
  for (const text of NOT_REQUESTS) if (!ownSaysNotRequest(await own(text))) missed.push(text);
  assert.deepEqual(missed, []);
  assert.deepEqual((await own(NOT_REQUESTS[0])).notRequest, ["ours"]);
});

/** More of what a freelancer's phone gets: festival wishes, greetings and replies with no work in them. */
const GREETINGS = ["Happy Diwali", "Happy Holi!", "Eid Mubarak", "Merry Christmas and a happy new year", "Happy birthday bhai", "gm", "Hello, how are you?", "Thank you so much ji", "👍", "🙏🙏", "Test", "?"];

test("a message that is not a request claims no kind of project, so a brief made from it anyway starts as Something else", async () => {
  // Before, each kept the reader's guess from nothing: "Happy Diwali" was a video, random letters were branding,
  // and a freelancer who said it was a request after all got a full plan for a job nobody asked for.
  const guessed: string[] = [];
  for (const text of [...NOT_REQUESTS, ...GREETINGS]) {
    const d = await own(text);
    if (!d.notRequest?.includes("ours") || d.type !== "other" || d.typed) guessed.push(`${text}: ${d.type}`);
  }
  assert.deepEqual(guessed, []);
  // A real request keeps the kind it names.
  assert.equal((await own("Can you edit my wedding video? Budget is 10k.")).type, "video");
});

test("no real request is called a non-request: every message in the check set, every example, and short ones", async () => {
  const { ownSaysNotRequest } = await import("./second.ts");
  const { readFileSync } = await import("node:fs");
  const { SAMPLES } = await import("./samples.ts");
  const texts = [...JSON.parse(readFileSync("training/check.json", "utf8")).map((m: { text: string }) => m.text), ...SAMPLES.map((s) => s.text),
    "Need a logo for my cafe", "I need a website", "logo chahiye", "Can you edit my wedding video?", "Kitna lagega ek app banana?"];
  const wrong: string[] = [];
  for (const text of texts) if (ownSaysNotRequest(await own(text))) wrong.push(text);
  assert.deepEqual(wrong, []);
});

test("the AI may add the doubt that a message is not a request only where the client asks for nothing, and cannot take our reader's doubt away", async () => {
  // A fact about the client with no word asking for work: our reader makes a brief, and the AI may doubt it.
  const d = await own("Our shop opens on 5 January in Pune.");
  assert.equal(d.notRequest, undefined);
  assert.deepEqual(compare(d, ai([], "website", false)).notRequest, ["ai"]);
  // Once the freelancer has said it is a request, the AI does not say otherwise.
  assert.equal(compare({ ...d, asRequest: true }, ai([], "website", false)).notRequest, undefined);
  // A plain ask stays a request whatever the AI says, typos included.
  for (const text of [SHOP, "I need an advertisemenft for Coca-Cola", "logo chahiye"]) {
    assert.equal(compare(await own(text), ai([], "website", false)).notRequest, undefined, text);
  }
  const nonsense = await own(NOT_REQUESTS[0]);
  assert.deepEqual(compare(nonsense, ai([], "website", true)).notRequest, ["ours"]);
  assert.deepEqual(compare(nonsense, ai([], "website", false)).notRequest, ["ours", "ai"]);
});

// ---------- Step 4: the kind of project ----------

test("when the readers choose different kinds of project, both are kept for the freelancer to pick, and ours stays until then", async () => {
  const { setType } = await import("./review.ts");
  const d = await own();
  assert.equal(d.type, "website");
  const next = compare(d, ai([], "webapp"));
  assert.equal(next.second!.type, "webapp");
  assert.equal(next.type, "website");
  assert.equal(compare(d, ai([], "website")).second!.type, undefined);
  // "Something else" is no opinion, and a type the freelancer chose is theirs.
  assert.equal(compare(d, ai([], "other")).second!.type, undefined);
  assert.equal(compare(setType(d, "website"), ai([], "webapp")).second!.type, undefined);
  // Picking one settles it.
  const picked = setType(next, "webapp");
  assert.equal(picked.type, "webapp");
  assert.equal(picked.typed, true);
});

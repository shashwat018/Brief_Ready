import { ASSUME, CHECKLISTS, SECTIONS, SLOTS, TYPES } from "./checklists.ts";
import { approxAt, clauseAt, clientOnly, softWord } from "./lexicon.ts";
import type { Draft, Extraction, Package, Point, ProjectType, Question, Section, Span } from "./types.ts";

export const MAX_QUESTIONS = 7;

const uid = () => crypto.randomUUID();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Finds a quote in the request. Case, spacing and quote marks may differ; nothing else may.
 * Matches whole words only, so "25" never matches inside "250".
 * ponytail: no typo tolerance yet; the backend's Evidence Lock (I1) adds that.
 */
export function locate(quote: string, text: string): Span | null {
  const body = quote.trim().split(/\s+/).map((w) => escape(w).replace(/['’]/g, "['’]").replace(/["“”]/g, '["“”]')).join("\\s+");
  if (!body) return null;
  const m = new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}]|[.,]\\d)`, "iu").exec(text);
  return m && { start: m.index, end: m.index + m[0].length };
}

/** Hides personal data without changing any position, so spans still fit the original. */
export const mask = (text: string) =>
  text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, (s) => "•".repeat(s.length))
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, (s) => "•".repeat(s.length))
    .replace(/\+?\d(?:[\s()-]*\d){9,}/g, (s) => "•".repeat(s.length));

/** Nothing becomes Confirmed here unless every quote is in the text and none of them is vague. */
export function createDraft(text: string, extraction: Extraction, quoted = clientOnly(text)): Draft {
  let dropped = 0;
  const points: Point[] = [];
  for (const [i, p] of extraction.points.entries()) {
    const spans = p.quotes.map((q) => locate(q, quoted)).filter((s) => s !== null);
    if (!spans.length) { dropped++; continue; }
    // Show the client's own text at that spot, never the copy we were given.
    const quotes = spans.map((s) => text.slice(s.start, s.end));
    const point: Point = { ...p, id: `p${i}`, spans, quotes, source: "request" };
    if (p.status === "confirmed") {
      const soft = quotes.map(softWord).find(Boolean);
      if (spans.length < p.quotes.length) Object.assign(point, { status: "unclear", reason: "Part of the evidence is not in the request." });
      else if (soft) Object.assign(point, { status: "unclear", reason: `"${soft}" leaves this open.` });
    }
    const figures = spans.map((s) => approxAt(text, s.start, s.end));
    if (point.status === "unclear" && spans.length === p.quotes.length && figures.every(Boolean)) point.approx = figures.join(", ");
    points.push(point);
  }
  return syncQuestions({ text, engine: extraction.engine, type: extraction.projectType, points, skipped: [], questions: [], sent: null, log: [], dropped });
}

const has = (points: Point[], slot: string, ...statuses: Point["status"][]) =>
  points.some((p) => p.slot === slot && statuses.includes(p.status));

export const missingPoints = (d: Draft): Point[] =>
  CHECKLISTS[d.type]
    .filter((s) => !d.skipped.includes(s) && !d.points.some((p) => p.slot === s))
    .map((s) => ({ id: `missing-${s}`, slot: s, label: SLOTS[s].label, status: "missing", quotes: [], spans: [], source: "request" }));

export function readiness(d: Draft) {
  const slots = CHECKLISTS[d.type].filter((s) => !d.skipped.includes(s));
  const settled = slots.filter((s) => has(d.points, s, "confirmed") && !has(d.points, s, "unclear", "added")).length;
  return { total: slots.length, settled, percent: slots.length ? Math.round((settled / slots.length) * 100) : 100 };
}

/** Too little was said for a brief to be worth reading yet. */
export const isSparse = (d: Draft) => new Set(d.points.map((p) => p.slot)).size < 3;

/** Keeps the question list in step with what is still open, and keeps the user's edits. */
export function syncQuestions(d: Draft, refill = false): Draft {
  const order = CHECKLISTS[d.type];
  const all = [...d.points, ...missingPoints(d)];
  const open = [...new Set(all.filter((p) => p.status !== "confirmed").map((p) => p.slot))].filter((s) => SLOTS[s]);
  // Something the client raised but left vague moves up one tier.
  const score = (s: string) => {
    const raised = has(d.points, s, "unclear");
    const at = order.indexOf(s);
    return (SLOTS[s].rank - (raised ? 1 : 0)) * 1000 + (raised ? 0 : 500) + (at < 0 ? 99 : at);
  };
  open.sort((a, b) => score(a) - score(b));

  const custom = d.questions.filter((q) => q.slot === null);
  const kept = new Map(d.questions.map((q) => [q.slot, q]));
  let room = MAX_QUESTIONS - custom.filter((q) => q.on).length - (refill ? 0 : open.filter((s) => kept.get(s)?.on).length);
  const questions = open.map((slot): Question => {
    const old = kept.get(slot);
    if (old && !refill) return old;
    const own = d.points.find((p) => p.slot === slot && p.status === "unclear" && p.question)?.question;
    const { ask, options, yesNo } = SLOTS[slot];
    return { id: slot, slot, ...(own ?? { text: ask, options, yesNo }), ...(old && { text: old.text, options: old.options, assume: old.assume }), on: room-- > 0 };
  });
  return { ...d, questions: [...questions, ...custom] };
}

export const setType = (d: Draft, type: ProjectType) => syncQuestions({ ...d, type, typed: true, skipped: [] }, true);

const replace = (d: Draft, id: string, next: Point) => syncQuestions({ ...d, points: d.points.map((p) => (p.id === id ? next : p)) });

export function relabel(d: Draft, p: Point, status: "confirmed" | "unclear"): Draft {
  return replace(d, p.id, {
    ...p, status, changed: true,
    value: p.value ?? p.approx ?? p.quotes.join(", "),
    reason: status === "unclear" ? p.reason ?? "You marked this as unclear." : p.reason,
  });
}

/** Edited wording is the freelancer's, so it stops counting as the client's. */
export const editPoint = (d: Draft, p: Point, value: string) =>
  replace(d, p.id, { ...p, value, status: "added", source: "you", original: p.original ?? (p.status === "added" ? undefined : p) });

/** Strict keeps "around 25k" open. Lenient accepts it, and it is still shown as approximate. */
export const setLenient = (d: Draft, lenient: boolean): Draft =>
  syncQuestions({
    ...d, lenient,
    points: d.points.map((p) => (p.approx && !p.changed && p.source !== "you" ? { ...p, status: lenient ? "confirmed" : "unclear", value: p.approx } : p)),
  });

export const restorePoint = (d: Draft, p: Point) => (p.original ? setLenient(replace(d, p.id, p.original), !!d.lenient) : d);

/** Rules only mode finds these, but only the freelancer can confirm them. */
export const plainPoints = (d: Draft) => d.points.filter((p) => p.plain && p.status === "unclear" && !p.changed);
export const confirmPlain = (d: Draft) => syncQuestions(plainPoints(d).reduce((next, p) => relabel(next, p, "confirmed"), d), true);

/** Flags a word from the freelancer's own list, if the client used it. */
export function watchWord(d: Draft, word: string): Draft {
  const span = locate(word, clientOnly(d.text));
  const id = `word-${word}`;
  if (!span || d.points.some((p) => p.id === id)) return d;
  const quote = d.text.slice(span.start, span.end);
  return syncQuestions({ ...d, points: [...d.points, {
    id, slot: "style", label: "Word on your list", status: "unclear", quotes: [quote], spans: [span], source: "request",
    reason: `You asked to be warned about "${word}".`, question: { text: `What does “${quote}” mean to you here? An example would help.` },
  }] });
}
export const unwatchWord = (d: Draft, word: string) => syncQuestions({ ...d, points: d.points.filter((p) => p.id !== `word-${word}`) });

/** A new draft, checked against the freelancer's own list before the questions are chosen. */
export const watchAll = (d: Draft, words: string[]) => syncQuestions({ ...words.reduce(watchWord, d), questions: [] });

export const addQuestion = (d: Draft, text: string): Draft => ({ ...d, questions: [...d.questions, { id: uid(), slot: null, text, on: true }] });

export const addPoint = (d: Draft, slot: string, label: string, value: string) =>
  syncQuestions({ ...d, points: [...d.points, { id: uid(), slot, label, value, status: "added", quotes: [], spans: [], source: "you" }] });

export const removePoint = (d: Draft, p: Point) =>
  syncQuestions(p.status === "missing" ? { ...d, skipped: [...d.skipped, p.slot] } : { ...d, points: d.points.filter((x) => x.id !== p.id) });

/** Slots outside the checklist are "section:<id>" for the user's own lines. */
export const sectionOf = (slot: string): Section => SLOTS[slot]?.section ?? (slot.split(":")[1] as Section);

// ---------- Client replies ----------

export interface Match { n: number; question: Question; answer: string; value: string; firm: boolean; reason?: string; approx?: string }
export interface Choice { code: string; pack: Package; text: string }

const letter = (i: number) => String.fromCharCode(97 + i);
export const packCode = (i: number) => letter(i).toUpperCase();

/** "Standard, ₹25,000. 5 pages and a form" */
export const packLine = ({ name, price, summary }: Package) => [[name, price].map((s) => s.trim()).filter(Boolean).join(", "), summary.trim()].filter(Boolean).join(". ");

/** Standard answers are offered only where the client said nothing. They could contradict a point the client raised. */
export const assumption = (d: Draft, q: Question) => q.assume ?? (q.slot && !has(d.points, q.slot, "unclear", "confirmed") ? ASSUME[q.slot] : undefined) ?? "";

/** The numbered list as the client will read it. */
export const outgoing = (d: Draft): Question[] =>
  d.questions.filter((q) => q.on).map((q) => {
    const assume = d.assuming ? assumption(d, q) : "";
    return assume ? { ...q, assume, text: `Unless you say otherwise: ${assume}`, options: undefined, yesNo: undefined } : { ...q, assume: undefined };
  });

const YES = /^(?:yes|yeah|yep|yup|haan|ha|ok|okay|sure|fine|agreed|confirmed|correct|perfect|(?:looks|sounds|all) (?:good|fine|ok|okay|correct)|sab (?:sahi|theek|thik) hai)$/;
const NO = /^(?:no|nope|nahi)$/;
// Accepts every assumption at once, so a passing "ok" is not enough.
const ALL_GOOD = /^(?:(?:yes|ok|okay|hi|thanks) )?(?:(?:it |this |everything |all )?(?:looks|sounds) (?:good|fine|ok|okay|correct)|all good|agreed|confirmed|sab (?:sahi|theek|thik) hai)$/;
const bareWords = (s: string) => s.toLowerCase().replace(/[().,!\s]+/g, " ").trim();

function judge(q: Question, answer: string, lenient: boolean): Pick<Match, "value" | "firm" | "reason" | "approx"> {
  const bare = bareWords(answer);
  if (q.assume && YES.test(bare)) return { value: q.assume, firm: true };
  if (q.assume && NO.test(bare)) return { value: answer, firm: false, reason: "They turned down your assumption but did not say what they want." };
  const picked = q.options?.find((o, i) => bare === letter(i) || bare === `option ${letter(i)}` || bare === o.toLowerCase());
  if (picked) return { value: picked, firm: true };
  if ((YES.test(bare) || NO.test(bare)) && !q.yesNo)
    return { value: answer, firm: false, reason: "A bare yes or no does not answer this question." };
  const soft = softWord(answer);
  if (soft) {
    const at = answer.indexOf(soft);
    const rest = answer.slice(0, at) + answer.slice(at + soft.length);
    const approx = approxAt(answer, at, at + soft.length) && !softWord(rest) ? answer : undefined;
    return { value: answer, firm: !!approx && lenient, approx, reason: `"${soft}" still leaves this open.` };
  }
  return { value: answer, firm: true };
}

const UNSURE = /\b(?:not|no|too|expensive|costly|cheaper|or|vs|instead|but|if|unless|nahi)\b|n['’]t\b|\?/i;

/** One package, named plainly. "Option B is too expensive" and "A or B" are not a choice. */
function choose(sentence: string, packages: Package[]): Choice | null {
  const bare = bareWords(sentence);
  const codes = bare.length === 1 ? [bare] : [...sentence.matchAll(/\b(?:package|option)\s+([a-z])\b/gi)].map((m) => m[1].toLowerCase());
  const i = packages.findIndex((_, n) => letter(n) === codes[0]);
  if (i < 0 || new Set(codes).size > 1 || UNSURE.test(sentence) || softWord(sentence)) return null;
  return { code: packCode(i), pack: packages[i], text: sentence.trim() };
}

/** Matches by number only. Anything without a clear number is handed back, never guessed. */
export function matchReply(reply: string, sent: Question[], { lenient = false, packages = [] as Package[] } = {}) {
  const answers = new Map<number, string>();
  const unmatched: string[] = [];
  let picked: Choice | null = null;
  let allGood = "";
  let current = 0;
  // A number starts an answer only when followed by "." ")" ":" or " - ". "5-6 pages" and "3.5 lakh" do not.
  const start = /^\s*(?:q\s*)?(\d{1,2})(?:\s*[.):](?!\d)|\s*[-–]\s+)\s*(.+)$/i;
  const lines = reply
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith(">"))
    .flatMap((line) => {
      // "1. yes 2. no" on one line: split only where the numbers run in order.
      const parts = [line];
      for (let n = Number(start.exec(line)?.[1] ?? NaN) + 1; n; n++) {
        const last = parts[parts.length - 1];
        const at = last.search(new RegExp(`[\\s,]${n}[.)](?!\\d)`));
        if (at < 1) break;
        parts.splice(-1, 1, last.slice(0, at), last.slice(at + 1));
      }
      return parts;
    });
  for (let line of lines) {
    const m = start.exec(line);
    if (!m && sent.some((q) => q.assume) && ALL_GOOD.test(bareWords(line))) { allGood = line.trim(); current = 0; continue; }
    if (!m && !picked && packages.length) {
      const sentences = line.split(/(?<=[.!?])\s+/);
      const at = sentences.findIndex((s) => choose(s, packages));
      if (at >= 0) {
        picked = choose(sentences[at], packages);
        current = 0;
        line = sentences.filter((_, i) => i !== at).join(" ");
        if (!line.trim()) continue;
      }
    }
    const n = Number(m?.[1]);
    if (m && n >= 1 && n <= sent.length && !answers.has(n)) answers.set((current = n), m[2].trim().replace(/,$/, ""));
    else if (m || !current) { unmatched.push(line.trim()); current = 0; }
    else answers.set(current, `${answers.get(current)} ${line.trim()}`);
  }
  if (allGood) sent.forEach((q, i) => { if (q.assume && !answers.has(i + 1)) answers.set(i + 1, allGood); });
  const matches = [...answers].sort(([a], [b]) => a - b).map(([n, answer]): Match => ({ n, answer, question: sent[n - 1], ...judge(sent[n - 1], answer, lenient) }));
  return { matches, unmatched, picked };
}

/** Which open question an unnumbered line might answer. Offered as a button, never applied alone. */
export function suggest(lines: string[], sent: Question[], answered: number[]) {
  return sent.flatMap((q, i) => {
    const cue = q.slot && SLOTS[q.slot].cue;
    if (!cue || answered.includes(i + 1)) return [];
    for (const line of lines) {
      const m = [...line.matchAll(cue)][0];
      if (m) return [{ n: i + 1, label: SLOTS[q.slot!].label, text: clauseAt(line, m.index, m.index + m[0].length).text.replace(/^(?:and|but|also|so)\s+/i, "") }];
    }
    return [];
  });
}

const clock = () => new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export function applyReply(d: Draft, matches: Match[], picked: Choice | null = null): Draft {
  let points = d.points;
  const at = clock();
  const log = [...d.log];
  if (picked) {
    const { code, pack, text } = picked;
    const proof = { status: "confirmed" as const, quotes: [text], spans: [], source: "reply" as const, answer: { question: `Package ${code}: ${packLine(pack)}`, text } };
    points = [...points, { ...proof, id: uid(), slot: "own:deliverables", label: `Package ${code}`, value: [pack.name, pack.summary].filter(Boolean).join(", ") }];
    if (pack.price.trim()) points = [...points.filter((p) => p.slot !== "budget" || p.status === "confirmed"), { ...proof, id: uid(), slot: "budget", label: "Budget", value: `${pack.price} for package ${code}` }];
    log.push(`${at}  Package ${code} chosen`);
  }
  for (const { question: q, answer, value, firm, reason, approx } of matches) {
    const slot = q.slot ?? "own:constraints";
    const label = q.slot ? SLOTS[q.slot].label : q.text;
    const before = q.slot && points.find((p) => p.slot === q.slot && p.status !== "confirmed");
    const was = before ? (before.status === "added" ? "Added by you" : "Unclear") : "Missing";
    const point: Point = { id: uid(), slot, label, value, status: firm ? "confirmed" : "unclear", quotes: [answer], spans: [], source: "reply", reason, approx, answer: { question: q.text, text: answer } };
    // The answer takes the place of whatever was open. Facts already confirmed stay.
    points = [...points.filter((p) => !(q.slot && p.slot === q.slot && p.status !== "confirmed")), point];
    log.push(`${at}  ${firm ? `${label}: ${was} to Confirmed` : `${label}: still Unclear. ${reason}`}`);
  }
  const answered = new Set(matches.map((m) => m.question.id));
  return syncQuestions({ ...d, points, log, sent: null, offered: null, questions: d.questions.filter((q) => q.slot !== null || !answered.has(q.id)) }, true);
}

// ---------- Text out ----------

export interface BriefSection { id: Section; title: string; lines: Point[]; open: string[] }

export function brief(d: Draft): BriefSection[] {
  const all = [...d.points, ...missingPoints(d)];
  return (Object.keys(SECTIONS) as Section[]).map((id) => {
    const here = all.filter((p) => sectionOf(p.slot) === id);
    return {
      id, title: SECTIONS[id],
      lines: here.filter((p) => p.status === "confirmed" || p.status === "added"),
      open: here.filter((p) => p.status === "unclear" || p.status === "missing").map((p) => p.label),
    };
  });
}

export function checklist(d: Draft) {
  const all = [...d.points, ...missingPoints(d)].filter((p) => ["deliverables", "features", "content"].includes(sectionOf(p.slot)));
  return all.flatMap((p) => {
    const agreed = p.status === "confirmed";
    const names = agreed || p.status === "added" ? (p.status === "confirmed" && p.items) || [`${p.label}: ${p.value}`] : [p.label];
    return names.map((name) => ({ name, agreed, note: agreed ? "" : p.status === "added" ? "Added by you" : "TBC" }));
  }).sort((a, b) => Number(b.agreed) - Number(a.agreed));
}

export const badge = (p: Point) =>
  p.source === "you" ? "Added by you" : (p.source === "reply" ? "From client reply" : "From request") + (p.approx && p.status === "confirmed" ? ", approximate" : "");

export const ownTerms = (terms: string) => terms.split("\n").map((t) => t.trim()).filter(Boolean);

/** The same points, grouped the way a quote needs them. */
export function scope(d: Draft, terms: string) {
  const all = [...d.points, ...missingPoints(d)];
  return {
    included: all.filter((p) => p.status === "confirmed"),
    mine: [...all.filter((p) => p.status === "added").map((p) => `${p.label}: ${p.value}`), ...ownTerms(terms)],
    open: all.filter((p) => p.status === "unclear" || p.status === "missing"),
  };
}

export function scopeText(d: Draft, terms: string, md = false) {
  const h = (s: string, n: number) => (md ? `${"#".repeat(n)} ${s}` : s);
  const dash = md ? "- " : "";
  const { included, mine, open } = scope(d, terms);
  const { settled, total } = readiness(d);
  return [
    h(`Scope: ${TYPES[d.type]}`, 1), `${settled} of ${total} decisions settled`, "",
    h("Included, confirmed by the client", 2),
    ...(included.length ? included.map((p) => `${dash}[x] ${p.label}: ${p.value} (${badge(p)}: “${mask(p.quotes.join(", "))}”)`) : ["- Nothing yet"]), "",
    ...(mine.length ? [h("Proposed by me", 2), ...mine.map((t) => `- ${t}`), ""] : []),
    h("To be confirmed", 2),
    ...(open.length ? open.map((p) => `${dash}[ ] ${p.label}`) : ["- Nothing. Every decision is settled."]),
  ].join("\n");
}

export function briefText(d: Draft, terms: string, md = false) {
  const h = (s: string, n: number) => (md ? `${"#".repeat(n)} ${s}` : s);
  const out = [h(`Project brief: ${TYPES[d.type]}`, 1), ""];
  for (const s of brief(d)) {
    out.push(h(s.title, 2));
    for (const p of s.lines) out.push(`- ${p.label}: ${p.value} (${badge(p)})`);
    for (const o of s.open) out.push(`- ${o}: To be confirmed`);
    if (!s.lines.length && !s.open.length) out.push("- To be confirmed");
    out.push("");
  }
  out.push(h("Deliverables checklist", 2));
  for (const i of checklist(d)) out.push(`${md ? "- " : ""}[${i.agreed ? "x" : " "}] ${i.name}${i.note && ` (${i.note})`}`);
  const own = ownTerms(terms);
  if (own.length) out.push("", h("My terms", 2), ...own.map((t) => `- ${t}`));
  return out.join("\n");
}

export type Style = "whatsapp" | "hinglish" | "email" | "plain";

// Opening lines when asking, then when some points are assumed.
const OPEN: Record<Style, [string, string]> = {
  whatsapp: [
    "Hi! A few quick questions so I can quote this properly. Please reply with the numbers.",
    "Hi! To save you time, I have written down what I will assume. Reply “Looks good” if those are right, or send the number and your change.",
  ],
  hinglish: [
    "Hi! Message ke liye thanks. Sahi quote dene ke liye bas yeh cheezein confirm kar dijiye. Number ke saath reply kar dein.",
    "Hi! Message ke liye thanks. Time bachane ke liye maine kuch cheezein assume ki hain. Sab sahi hai toh “Looks good” reply kar dein. Kuch badalna ho toh number ke saath likh dein.",
  ],
  email: [
    "Subject: A few questions before I send your quote\n\nHello,\n\nThank you for your message. Before I send a quote, I would like to check a few details. Please reply under each number.",
    "Subject: Please check these points before I send your quote\n\nHello,\n\nThank you for your message. To save you time, I have written down what I will assume. Reply “Looks good” if those are right, or write your change under the number.",
  ],
  plain: ["", ""],
};
const CLOSE: Record<Style, string> = {
  whatsapp: "",
  hinglish: "Confirm hote hi quote mil jayega. Thanks!",
  email: "Once I have these I can confirm the scope and the price.\n\nThank you",
  plain: "",
};

export function questionsText(questions: Question[], style: Style, packages: Package[] = []) {
  const list = questions.map((q, i) => {
    const options = q.options?.length ? "\n" + q.options.map((o, j) => `   (${letter(j)}) ${o}`).join("\n") : "";
    return `${i + 1}. ${q.text}${options}`;
  });
  const assumed = questions.filter((q) => q.assume).length;
  const asked = assumed && assumed < questions.length
    ? style === "hinglish" ? "Jin points mein sawaal hai, unka answer zaroor dein." : style === "plain" ? "" : "The points written as questions still need your answer."
    : "";
  const offer = packages.length
    ? [style === "hinglish" ? "Ya ek ready package choose karke reply karein, jaise “Package A”:" : "Or choose a ready package and reply with its name, like “Package A”:",
      ...packages.map((p, i) => `Package ${packCode(i)}: ${packLine(p)}`)].join("\n")
    : "";
  const body = style === "plain" ? [list.join("\n")] : list;
  return [[OPEN[style][assumed ? 1 : 0], asked].filter(Boolean).join(" "), ...body, offer, CLOSE[style]].filter(Boolean).join("\n\n");
}

import { askedBy, askOf, ASSUME, CHECKLISTS, SECTIONS, SLOTS, TYPES } from "./checklists.ts";
import { addedThing, closeMatch, leftOutNot, saysMore, shortMatch } from "./evidence.ts";
import { guideFor } from "./know.ts";
import { approxAt, clauseAt, clientOnly, softWord } from "./lexicon.ts";
import { slotFor, TOPICS } from "./topics.ts";
import type { Ask, Draft, Extraction, Guide, Package, Point, ProjectType, Question, Report, Section, Span } from "./types.ts";

export const MAX_QUESTIONS = 7;

const uid = () => crypto.randomUUID();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Finds a quote in the request. Case, spacing and quote marks may differ; nothing else may.
 * Matches whole words only, so "25" never matches inside "250".
 * Use evidenceAt where the client's own text is shown afterwards: it also forgives a typo.
 */
/**
 * I1c. Every place the client wrote these exact words. A quote they wrote twice has two, and the
 * point that owns it decides which one it means, rather than always taking the first.
 */
export function everyAt(quote: string, text: string): Span[] {
  // ponytail: a pattern this long overflows the stack in some engines, so a very long quote must match exactly.
  if (quote.length > 2000) {
    const words = quote.trim(), start = text.indexOf(words), end = start + words.length;
    return start < 0 || /[\p{L}\p{N}]$/u.test(text.slice(Math.max(0, start - 2), start)) || /^(?:[\p{L}\p{N}]|[.,]\d)/u.test(text.slice(end, end + 2)) ? [] : [{ start, end }];
  }
  const body = quote.trim().split(/\s+/).map((w) => escape(w).replace(/['’]/g, "['’]").replace(/["“”]/g, '["“”]')).join("\\s+");
  if (!body) return [];
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}]|[.,]\\d)`, "giu");
  return [...text.matchAll(re)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
}

export function locate(quote: string, text: string): Span | null {
  return everyAt(quote, text)[0] ?? null;
}

/**
 * I1c. Of several places the client wrote the same words, the one this point means: the first that
 * starts at or after the quote before it, and otherwise the nearest, so a reading given out of order
 * still lands somewhere sensible instead of always on the first.
 */
export function nearest(places: Span[], after: number): Span {
  return places.find((s) => s.start >= after)
    ?? places.reduce((best, s) => (Math.abs(s.start - after) < Math.abs(best.start - after) ? s : best));
}

/** Where the client wrote this, also when the quote was copied with a corrected typo. Show the text at this place, not the copy. */
// I1c: shortMatch is the last resort, for the two word quotes closeMatch will not look at.
export const evidenceAt = (quote: string, text: string) => locate(quote, text) ?? closeMatch(quote, text) ?? shortMatch(quote, text);

/** Hides personal data without changing any position, so spans still fit the original. */
export const mask = (text: string) =>
  text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]*[^\s@.,;:!?)]/g, (s) => "•".repeat(s.length))
    .replace(/\b(?:https?:\/\/|www\.)\S*[^\s.,;:!?)]/gi, (s) => "•".repeat(s.length))
    // A link the client wrote without http:// or www., such as "mybakery.com/menu". The ending must be
    // lower case, so a missing space after a full stop ("our site.In Pune") is left alone.
    .replace(/\b[A-Za-z0-9][A-Za-z0-9-]*(?:\.[A-Za-z0-9-]+)*\.(?:com|net|org|info|online|store|shop|site|tech|dev|app|biz|xyz|co|in|io|me|ai|uk|us)\b(?:\/\S*[^\s.,;:!?)])?/g, (s) => "•".repeat(s.length))
    .replace(/\+?\d(?:[\s()-]*\d){9,}/g, (s) => "•".repeat(s.length));

const NUMBERS = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
export const figures = (s: string) => [...s.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => m[0].replace(/,/g, ""));
/** False when the text has a figure that its source does not. "five" counts as 5. */
export function sameFigures(text: string, source: string) {
  const known = new Set([...figures(source), ...NUMBERS.flatMap((w, i) => (new RegExp(`\\b${w}\\b`, "i").test(source) ? [String(i)] : []))]);
  return figures(text).every((f) => known.has(f));
}

/** Nothing becomes Confirmed here unless every quote is in the text and none of them is vague. */
export function createDraft(text: string, extraction: Extraction, quoted = clientOnly(text)): Draft {
  let dropped = 0;
  const points: Point[] = [];
  for (const [i, p] of extraction.points.entries()) {
    // I1c: a point's own quotes are placed in the order it wrote them, each choosing the occurrence
    // nearest the one before it. The choice is never carried from one point to the next: across points
    // it cannot tell a second mention from the email signature at the bottom of the message.
    const spans: Span[] = [];
    for (const q of p.quotes) {
      const places = everyAt(q, quoted);
      const found = places.length
        ? (spans.length ? nearest(places, spans[spans.length - 1].end) : places[0])
        : (closeMatch(q, quoted) ?? shortMatch(q, quoted));
      if (found) spans.push(found);
    }
    if (!spans.length || !SECTIONS[sectionOf(p.slot)]) { dropped++; continue; }
    // Show the client's own text at that spot, never the copy we were given.
    const quotes = spans.map((s) => text.slice(s.start, s.end));
    const point: Point = { ...p, id: `p${i}`, spans, quotes, source: "request" };
    // Details outside the checklist each get a slot, so each can have its own question and answer.
    if ((extraction.engine === "model" || extraction.engine === "own") && !SLOTS[p.slot]) point.slot = `${p.slot}:${i}`;
    if (p.status === "confirmed") {
      // A value that says more than the client wrote is replaced by their words.
      if (!p.value || !sameFigures(p.value, quotes.join(" ")) || saysMore(p.value, quotes.join(" "))) point.value = quotes.join(", ");
      // The copy counts too, so a vague word with a typo is still a vague word.
      const soft = [...quotes, ...p.quotes].map(softWord).find(Boolean), not = spans.map((s) => leftOutNot(quoted, s)).find(Boolean);
      // I1a: a value may not name a deliverable or feature the client never mentioned.
      const added = addedThing(point.value ?? "", quoted);
      if (spans.length < p.quotes.length) Object.assign(point, { status: "unclear", reason: "Part of the evidence is not in the request." });
      else if (soft) Object.assign(point, { status: "unclear", reason: `"${soft}" leaves this open.` });
      else if (not) Object.assign(point, { status: "unclear", reason: `"${not}" stands right beside these words.` });
      // Their words replace it, because something they never asked for must not stay on the card.
      else if (added) Object.assign(point, { status: "unclear", reason: `The request does not mention "${added}".`, value: quotes.join(", ") });
    }
    const rough = spans.map((s) => approxAt(text, s.start, s.end));
    if (point.status === "unclear" && spans.length === p.quotes.length && rough.every(Boolean)) point.approx = rough.join(", ");
    points.push(point);
  }
  const found = (list: string[]) => list.map((q) => evidenceAt(q, quoted)).filter((s) => s !== null);
  const { guide, gaps, asides } = extraction;
  return syncQuestions({
    text, engine: extraction.engine, type: extraction.projectType, points, skipped: [], questions: [], sent: null, log: [], dropped,
    asides: found(asides ?? []),
    gaps: gaps?.map(({ section, label, affects, why, question }, i) => ({ ...question, slot: `own:${section}:g${i}`, label, why, rank: ({ price: 1, start: 2, quality: 3 } as const)[affects] })),
    guide: guide && {
      ...guide,
      summary: knownOnly(guide.summary, quoted),
      risks: guide.risks.map((r) => ({ ...r, quotes: found(r.quotes).map((s) => text.slice(s.start, s.end)) })),
    },
  });
}

const CLAUSE = /^\s*(?:[,;:(–-]|(?:and|also|plus|with|but|or|aur|lekin|bhi)\s)|[,;]\s*$/i;
/**
 * Parts of the client's message that no point and no aside uses, so nothing is left out in silence.
 * A whole sentence counts from three words, and so does a clause of its own in a partly used one
 * (", list print ho jaye", "and a booking form"). Other leftovers are mostly filler and count from seven.
 */
/**
 * An aside phrased as something the client asks of the freelancer. Most asides are pleasantries, but a user test found a
 * requirement filed as one ("It would also help if you are able to identify the common areas they are found in"), and it
 * left the brief without a trace. Of the 89 asides of six words or more in the check set and the examples, 5 read like
 * this, and all 5 ask for something. They are offered as text left over, so the freelancer decides where they go.
 */
const ASKS = /\b(?:if you (?:are able to|can|could)|(?:can|could|would) you|(?:it )?would (?:also )?(?:help|be (?:great|nice|good))|please (?:also )?(?:add|make|include|identify|show)|i(?:'d| would) (?:also )?like|we(?:'d| would) (?:also )?like|also need|should also)\b/i;
const asks = (text: string, s: Span) => { const a = text.slice(s.start, s.end); return a.split(/\s+/).filter(Boolean).length >= 6 && ASKS.test(a); };

export function unused(d: Draft): Span[] {
  const text = clientOnly(d.text).replace(/^\s*(?:client|customer)\s*:/gim, (s) => " ".repeat(s.length));
  const taken = [...d.points.flatMap((p) => p.spans), ...(d.ignored ?? []), ...(d.asides ?? []).filter((s) => !asks(d.text, s))];
  const count = (s: string) => s.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*/gu)?.length ?? 0;
  return [...text.matchAll(/(?:[^.!?\n]|[.](?=\S)|(?<=\b(?:dr|mr|mrs|ms|prof|rs|no|approx|vs))[.])+/gi)].flatMap((m) => {
    const end = m.index + m[0].length;
    const inside = taken.filter((s) => s.start < end && s.end > m.index).sort((a, b) => a.start - b.start);
    const parts: Span[] = [];
    let at = m.index;
    for (const s of [...inside, { start: end, end }]) {
      if (s.start > at) parts.push({ start: at, end: s.start });
      at = Math.max(at, s.end);
    }
    return parts.filter((s) => {
      const raw = text.slice(s.start, s.end);
      return count(raw) >= (!inside.length || CLAUSE.test(raw) ? 3 : 7);
    }).map((s) => {
      const raw = text.slice(s.start, s.end);
      return { start: s.start + raw.search(/[\p{L}\p{N}₹$]/u), end: s.start + raw.replace(/[\s,;:(–-]+$/, "").length };
    });
  });
}

/** Leaves out each sentence with a figure that is not in the source. "Dr." and the like do not end a sentence. */
export const knownOnly = (text: string, source: string) => text.split(/(?<=[.!?])(?<!\b(?:Dr|Mr|Mrs|Ms|Rs|St|Prof|No|approx)\.)\s+/i).filter((s) => sameFigures(s, source)).join(" ");
/** Starts a quote after "and" or "so". What is left is still the client's exact wording. */
export const tidy = (quote: string) => quote.replace(/^(?:and|but|also|so|then|aur)\s+(?=\S+\s)/i, "");
/** Only tells two texts apart. It protects nothing. */
export const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i); return (h >>> 0).toString(36) + s.length.toString(36); };
/** Changes when a fact does. Phone numbers and emails are left out, so a brief link keeps its report. */
export const factsKey = (d: Draft) => hash(mask(JSON.stringify([d.type, d.skipped, d.points.map((p) => [p.label, p.value, p.status])])));
export const freshReport = (d: Draft): Report | undefined => (d.report?.key === factsKey(d) ? d.report : undefined);
/** The report written for these facts, or the built-in plan */
export const guideOf = (d: Draft): Guide | undefined => freshReport(d)?.guide ?? d.guide;

/** Puts an unused part into the brief as something the client said that nobody has settled. */
export const includePart = (d: Draft, span: Span) =>
  syncQuestions({ ...d, points: [...d.points, { id: uid(), slot: "own:overview", label: "Also mentioned", status: "unclear", quotes: [d.text.slice(span.start, span.end)], spans: [span], source: "request", reason: "You added this from the message. Confirm it if it is plain." }] });
export const ignorePart = (d: Draft, span: Span): Draft => ({ ...d, ignored: [...(d.ignored ?? []), span] });

const has = (points: Point[], slot: string, ...statuses: Point["status"][]) =>
  points.some((p) => p.slot === slot && statuses.includes(p.status));

interface Info extends Ask { label: string; rank: 1 | 2 | 3; why?: string }

/** What a slot is called and how to ask about it. Undefined when there is nothing to ask. */
export function slotInfo(d: Draft, slot: string): Info | undefined {
  const std = SLOTS[slot];
  if (std) return { label: std.label, rank: std.rank, ...askOf(d.type, slot) };
  const own = d.points.find((p) => p.slot === slot && p.question);
  return d.gaps?.find((g) => g.slot === slot) ?? (own && { ...own.question!, label: own.label, rank: 2 });
}

const needed = (d: Draft) => [...CHECKLISTS[d.type], ...(d.gaps ?? []).map((g) => g.slot)].filter((s) => !d.skipped.includes(s));

export const missingPoints = (d: Draft): Point[] =>
  needed(d).filter((s) => !d.points.some((p) => p.slot === s)).map((s) => {
    const { label, why } = slotInfo(d, s)!;
    return { id: `missing-${s}`, slot: s, label, reason: why, status: "missing", quotes: [], spans: [], source: "request" };
  });

/** Counts the checklist, the extra decisions and whatever else the client raised. */
export function readiness(d: Draft) {
  const raised = d.points.filter((p) => p.source !== "you" && slotInfo(d, p.slot)).map((p) => p.slot);
  const slots = [...new Set([...needed(d), ...raised])];
  const settled = slots.filter((s) => has(d.points, s, "confirmed") && !has(d.points, s, "unclear", "added")).length;
  return { total: slots.length, settled, percent: slots.length ? Math.round((settled / slots.length) * 100) : 100 };
}

/** Too little was said for a brief to be worth reading yet. */
export const isSparse = (d: Draft) => new Set(d.points.map((p) => p.slot)).size < 3;

/** Keeps the question list, and the own reader's plan, in step with what is still open. Keeps the user's edits. */
export function syncQuestions(d: Draft, refill = false): Draft {
  const order = CHECKLISTS[d.type];
  const all = [...d.points, ...missingPoints(d)];
  const open = [...new Set(all.filter((p) => p.status !== "confirmed").map((p) => p.slot))].filter((s) => slotInfo(d, s));
  // Something the client raised but left vague moves up one tier.
  const score = (s: string) => {
    const raised = has(d.points, s, "unclear");
    const at = order.indexOf(s);
    return (slotInfo(d, s)!.rank - (raised ? 1 : 0)) * 1000 + (raised ? 0 : 500) + (at < 0 ? 99 : at);
  };
  open.sort((a, b) => score(a) - score(b));

  const custom = d.questions.filter((q) => q.slot === null);
  const kept = new Map(d.questions.map((q) => [q.slot, q]));
  let room = MAX_QUESTIONS - custom.filter((q) => q.on).length - (refill ? 0 : open.filter((s) => kept.get(s)?.on).length);
  const questions = open.map((slot): Question => {
    const old = kept.get(slot);
    if (old && !refill) return old;
    const own = d.points.find((p) => p.slot === slot && p.status === "unclear" && p.question)?.question;
    const { text, options, yesNo } = own ?? slotInfo(d, slot)!;
    // Wording that came from another field changes with the field. The freelancer's own wording stays.
    const edited = old && !(SLOTS[slot] && askedBy(slot, old.text));
    return { id: slot, slot, text, options, yesNo, ...(old && { assume: old.assume, removed: old.removed }), ...(edited && { text: old.text, options: old.options }), on: !old?.removed && room-- > 0 };
  });
  return { ...d, questions: [...questions, ...custom], ...(d.engine === "own" ? { guide: guideFor(d.type, d.points) } : d.engine === "model" && { guide: { ...guideFor(d.type, d.points.map((p) => (SLOTS[p.slot] ? { ...p, label: SLOTS[p.slot].label } : p))), ...(d.guide?.summary && { title: d.guide.title, summary: d.guide.summary }) } }) };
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

/** Files a point under another topic, or takes it out when it has nothing to do with the project. */
export function movePoint(d: Draft, p: Point, topic: string): Draft {
  if (topic === "aside") return syncQuestions({ ...d, points: d.points.filter((x) => x.id !== p.id), ignored: [...(d.ignored ?? []), ...p.spans] });
  const at = slotFor(topic, d.type), std = SLOTS[topic];
  return replace(d, p.id, {
    ...p, slot: SLOTS[at] ? at : `${at}:${uid()}`, label: at === topic ? SLOTS[at].label : TOPICS[topic].label, items: undefined, changed: true,
    // Only the filing was in doubt, and that is now settled.
    ...(p.plain && p.status === "unclear" && !p.quotes.some(softWord) && { status: "confirmed", value: p.value ?? p.quotes.join(", "), plain: undefined }),
    question: !SLOTS[at] && std ? { text: std.ask, options: std.options, yesNo: std.yesNo } : undefined,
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

/** The reader was not sure about these, so the freelancer confirms them. */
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

/** The answers to "You wrote “maybe a blog”. Should this be part of the project now?" */
export const NOW = ["Yes, now", "Later", "No"];
export const asksNow = (q: Ask) => q.options?.join() === NOW.join();
/** "Maybe a blog later" is about a blog. */
const subject = (s: string) => {
  const bare = s.replace(/[?.!\s]+$/, "")
    .replace(/^(?:(?:and|also|plus|aur|maybe|perhaps|possibly|probably|shayad|later|(?:can|could|will|would) (?:you|we)|we (?:can|could|may|might|will|would)|(?:we|i)['’](?:ll|d)|add|include|have|do)[\s,]+)+/i, "")
    .replace(/(?:[\s,]+(?:later(?: on)?|at some point|in (?:the )?future|eventually|baad mein|too|as well|maybe|perhaps|if possible))+$/i, "");
  const out = bare.length > 2 ? bare : s;
  return out.charAt(0).toUpperCase() + out.slice(1);
};

const YES = /^(?:yes|yeah|yep|yup|haan|ha|ok|okay|sure|fine|agreed|confirmed|correct|perfect|(?:looks|sounds|all) (?:good|fine|ok|okay|correct)|sab (?:sahi|theek|thik) hai)$/;
const NO = /^(?:no|nope|nahi)$/;
// Accepts every assumption at once, so a passing "ok" is not enough.
const ALL_GOOD = /^(?:(?:yes|ok|okay|hi|thanks) )?(?:(?:it |this |everything |all )?(?:looks|sounds) (?:good|fine|ok|okay|correct)|all good|agreed|confirmed|sab (?:sahi|theek|thik) hai)$/;
const bareWords = (s: string) => s.toLowerCase().replace(/[().,!\s]+/g, " ").trim();

export function judge(q: Question, answer: string, lenient: boolean): Pick<Match, "value" | "firm" | "reason" | "approx"> {
  const bare = bareWords(answer);
  if (q.assume && YES.test(bare)) return { value: q.assume, firm: true };
  if (q.assume && NO.test(bare)) return { value: answer, firm: false, reason: "They turned down your assumption but did not say what they want." };
  const picked = q.options?.find((o, i) => bare === letter(i) || bare === `option ${letter(i)}` || bare === o.toLowerCase());
  if (picked) return { value: picked, firm: true };
  if (asksNow(q) && YES.test(bare)) return { value: NOW[0], firm: true };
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
    const cue = q.slot && SLOTS[q.slot]?.cue;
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
    // "Budget: Yes" says nothing. "Is ₹30,000 the most you want to spend? Yes" does.
    const whole = q.slot && SLOTS[q.slot] && !askedBy(q.slot, q.text) && /^(?:is|are|do|does|should|can|will)\b.*\?$/i.test(q.text) && (q.options?.includes(value) || /^(?:yes|no)$/i.test(value));
    const label = (!whole && q.slot && slotInfo(d, q.slot)?.label) || q.text;
    const before = q.slot && points.find((p) => p.slot === q.slot && p.status !== "confirmed");
    const about = asksNow(q) && points.filter((p) => p.slot === slot && p.status === "unclear" && p.question && asksNow(p.question)).sort((a, b) => +(b.question!.text === q.text) - +(a.question!.text === q.text))[0];
    // The answer is about one thing the client wrote, so it keeps that thing and leaves the rest of the topic alone.
    if (about) {
      const thing = subject(about.value ?? about.quotes.join(", "));
      const out = value === NOW[1] ? "For later" : value === NOW[2] ? "Not wanted" : "";
      const next: Point = firm
        ? { id: uid(), slot: out ? `own:constraints:${uid()}` : slot, label: out || (slot === "features" ? "Feature" : about.label), value: out || value === NOW[0] ? thing : `${thing}: ${value}`, status: "confirmed", quotes: [answer], spans: about.spans, source: "reply", answer: { question: q.text, text: answer } }
        : { ...about, reason };
      points = points.map((p) => (p === about ? next : p));
      log.push(`${at}  ${thing}: ${firm ? value : `still Unclear. ${reason}`}`);
      continue;
    }
    const was = before ? (before.status === "added" ? "Added by you" : "Unclear") : "Missing";
    const point: Point = { id: uid(), slot, label, value, status: firm ? "confirmed" : "unclear", quotes: [answer], spans: [], source: "reply", reason, approx, answer: { question: q.text, text: answer } };
    // Outside the checklist the question lives on the point, and a vague answer has to be asked again.
    if (!SLOTS[slot] && before) point.question = before.question;
    // The answer takes the place of whatever was open. Facts already confirmed stay.
    // A wish such as "maybe a blog" has its own question, so it stays until that is answered.
    points = [...points.filter((p) => !(q.slot && p.slot === q.slot && p.status !== "confirmed") || (p.status === "unclear" && p.question && asksNow(p.question))), point];
    log.push(`${at}  ${firm ? `${label}: ${was} to Confirmed` : `${label}: still Unclear. ${reason}`}`);
  }
  const answered = new Set(matches.map((m) => m.question.id));
  // The package the client chose takes the place of the one that was suggested.
  return syncQuestions({ ...d, ...(picked && { quote: undefined }), points, log, sent: null, offered: null, questions: d.questions.filter((q) => !answered.has(q.id) || (q.slot !== null && !asksNow(q))) }, true);
}

// ---------- Text out ----------

export interface BriefSection { id: Section; title: string; lines: Point[]; open: Point[] }

export function brief(d: Draft): BriefSection[] {
  const all = [...d.points, ...missingPoints(d)];
  return (Object.keys(SECTIONS) as Section[]).map((id) => {
    const here = all.filter((p) => sectionOf(p.slot) === id);
    return {
      id, title: SECTIONS[id],
      lines: here.filter((p) => p.status === "confirmed" || p.status === "added"),
      open: here.filter((p) => p.status === "unclear" || p.status === "missing"),
    };
  });
}

export function checklist(d: Draft) {
  const all = [...d.points, ...missingPoints(d)].filter((p) => ["deliverables", "features", "content"].includes(sectionOf(p.slot)));
  return all.flatMap((p) => {
    const agreed = p.status === "confirmed";
    const names = agreed || p.status === "added" ? (p.status === "confirmed" && p.items) || [`${named(p)} ${p.value}`] : [p.label];
    return names.map((name) => ({ name, agreed, note: agreed ? "" : p.status === "added" ? "Added by you" : "TBC" }));
  }).sort((a, b) => Number(b.agreed) - Number(a.agreed));
}

export const badge = (p: Point) =>
  p.source === "you" ? "Added by you" : (p.noted ? "Client’s answer, noted by you" : p.source === "reply" ? "From client reply" : "From request") + (p.approx && p.status === "confirmed" ? ", approximate" : "");

/** A question used as a label already has its mark. */
export const named = (p: Point) => (p.label.endsWith("?") ? p.label : `${p.label}:`);
const said = (quotes: string[]) => quotes.map((q) => `“${mask(q)}”`).join(", ");

export const ownTerms = (terms: string) => terms.split("\n").map((t) => t.trim()).filter(Boolean);

/** The same points, grouped the way a quote needs them. */
export function scope(d: Draft, terms: string) {
  const all = [...d.points, ...missingPoints(d)];
  return {
    included: all.filter((p) => p.status === "confirmed"),
    mine: [...all.filter((p) => p.status === "added").map((p) => `${named(p)} ${p.value}`), ...ownTerms(terms)],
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
    ...(included.length ? included.map((p) => `${dash}[x] ${named(p)} ${p.value} (${badge(p)}${p.quotes.length ? `: “${mask(p.quotes.join(", "))}”` : ""})`) : ["- Nothing yet"]), "",
    ...(mine.length ? [h("Proposed by me", 2), ...mine.map((t) => `- ${t}`), ""] : []),
    h("To be confirmed", 2),
    ...(open.length ? open.map((p) => `${dash}[ ] ${p.label}`) : ["- Nothing. Every decision is settled."]),
  ].join("\n");
}

export function briefText(d: Draft, terms: string, md = false) {
  const h = (s: string, n: number) => (md ? `${"#".repeat(n)} ${s}` : s);
  const guide = guideOf(d), out = [h(`Project brief: ${guide?.title || TYPES[d.type]}`, 1), ""];
  if (guide?.summary) out.push(guide.summary, "");
  for (const s of brief(d)) {
    out.push(h(s.title, 2));
    for (const p of s.lines) out.push(`- ${named(p)} ${p.value} (${badge(p)})`);
    for (const p of s.open) out.push(`- ${p.label}: To be confirmed${p.quotes.length ? ` (${badge(p)}: ${said(p.quotes)})` : p.noted ? ` (${badge(p)}: ${mask(p.value ?? "")})` : ""}`);
    if (!s.lines.length && !s.open.length) out.push("- To be confirmed");
    out.push("");
  }
  out.push(h("Deliverables checklist", 2));
  for (const i of checklist(d)) out.push(`${md ? "- " : ""}[${i.agreed ? "x" : " "}] ${i.name}${i.note && ` (${i.note})`}`);
  const own = ownTerms(terms);
  if (own.length) out.push("", h("My terms", 2), ...own.map((t) => `- ${t}`));
  return out.join("\n");
}

/** The freelancer's own working notes. Kept out of the brief, which may go to the client. */
export function planText(d: Draft, _terms: string, md = false) {
  const g = guideOf(d);
  if (!g) return "";
  const h = (s: string, n: number) => (md ? `${"#".repeat(n)} ${s}` : s);
  const part = (title: string, lines: string[]) => (lines.length ? ["", h(title, 2), ...lines] : []);
  const dash = (list: string[]) => list.map((t) => `- ${t}`);
  return [
    h(`Work plan: ${g.title}`, 1), "Suggested by BriefReady. The client has not agreed to any of this.",
    ...part("Watch out for", g.risks.flatMap((r) => [`- ${r.title}: ${r.why}${r.quotes.length ? ` (${said(r.quotes)})` : ""}`, `  What to do: ${r.action}`])),
    ...part("Stages", g.plan.flatMap((s, i) => [`${i + 1}. ${s.stage}`, ...s.tasks.map((t) => `   - ${t}`)])),
    ...part("Get from the client", dash(g.needs)),
    ...part("State as not included", dash(g.excluded)),
    ...part("How to tell it is finished", dash(g.checks)),
  ].join("\n");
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

/**
 * I1b, highlighting in both directions. The points whose evidence lies inside a stretch of the client's
 * message, so a freelancer can select a sentence and see everything that rests on it, instead of hovering
 * one underlined fragment at a time. Touching at a single character does not count as overlapping, so
 * selecting up to the start of a quote does not light it.
 */
export function pointsInRange(points: Point[], from: number, to: number): string[] {
  const [start, end] = from <= to ? [from, to] : [to, from];
  if (start === end) return [];
  return points.filter((p) => p.spans.some((s) => s.start < end && s.end > start)).map((p) => p.id);
}

import { firmness, NO_LESSONS, projectType, segments, type Lessons, type Reader, type Segment, type Weights } from "./brain.ts";
import { CHECKLISTS, SLOTS } from "./checklists.ts";
import { gapsFor } from "./know.ts";
import { approxRe, clientOnly, findHedges, findVague, softWord } from "./lexicon.ts";
import { mask, NOW } from "./review.ts";
import { slotFor, TOPICS } from "./topics.ts";
import type { Ask, ExtractedPoint, Extraction, ProjectType } from "./types.ts";

let weights: Promise<Weights> | undefined;
/** The trained weights are part of the code. They are fetched once, when the first message is read. */
export const loadWeights = () =>
  (weights ??= import("./brain-weights.ts").then(
    ({ SCALE, VALUES }) => ({ scale: SCALE, values: Int8Array.from(atob(VALUES), (c) => c.charCodeAt(0)) }),
    (e) => { weights = undefined; throw e; },
  ));

/** Surer than this, and a firm statement counts as Confirmed. Below it, the freelancer confirms with one click. */
const SURE = 0.6;
/** A whole message of one short sentence that plainly asks for something, such as "I need an advertisement for Coca Cola".
 *  Asking the freelancer whether that is what is being made would be asking the obvious. */
const ASK_START = /^\s*(?:hi|hello|hey)?[\s,!.]*(?:i|we)?\s*(?:really\s+)?(?:need|want|would like|am looking for|are looking for|require)\b/i;
/** What follows the ask has to be a thing to make. "We need help" or "I need a developer" names no deliverable. */
const NOT_A_THING = /^\s*(?:(?:some|a|an|the|your|you|to)\s+)*(?:help|someone|somebody|something|anything|assistance|support|advice|guidance|info|information|quotes?|prices?|rates?|freelancers?|developers?|designers?|writers?|editors?|persons?|people|team|talk|call|chat|meeting|work|job|details?|more)\b/i;
const oneAsk = (message: string, sentence: string) => {
  const ask = ASK_START.exec(sentence);
  return !!ask && message.trim().replace(/[.!?\s]+$/, "") === sentence.trim().replace(/[.!?\s]+$/, "") && sentence.trim().split(/\s+/).length <= 12 && !NOT_A_THING.test(sentence.slice(ask[0].length));
};
/** Less sure than this, and the reader does not pretend to know the topic. */
const LOST = 0.2;

const LINK = /^(?:(?:(?:hi|hello|hey|namaste|dear)(?:\s+(?!i\b|we\b|need|want|can|there)\p{L}+)?(?=,)|hi|hello|hey|namaste|as you may know|and|but|also|plus|so|then|because|so that|with|which|where|aur|lekin|par|bhi|toh|kyunki|jisme|well|basically|please note that|just|subject:|re:)[\s,]+)+/iu;
const WANT = /^(?:(?:i|we)(?:['’](?:m|re|d|ve)| am| are| would| have)?\s+(?:also\s+|really\s+|currently\s+)?(?:been\s+)?(?:need|want|require|like|love|looking for|in need of|looking to (?:have|get)|prefer)|need|want|looking for|request for)\s+(?:to have\s+|to get\s+|you to\s+|someone (?:to|who can)\s+)?(?:(?:an?|some)\s+(?=\p{L}{3})|it\s+(?=by|before|within|in|to|on)\b)?/iu;
const CUT = /[\s,;:.–-]+$/;

/** The client's words without "and we also want a". Nothing is ever added. */
const tidy = (s: string, want: boolean) => {
  const bare = s.replace(LINK, ""), short = want ? bare.replace(WANT, "") : bare;
  const out = (short.length > 2 ? short : bare).replace(CUT, "");
  return out.charAt(0).toUpperCase() + out.slice(1);
};

const FIGURE = /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty|hundred|thousand|lakhs?)\b/i;
const EXACT_DAY = /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.?\s+\d{1,2}\b(?!\d)|\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/i;
const RANGE = /\d\s?(?:k|lakhs?)?\s?(?:-|–|to|se)\s?(?:₹|\$|£|€|rs\.?\s?)?\d/i;
/** Background. It is a fact about the client, so there is nothing to ask. */
const FACT = /^(?:about|situation|availability|avoid|existing|goals|material|place)$/;
/** The client has settled that this is not part of the job yet. */
const NOT_NOW = /\b(?:(?:but |just )?not (?:right )?now|not yet|abhi nahi|(?:in|for) (?:a |the )?(?:future|(?:next|second|later) phase)|phase (?:2|two|ii))\b/i;
const BUSINESS = /\b(?:run|own\w*|sell|shop|store|company|business|clinic|practice|school|studio|agency|firm|restaurant|cafe|bakery|hotel|brand|ngo|trust|organi[sz]ation|photographer|trainer|teacher|lawyer|doctor|founder|startup)\b/i;
const EXTRA = /^(?:(?:and|also|plus|aur|or)\s+)*(?:maybe|perhaps|possibly|shayad)\b/i;
const PAID = /\b(?:paid|last time|previous(?:ly)?|pichli baar)\b/i;
const REAL_ASK = /\b(?:portfolio|samples?|(?:previous|past|your) work|prices?|quot\w+|costs?|charges?|rates?|fees?|estimate|experience|call|meet|long|time\w*|proposal|process|approach|kitn[ae]|lagega|possible|ideas?|suggest\w*|advice)\b/i;

/** "How long will it take you?" asks for the freelancer's time or price. "Can you finish by May?" is about the client's date. */
const TO_YOU = /^(?:how (?:long|soon|quick(?:ly)?|fast|much|many (?:days|weeks|months))\b|when (?:can|could|will|would) (?:you|it|this|we)\b|what(?:['’]s| is| are| would| will| do)\b.*\b(?:you|your|cost|charges?|price|rates?|timeline|turnaround)\b|.*\bkitn[aei]\b.*\b(?:lag\w+|loge|lenge|charge|paisa|paise|time|din)\b)/i;
const THEIR_OWN = /\d|\b(?:by|before|within|until|our|my)\b|(?<!kab )\btak\b/i;

interface Doubt { reason: string; question?: Ask; meanings?: string[] }

/** Why a statement cannot count as settled yet, or undefined */
function doubt({ topic, text }: Segment, r: Reader): Doubt | undefined {
  const clip = text.length > 90 ? `${text.slice(0, 90).replace(/\s+\S*$/, "")} …` : text;
  const now: Ask = { text: `You wrote “${clip}”. Should this be part of the project now?`, options: NOW };
  const optional = /^(?:features|accounts|payments|integrations|pages|contact|language|seo|captions|assets|support|updates|platforms|store)$/.test(topic);
  const hedge = findHedges(text.replace(approxRe, " "))[0];
  if (/\?$/.test(text)) return { reason: "They ask this, so it is not decided.", question: optional ? now : undefined };
  if (hedge && topic === "deadline" && EXACT_DAY.test(text)) return { reason: `“${hedge}” leaves this open.`, question: { text: `You wrote “${clip}”. Is that date fixed, or can it move?`, options: ["Fixed", "It can move"] } };
  if (hedge) return { reason: `“${hedge}” leaves this open.`, question: optional ? now : undefined };
  if (FACT.test(topic)) return undefined;
  if (topic === "budget" || topic === "adspend") {
    if (!FIGURE.test(text)) return { reason: "No amount is given." };
    if (/\b(?:thinking|discuss|negotiab\w+|stretch|flexib\w+)\b/i.test(text)) return { reason: "They say this can still move.", question: { text: `You wrote “${clip}”. What is the most you can spend in total?` } };
    if (RANGE.test(text)) return { reason: "This is a range. It does not say what each end includes.", question: { text: `You mentioned “${clip}”. What is the most you can spend in total, and is it fixed?` } };
    if (/\bper\b|\beach\b|\bevery\b/i.test(text)) return undefined;
  }
  if (topic === "deadline" && !EXACT_DAY.test(text)) return { reason: "There is no exact date.", question: { text: `You wrote “${clip}”. Which exact date is that?` } };
  if (topic === "quantity" && !FIGURE.test(text)) return { reason: "No number is given." };
  if (/\bif\b/i.test(text)) return { reason: "“If” makes this depend on something else." };
  if (firmness(text, r) < 0.35) return { reason: "The wording sounds undecided.", question: optional ? now : undefined };
}

/** "a menu, a gallery and a contact page" is three pages. */
function listed(text: string) {
  const items = text.replace(LINK, "").replace(WANT, "").replace(/^.*?(?:(?:pages?|sections?|items?)\s*(?:like|such as|are|:|for|-)|\b(?:site|website|one) with)\s*/i, "")
    .split(/\s*(?:,|;|\band\b|&|\baur\b|\+)\s*/i).map((s) => s.replace(/^(?:an?|our|the|my|with|also)\s+/i, "").replace(CUT, "").trim()).filter(Boolean);
  return items.length > 1 && items.every((s) => s.split(/\s+/).length <= 3 && !/\d/.test(s)) ? items.map((s) => s.charAt(0).toUpperCase() + s.slice(1)) : undefined;
}

/** Cuts vague words out of a quote, so "a modern website" is firm about the website and open about the look. */
function around(text: string, words: string[]) {
  let parts = [text];
  for (const w of words) parts = parts.flatMap((p) => { const i = p.indexOf(w); return i < 0 ? [p] : [p.slice(0, i), p.slice(i + w.length)]; });
  return parts.map((p) => p.replace(LINK, "").replace(WANT, "").replace(/^[\s,;:.–-]*(?:(?:and|but|an?|the|very|more|or)\s+)*/i, "").replace(/(?:\s+(?:and|but|an?|the|very|more|look|is|be|or|with))*[\s,;:.–-]*$/i, ""))
    .filter((p) => /[\p{L}\p{N}]{3}/u.test(p));
}

/**
 * A settled statement with an open wish hung on the end: "Menu, gallery and a contact page,
 * maybe online orders later". The Round 1 proposal calls this splitting one point into a
 * Confirmed fact and an Unclear qualifier. Without it one "maybe" leaves the whole list open.
 * Returns the two parts, or undefined when the text is not of that shape.
 */
function splitAtHedge(text: string): [string, string] | undefined {
  const hedge = findHedges(text.replace(approxRe, " "))[0];
  if (!hedge) return undefined;
  // The hedge has to begin a clause of its own, so "we are thinking 25k" is never cut in two.
  const at = new RegExp(`[,;](?:\\s+(?:and|or|but|also|plus|aur)\\b)?\\s+(?:${hedge.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?![\\p{L}\\p{N}])`, "iu").exec(text);
  if (!at) return undefined;
  const head = text.slice(0, at.index).replace(CUT, ""), tail = text.slice(at.index + 1).trim();
  const words = (s: string) => s.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  if (words(head) < 3 || words(tail) < 2 || softWord(head)) return undefined;
  return [head, tail];
}

/**
 * "We need a website with our menu, a gallery and a contact page": the menu is a page like the other two,
 * but the reader keeps it with the website. When a list of pages follows straight after a comma,
 * what comes after "with" joins that list.
 */
function pagesAfterWith(found: Segment[], text: string): Segment[] {
  return found.map((s, i) => {
    const next = found[i + 1], prev = found[i - 1];
    const join = (a: Segment, b: Segment) => a.topic === "deliverable" && b.topic === "pages" && /^\s*,\s*$/.test(text.slice(a.end, b.start));
    const cut = (a: Segment) => { const at = /\swith\s+(?=\S)/i.exec(text.slice(a.start, a.end)); return at && at.index > 0 ? at : undefined; };
    if (next && join(s, next) && cut(s)) return { ...s, end: s.start + cut(s)!.index, text: text.slice(s.start, s.start + cut(s)!.index) };
    if (prev && join(prev, s) && cut(prev)) { const at = cut(prev)!, start = prev.start + at.index + at[0].length; return { ...s, start, text: text.slice(start, s.end) }; }
    return s;
  });
}

/** Reads a whole message. Every part of it ends up in a point or in the list of asides. */
export function readWith(whole: string, r: Reader, as?: ProjectType): Extraction {
  const text = clientOnly(mask(whole));
  const found = pagesAfterWith(segments(text, r), text);
  const type = as ?? projectType(found, r).type;
  const asides: string[] = [];
  const points = found.flatMap((raw): ExtractedPoint[] => {
    // "Maybe a blog" is an extra, not the thing being made.
    const toYou = /^(?:deadline|budget)$/.test(raw.topic) && TO_YOU.test(raw.text.replace(LINK, "")) && !THEIR_OWN.test(raw.text);
    const s = toYou ? { ...raw, topic: "ask", sure: 1 } : raw.topic === "deliverable" && EXTRA.test(raw.text) ? { ...raw, topic: "features" } : raw;
    const words = s.text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
    if (s.topic === "aside" || !words || (s.sure < 0.35 && words < 3) || (s.topic === "ask" && !toYou && !REAL_ASK.test(s.text))) { asides.push(s.text); return []; }
    if (s.sure < LOST) return [{ slot: "own:overview", label: "Also mentioned", status: "unclear", quotes: [s.text], value: tidy(s.text, false), reason: "BriefReady is not sure where this belongs. Move it, or confirm it as it is.", plain: true }];

    if (NOT_NOW.test(s.text) && !FACT.test(s.topic)) {
      const quotes = around(s.text, [...findVague(s.text).map((v) => v.quote), ...findHedges(s.text)]);
      if (quotes.length) return [{ slot: "own:constraints", label: "For later", status: "confirmed", quotes, value: tidy(quotes.join(", "), false) }];
    }
    const before = s.topic === "budget" && PAID.test(s.text);
    const slot = before ? "own:budget" : s.topic === "about" && type === "website" && BUSINESS.test(s.text) ? "purpose" : slotFor(s.topic, type);
    const label = before ? "Paid before" : slot === s.topic ? SLOTS[slot].label : TOPICS[s.topic].label;
    const base = { slot, label };
    if (s.topic === "ask") return [{ ...base, status: "confirmed", quotes: around(s.text, findVague(s.text).map((v) => v.quote).concat(findHedges(s.text))), value: tidy(s.text, false) }].filter((p) => p.quotes.length) as ExtractedPoint[];

    // In "the old theme, Clean Slate" the word is part of a story, not a wish. "Flexible" is about money only next to money.
    const vague = findVague(s.text).filter((v) => !FACT.test(s.topic) && (v.slot === s.topic || v.slot === "style" || v.slot === "tasks"));
    const soft = [...new Set(findVague(s.text).map((v) => v.quote))];
    const open = doubt(s, r);
    const out: ExtractedPoint[] = [];
    // A vague word about something else, such as "simple" in "a simple website", is a point of its own.
    for (const v of vague.filter((v, i) => v.slot !== s.topic && vague.findIndex((x) => x.quote === v.quote) === i)) {
      const at = slotFor(v.slot in TOPICS ? v.slot : "features", type);
      out.push({ slot: at, label: SLOTS[at]?.label ?? TOPICS[v.slot]?.label ?? "Style", status: "unclear", quotes: [v.quote], reason: `“${v.quote}” can be read more than one way.`, meanings: v.meanings, question: { text: `What does “${v.quote}” mean to you here? An example would help.`, options: v.meanings.slice(0, 4) } });
    }
    const own = vague.filter((v) => v.slot === s.topic);
    const fallback: Ask = SLOTS[s.topic] ? { text: SLOTS[s.topic].ask, options: SLOTS[s.topic].options, yesNo: SLOTS[s.topic].yesNo } : { text: `You wrote “${s.text}”. Can you tell me exactly what you need here?` };
    const ask = (q?: Ask) => q ?? (SLOTS[slot] || FACT.test(s.topic) ? undefined : fallback);

    if (own.length) {
      const meanings = [...new Set(own.flatMap((v) => v.meanings))].slice(0, 6);
      const names = [...new Set(own.map((v) => `“${v.quote}”`))].join(" and ");
      return [...out, { ...base, status: "unclear", quotes: [s.text], value: tidy(s.text, false), reason: `${names} can be read more than one way.`, meanings,
        question: s.topic === "style" ? { text: `What does ${names} mean to you here? An example would help.`, options: meanings.slice(0, 4) } : ask(open?.question) }];
    }
    const rough = [...s.text.matchAll(approxRe)][0];
    if (rough && !open) return [...out, { ...base, status: "unclear", quotes: [s.text.slice(rough.index)], value: tidy(s.text.slice(rough.index), false), reason: "An approximate figure. It does not say how far it can move.", question: ask() }];
    if (open) {
      const split = s.sure >= SURE && !FACT.test(s.topic) ? splitAtHedge(s.text) : undefined;
      if (split) {
        const [head, tail] = split;
        // The open part is a statement of its own, so it gets its own reason and its own question.
        const only = doubt({ ...s, text: tail }, r) ?? open;
        return [...out,
          { ...base, status: "confirmed", quotes: [head], value: tidy(head, true), items: /^(?:pages|assets)$/.test(s.topic) ? listed(head) : undefined },
          { ...base, status: "unclear", quotes: [tail], value: tidy(tail, false), ...only, question: ask(only.question) }];
      }
      return [...out, { ...base, status: "unclear", quotes: [s.text], value: tidy(s.text, true), ...open, question: ask(open.question) }];
    }

    const quotes = around(s.text, soft);
    if (!quotes.length) return out;
    const point: ExtractedPoint = { ...base, status: "confirmed", quotes: soft.length ? quotes : [s.text], value: soft.length && !FACT.test(s.topic) ? tidy(quotes.join(", "), true) : tidy(s.text, s.topic !== "avoid"), items: /^(?:pages|assets)$/.test(s.topic) ? listed(s.text) : undefined };
    const sure = s.sure >= (FACT.test(s.topic) ? 0.4 : SURE) || (s.topic === "deliverable" && oneAsk(text, s.text));
    return [...out, sure ? point : { ...point, status: "unclear", plain: true, reason: "BriefReady is not sure it filed this in the right place." }];
  });

  // "We need a website with a menu page" is about pages, and also says what is being made.
  if (!points.some((p) => p.slot === "deliverable")) {
    const made = points.find((p) => p.status === "confirmed" && /^(?:pages|features|tasks|platforms|assets|length|volume|quantity|deadline|budget)$/.test(p.slot) && p.quotes[0].search(SLOTS.deliverable.cue!) >= 0);
    const quote = made && [...made.quotes[0].matchAll(SLOTS.deliverable.cue!)][0][0];
    if (quote) points.unshift({ slot: "deliverable", label: SLOTS.deliverable.label, status: "confirmed", quotes: [quote], value: tidy(quote, false) });
  }

  // "Staff scan tickets offline" is a task, and also answers the question about the internet.
  for (const slot of CHECKLISTS[type]) {
    const { said, label } = SLOTS[slot];
    if (!said || points.some((p) => p.slot === slot)) continue;
    const quote = points.filter((p) => p.status === "confirmed" && !/^(?:Asked of you|Not wanted|For later|Paid before)$/.test(p.label)).flatMap((p) => p.quotes).find((q) => said.test(q));
    if (quote) points.push({ slot, label, status: "confirmed", quotes: [quote], value: tidy(quote, false) });
  }

  // Two different amounts or dates cannot both be right.
  for (const slot of ["budget", "deadline"]) {
    const same = points.filter((p) => p.slot === slot && p.status === "confirmed" && FIGURE.test(p.quotes.join(" ")));
    if (same.length > 1) for (const p of same) Object.assign(p, { status: "unclear", reason: `They also write “${same.find((o) => o !== p)!.quotes[0]}”.` });
  }
  return { engine: "own", projectType: type, points, asides, gaps: gapsFor(type, points, text) };
}

export const readOwn = async (text: string, lessons: Lessons = NO_LESSONS) => readWith(text, { weights: await loadWeights(), lessons });

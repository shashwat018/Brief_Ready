import { SLOTS } from "./checklists.ts";
import type { Span } from "./types.ts";

/**
 * Evidence Lock (I1). A model often corrects the client's spelling when it copies a quote. This finds the client's own
 * words all the same, and never accepts a quote with another number, date, currency or "not".
 */

const WORD = /\d(?:[\d.,:/–-]*\d)?\p{L}*|[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*|[₹$€£%+]/gu;
const NOT = /^(?:no|not|non|never|none|nothing|neither|nor|without|cannot|except|only|nahi|nahin|nai|mat|bina|.+n['’]t|(?:do|does|did|is|are|was|were|wo|ca|should|would|could|has|have|had)nt)$/i;
const COUNT = /^(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|hundreds?|thousands?|lakhs?|lacs?|crores?|millions?|half|once|twice|double|first|second|third|fourth|fifth)$/i;
const DATE = /^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|today|tomorrow|(?:hour|dai|week|month|year)ly|(?:day|week|month|year)s?)$/i;
const exact = (w: string) => !/^\p{L}/u.test(w) || NOT.test(w) || COUNT.test(w) || DATE.test(w);

interface Token { word: string; start: number; end: number; /** A sentence or line ends before this word */ stop: boolean }
function tokens(s: string): Token[] {
  let at = 0;
  return [...s.matchAll(WORD)].map((m) => {
    const t = { word: m[0].toLowerCase().replace(/’/g, "'"), start: m.index, end: m.index + m[0].length, stop: at > 0 && /[.!?;\n]/.test(s.slice(at, m.index)) };
    at = t.end;
    return t;
  });
}

/** One letter wrong, missing, added or swapped with its neighbour */
function oneSlip(a: string, b: string) {
  if (a.length > b.length) [a, b] = [b, a];
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (b.length > a.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/** True for "gallary" and "gallery". Not for "logo" and "logos", or "enable" and "unable": those say something else. */
const typo = (a: string, b: string) =>
  a[0] === b[0] && Math.min(a.length, b.length) > 4 && !exact(a) && !exact(b) && a !== `${b}s` && b !== `${a}s` && oneSlip(a, b);

/**
 * I1c. A two word quote where the model corrected one of the client's words. closeMatch needs three
 * words before it forgives anything, so "gallary page" was dropped rather than matched to
 * "gallery page", and a model reader produces short quotes constantly.
 *
 * One of the two words must still match exactly. That word is the anchor, and only its neighbour may
 * differ, which is stricter than letting either of two words slip. typo() refuses numbers, dates,
 * counts and negations, so "four pages" never finds "five pages" and "no blog" never finds "a blog".
 */
export function shortMatch(quote: string, text: string): Span | null {
  const q = tokens(quote);
  if (q.length !== 2) return null;
  const t = tokens(text);
  for (let i = 0; i + 1 < t.length; i++) {
    // The two words have to sit in one sentence, as they did when the client wrote them.
    if (t[i + 1].stop) continue;
    const left = t[i].word === q[0].word, right = t[i + 1].word === q[1].word;
    const fits = (left && (right || typo(q[1].word, t[i + 1].word))) || (right && typo(q[0].word, t[i].word));
    if (fits) return { start: t[i].start, end: t[i + 1].end };
  }
  return null;
}

/**
 * Finds a quote that differs from the text only by punctuation inside a sentence and by a typo in at most one word of four.
 * Same words, same order. Quotes under three words must match exactly.
 */
export function closeMatch(quote: string, text: string): Span | null {
  if (quote.length > 2000) return null;
  const q = tokens(quote), t = tokens(text);
  if (q.length < 3) return null;
  const most = Math.ceil(q.length / 4);
  let best: Span | null = null, fewest = most + 1;
  for (let i = 0; i + q.length <= t.length && fewest > 0; i++) {
    let slips = 0;
    for (let k = 0; k < q.length && slips < fewest; k++) {
      const a = q[k], b = t[i + k];
      if (k && a.stop !== b.stop) slips = Infinity;
      else if (a.word !== b.word) slips += typo(a.word, b.word) ? 1 : Infinity;
    }
    if (slips < fewest) { fewest = slips; best = { start: t[i].start, end: t[i + q.length - 1].end }; }
  }
  return best;
}

const MONEY: [string, RegExp][] = [["inr", /₹|\b(?:rs|inr|rupees?|rupaye)\b/i], ["usd", /\$|\b(?:usd|dollars?)\b/i], ["eur", /€|\b(?:eur|euros?)\b/i], ["gbp", /£|\b(?:gbp|pounds?)\b/i]];
const MONTHS = /\b(jan|feb|mar(?=ch\b|\b)|apr|may|jun|jul|aug|sep|oct|nov|dec|mon(?=day)|tue|wed|thu|fri|sat(?=ur|\b)|sun(?=day|\b))[a-z]*\b/gi;
const isNot = (s: string) => tokens(s).some((t) => NOT.test(t.word) && t.word !== "only");

/** True when a value names a currency, month or weekday that its quotes do not, or loses or adds a "not". */
export function saysMore(value: string, source: string) {
  const dates = (s: string) => [...s.matchAll(MONTHS)].map((m) => m[1].toLowerCase());
  return MONEY.some(([, re]) => re.test(value) && !re.test(source)) || dates(value).some((d) => !dates(source).includes(d)) || isNot(value) !== isNot(source);
}

/**
 * The "not" that stands right beside a quote and was left out of it: "need a blog" out of "we do not need a blog".
 * Hindi puts it after the thing: "blog nahi chahiye".
 */
export function leftOutNot(text: string, { start, end }: Span) {
  if (isNot(text.slice(start, end))) return undefined;
  const before = /(?<![\p{L}\p{M}])(not|never|without|cannot|\p{L}+n['’]t|no)(?:\s+[\p{L}\p{M}]+){0,2}\s+$/iu.exec(text.slice(Math.max(0, start - 60), start));
  const after = /^\s+(?:bhi\s+)?(nahi|nahin|nai|mat)(?![\p{L}\p{M}])/iu.exec(text.slice(end, end + 20));
  return (before ?? after)?.[1];
}

/**
 * I1a, the key noun check. A value is already refused when it holds a figure, a currency, a month, a
 * weekday or a "not" that its quote does not. It was not refused when it held a thing to make.
 *
 * The checklists already carry a curated cue for each slot, written to find that slot mentioned in a
 * client's message. Those cues are the vocabulary of deliverables and features this product knows
 * about, so they are what the check reads, rather than a list kept by hand.
 */
const MAKES = new Set(["overview", "deliverables", "features", "content"]);

function mentioned(text: string): Set<string> {
  const found = new Set<string>();
  for (const slot of Object.values(SLOTS)) {
    // Only the sections that describe what gets made. Money and dates are held exact by sameFigures
    // already, and reading their cues here would refuse a budget for naming a number.
    if (!slot.cue || !MAKES.has(slot.section)) continue;
    for (const [hit] of text.matchAll(slot.cue)) {
      // A hit that starts with a figure is a quantity, not a thing. sameFigures already holds those exact.
      if (/^\d/.test(hit)) continue;
      found.add(hit.toLowerCase().replace(/\s+/g, " ").replace(/s$/, ""));
    }
  }
  return found;
}

/**
 * The deliverable or feature a value names that the client's message never does. Undefined when every
 * such thing in the value is one the client mentioned themselves.
 */
export function addedThing(value: string, message: string): string | undefined {
  const said = mentioned(message);
  const words = tokens(message).map((t) => t.word);
  for (const thing of mentioned(value)) {
    if (said.has(thing)) continue;
    // A cue can match a longer phrase in one text and a shorter one in the other: "mobile app" in the
    // client's message, "app" in the value. One naming part of the other is the same thing, not a new one.
    if ([...said].some((w) => w === thing || w.split(" ").includes(thing) || thing.split(" ").includes(w))) continue;
    // Correcting the client's spelling is not inventing a thing. The Evidence Lock's own typo rule
    // decides, word by word, so "website" stands when the client wrote "websit" and "contact form"
    // stands when they wrote "contct form".
    if (thing.split(" ").every((part) => words.some((w) => w === part || typo(part, w)))) continue;
    return thing;
  }
  return undefined;
}

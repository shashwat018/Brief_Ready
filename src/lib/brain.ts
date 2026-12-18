import { familiesOf } from "./families.ts";
import { TOPIC_IDS, TYPE_IDS } from "./topics.ts";
import type { ProjectType, Span } from "./types.ts";

/**
 * BriefReady's own model: a linear classifier over words, word families, word pairs and letter groups.
 * It runs where the message is, needs no key and no server, and takes a few milliseconds.
 * training/train.ts makes the weights. Corrections change them in this browser (see learn).
 */
export const BUCKETS = 8192;
/** One row of weights for each topic, then for each project type, then one for "said firmly" */
export const ROWS = TOPIC_IDS.length + TYPE_IDS.length + 1;
const TYPE_ROW = TOPIC_IDS.length;
const FIRM_ROW = ROWS - 1;

/** Row by row. Trained values are stored as whole numbers from -127 to 127. */
export interface Weights { scale: number; values: ArrayLike<number> }

/** What corrections have taught: changes to single weights. Holds no words, only hashed positions. */
export interface Lessons { count: number; change: Record<number, number> }
export const NO_LESSONS: Lessons = { count: 0, change: {} };

const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const money = /(?:₹|\$|€|£|\brs\.?|\binr|\busd)\s?\d[\d,.]*\s?(?:k|l|lakhs?|lacs?|crores?)?(?![a-z])|\b\d[\d,.]*(?:\s?-\s?\d+)?\s?(?:k|lakhs?|lacs?|crores?|rupees|dollars|rs|inr|usd|euros?)\b/gi;
const date = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH})\\b|\\b(?:${MONTH})\\s+\\d{1,2}(?:st|nd|rd|th)?\\b|\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b|\\b(?:january|february|april|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|diwali|holi|eid|christmas)\\b`, "gi");

// "Happy Diwali" and "Eid Mubarak" wish the reader well. Only "before Diwali" or "by Eid" makes the day a date.
const greeting = /\b(?:happy|merry|blessed)\s+(?:diwali|holi|eid|christmas)\b|\b(?:diwali|holi|eid|christmas)\s+(?:mubarak|greetings|wishes)\b/gi;

export const tokens = (text: string) =>
  text.toLowerCase().normalize("NFKC").replace(/[’]/g, "'").replace(/•+/g, " zhidden ").replace(greeting, " zgreet ").replace(date, " zdate ").replace(money, " zmoney ").replace(/\d[\d,.]*/g, " znum ")
    .match(/[\p{L}\p{M}]+(?:'[\p{L}]+)?/gu) ?? [];

// Words that are in almost every message. They say little about the topic, so they count for less.
const COMMON = new Set("a an the and or but so of to in on at by as is are was were be been it its it's that this these those i we you they he she me us my our your their i'm we're we've i've i'd we'd you'd will would can could should have has had do does did with for from about some any if not just also very really like want need looking look please more there which who what when how all one ka ki ke ko se mein me hai hain ho hum mai main aap ye yeh wo woh ek aur bhi toh par pe ne".split(" "));

/** FNV-1a */
function bucket(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h ^ (h >>> 15)) >>> 0 & (BUCKETS - 1);
}

export type Features = Map<number, number>;

/** Letter groups let "websit" and "websites" count as "website". */
export function features(text: string): Features {
  const words = tokens(text), out: Features = new Map();
  const add = (s: string, v: number) => { const b = bucket(s); out.set(b, (out.get(b) ?? 0) + v); };
  words.forEach((w, i) => {
    const dull = COMMON.has(w), before = words[i - 1];
    add(`w ${w}`, dull ? 0.3 : 1);
    add(`b ${before ?? "^"} ${w}`, dull && (!before || COMMON.has(before)) ? 0.3 : 0.7);
    if (w.length > 3 && !dull && !/^z(?:hidden|greet|date|money|num)$/.test(w)) { const s = `<${w}>`; for (let j = 0; j + 4 <= s.length; j++) add(`c ${s.slice(j, j + 4)}`, 0.35); }
  });
  // Once per family, however many of its words are there. Two families together say more than each alone.
  const kin = [...new Set(words.flatMap(familiesOf))].sort();
  kin.forEach((f, i) => { add(`f ${f}`, 0.9); for (const g of kin.slice(i + 1)) add(`g ${f} ${g}`, 0.3); });
  if (words.length) add(`e ${words.at(-1)} $`, 0.5);
  if (/\?\s*$/.test(text)) add("question", 1);
  const size = Math.sqrt([...out.values()].reduce((t, v) => t + v * v, 0)) || 1;
  for (const [b, v] of out) out.set(b, v / size);
  return out;
}

const score = (x: Features, row: number, { scale, values }: Weights, { change }: Lessons) => {
  let total = 0;
  for (const [b, v] of x) { const at = row * BUCKETS + b; total += v * (values[at] * scale + (change[at] ?? 0)); }
  return total;
};

export function softmax(scores: number[]) {
  const top = Math.max(...scores), raised = scores.map((s) => Math.exp(s - top)), sum = raised.reduce((a, b) => a + b);
  return raised.map((r) => r / sum);
}

export interface Reader { weights: Weights; lessons: Lessons }

const rows = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);
const odds = (x: Features, from: number, n: number, r: Reader) => softmax(rows(from, n).map((row) => score(x, row, r.weights, r.lessons)));

const AVOID = TOPIC_IDS.indexOf("avoid");
const NO = /\b(?:no|not|never|avoid|without|nothing|nahi|nahin|mat|zaroorat)\b|n['’]?t\b/i;

/** How likely each topic is, in the order of TOPIC_IDS. "Not wanted" needs a word that says no. */
export function topicOdds(text: string, r: Reader) {
  const p = odds(features(text), 0, TOPIC_IDS.length, r);
  if (NO.test(text)) return p;
  const rest = 1 - p[AVOID] * 0.98;
  return p.map((v, i) => (i === AVOID ? v * 0.02 : v) / rest);
}
export function typeOdds(text: string, r: Reader) { return odds(features(text), TYPE_ROW, TYPE_IDS.length, r); }
/** How likely it is that this is settled, from 0 to 1 */
export function firmness(text: string, r: Reader) { return 1 / (1 + Math.exp(-score(features(text), FIRM_ROW, r.weights, r.lessons))); }

export interface Segment extends Span { text: string; topic: string; sure: number }

// Places where a client may turn to something else. The scores decide which of them really are turns.
const TURN = /[,;:]\s*|\s[-–—]\s+|\s+(?=(?:and|but|also|plus|because|so that|where|with|by|before|within|aur|lekin|par|kyunki|jisme|toh)\s)/gi;
const SENTENCE = /(?:[^.!?\n]|[.](?=[^\s])|(?<=\b(?:dr|mr|mrs|ms|prof|rs|no|approx|vs|st))[.])+[.!?]*/gi;
/** What starting another segment costs. Higher keeps sentences whole. */
const COST = 0.05;
/**
 * What cutting at a comma or semicolon earns. Clients chain separate points with commas, as in
 * "a website for my studio, budget 15k, in 2 weeks, maybe posts too". Without it the whole line is one part,
 * and one "maybe" makes the budget and the date Unclear too. 0.6 was the best value on the tune set.
 */
const COMMA_CUT = 0.6;
const MAX_JOIN = 12;

/** Cuts a message into parts that are each about one thing, choosing the cut with the best total odds. */
export function segments(message: string, r: Reader): Segment[] {
  const text = message.replace(/^\s*(?:client|customer)\s*:/gim, (s) => s.replace(/\S/g, " "));
  return [...text.matchAll(SENTENCE)].flatMap((m) => {
    const edges = [0, ...[...m[0].matchAll(TURN)].map((t) => t.index + t[0].length), m[0].length];
    const cuts = edges.filter((e, i) => !i || /[\p{L}\p{N}•]/u.test(m[0].slice(edges[i - 1], e)));
    const best: { total: number; from: number; seg?: Segment }[] = [{ total: 0, from: 0 }];
    for (let j = 1; j < cuts.length; j++) {
      best[j] = { total: -Infinity, from: 0 };
      for (let i = Math.max(0, j - MAX_JOIN); i < j; i++) {
        const raw = m[0].slice(cuts[i], cuts[j]);
        const p = topicOdds(raw, r), sure = Math.max(...p);
        const total = best[i].total + Math.log(sure) - COST + (i > 0 && /[,;]\s*$/.test(m[0].slice(0, cuts[i])) ? COMMA_CUT : 0);
        if (total <= best[j].total) continue;
        // A run of bullets hides an email, a phone number or a link, and has to stay quotable. A single one is
        // the client's own, from a line they typed as a list, and carrying it into the brief puts it in the
        // letter we send them: "You need •For that you will need an aesthetic website."
        const start = m.index + cuts[i] + Math.max(0, raw.search(/[\p{L}\p{N}₹$€£+]|•(?=•)/u));
        const end = m.index + cuts[i] + raw.replace(/[^\p{L}\p{M}\p{N}•%)+?]+$/u, "").length;
        best[j] = { total, from: i, seg: { start, end, text: text.slice(start, end), topic: TOPIC_IDS[p.indexOf(sure)], sure } };
      }
    }
    const found: Segment[] = [];
    for (let j = cuts.length - 1; j > 0; j = best[j].from) found.unshift(best[j].seg!);
    // Neighbours on the same topic are one thought.
    return found.filter((s) => s.end > s.start).reduce<Segment[]>((all, s) => {
      const last = all.at(-1);
      if (last?.topic !== s.topic || s.topic === "features") return [...all, s];
      return [...all.slice(0, -1), { ...last, end: s.end, text: text.slice(last.start, s.end), sure: Math.max(last.sure, s.sure) }];
    }, []);
  });
}

/** The project type, from the parts that name what is being made and, less so, from the rest. */
export function projectType(parts: Segment[], r: Reader): { type: ProjectType; sure: number } {
  const total = TYPE_IDS.map(() => 0);
  for (const s of parts) {
    if (s.topic === "aside" || s.topic === "ask") continue;
    const weight = s.topic === "deliverable" ? 1 + s.sure : 0.2;
    typeOdds(s.text, r).forEach((p, i) => { total[i] += weight * Math.log(p + 0.02); });
  }
  const p = softmax(total), sure = Math.max(...p);
  return { type: parts.length ? TYPE_IDS[p.indexOf(sure)] : "other", sure };
}

// ---------- Learning ----------

/** One thing a person has shown to be true about a piece of text */
export interface Lesson { text: string; topic?: string; type?: ProjectType; firm?: boolean }

const RATE = 1.6;
/** No single weight moves further than this, however many corrections there are. */
const FAR = 2;
/** Lessons stop growing here. The smallest changes go first. */
const MAX_CHANGES = 20_000;

/**
 * Moves the weights just far enough for the lesson to come out right, so one odd correction cannot undo the training.
 * Returns new lessons, because Undo has to be able to go back.
 */
export function learn(lesson: Lesson, r: Reader): Lessons {
  const x = features(lesson.text);
  if (!x.size) return r.lessons;
  const next: Lessons = { count: r.lessons.count + 1, change: { ...r.lessons.change } };
  const now = { weights: r.weights, lessons: next };
  const nudge = (row: number, by: number) => { for (const [b, v] of x) { const at = row * BUCKETS + b; next.change[at] = Math.max(-FAR, Math.min(FAR, (next.change[at] ?? 0) + by * v)); } };
  const teach = (from: number, n: number, want: number) => {
    for (let step = 0; want >= 0 && step < 12; step++) {
      const p = odds(x, from, n, now);
      const rival = p.reduce((best, v, i) => (i !== want && (best < 0 || v > p[best]) ? i : best), -1);
      if (p[want] > 0.6) return;
      nudge(from + want, RATE * (1 - p[want]));
      nudge(from + rival, -RATE * p[rival]);
    }
  };
  if (lesson.topic) teach(0, TOPIC_IDS.length, TOPIC_IDS.indexOf(lesson.topic));
  if (lesson.type) teach(TYPE_ROW, TYPE_IDS.length, TYPE_IDS.indexOf(lesson.type));
  for (let step = 0; lesson.firm !== undefined && step < 12; step++) {
    const p = firmness(lesson.text, now);
    if (lesson.firm ? p > 0.7 : p < 0.3) break;
    nudge(FIRM_ROW, RATE * ((lesson.firm ? 1 : 0) - p));
  }
  const all = Object.entries(next.change);
  next.change = Object.fromEntries((all.length > MAX_CHANGES ? all.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, MAX_CHANGES) : all).map(([k, v]) => [k, Math.round(v * 1000) / 1000]));
  return next;
}

/** Adds somebody else's lessons to these. */
export const mergeLessons = (a: Lessons, b: Lessons): Lessons => {
  const change = { ...a.change };
  for (const [k, v] of Object.entries(b.change)) change[+k] = Math.round(((change[+k] ?? 0) + v) * 1000) / 1000;
  return { count: a.count + b.count, change };
};

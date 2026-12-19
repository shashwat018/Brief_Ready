import { z } from "zod/mini";
import { MAX_INPUT } from "./checklists.ts";
import { clientOnly, softWord } from "./lexicon.ts";
import { lookUp, LIBRARY, terms, type Note } from "./library.ts";
import { replyText } from "./reply.ts";
import { evidenceAt, factsKey, figures, freshReport, hash, knownOnly, locate, mask, missingPoints, sameFigures, type Style } from "./review.ts";
import { TYPE_IDS } from "./topics.ts";
import type { Draft, Guide, Package, Report } from "./types.ts";

/**
 * The final report. At Finish the settled facts, the open points and the notes from the library go to the model,
 * which writes the plan and the reply for this one project. Nothing it returns is shown before `checkReport`.
 */

const short = z.string().check(z.maxLength(2000));
/** What the server receives. Emails, phone numbers and links are already hidden. */
export const ReportInput = z.object({
  type: z.enum(TYPE_IDS),
  message: z.string().check(z.maxLength(MAX_INPUT)),
  facts: z.array(z.object({ label: short, value: short })).check(z.maxLength(200)),
  mine: z.array(z.object({ label: short, value: short })).check(z.maxLength(100)),
  open: z.array(z.object({ label: short, said: z.optional(short) })).check(z.maxLength(200)),
  reply: z.string().check(z.maxLength(MAX_INPUT)),
});
export type ReportInput = z.infer<typeof ReportInput>;
export type Written = Guide & { letter: string; used: string[] };
/** All that a free model may do. Each part can be checked against the client's words, see checkShort. */
export interface Short { summary: string; picks: { id: string; quote: string }[] }

/** The reply that rules write from the facts. Sending the questions does not make a written report outdated. */
const ruled = (d: Draft, style: Style, terms: string, packages: Package[]) => replyText({ ...d, sent: null }, style, terms, packages);

export function reportInput(d: Draft, style: Style, terms: string, packages: Package[]): ReportInput {
  const cut = (s: string) => mask(s).slice(0, 2000);
  const line = (p: Draft["points"][number]) => ({ label: cut(p.label), value: cut(p.value ?? p.quotes.join(", ")) });
  return {
    type: d.type, message: mask(d.text),
    facts: d.points.filter((p) => p.status === "confirmed").map(line).slice(0, 200),
    mine: d.points.filter((p) => p.status === "added").map(line).slice(0, 100),
    open: [...d.points.filter((p) => p.status === "unclear"), ...missingPoints(d)].map((p) => ({ label: cut(p.label), said: cut(p.value && p.noted ? p.value : p.quotes.join(", ")) || undefined })).slice(0, 200),
    reply: mask(ruled(d, style, terms, packages)).slice(0, MAX_INPUT),
  };
}

/** The same notes on the server, where the model reads them, and in the browser, where they are shown */
export const notesFor = (i: Pick<ReportInput, "type" | "message" | "facts">, most?: number): Note[] =>
  lookUp([clientOnly(i.message), ...i.facts.map((f) => `${f.label} ${f.value}`)].join("\n"), i.type, most);

/** What the client said plainly. Wishes with a "maybe", vague words and questions are left out, so a summary cannot make them firm. */
export const plainWords = (i: Pick<ReportInput, "message" | "facts">) =>
  [...clientOnly(i.message).split(/(?<=[.!?])\s+|\n+/).filter((s) => s.trim() && !s.includes("?") && !softWord(s)).map((s) => s.trim()), ...i.facts.map((f) => `${f.label}: ${f.value}`)].join("\n");

/** The client's own lines, to choose a proof from. The model cannot write one itself. */
export const linesOf = (message: string) =>
  [...new Set(clientOnly(message).split(/(?<=[.!?])\s+|\n+|;\s+/).map((s) => s.trim().replace(/[.!]+$/, "")))].filter((s) => terms(s).length > 1 && s.length <= 300).slice(0, 30);

// Words a summary needs that say nothing about the project
const GLUE = new Set(terms("client clients they their wants needs asks would like run runs running project called owner business set given about within using through during looking able requires currently view manage manages uses says including includes featuring features showing shows has have having along plus"));
const NOT = /\b(?:no|not|none|never|without|nothing|unclear|only|\w+n[’']t)\b(?:\s+\w+)?/gi;
// They name the kind of job, so they do not show that a note fits: "need a website" is no sign of an old one to replace.
const KIND = new Set(terms("website websites site web app apps application mobile logo logos brand branding video videos film content article articles blog marketing project work new"));
/** The same word, or another form of a long one, such as translate and translation */
const same = (a: string, b: string) => a === b || (Math.min(a.length, b.length) > 6 && a.slice(0, 7) === b.slice(0, 7));

/**
 * A small model invents things, so its words count only when they can be traced. A sentence stays when each of its
 * meaningful words and figures is in what the client plainly said. A note stays when it was looked up and the quote is real.
 */
export function checkShort(d: Draft, raw: Short, input: ReportInput): Omit<Report, "key" | "reply"> | null {
  const said = clientOnly(input.message), plain = plainWords(input), known = [...new Set(terms(plain))], offered = notesFor(input, FREE_NOTES);
  const heard = (t: string) => known.some((k) => same(k, t));
  const summary = raw.summary.replace(/[“”"]/g, "").replace(/‑/g, "-").replace(/[  ]/g, " ").split(/(?<=[.!?])(?<!\b(?:Dr|Mr|Mrs|Ms|Rs)\.)\s+/)
    .filter((s) => /[.!]$/.test(s) && !/\b(?:I|my|we|our)\b/i.test(s) && terms(s).every((t) => GLUE.has(t) || heard(t)) && terms(s).some(heard) && sameFigures(s, plain) && (s.match(NOT) ?? []).every((n) => plain.toLowerCase().includes(n.toLowerCase()))).join(" ");
  const proof: Record<string, string> = {};
  for (const { id, quote: raised } of raw.picks) {
    const quote = raised.replace(/^[-•]\s+/, "");
    const at = evidenceAt(quote, said), words = at && d.text.slice(at.start, at.end), note = offered.find((n) => n.id === id);
    const about = note && terms(`${note.title} ${note.words ?? note.text}`);
    // The note has to speak of something in that line, and one line proves one or two things, not everything.
    if (words && about && !proof[id] && terms(words).some((t) => !KIND.has(t) && about.includes(t)) && Object.values(proof).filter((q) => q === mask(words)).length < 2) proof[id] = mask(words);
  }
  const used = Object.keys(proof).slice(0, 5);
  if (!d.guide || (!summary && !used.length)) return null;
  return { guide: { ...d.guide, summary: d.engine === "own" ? summary : d.guide.summary }, used, proof };
}
/** How many notes a free model chooses from */
export const FREE_NOTES = 12;

const MONEY = /(?:₹|\$|€|£|\b(?:rs\.?|inr|usd|eur|gbp))\s?\d[\d,.]*|\b\d[\d,.]*\s?(?:k|lakhs?|lacs?|crores?|rupees|rupaye|dollars|euros|pounds)\b/gi;
const QUOTED = /“([^”]*)”|"([^"\n]*)"/g;

/**
 * Keeps BriefReady's promises whatever the model wrote: no price or figure that nobody gave, quote marks only around
 * the client's own words, and a reply that keeps the freelancer's prices. A reply that breaks one is left out,
 * and the one written by rules stays.
 */
export function checkReport(d: Draft, raw: Written, input: ReportInput): Omit<Report, "key" | "reply"> {
  const said = clientOnly(input.message), known = [input.message, input.reply, ...[...input.facts, ...input.mine].map((f) => f.value)].join("\n");
  const honest = (s: string) => s.replace(QUOTED, (all, a?: string, b?: string) => (locate(a ?? b ?? "", said) ? `“${a ?? b}”` : a ?? b ?? "")).trim();
  const priced = (s: string) => (s.match(MONEY) ?? []).some((m) => !sameFigures(m, known));
  const lines = (list: string[]) => [...new Set(list.map(honest))].filter((s) => s && !priced(s));
  const guide: Guide = {
    title: honest(raw.title).slice(0, 90),
    summary: knownOnly(honest(raw.summary), known),
    plan: raw.plan.map((s) => ({ stage: honest(s.stage), tasks: lines(s.tasks) })).filter((s) => s.stage && s.tasks.length),
    needs: lines(raw.needs), excluded: lines(raw.excluded), checks: lines(raw.checks),
    risks: raw.risks.filter((r) => ![r.title, r.why, r.action].some(priced))
      .map((r) => ({ title: honest(r.title), why: honest(r.why), action: honest(r.action), quotes: r.quotes.map((q) => evidenceAt(q, said)).filter((s) => s !== null).map((s) => d.text.slice(s.start, s.end)) })),
  };
  const letter = honest(raw.letter);
  const keeps = letter.length > 150 && !/[•<>{}]/.test(letter) && !/\[[^\]]+\]/.test(letter) && sameFigures(letter, known)
    && (input.reply.match(MONEY) ?? []).flatMap(figures).every((f) => figures(letter).includes(f)) && !input.reply.includes("•");
  const offered = notesFor(input).map((n) => n.id);
  return { guide, letter: keeps ? letter : undefined, used: [...new Set(raw.used)].filter((id) => offered.includes(id)) };
}

/** A report without these is not worth showing in place of the built-in plan. */
export const isWhole = ({ guide: g }: Pick<Report, "guide">) => !!g.title && g.summary.length > 40 && g.plan.length >= 2 && g.risks.length > 0 && g.needs.length > 0 && g.checks.length > 0;

/** Null when too little is left after the checks */
export function makeReport(d: Draft, style: Style, terms: string, packages: Package[], raw: Written | Short, input: ReportInput): Report | null {
  const checked = "picks" in raw ? checkShort(d, raw, input) : checkReport(d, raw, input);
  return checked && ("picks" in raw || isWhole(checked)) ? { ...checked, key: factsKey(d), reply: hash(ruled(d, style, terms, packages)) } : null;
}

/** What the freelancer wrote, what the model wrote for exactly these facts and prices, or what the rules say */
export function letterOf(d: Draft, style: Style, terms: string, packages: Package[]) {
  const report = freshReport(d);
  return d.letter ?? (report?.letter && report.reply === hash(ruled(d, style, terms, packages)) ? report.letter : replyText(d, style, terms, packages));
}

/** Worth reading next to the plan: the notes the report used, or the ones that fit best */
export function notesOf(d: Draft): Note[] {
  const used = freshReport(d)?.used ?? [];
  return used.length ? LIBRARY.filter((n) => used.includes(n.id))
    : notesFor({ type: d.type, message: d.text, facts: d.points.filter((p) => p.status === "confirmed").map((p) => ({ label: p.label, value: p.value ?? "" })) }).slice(0, 4);
}

/** Says only what a free model really did. Empty when none did. */
export function freeWork(d: Draft) {
  const report = freshReport(d);
  if (!report?.proof) return "";
  const summary = d.engine === "own" && !!report.guide.summary, advice = report.used.length > 0;
  if (!summary && !advice) return "";
  const did = summary && advice ? "The summary and the advice at the bottom were written by an AI" : summary ? "The summary was written by an AI" : "The advice at the bottom was chosen by an AI";
  return `${did} and checked against your client’s words. Everything else was read from the message itself.`;
}

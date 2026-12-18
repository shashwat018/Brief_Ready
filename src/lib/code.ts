import * as z from "zod/mini";
import type { Answers, Sheet } from "./answers.ts";
import { BUCKETS, ROWS, type Lessons } from "./brain.ts";
import { MAX_INPUT, SECTIONS, SLOTS } from "./checklists.ts";
import { guideFor } from "./know.ts";
import { clientOnly } from "./lexicon.ts";
import { mask, sameFigures, sectionOf } from "./review.ts";
import { TYPE_IDS } from "./topics.ts";
import type { Draft, Point } from "./types.ts";

/**
 * A whole brief, or everything that was learned, as one line of text. The site stores nothing:
 * the code is the data, squeezed and written in letters that survive a link and a chat.
 * It is not encrypted. Whoever has the code can read the brief.
 */
const BRIEF = "BR1.", LESSONS = "BRL1.", ASK = "BRQ1.", ANSWERS = "BRA1.";
/** A small code can unpack into something huge, so stop well above any real brief. */
const MAX_BYTES = 2_000_000;

async function pipe(bytes: Uint8Array<ArrayBuffer>, through: CompressionStream | DecompressionStream) {
  const reader = new Blob([bytes]).stream().pipeThrough(through).getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for (let size = 0; ;) {
    const { value, done } = await reader.read();
    if (done) return new Uint8Array(await new Blob(parts).arrayBuffer());
    if ((size += value.length) > MAX_BYTES) { await reader.cancel(); throw new Error("Too large"); }
    parts.push(value as Uint8Array<ArrayBuffer>);
  }
}

async function pack(prefix: string, data: unknown) {
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream("deflate-raw"));
  let raw = "";
  for (const b of bytes) raw += String.fromCharCode(b);
  return prefix + btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Chats add spaces, line breaks and full stops around a code, or the whole link is pasted. */
async function unpack(prefix: string, text: string): Promise<unknown> {
  const body = text.split(prefix)[1]?.replace(/\s+/g, "").match(/^[\w-]+/)?.[0];
  if (!body) return null;
  const raw = atob(body.replace(/-/g, "+").replace(/_/g, "/"));
  return JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(raw, (c) => c.charCodeAt(0)), new DecompressionStream("deflate-raw"))));
}

export const isBriefCode = (text: string) => /^\s*(?:https?:\/\/\S+#)?BR1\.[\w-]{20}/.test(text);
export const isAnswersCode = (text: string) => /^\s*(?:https?:\/\/\S+#)?BRA1\.[\w-]{8}/.test(text);

// ---------- Briefs ----------

const str = z.string().check(z.maxLength(5000));
const list = <T extends z.ZodMiniType>(item: T) => z.array(item).check(z.maxLength(400));
const opt = z.optional;
const span = z.object({ start: z.int().check(z.minimum(0)), end: z.int().check(z.minimum(0)) });
const ask = { text: str, options: opt(list(str)), yesNo: opt(z.boolean()) };
const rank = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const slot = str.check(z.refine((s) => !!SLOTS[s] || !!SECTIONS[sectionOf(s)]));
const point = z.object({
  id: str, slot, label: str, value: opt(str), status: z.enum(["confirmed", "unclear", "added"]), quotes: list(str), spans: list(span),
  source: z.enum(["request", "reply", "you"]), reason: opt(str), meanings: opt(list(str)), items: opt(list(str)), question: opt(z.object(ask)),
  plain: opt(z.boolean()), changed: opt(z.boolean()), approx: opt(str), answer: opt(z.object({ question: str, text: str })), noted: opt(z.boolean()),
});
const question = z.object({ ...ask, id: str, slot: z.nullable(slot), on: z.boolean(), removed: opt(z.boolean()), assume: opt(str) });
const guide = z.object({
  title: str, summary: str, plan: list(z.object({ stage: str, tasks: list(str) })), needs: list(str), excluded: list(str), checks: list(str),
  risks: list(z.object({ title: str, why: str, action: str, quotes: list(str) })),
});
const draft = z.object({
  text: z.string().check(z.maxLength(MAX_INPUT)),
  engine: z.enum(["own", "model", "rules", "sample"]),
  type: z.enum(TYPE_IDS),
  points: list(z.extend(point, { original: opt(point) })),
  skipped: list(str), questions: list(question), sent: z.nullable(list(question)),
  offered: opt(z.nullable(list(z.object({ name: str, summary: str, price: str })))),
  lenient: opt(z.boolean()), assuming: opt(z.boolean()), offer: opt(z.boolean()), typed: opt(z.boolean()),
  quote: opt(z.string().check(z.regex(/^(?:none|all|picked|\d)$/))), letter: opt(z.string().check(z.maxLength(MAX_INPUT))),
  log: list(str), dropped: z.number(),
  gaps: opt(list(z.object({ ...ask, slot, label: str, rank, why: str }))),
  guide: opt(guide),
  report: opt(z.object({ guide, letter: opt(z.string().check(z.maxLength(MAX_INPUT))), used: list(str), proof: opt(z.record(str, str)), key: str, reply: str })),
  asides: opt(list(span)), ignored: opt(list(span)), why: opt(str),
  notRequest: opt(list(z.enum(["ours", "ai"]))), asRequest: opt(z.boolean()),
  second: opt(z.object({ differ: list(z.object({ id: str, label: str, ours: str, theirs: str })), type: opt(z.enum(TYPE_IDS)) })),
});

/** With `hide`, phone numbers, emails and links are left out of the code for good. */
export function packDraft(draft: Draft, hide: boolean) {
  // The plan of BriefReady's own reader is worked out again on opening, which keeps the link short.
  const d = { ...draft, form: undefined, ...(draft.engine === "own" && { guide: undefined }) };
  return pack(BRIEF, hide ? JSON.parse(JSON.stringify(d), (key, v) => (typeof v === "string" && key !== "id" && key !== "slot" ? mask(v) : v)) : d);
}

/**
 * Null when the code is damaged or not a brief. A code can be edited by whoever sends it, so the client's words
 * are taken from the message again: a point cannot claim a quote or a figure that is not there.
 */
export async function unpackDraft(text: string): Promise<Draft | null> {
  try {
    const read = draft.safeParse(await unpack(BRIEF, text));
    if (!read.success) return null;
    const d = read.data as Draft;
    const said = clientOnly(d.text);
    const proven = (p: Point): Point | null => {
      if (p.source === "you") return p.status === "added" ? p : null;
      if (p.source === "reply") return p.answer ? p : null;
      const quotes = p.spans.map((s) => said.slice(s.start, s.end));
      return quotes.length && quotes.every((q) => q.trim()) ? { ...p, quotes, value: p.value && sameFigures(p.value, quotes.join(" ")) ? p.value : p.value && quotes.join(", ") } : null;
    };
    const points = d.points.flatMap((p) => {
      const ok = proven(p);
      return ok ? [{ ...ok, original: p.original && (proven(p.original) ?? undefined) }] : [];
    });
    return { ...d, points, guide: d.engine === "own" ? guideFor(d.type, points) : d.guide, dropped: d.dropped + d.points.length - points.length };
  } catch {
    return null;
  }
}

// ---------- The client answer page ----------

/** The most a question, a choice or an answer can hold in the links. The boxes that feed them stop at the same number. */
export const LONGEST = 1000;
const short = z.string().check(z.maxLength(LONGEST));
const sheet = z.object({
  key: z.string().check(z.maxLength(40)),
  questions: z.array(z.object({ text: short, options: opt(z.array(short).check(z.maxLength(12))), yesNo: opt(z.boolean()), assume: opt(short) })).check(z.minLength(1), z.maxLength(20)),
});
const answers = z.object({
  key: z.string().check(z.maxLength(40)),
  answers: z.array(z.object({ n: z.int().check(z.minimum(1), z.maximum(20)), pick: opt(z.int().check(z.minimum(0), z.maximum(12))), text: opt(short) })).check(z.maxLength(20)),
});

/** The questions for the client's page. Made from sheetOf, which has already hidden phone numbers, emails and links. */
export const packSheet = (s: Sheet) => pack(ASK, s);
export const packAnswers = (a: Answers) => pack(ANSWERS, a);

/** Null when the link is damaged or edited into something else. */
export async function unpackSheet(text: string): Promise<Sheet | null> {
  try { const read = sheet.safeParse(await unpack(ASK, text)); return read.success ? (read.data as Sheet) : null; } catch { return null; }
}

export async function unpackAnswers(text: string): Promise<Answers | null> {
  try { const read = answers.safeParse(await unpack(ANSWERS, text)); return read.success ? (read.data as Answers) : null; } catch { return null; }
}

// ---------- Lessons ----------

const lessons = z.object({ count: z.int().check(z.minimum(0), z.maximum(100_000)), change: z.record(z.string(), z.number().check(z.minimum(-50), z.maximum(50))) });

export const packLessons = (l: Lessons) => pack(LESSONS, l);

export async function unpackLessons(text: string): Promise<Lessons | null> {
  try { return checkLessons(await unpack(LESSONS, text)); } catch { return null; }
}

export function checkLessons(data: unknown): Lessons | null {
  const read = lessons.safeParse(data);
  return read.success && Object.keys(read.data.change).every((k) => +k >= 0 && +k < ROWS * BUCKETS) ? read.data : null;
}

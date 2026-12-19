import { z } from "zod";
import { SECTIONS, SLOTS, TYPES } from "./checklists.ts";
import { clientOnly } from "./lexicon.ts";
import { createDraft, figures, mask, sectionOf, syncQuestions } from "./review.ts";
import type { Ask, Draft, Extraction, Point, ProjectType, Span } from "./types.ts";

// Round 3, I2: a second reader. The AI reads the masked message on the server and its points come back here.
// BriefReady's own reader still reads every message in the browser, and its reading is the one the freelancer works with.
// The AI's reading is only compared with it (see compare), so the AI never makes anything Confirmed.

const TYPE_LIST = Object.keys(TYPES) as [ProjectType, ...ProjectType[]];

/**
 * What the AI sends back. Every field is required and nothing is free text except the client's quotes,
 * a short value and a short reason, so a free model with a strict schema can answer it and little can go wrong.
 */
export const SecondReading = z.object({
  projectType: z.enum(TYPE_LIST),
  points: z.array(z.object({
    slot: z.string(),
    status: z.enum(["confirmed", "unclear"]),
    quotes: z.array(z.string()),
    value: z.string(),
    reason: z.string(),
  })),
  asides: z.array(z.string()),
  /** False for a greeting, an advert, a forward or random letters */
  request: z.boolean(),
});
export type SecondReading = z.infer<typeof SecondReading>;

/** The longest the browser waits for the AI. The Round 2 plan asks for a result in under 10 seconds, and our own reader takes well under one. */
export const SECOND_WAIT = 9_000;

/** The AI's reading in the shape createDraft checks. The labels are BriefReady's own, never the AI's words. */
export const toExtraction = (r: SecondReading): Extraction => ({
  engine: "model",
  projectType: r.projectType,
  points: r.points.map(({ slot, status, quotes, value, reason }) => ({
    slot, status, quotes, label: SLOTS[slot]?.label ?? "Also mentioned",
    ...(value.trim() && { value }), ...(reason.trim() && { reason }),
  })),
  asides: r.asides,
  ...(!r.request && { notRequest: true }),
});

// ---------- Not a request ----------

/** Words that ask for work, in English and Hinglish. One is enough for a message to count as a request. */
const ASKS = new RegExp(`\\b(?:needs?|needed|want(?:s|ed)?|looking for|requir\\w*|chahiye|chaiye|bana(?:na|o|do|wana|wani)|make|build|design|creat\\w*|develop|redesign|edit|write|fix|quote|budget|deadline|project|hire|freelancer)\\b|${SLOTS.deliverable.cue!.source}`, "i");

/**
 * Our own reader's verdict: no plain fact about the work, and no word that asks for any.
 * Random letters, a greeting, a forwarded advert. Such a message gets no brief until the freelancer says it is a request.
 */
export const ownSaysNotRequest = (d: Draft) =>
  !d.points.some(aboutWork) && !asksForWork(d.text);
/** The client's own lines hold a word that asks for work. */
export const asksForWork = (text: string) => ASKS.test(clientOnly(mask(text)));
/** A plain fact about the work itself. "I'm running late" or "find attached the minutes" says something about the client, not the work. */
const aboutWork = (p: Point) => p.status === "confirmed" && !p.plain && (!!SLOTS[p.slot] || !/^own:(?:overview|content)\b/.test(p.slot));

// ---------- Comparing the two readings ----------

/** At most this many details that only the AI found are added, so a talkative AI cannot bury the brief. */
const MOST_ADDED = 5;

const overlaps = (a: Span[], b: Span[]) => a.some((x) => b.some((y) => x.start < y.end && y.start < x.end));
/** "own:features:3" and "own:features:ai0" are the same kind of thing as "own:features". */
const kind = (slot: string) => (SLOTS[slot] ? slot : slot.split(":").slice(0, 2).join(":"));
const clip = (text: string) => (text.length > 90 ? `${text.slice(0, 90).replace(/\s+\S*$/, "")} …` : text);
const said = (p: Point) => p.quotes.map((q) => `“${q}”`).join(", ");
/** Only BriefReady's own wording goes to the client, never the AI's. */
const askAbout = (p: Point, what: string): Ask | undefined => (SLOTS[p.slot] ? undefined : { text: `You wrote “${clip(p.quotes.join(", "))}”. ${what}` });
/** Points the freelancer changed, ticked or wrote, and the client's replies, are theirs. The AI never touches them. */
const untouched = (p: Point) => p.source === "request" && !p.changed && !p.noted;

/**
 * Compares the AI's reading with the own reader's draft and returns the draft with the AI's doubts added.
 * The AI's points pass the same Evidence Lock (createDraft) first, so only quotes that are really in the message count.
 * The AI can only add doubt: a Confirmed point it reads differently becomes Unclear with a question,
 * and a detail only it found comes in as Unclear. Nothing becomes Confirmed here, and nothing the freelancer changed moves.
 */
export function compare(d: Draft, ai: Extraction): Draft {
  if (d.second) return d;
  const theirs = createDraft(d.text, { ...ai, engine: "model" }).points;
  const differ: Differ[] = [];
  const points = d.points.map((p): Point => {
    if (p.status !== "confirmed" || !untouched(p)) return p;
    const ours = figures(p.quotes.join(" "));
    const open = theirs.find((t) => t.status === "unclear" && overlaps(t.spans, p.spans));
    // The same checklist slot read from another place, with a figure or date ours does not have: "25k" here, "30k" there.
    const other = !open && SLOTS[p.slot] ? theirs.find((t) => t.slot === p.slot && !overlaps(t.spans, p.spans) && figures(t.quotes.join(" ")).some((f) => !ours.includes(f))) : undefined;
    const t = open ?? other;
    if (!t) return p;
    differ.push({ id: p.id, label: p.label, ours: p.value ?? p.quotes.join(", "), theirs: open ? `Unclear: ${said(t)}` : said(t) });
    return {
      ...p, status: "unclear", plain: undefined,
      reason: open ? "The AI reader thinks this is still open, so it is worth asking." : `The AI reader read ${said(t)} for this, so it is worth asking.`,
      question: p.question ?? askAbout(p, "Can you confirm exactly what you mean here?"),
    };
  });
  // What only the AI found, where our reader saw nothing. Small talk on both sides is left alone.
  const taken = [...d.points.flatMap((p) => p.spans)];
  const added: Point[] = [];
  for (const [i, t] of theirs.entries()) {
    const words = t.quotes.join(" ").match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
    if (added.length >= MOST_ADDED || words < 3 || overlaps(t.spans, taken) || overlaps(t.spans, [...(d.asides ?? []), ...(d.ignored ?? [])]) || !SECTIONS[sectionOf(t.slot)]) continue;
    const slot = SLOTS[t.slot] ? t.slot : `${kind(t.slot)}:ai${i}`;
    const p: Point = { id: `ai${i}`, slot, label: SLOTS[slot]?.label ?? "Also mentioned", status: "unclear", quotes: t.quotes, spans: t.spans, source: "request", reason: "The AI reader found this, and our reader did not. Check it with the client." };
    p.question = askAbout(p, "Can you tell me exactly what you need here?");
    added.push(p);
    taken.push(...t.spans);
    differ.push({ id: p.id, label: p.label, ours: "Not read as a detail", theirs: said(p) });
  }
  // Before the questions go out, the new doubts take their place in the list by rank. After that, the list the client has stays as it is.
  // The AI may say "not a request", never the opposite: that would remove a doubt our reader has.
  // The AI's "not a request" counts only where the client's words ask for nothing. A plain ask such as
  // "I need an advertisement" is a request even when the AI doubts it, and a false stop costs the freelancer more than a thin brief.
  const notRequest = ai.notRequest && !d.asRequest && !asksForWork(d.text) ? [...new Set([...(d.notRequest ?? []), "ai" as const])] : d.notRequest;
  // The type decides the whole checklist. When the readers differ, both are shown and the freelancer picks. "Something else" is no opinion.
  const type = !d.typed && ai.projectType !== d.type && ai.projectType !== "other" ? ai.projectType : undefined;
  return syncQuestions({ ...d, points: [...points, ...added], second: { differ, ...(type && { type }) }, ...(notRequest && { notRequest }) }, !d.sent);
}

/** One sentence for the freelancer about what the AI's reading changed. */
export const secondNews = (s: Second) =>
  s.type ? `The AI read the message too, and thinks it is a ${TYPES[s.type]} project. Pick the kind of project on the first page.` : s.differ.length ? `The AI read the message too. ${s.differ.length} ${s.differ.length === 1 ? "point where it reads it differently is" : "points where it reads it differently are"} now Unclear, with a question.` : "The AI read the message too, and it agrees with our reader.";

/** What the AI's reading added to a draft. Advice only: the points it made Unclear carry the reasons. */
export interface Second {
  /** Each point the two readers read differently. All of them are Unclear now. */
  differ: Differ[];
  /** The AI's kind of project, when it is not ours. Shown next to ours until the freelancer picks one. */
  type?: ProjectType;
}
export interface Differ { id: string; label: string; ours: string; theirs: string }

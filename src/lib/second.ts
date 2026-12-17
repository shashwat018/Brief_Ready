import { SLOTS, TYPES } from "./checklists.ts";
import type { SecondReading } from "./model.ts";
import { createDraft, sameFigures, syncQuestions } from "./review.ts";
import type { Draft, Point, ProjectType, Span } from "./types.ts";

/**
 * Round 3, I2: a second reader. The AI's reading of the masked message goes through the same Evidence Lock as our own
 * reader's, and then it can only add doubt. Where the two read the same words differently, our point becomes Unclear
 * and turns into a question. Nothing is made Confirmed because the AI says so, and the freelancer's own changes stay.
 */

const base = (slot: string) => slot.split(":")[0];
const meets = (a: Span[], b: Span[]) => a.some((x) => b.some((y) => x.start < y.end && y.start < x.end));
const same = (a = "", b = "") => sameFigures(a, b) && sameFigures(b, a);
/** Parts that only the AI found, at most. More would bury the client's own words. */
const MOST_ADDED = 5;

export function merge(d: Draft, s: SecondReading): Draft {
  const type = s.projectType in TYPES ? (s.projectType as ProjectType) : undefined;
  // Their points pass the same checks as ours: a quote must be in the message, a changed figure is rejected.
  const theirs = createDraft(d.text, {
    engine: "model", projectType: type ?? d.type,
    points: s.points.filter((p) => SLOTS[p.slot] && p.quotes.length).map((p) => ({ slot: p.slot, label: SLOTS[p.slot].label, status: p.status, quotes: p.quotes, value: p.value || undefined })),
  }).points.filter((p) => p.spans.length);

  let changed = 0;
  const points = d.points.map((p): Point => {
    // Only what our reader confirmed by itself, on its own topics. The freelancer's word stands.
    if (p.status !== "confirmed" || p.changed || p.source !== "request" || !SLOTS[base(p.slot)]) return p;
    const near = theirs.filter((t) => meets(p.spans, t.spans));
    if (!near.length) return p;
    const here = near.filter((t) => base(t.slot) === base(p.slot));
    if (here.some((t) => t.status === "confirmed" && same(t.value, p.value))) return p;
    changed++;
    if (here.length) return { ...p, status: "unclear", approx: undefined, reason: here.some((t) => t.status === "unclear") ? "The AI reads these words as open, so it is worth asking." : `The AI reads this as “${here[0].value}”, so it is worth asking.` };
    // Only the topic is in doubt: the freelancer can confirm it in one click.
    return { ...p, status: "unclear", plain: true, approx: undefined, reason: `The AI files this under “${SLOTS[base(near[0].slot)].label}”. Check where it belongs.` };
  });

  // What only the AI found, and our reader did not file or set aside, is shown for the freelancer to check.
  const taken = [...d.points.flatMap((p) => p.spans), ...(d.asides ?? [])];
  const added = theirs.filter((t) => !meets(t.spans, taken)).slice(0, MOST_ADDED)
    .map((t, i): Point => ({ ...t, id: `ai${i}`, status: "unclear", plain: true, approx: undefined, reason: "Only the AI found this. Confirm it if it is right." }));

  return syncQuestions({
    ...d, points: [...points, ...added],
    second: { changed, added: added.length, ...(type && type !== d.type && !d.typed && { type }), ...(!s.request && { notRequest: true }) },
  });
}

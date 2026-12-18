import { tokens, type Lesson } from "./brain.ts";
import { softWord } from "./lexicon.ts";
import { mask } from "./review.ts";
import { topicOf } from "./topics.ts";
import type { Draft, Point } from "./types.ts";

/** A lone "yes" or "b" says nothing about its topic. */
const worth = (text: string) => tokens(text).length > 1 && text.length <= 600;

/**
 * What a change made by the freelancer teaches the reader. Compares the draft before and after, so every
 * way to correct a point is covered in one place.
 */
export function lessonsFrom(before: Draft, after: Draft): Lesson[] {
  // Worked examples were labelled by hand, and another message is not a correction.
  if (before.text !== after.text || after.engine === "sample") return [];
  const out: Lesson[] = [];
  const add = (texts: string[], what: Omit<Lesson, "text">) => { for (const t of texts.map(mask)) if (worth(t)) out.push({ text: t, ...what }); };
  const topic = (p: Point) => topicOf(p.slot, after.type, p.label);
  // "Maybe" stays open whatever anyone clicks, so only the plain wording can teach how firm something is.
  const firm = (texts: string[], yes: boolean) => (texts.some(softWord) ? undefined : yes);

  if (after.type !== before.type && after.typed) {
    const made = after.points.filter((p) => p.slot === "deliverable" && p.source === "request").flatMap((p) => p.quotes);
    add(made.length ? made : after.points.filter((p) => p.source === "request").slice(0, 3).flatMap((p) => p.quotes), { type: after.type });
  }

  const old = new Map(before.points.map((p) => [p.id, p]));
  for (const p of after.points) {
    const was = old.get(p.id);
    // A client's answer shows how people talk about the thing that was asked.
    if (!was && p.source === "reply" && after.log.length > before.log.length) add(p.quotes, { topic: topic(p), firm: p.status === "confirmed" ? firm(p.quotes, true) : undefined });
    if (!was || p.source !== "request" || was.source !== "request") continue;
    if (p.slot !== was.slot || p.label !== was.label) add(p.quotes, { topic: topic(p) });
    else if (p.status !== was.status && p.changed) add(p.quotes, p.status === "confirmed" ? { topic: topic(p), firm: firm(p.quotes, true) } : { firm: firm(p.quotes, false) });
  }
  // What the freelancer put aside themselves, which is the lesson. The reader's own asides are in d.asides and
  // teach nothing: it put them there. Drafts saved before the two were separated hold dismissals in asides.
  const known = new Set((before.ignored ?? []).map((s) => s.start));
  add((after.ignored ?? []).filter((s) => !known.has(s.start)).map((s) => after.text.slice(s.start, s.end)), { topic: "aside" });
  return out.filter((l) => l.topic || l.type || l.firm !== undefined);
}

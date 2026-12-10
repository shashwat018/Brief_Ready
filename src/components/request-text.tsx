"use client";

import { myWords } from "@/lib/lexicon";
import type { Point } from "@/lib/types";

interface Props {
  text: string;
  points: Point[];
  active: string[];
  onActive: (ids: string[]) => void;
  /** Called on click, Enter or Space with the first point behind the words */
  onPick?: (id: string) => void;
}

/** The client's message with each piece of evidence underlined in place. */
export function RequestText({ text, points, active, onActive, onPick }: Props) {
  const quoted = points.filter((p) => p.spans.length);
  const mine = myWords(text);
  // A line break next to the freelancer's lines is theirs too: those lines are already blocks.
  const own = mine.map((s) => ({ start: s.start, end: s.end + (text[s.end] === "\n" ? 1 : 0) }));
  const cuts = [...new Set([0, text.length, ...own.flatMap((s) => [s.start, s.end]), ...quoted.flatMap((p) => p.spans.flatMap((s) => [s.start, s.end]))])].sort((a, b) => a - b);

  return (
    <p className="said whitespace-pre-wrap break-words">
      {cuts.slice(0, -1).map((start, i) => {
        const part = text.slice(start, cuts[i + 1]);
        const behind = quoted.filter((p) => p.spans.some((s) => s.start <= start && s.end > start));
        if (own.some((s) => s.start === start)) return <span key={start} className="mine">{part.trimEnd()}</span>;
        if (!behind.length) return part;
        const ids = behind.map((p) => p.id);
        const status = behind.some((p) => p.status === "unclear") ? "unclear" : "confirmed";
        const pick = () => { onActive(ids); onPick?.(ids[0]); };
        return (
          <span
            key={start} role="button" tabIndex={0} className="mark"
            data-status={status} data-on={ids.some((id) => active.includes(id))}
            aria-label={`${part}. ${behind.map((p) => `${p.label}, ${p.status}`).join("; ")}`}
            onMouseEnter={() => onActive(ids)} onMouseLeave={() => onActive([])}
            onFocus={() => onActive(ids)} onBlur={() => onActive([])}
            onClick={pick}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}
          >
            {part}
          </span>
        );
      })}
    </p>
  );
}

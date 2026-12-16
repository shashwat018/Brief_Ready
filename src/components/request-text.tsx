"use client";

import { useRef, useState } from "react";
import { myWords } from "@/lib/lexicon";
import { pointsInRange } from "@/lib/review";
import type { Point } from "@/lib/types";

interface Props {
  text: string;
  points: Point[];
  active: string[];
  onActive: (ids: string[]) => void;
  /** Called on click, Enter or Space with the first point behind the words */
  onPick?: (id: string) => void;
}

/** Every rendered piece carries where it starts, so a selection can be read back as an offset. */
const hostOf = (node: Node): HTMLElement | null =>
  ((node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as HTMLElement))?.closest("[data-start]") as HTMLElement | null) ?? null;

/** The end of a rendered piece: where it starts, plus the text it shows. */
const endOf = (host: HTMLElement) => Number(host.dataset.start) + (host.textContent?.length ?? 0);

/**
 * Where a selection boundary sits in the client's message, or null when it is outside the text.
 * On a text node the offset counts characters. On an element it counts children, not characters, so
 * it names the child the boundary sits before, or the end of the last one when it sits after them all.
 */
function edge(node: Node, off: number): number | null {
  if (node.nodeType === Node.TEXT_NODE) {
    const host = hostOf(node);
    return host ? Number(host.dataset.start) + off : null;
  }
  const kids = (node as HTMLElement).childNodes;
  if (off < kids.length) {
    const before = hostOf(kids[off]);
    if (before) return Number(before.dataset.start);
  }
  const last = kids.length ? hostOf(kids[kids.length - 1]) : null;
  if (last) return endOf(last);
  const self = hostOf(node);
  return self ? (off ? endOf(self) : Number(self.dataset.start)) : null;
}

/** The client's message with each piece of evidence underlined in place. */
export function RequestText({ text, points, active, onActive, onPick }: Props) {
  const box = useRef<HTMLParagraphElement>(null);
  // Points held by a selection. While something is held, moving the mouse must not wipe it.
  const [held, setHeld] = useState<string[]>([]);
  const quoted = points.filter((p) => p.spans.length);
  const mine = myWords(text);
  // A line break next to the freelancer's lines is theirs too: those lines are already blocks.
  const own = mine.map((s) => ({ start: s.start, end: s.end + (text[s.end] === "\n" ? 1 : 0) }));
  const cuts = [...new Set([0, text.length, ...own.flatMap((s) => [s.start, s.end]), ...quoted.flatMap((p) => p.spans.flatMap((s) => [s.start, s.end]))])].sort((a, b) => a - b);

  const hover = (ids: string[]) => { if (!held.length) onActive(ids); };

  // I1b: select a stretch of the message and every point resting on it lights up, so a brief can be
  // checked sentence by sentence instead of one underlined fragment at a time.
  function read() {
    const sel = window.getSelection();
    if (!sel?.rangeCount || !box.current) return;
    const r = sel.getRangeAt(0);
    if (!box.current.contains(r.commonAncestorContainer)) return;
    if (sel.isCollapsed) { if (held.length) { setHeld([]); onActive([]); } return; }
    const a = edge(r.startContainer, r.startOffset), b = edge(r.endContainer, r.endOffset);
    if (a === null || b === null) return;
    const ids = pointsInRange(points, a, b);
    setHeld(ids);
    onActive(ids);
  }

  return (
    <p ref={box} onMouseUp={read} onKeyUp={read} className="said whitespace-pre-wrap break-words">
      {cuts.slice(0, -1).map((start, i) => {
        const part = text.slice(start, cuts[i + 1]);
        const behind = quoted.filter((p) => p.spans.some((s) => s.start <= start && s.end > start));
        if (own.some((s) => s.start === start)) return <span key={start} data-start={start} className="mine">{part.trimEnd()}</span>;
        if (!behind.length) return <span key={start} data-start={start}>{part}</span>;
        const ids = behind.map((p) => p.id);
        const status = behind.some((p) => p.status === "unclear") ? "unclear" : "confirmed";
        const pick = () => { onActive(ids); onPick?.(ids[0]); };
        return (
          <span
            key={start} data-start={start} role="button" tabIndex={0} className="mark"
            data-status={status} data-on={ids.some((id) => active.includes(id))}
            aria-label={`${part}. ${behind.map((p) => `${p.label}, ${p.status}`).join("; ")}`}
            onMouseEnter={() => hover(ids)} onMouseLeave={() => hover([])}
            onFocus={() => hover(ids)} onBlur={() => hover([])}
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

"use client";

import { useState } from "react";
import { createDraft, missingPoints } from "@/lib/review";
import { SAMPLES } from "@/lib/samples";
import type { Status } from "@/lib/types";
import { STATUS, StatusIcon } from "./marks";
import { RequestText } from "./request-text";

const PHRASES = ["make it pop", "something simple", "ASAP", "like Starbucks", "around 25k", "modern but classic", "just a small change", "you know what I mean", "nothing fancy", "before Diwali", "a professional site"];

/** What lands in a freelancer's inbox, where other sites put client logos. */
export function Phrases() {
  const [paused, setPaused] = useState(false);
  return (
    <div className="appear flex items-center gap-4 px-5 pb-8 md:px-10">
      <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
        <div className="phrases flex" data-paused={paused}>
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1} aria-label="Things clients write" className="flex shrink-0">
              {PHRASES.map((p) => <li key={p} className="said whitespace-nowrap pr-14 text-2xl text-forest/75">“{p}”</li>)}
            </ul>
          ))}
        </div>
      </div>
      <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "Play moving text" : "Pause moving text"} className="btn btn-beige size-11 shrink-0 !p-0 motion-reduce:hidden">
        <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden>{paused ? <path d="M4 2l10 6-10 6z" /> : <path d="M3 2h3.500v12H3zM9.500 2H13v12H9.500z" />}</svg>
      </button>
    </div>
  );
}

const bakery = createDraft(SAMPLES[0].text, SAMPLES[0].extraction);
const all = [...bakery.points, ...missingPoints(bakery)];
const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen", "Twenty"];
/** How many things the example leaves the freelancer to check, counted from the example itself so the headline cannot drift. */
export const toCheck = WORDS[all.length] ?? String(all.length);

export function Example() {
  const [active, setActive] = useState<string[]>([]);
  return (
    <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-[5fr_7fr]">
      <div className="lit lit-text p-6 text-[1.6rem] leading-[1.6] md:p-10 md:text-[1.85rem]">
        <RequestText text={bakery.text} points={bakery.points} active={active} onActive={setActive} />
      </div>
      <div className="grid gap-8 bg-beige p-6 sm:grid-cols-3 sm:gap-5 md:p-8">
        {(["confirmed", "unclear", "missing"] as Status[]).map((status) => {
          const points = all.filter((p) => p.status === status);
          return (
            <div key={status}>
              <h3 className="flex items-center gap-2 px-3 text-lg tracking-normal"><StatusIcon status={status} />{points.length} {STATUS[status].name.toLowerCase()}</h3>
              <ul className="mt-3">
                {points.map((p) => (
                  <li key={p.id} className="point px-3 py-2 leading-snug" data-on={active.includes(p.id)} onMouseEnter={() => p.spans.length && setActive([p.id])} onMouseLeave={() => setActive([])}>
                    {p.value ?? p.label}
                    {p.quotes.length > 0 && <span className="said block text-[1.05rem] text-olive">{p.quotes.map((q) => `“${q}”`).join(" ")}</span>}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

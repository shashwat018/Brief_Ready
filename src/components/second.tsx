"use client";

import { TYPES } from "@/lib/checklists";
import type { Draft, ProjectType } from "@/lib/types";

/** Where BriefReady's own reader and the AI read the message differently (Round 3, I2). Every one of these points is Unclear now. */
export function Disagree({ draft, shown, onPick, className = "" }: { draft: Draft; shown: (s: string) => string; onPick?: (id: string) => void; className?: string }) {
  const differ = (draft.second?.differ ?? []).filter((x) => draft.points.some((p) => p.id === x.id));
  if (!differ.length) return null;
  return (
    <section aria-labelledby="disagree-title" data-screen className={`max-w-3xl border-l-2 border-ochre-line bg-ochre-bg px-4 py-3 ${className}`}>
      <h2 id="disagree-title" className="font-semibold">Where our reader and the AI disagree</h2>
      <p className="mt-1 text-forest/85">Two readers looked at this message and disagreed. Anything they disagree on stays Unclear and goes to your client as a question. The AI can raise a doubt. It can never confirm anything.</p>
      <ul className="mt-2.5 space-y-1.5">
        {differ.map((x) => (
          <li key={x.id}>
            {onPick ? <button type="button" className="act !text-forest font-medium" onClick={() => onPick(x.id)}>{x.label}</button> : <span className="font-medium">{x.label}</span>}
            : our reader <span className="said">{shown(x.ours)}</span>; the AI <span className="said">{shown(x.theirs)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Shown in place of a brief when a reader says the message asks for no work (Round 3, I2). The freelancer decides. */
export function NotRequest({ draft, shown, onAnyway, onNew }: { draft: Draft; shown: (s: string) => string; onAnyway: () => void; onNew: () => void }) {
  const by = draft.notRequest ?? [];
  // "Neither ... found nothing" would say the opposite, so both readers get their own sentence.
  const who = by.includes("ours") && by.includes("ai") ? "Neither our reader nor the AI found anything" : by.includes("ai") ? "The AI found nothing" : "Our reader found nothing";
  return (
    <main className="lit flex flex-1 items-center">
      <div className="mx-auto w-full max-w-3xl px-5 py-12">
        <h1 id="step-title" tabIndex={-1} className="title text-[2.6rem] outline-none md:text-6xl">This is not a request</h1>
        <p className="mt-4 text-lg text-forest/85">{who} here that asks for work: no thing to make, no task, no budget or date for a job. It reads like a greeting, a forward, an advert or random letters, so BriefReady has not made a brief from it.</p>
        <p className="said mt-6 max-h-72 overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-fern pl-4 text-xl leading-normal">{shown(draft.text)}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" className="btn btn-sage" onClick={onNew}>Paste another message</button>
          <button type="button" className="btn btn-beige" onClick={onAnyway}>It is a request, make the brief</button>
        </div>
      </div>
    </main>
  );
}

/** The two readers chose different kinds of project. Both are offered, and the freelancer's choice settles it (Round 3, I2). */
export function TypeChoice({ draft, onType, className = "" }: { draft: Draft; onType: (t: ProjectType) => void; className?: string }) {
  const theirs = draft.second?.type;
  if (!theirs || draft.typed || theirs === draft.type) return null;
  return (
    <section aria-labelledby="type-choice-title" data-screen className={`max-w-3xl border-l-2 border-ochre-line bg-ochre-bg px-4 py-3 ${className}`}>
      <h2 id="type-choice-title" className="font-semibold">Which kind of project is it?</h2>
      <p className="mt-1 text-forest/85">Our reader says {TYPES[draft.type]}, the AI says {TYPES[theirs]}. The kind of project decides every question, so please choose.</p>
      <div className="mt-2.5 flex flex-wrap gap-3">
        {[draft.type, theirs].map((t) => <button key={t} type="button" className="btn btn-beige" onClick={() => onType(t)}>{TYPES[t]}</button>)}
      </div>
    </section>
  );
}

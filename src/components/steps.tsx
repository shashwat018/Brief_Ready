"use client";

import { TYPES } from "@/lib/checklists";
import { agree, answer, heading, stepsOf, ticksFor, toggle } from "@/lib/form";
import { badge, brief, briefText, freshReport, guideOf, planText, readiness, tidy, type Style } from "@/lib/review";
import type { Draft, Package, Point, ProjectType, Question } from "@/lib/types";
import { copy } from "./copy";
import { Export } from "./export";
import { StatusIcon } from "./marks";
import { Advice, Notes } from "./tab-plan";
import { ReplyTab } from "./tab-reply";
import { Disagree, TypeChoice } from "./second";
import type { Notify, Update, Writer } from "./workspace";

interface Props { draft: Draft; save: (d: Draft) => void; turn: (step: number, end: boolean) => void; onType: (t: ProjectType) => void; /** False for an example, which is never saved */ kept: boolean; shown: (s: string) => string; children: React.ReactNode }

const Tick = ({ on, onChange, children }: { on: boolean; onChange: () => void; children: React.ReactNode }) => (
  <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-[0.65rem] border border-[#8ea4b9] bg-linen/80 px-4 py-2.5 transition-colors hover:bg-linen has-checked:border-fern has-checked:bg-haze has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-sea">
    <input type="checkbox" checked={on} onChange={onChange} className="mt-0.5 size-5 shrink-0 cursor-pointer accent-sea outline-none" />
    <span className="min-w-0">{children}</span>
  </label>
);

/** The answers are in the client's words, so "We will" is the client and "You will" is the freelancer. Said next to each one, they cannot be read the wrong way round. */
const whose = (option: string) => (/^(?:we|our own)\b(?! share)/i.test(option) ? "the client" : /^you\b/i.test(option) ? "you, the freelancer" : "");

/** How many of the reader's findings show before "Show more". A long message can have dozens. */
const FIRST = 8;

/** Tick, write, Next. The last page is `children`. */
export function Steps({ draft, save, turn, onType, kept, shown, children }: Props) {
  const form = draft.form!;
  const steps = stepsOf(draft, form);
  const at = Math.min(form.step, steps.length);
  if (at === steps.length) return <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-10 md:py-14 print:p-0">{children}</main>;

  const { title, items, note } = steps[at];
  const last = at === steps.length - 1;
  const plain = at ? [] : draft.points.filter((p) => form.plain.includes(p.id));
  const given = (q: Question) => form.answers[q.id] ?? { picked: [], text: "" };
  const set = (q: Question, picked: string[], text: string) => save(answer(draft, form, q, picked, text));
  const found = (p: Point) => <Tick key={p.id} on={p.status === "confirmed"} onChange={() => save(agree(draft, form, p, p.status !== "confirmed"))}>{p.label}: <span className="said text-lg leading-snug">“{shown(p.quotes.join(", "))}”</span></Tick>;

  return (
    <main className="lit !overflow-visible flex-1">
      <div className="mx-auto w-full max-w-3xl px-5 py-10 md:py-14">
        <p className="font-medium">Step {at + 1} of {steps.length}</p>
        <div aria-hidden className="mt-2 flex gap-1.5">{steps.map((_, i) => <span key={i} className={`h-2 flex-1 rounded-full transition-colors duration-300 ${i <= at ? "bg-fern" : "bg-linen"}`} />)}</div>
        <h1 id="step-title" tabIndex={-1} className="title mt-7 text-[2.6rem] outline-none md:text-6xl">{title}</h1>
        <p className="mt-3 text-lg text-forest/85">Nothing here is for you to answer. These are the questions your client still has to answer. Tick only what the client already told you, or skip straight to the brief.</p>
        {!last && <button type="button" className="btn btn-sage mt-5" onClick={() => turn(steps.length, true)}>Skip to the brief</button>}
        {draft.why && <p className="mt-4 border-l-2 border-ochre-line bg-ochre-bg px-4 py-3">{draft.why}</p>}
        {at === 0 && <Disagree draft={draft} shown={shown} className="mt-4" />}
        <details className="mt-4">
          <summary className="w-fit cursor-pointer py-1 font-medium">What the client wrote</summary>
          <p className="said mt-2 max-h-72 overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-fern pl-4 text-xl leading-normal">{shown(draft.text)}</p>
        </details>

        <div className="mt-9 space-y-10">
          {at === 0 && <TypeChoice draft={draft} onType={onType} />}
          {at === 0 && (
            <label className="block text-xl font-semibold tracking-tight">
              Type of project
              <select value={draft.type} onChange={(e) => onType(e.target.value as ProjectType)} className="field mt-3 block min-h-12 text-base font-normal tracking-normal sm:max-w-xs [&>option]:bg-linen">
                {Object.entries(TYPES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
          )}
          {plain.length > 0 && (
            <fieldset>
              <legend className="text-xl font-semibold tracking-tight">We found this in the client’s message</legend>
              <p className="mt-1 text-forest/85">The words in quotes are the client’s own. Tick each one where our label fits. Anything you leave becomes a question for the client.</p>
              <div className="mt-3 grid gap-2.5">{plain.slice(0, FIRST).map(found)}</div>
              {plain.length > FIRST && (
                <details className="mt-2.5">
                  <summary className="w-fit cursor-pointer py-1 font-medium">Show {plain.length - FIRST} more</summary>
                  <div className="mt-2.5 grid gap-2.5">{plain.slice(FIRST).map(found)}</div>
                </details>
              )}
            </fieldset>
          )}
          {items.length > 0 && (
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Questions your client hasn’t answered yet</h2>
              <p className="mt-1 text-forest/85">These go to your client. Tick one only if the client already told you, on a call for example. Otherwise skip it, and it will be in the list you send.</p>
            </div>
          )}
          {items.map((q) => {
            const ticks = ticksFor(q), { picked, text } = given(q);
            return (
              <fieldset key={q.id}>
                <legend className="text-xl font-semibold tracking-tight">{shown(heading(q))}</legend>
                {ticks.many && <p className="mt-1 text-forest/85">Tick all that fit.</p>}
                {ticks.date && <input type="date" aria-label={`Date. ${q.text}`} value={text} onChange={(e) => set(q, [], e.target.value)} className="field mt-3 block min-h-12 sm:max-w-xs" />}
                {ticks.options.length > 0 && (
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {ticks.options.map((o) => <Tick key={o} on={picked.includes(o)} onChange={() => set(q, toggle(ticks, picked, o), ticks.date ? "" : text)}>{o}{whose(o) && <span className="text-forest/75"> ({whose(o)})</span>}</Tick>)}
                  </div>
                )}
                {ticks.write && <input value={text} placeholder={ticks.write} aria-label={`${q.text} ${ticks.write}`} onChange={(e) => set(q, picked, e.target.value)} className="field mt-3 min-h-12" />}
              </fieldset>
            );
          })}
          <label className="block text-xl font-semibold tracking-tight">
            {note.text}
            <textarea rows={3} value={given(note).text} onChange={(e) => set(note, [], e.target.value)} placeholder="Anything else the client told you about this" className="field mt-3 block resize-y text-base font-normal tracking-normal" />
          </label>
        </div>

        <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-4">
          {at > 0 && <button type="button" className="btn btn-beige" onClick={() => turn(at - 1, false)}>Back</button>}
          <button type="button" className="btn btn-sage min-w-32 max-sm:flex-1" onClick={() => turn(at + 1, last)}>{last ? "Finish" : "Next"}</button>
          <p className="text-sm text-forest/85 max-sm:w-full">{kept ? "Saved in this browser as you go." : "This is an example, so it is not saved."}</p>
        </div>
      </div>
    </main>
  );
}

interface ResultProps {
  draft: Draft; update: Update; notify: Notify; terms: string; packages: Package[]; style: Style; setStyle: (s: Style) => void;
  onSetup: () => void; send: () => void; answerLink: () => void; sendWith: React.ReactNode; share: () => void; onDetails: () => void; onChange: () => void; shown: (s: string) => string; writer: Writer;
}

/** The built-in report is there at once. This says when the AI is writing a better one, and what happened if it could not. */
export function Writing({ writer: { on, busy, found, failed, retry, written, free, run } }: { writer: Writer }) {
  if (!on) return null;
  return (
    <div data-screen role="status" className={busy ? "mt-6 border-l-2 border-fern bg-haze/60 px-4 py-3" : "mt-6 text-sm text-olive"}>
      {busy ? (
        <><p className="font-medium">The AI is writing your report{found.length > 0 && `: ${found.at(-1)!.toLowerCase()}`}</p><div aria-hidden className="reading mt-2 max-w-md" /><p className="mt-2 text-sm text-olive">The AI is still working. The brief below is ready to use now and will update by itself when the AI finishes.</p></>
      ) : free ? <p>{free}</p> : written ? <p>The AI wrote this from your client’s answers. Every quote and figure was checked back against what they actually said. Read it once before you send it.</p> : (
        <p>{failed ? `${failed} BriefReady wrote this report by itself.` : "BriefReady wrote this report by itself. The AI can write one for these exact answers."}
          {/* Asking again cannot change some answers, such as a message with no sentences to quote. Offering it would waste the reader's click and suggest the report is unfinished, which it is not. */}
          {retry && <> <button type="button" className="min-h-6 font-medium text-forest underline underline-offset-4" onClick={run}>{failed ? "Try again" : "Write it with AI"}</button></>}
        </p>
      )}
    </div>
  );
}

const Short = ({ title, items }: { title: string; items: string[] }) => items.length > 0 && (
  <section><h3 className="text-base font-semibold leading-normal tracking-normal">{title}</h3><ul className="mt-2 list-disc space-y-1 pl-4 marker:text-fern">{items.map((t) => <li key={t}>{t}</li>)}</ul></section>
);

/** Everything that was read, ticked and written, on one page. */
/** Open points on the report before the rest is folded away */
const SHOWN = 8;

export function Result({ draft, update, notify, terms, packages, style, setStyle, onSetup, send, answerLink, sendWith, share, onDetails, onChange, shown, writer }: ResultProps) {
  const { settled, total } = readiness(draft);
  const sections = brief(draft);
  const open = sections.flatMap((s) => s.open);
  const asking = draft.questions.filter((q) => q.on).length;
  const guide = guideOf(draft), report = freshReport(draft);
  // In the order of the questions, so what changes the price comes first.
  const order = draft.questions.map((q) => q.slot), at = (p: Point) => { const i = order.indexOf(p.slot); return i < 0 ? 99 : i; };
  const ranked = [...open].sort((a, b) => at(a) - at(b)), row = (p: Point) => <li key={p.id} className="border-b border-line py-2.5">{p.label}{p.quotes.length > 0 && <span className="said block text-lg leading-snug">“{shown(p.quotes.map(tidy).join(", "))}”</span>}{p.noted && <span className="block text-olive">{shown(p.value ?? "")}</span>}</li>;
  return (
    <>
      <h1 id="step-title" tabIndex={-1} className="title text-[2.6rem] outline-none md:text-6xl">{guide?.title || `${TYPES[draft.type]} project`}</h1>
      <p className="mt-3 text-lg text-olive">{settled} of {total} decisions settled.</p>
      <p className="mt-2 text-lg text-forest/85">Everything below came from your client’s own words or from you, and it says which. What is still open is listed as a question you can send them.</p>
      <div data-screen className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn btn-beige" onClick={onChange}>Change what you ticked</button>
        <button type="button" className="btn btn-beige" onClick={onDetails}>All details</button>
      </div>
      <Writing writer={writer} />
      {(report || draft.engine !== "own") && guide?.summary && <p className="mt-7 max-w-3xl text-lg">{shown(guide.summary)}</p>}

      <div className="mt-9 border-t border-line">
        {sections.filter((s) => s.lines.length).map((s) => (
          <section key={s.id} className="grid gap-x-8 gap-y-2 border-b border-line py-5 md:grid-cols-[10rem_1fr]">
            <h2 className="text-lg">{s.title}</h2>
            <dl className="space-y-3">
              {s.lines.map((p) => (
                <div key={p.id} className="grid gap-x-6 sm:grid-cols-[1fr_auto]">
                  <dt className="min-w-0 text-sm text-olive">{p.label}</dt>
                  <dd className="min-w-0 break-words">{shown(tidy(p.value ?? ""))}</dd>
                  <dd className={`text-sm sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:pt-5 ${p.source === "you" ? "text-plum" : "text-olive"}`}>{p.changed ? "Checked by you" : badge(p)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      {open.length > 0 && (
        <section className="mt-9">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="flex items-center gap-2.5 text-2xl"><StatusIcon status="missing" className="size-5" />Still open</h2>
            {asking > 0 && (
              <span className="flex flex-wrap gap-3">
                <button type="button" className="btn btn-beige" onClick={answerLink}>Copy the link for your client</button>
                <button type="button" className="btn btn-beige" onClick={send}>Copy {asking} {asking === 1 ? "question" : "questions"} for the client</button>
              </span>
            )}
          </div>
          {sendWith}
          <ul className="mt-4 grid gap-x-10 border-t border-line sm:grid-cols-2">
            {ranked.slice(0, SHOWN).map(row)}
          </ul>
          {ranked.length > SHOWN && (
            <details>
              <summary className="cursor-pointer py-3 font-medium">{ranked.length - SHOWN} smaller points</summary>
              <ul className="grid gap-x-10 border-t border-line sm:grid-cols-2">{ranked.slice(SHOWN).map(row)}</ul>
            </details>
          )}
        </section>
      )}

      <div data-screen className="mt-12"><ReplyTab simple draft={draft} update={update} notify={notify} packages={packages} terms={terms} style={style} setStyle={setStyle} onSetup={onSetup} shown={shown} /></div>

      {guide && (
        <section data-screen className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl">Your plan</h2>
            <button type="button" className="btn btn-beige" onClick={() => copy(planText(draft, terms), "Plan copied", notify)}>Copy plan</button>
          </div>
          <p className="mt-2 text-olive">Advice for you. The client has not agreed to any of it.</p>
          <Advice guide={guide} shown={shown} />
          <div className="mt-9 grid gap-x-10 gap-y-7 md:grid-cols-3">
            <Short title="Get from the client" items={guide.needs} />
            <Short title="State as not included" items={guide.excluded} />
            <Short title="How to tell it is finished" items={guide.checks} />
          </div>
          <Notes draft={draft} />
        </section>
      )}

      <section data-screen className="mt-12">
        <h2 className="mb-4 text-2xl">Keep or share this brief</h2>
        <Export name="Brief" draft={draft} terms={terms} notify={notify} text={briefText} share={share} />
      </section>
    </>
  );
}

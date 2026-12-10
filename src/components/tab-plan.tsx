"use client";

import { notesOf } from "@/lib/report";
import { addPoint, freshReport, ownTerms, planText } from "@/lib/review";
import type { Draft, Guide } from "@/lib/types";
import { Export } from "./export";
import type { Notify, Update } from "./workspace";

interface Props { draft: Draft; guide: Guide; update: Update; notify: Notify; terms: string; setTerms: (t: string) => void; shown: (s: string) => string; share: () => void }

/** Advice, kept apart from the brief because the brief may go to the client. */
export function PlanTab({ draft, guide, update, notify, terms, setTerms, shown, share }: Props) {
  const listed = ownTerms(terms);
  const agreed = draft.points.map((p) => p.value);
  return (
    <div className="max-w-4xl">
      <h2 className="title mb-4 hidden text-4xl print:block">Plan: {guide.title}</h2>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-md text-olive">Advice for you, suggested by BriefReady. The client has not agreed to any of it.</p>
        <Export name="Plan" draft={draft} terms={terms} notify={notify} text={planText} share={share} />
      </div>

      <Advice guide={guide} shown={shown} />

      <List title="Get from the client" items={guide.needs} />
      <List title="State as not included" items={guide.excluded} note="Clients often expect these. Add the ones you agree with to your terms." add="Add to my terms"
        used={(t) => listed.includes(`Not included: ${t}`)} onAdd={(t) => { setTerms([...listed, `Not included: ${t}`].join("\n")); notify("Added to your terms"); }} />
      <List title="How to tell it is finished" items={guide.checks} note="Add these to the brief so both of you use the same test." add="Add to the brief"
        used={(t) => agreed.includes(t)} onAdd={(t) => update(addPoint(draft, "own:done", "Finished when", t), "Added to the brief as yours")} />
      <Notes draft={draft} />
    </div>
  );
}

/** What was looked up in the library */
export function Notes({ draft }: { draft: Draft }) {
  const notes = notesOf(draft), report = freshReport(draft);
  if (!notes.length) return null;
  return (
    <details data-screen open={!!report?.proof && !!report.used.length} className="mt-9 border-y border-line py-3">
      <summary className="cursor-pointer py-1 font-medium">{report?.proof && report.used.length ? "Advice the AI chose for this client" : report?.used.length ? "What the AI looked up for this report" : "Worth knowing for this kind of job"} ({notes.length})</summary>
      <ul className="mt-3 grid gap-x-10 gap-y-5 pb-3 md:grid-cols-2">
        {notes.map((n) => <li key={n.id}><h3 className="text-base font-semibold leading-normal tracking-normal">{n.title}</h3>{report?.proof?.[n.id] && <p className="said text-lg leading-snug">“{report.proof[n.id]}”</p>}<p className="text-olive">{n.text}</p></li>)}
      </ul>
    </details>
  );
}

/** Risks and stages, on the Plan tab and on the result */
export function Advice({ guide, shown }: Pick<Props, "guide" | "shown">) {
  return (
    <>
      {guide.risks.length > 0 && (
        <section className="mt-9">
          <h2 className="text-xl">Watch out for</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {guide.risks.map((r) => (
              <li key={r.title} className="grid gap-x-8 gap-y-1 py-4 md:grid-cols-2">
                <div>
                  <h3 className="text-base font-semibold leading-normal tracking-normal">{r.title}</h3>
                  {r.quotes.length > 0 && <p className="said text-lg text-forest/90">{r.quotes.map((q) => `“${shown(q)}”`).join("  ")}</p>}
                  <p className="text-olive">{r.why}</p>
                </div>
                <p className="border-l-2 border-ochre-line pl-4 md:self-start"><span className="block text-sm text-olive">What to do</span>{r.action}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {guide.plan.length > 0 && (
        <section className="mt-11">
          <h2 className="text-xl">Stages</h2>
          <ol className="mt-3 divide-y divide-line border-y border-line">
            {guide.plan.map((s, i) => (
              <li key={s.stage} className="grid grid-cols-[2rem_1fr] gap-y-1 py-4 md:grid-cols-[2rem_14rem_1fr]">
                <span className="text-lg font-semibold text-sea tabular-nums">{i + 1}</span>
                <h3 className="pr-5 text-base font-semibold leading-normal tracking-normal">{s.stage}</h3>
                <ul className="col-start-2 list-disc space-y-1 pl-4 marker:text-fern md:col-start-3">{s.tasks.map((t) => <li key={t}>{t}</li>)}</ul>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function List({ title, note, items, add, used, onAdd }: { title: string; note?: string; items: string[]; add?: string; used?: (t: string) => boolean; onAdd?: (t: string) => void }) {
  if (!items.length) return null;
  return (
    <section className="mt-11">
      <h2 className="text-xl">{title}</h2>
      {note && <p data-screen className="mt-1 text-olive">{note}</p>}
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {items.map((t) => (
          <li key={t} className="flex items-baseline justify-between gap-6 py-2.5">
            <span>{t}</span>
            {add && (used!(t) ? <span data-screen className="shrink-0 text-sm text-plum">Added by you</span> : <button type="button" className="act shrink-0" aria-label={`${add}: ${t}`} onClick={() => onAdd!(t)}>{add}</button>)}
          </li>
        ))}
      </ul>
    </section>
  );
}

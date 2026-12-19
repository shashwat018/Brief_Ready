"use client";

import { useState } from "react";
import { addPoint, badge, brief, briefText, checklist, editPoint, guideOf, named, removePoint, scope, scopeText } from "@/lib/review";
import { TYPES } from "@/lib/checklists";
import type { Draft } from "@/lib/types";
import { Segmented } from "./controls";
import { Export } from "./export";
import { StatusIcon } from "./marks";
import type { Notify, Update } from "./workspace";

interface Props { draft: Draft; update: Update; notify: Notify; terms: string; setTerms: (t: string) => void; shown: (s: string) => string; share: () => void }

const VIEWS = { brief: "Full brief", scope: "Scope for the quote" };

export function BriefTab({ draft, update, notify, terms, setTerms, shown, share }: Props) {
  const [view, setView] = useState<keyof typeof VIEWS>("brief");
  const guide = guideOf(draft);

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p data-screen className="max-w-md text-olive">{view === "brief" ? "Everything the client said, what is still open, and your own additions. Click a settled line to edit it." : "What the quote covers, and what it still waits for."}</p>
        <Export name={view === "brief" ? "Brief" : "Scope"} draft={draft} terms={terms} notify={notify} text={view === "brief" ? briefText : scopeText} share={share} />
      </div>
      <div data-screen className="mt-6"><Segmented label="View" value={view} options={VIEWS} onChange={setView} /></div>
      <h2 className="title mt-8 text-4xl">{guide?.title || `${TYPES[draft.type]} project`}</h2>
      {guide?.summary && <p className="mt-3 max-w-3xl text-lg">{guide.summary}</p>}
      {view === "brief" ? <FullBrief draft={draft} update={update} shown={shown} /> : <Scope draft={draft} terms={terms} shown={shown} />}

      <section className={`mt-12 ${terms.trim() ? "" : "print:hidden"}`}>
        <h2 className="text-xl"><label htmlFor="brief-terms">My terms</label></h2>
        <p data-screen className="mt-1 text-olive">One per line. Saved in this browser and added to every brief you make, kept separate from what the client said.</p>
        <textarea id="brief-terms" rows={4} value={terms} onChange={(e) => setTerms(e.target.value)} placeholder={"2 rounds of changes included\n50% in advance\nHosting not included"} className="field mt-3 field-sizing-content min-h-28" />
      </section>
    </div>
  );
}

function Scope({ draft, terms, shown }: Pick<Props, "draft" | "terms" | "shown">) {
  const { included, open } = scope(draft, terms);
  const added = draft.points.filter((p) => p.status === "added");
  return (
    <div className="mt-8 space-y-10">
      <section>
        <h2 className="flex items-center gap-2.5 text-xl"><StatusIcon status="confirmed" className="size-5" />Included</h2>
        {included.length ? (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {included.map((p) => (
              <li key={p.id} className="grid gap-x-6 py-3 sm:grid-cols-[1fr_auto]">
                <span>{named(p)} {p.value}{p.quotes.length > 0 && <span className="said block text-lg text-forest/90">“{shown(p.quotes.join(", "))}”</span>}</span>
                <span className="text-sm text-olive">{p.changed ? "Changed by you" : badge(p)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-olive">Nothing is settled yet, so nothing is included. Send the questions first.</p>}
      </section>
      {added.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2.5 text-xl"><StatusIcon status="added" className="size-5" />Added by you</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">{added.map((p) => <li key={p.id} className="py-2.5">{named(p)} {p.value}</li>)}</ul>
        </section>
      )}
      <section>
        <h2 className="flex items-center gap-2.5 text-xl"><StatusIcon status="missing" className="size-5" />{open.length} to be confirmed</h2>
        {open.length > 0 && <ul className="mt-3 grid gap-x-10 border-t border-line sm:grid-cols-2">{open.map((p) => <li key={p.id} className="border-b border-line py-2.5">{p.label}</li>)}</ul>}
      </section>
    </div>
  );
}

function FullBrief({ draft, update, shown }: Pick<Props, "draft" | "update" | "shown">) {
  return (
    <>
      <div className="mt-6 border-t border-line">
        {brief(draft).map((s) => (
          <section key={s.id} className="grid gap-x-8 gap-y-2 border-b border-line py-5 md:grid-cols-[10rem_1fr]">
            <h2 className="text-lg">{s.title}</h2>
            <div>
              <ul className="space-y-2.5">
                {s.lines.map((p) => (
                  <li key={p.id} className="grid gap-x-6 sm:grid-cols-[1fr_auto]">
                    <div>
                      <span className="text-sm text-olive">{p.label}</span>
                      <textarea
                        key={p.value} rows={1} defaultValue={p.value} aria-label={`${s.title}: ${p.label}`} className="inline-field"
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
                        onBlur={(e) => {
                          const v = e.target.value.trim();
                          if (v === p.value) return;
                          if (v) update(editPoint(draft, p, v), `${p.label} is now Added by you`);
                          else update(removePoint(draft, p), `${p.label} removed`);
                        }}
                      />
                    </div>
                    <span className={`text-sm sm:pt-6 ${p.source === "you" ? "text-plum" : "text-olive"}`}>{p.changed ? "Changed by you" : badge(p)}</span>
                  </li>
                ))}
                {s.open.map((p) => (
                  <li key={p.id} className="text-olive">
                    {p.label}: <span className="border-b border-dashed border-olive/70 text-forest">To be confirmed</span>
                    {p.quotes.length > 0 && <span className="said block text-lg text-forest/90">{p.quotes.map((q) => `“${shown(q)}”`).join("  ")}</span>}
                    {p.noted && <span className="block text-forest">{shown(p.value ?? "")}</span>}
                  </li>
                ))}
                {!s.lines.length && !s.open.length && <li className="w-fit border-b border-dashed border-olive/70">To be confirmed</li>}
              </ul>
              <AddLine title={s.title} onAdd={(v) => update(addPoint(draft, `own:${s.id}`, "Note", v), `Added to ${s.title}`)} />
            </div>
          </section>
        ))}
      </div>

      <section className="mt-12">
        <h2 className="text-xl">Deliverables checklist</h2>
        <ul className="mt-4 space-y-2">
          {checklist(draft).map((i, n) => (
            <li key={n} className="flex items-baseline gap-3">
              <svg viewBox="0 0 16 16" aria-hidden className={`size-4 shrink-0 translate-y-0.5 ${i.agreed ? "text-leaf" : "text-olive"}`} fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M1 1h14v14H1z" />
                {i.agreed && <path d="M4 8.5 7 11.5 12 5" strokeWidth="2" />}
              </svg>
              <span>{i.name}<span className="sr-only">{i.agreed ? ", agreed" : ", open"}</span>{i.note && <span className="text-olive"> ({i.note})</span>}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function AddLine({ title, onAdd }: { title: string; onAdd: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="act mt-2" aria-label={`Add a line to ${title}`} onClick={() => setOpen(true)}>Add a line</button>;
  return (
    <form
      className="mt-3 flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const v = String(new FormData(e.currentTarget).get("line")).trim();
        if (v) onAdd(v);
        setOpen(false);
      }}
    >
      <input name="line" autoFocus aria-label={`New line in ${title}`} onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="field !w-auto min-w-0 flex-1 basis-56" />
      <button className="btn btn-sage">Add</button>
      <button type="button" className="btn btn-beige" onClick={() => setOpen(false)}>Cancel</button>
    </form>
  );
}

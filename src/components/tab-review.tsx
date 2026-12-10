"use client";

import { useState } from "react";
import { SECTIONS, SLOTS } from "@/lib/checklists";
import { addPoint, badge, confirmPlain, editPoint, ignorePart, missingPoints, movePoint, plainPoints, sectionOf, relabel, removePoint, restorePoint, slotInfo, unused, includePart } from "@/lib/review";
import { slotFor, TOPIC_IDS, TOPICS } from "@/lib/topics";
import type { Draft, Point, ProjectType, Section, Status } from "@/lib/types";
import { Segmented } from "./controls";
import { STATUS, StatusIcon } from "./marks";
import type { Update } from "./workspace";

export type Filter = Status | "all";

interface Props {
  draft: Draft; update: Update; active: string[]; onActive: (ids: string[]) => void;
  filter: Filter; setFilter: (f: Filter) => void; onLenient: (on: boolean) => void;
  /** Hides personal details when the user wants that */
  shown: (s: string) => string;
}

const MODES = { strict: "Strict", lenient: "Lenient" };
const ORDER: Status[] = ["confirmed", "unclear", "added", "missing"];

const HINTS: Record<Status, string> = {
  confirmed: "Said plainly, with the words to prove it.",
  unclear: "Mentioned, but open to more than one reading.",
  missing: "Never mentioned. This type of project needs an answer.",
  added: "Written by you. Not confirmed by the client.",
};

/** Points the reader is not sure where to file. One click confirms them, and their questions go away. */
export function PlainNotice({ draft, update, shown, className = "" }: Pick<Props, "draft" | "update" | "shown"> & { className?: string }) {
  const plain = plainPoints(draft);
  return plain.length > 0 && (
    <div className={`max-w-3xl border-l-2 border-fern bg-fern/10 px-4 py-3 ${className}`}>
      <p>{plain.length === 1 ? "This looks" : "These look"} plainly stated: <span className="said text-lg">{plain.flatMap((p) => p.quotes).map((q) => `“${shown(q)}”`).join("  ")}</span></p>
      <button type="button" className="btn btn-beige mt-2.5" onClick={() => update(confirmPlain(draft), `${plain.length} marked Confirmed`)}>{plain.length === 1 ? "Confirm this point" : `Confirm these ${plain.length} points`}</button>
    </div>
  );
}

export function ReviewTab({ draft, update, active, onActive, filter, setFilter, onLenient, shown }: Props) {
  const all = [...draft.points, ...missingPoints(draft)];
  const count = (s: Status) => all.filter((p) => p.status === s).length;
  const options = Object.fromEntries([["all", `All ${all.length}`], ...ORDER.filter((s) => s !== "added" || count(s)).map((s) => [s, `${STATUS[s].name} ${count(s)}`])]) as Record<Filter, string>;
  const view = options[filter] ? filter : "all";
  const left = unused(draft);
  // The first vague word is spelled out. The rest open on a click.
  const firstVague = all.find((p) => p.status === "unclear" && p.meanings?.length)?.id;
  const row = (p: Point) => <Row key={p.id} point={p} draft={draft} update={update} on={active.includes(p.id)} onActive={onActive} shown={shown} spell={p.id === firstVague} />;
  return (
    <div className="space-y-11">
      <PlainNotice draft={draft} update={update} shown={shown} />
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <Segmented label="Show" value={view} options={options} onChange={setFilter} />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span aria-hidden className="text-sm text-olive">Approximate figures</span>
          <Segmented label="Approximate figures" value={draft.lenient ? "lenient" : "strict"} options={MODES} onChange={(m) => onLenient(m === "lenient")} />
        </div>
      </div>
      {view === "all" && left.length > 0 && (
        <section aria-labelledby="left-title" className="max-w-3xl border-l-2 border-ochre-line bg-ochre-bg px-4 py-3">
          <h2 id="left-title" className="text-base leading-normal tracking-normal">{left.length} {left.length === 1 ? "part" : "parts"} of the message {left.length === 1 ? "is" : "are"} not in the brief yet</h2>
          <ul className="mt-1 divide-y divide-line">
            {left.map((s) => (
              <li key={s.start} className="flex flex-wrap items-baseline justify-between gap-x-6 py-1.5">
                <span className="said min-w-0 flex-1 basis-64 text-lg">“{shown(draft.text).slice(s.start, s.end)}”</span>
                <span className="flex gap-5">
                  <button type="button" className="act" onClick={() => update(includePart(draft, s), "Added to the brief as Unclear")}>Add to the brief</button>
                  <button type="button" className="act" onClick={() => update(ignorePart(draft, s), "Left out of the brief")}>Leave out</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {view !== "all" && !count(view) && <p className="text-lg">Nothing is {STATUS[view].name.toLowerCase()} right now.</p>}
      {ORDER.filter((s) => view === "all" || s === view).map((status) => {
        const points = all.filter((p) => p.status === status);
        if (!points.length) return null;
        // What affects price or the start date comes first. The rest is one click away.
        const later = status === "missing" && view === "all" ? points.filter((p) => slotInfo(draft, p.slot)?.rank === 3) : [];
        const first = points.filter((p) => !later.includes(p));
        return (
          <section key={status} aria-labelledby={`group-${status}`}>
            <div className="flex flex-wrap items-baseline gap-x-4">
              <h2 id={`group-${status}`} className="flex items-center gap-2.5 text-xl"><StatusIcon status={status} className="size-5" />{points.length} {STATUS[status].name.toLowerCase()}</h2>
              <p className="text-olive">{HINTS[status]}</p>
            </div>
            {first.length > 0 && <ul className="mt-3 divide-y divide-line border-y border-line">{first.map(row)}</ul>}
            {later.length > 0 && (
              <details className="border-b border-line" open={!first.length}>
                <summary className="min-h-11 py-2.5 text-olive hover:text-forest">{later.length} {first.length ? "more " : ""}that affect quality</summary>
                <ul className="divide-y divide-line border-t border-line">{later.map(row)}</ul>
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}

const topicName = (topic: string, type: ProjectType) => (slotFor(topic, type) === topic ? SLOTS[topic].label : TOPICS[topic].label);

/** Corrects where a point is filed, which is what the reader learns most from. */
function Move({ point: p, draft, update }: { point: Point; draft: Draft; update: Update }) {
  const groups = (Object.keys(SECTIONS) as Section[]).map((id) => ({ id, topics: TOPIC_IDS.filter((t) => t !== "aside" && sectionOf(slotFor(t, draft.type)) === id) }));
  const move = (topic: string) => update(movePoint(draft, p, topic), topic === "aside" ? "Taken out of the brief" : `Moved to ${topicName(topic, draft.type)}`);
  return (
    <select aria-label={`Move “${p.label}” to another topic`} value="" onChange={(e) => move(e.target.value)} className="act w-24 cursor-pointer bg-transparent [&_*]:bg-linen [&_*]:text-forest">
      <option value="" disabled hidden>Move to</option>
      {groups.map(({ id, topics }) => <optgroup key={id} label={SECTIONS[id]}>{topics.map((t) => <option key={t} value={t}>{topicName(t, draft.type)}</option>)}</optgroup>)}
      <option value="aside">{TOPICS.aside.label}</option>
    </select>
  );
}

function Row({ point: p, draft, update, on, onActive, shown, spell }: Pick<Props, "draft" | "update" | "onActive" | "shown"> & { point: Point; on: boolean; spell: boolean }) {
  const [writing, setWriting] = useState(false);
  const [value, setValue] = useState("");

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (v && v !== p.value) update(p.status === "missing" ? addPoint(draft, p.slot, p.label, v) : editPoint(draft, p, v), `${p.label} saved as Added by you`);
    setWriting(false);
  };

  return (
    <li id={`point-${p.id}`} className="point px-3 py-4" data-on={on} onMouseEnter={() => p.spans.length && onActive([p.id])} onMouseLeave={() => onActive([])}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h3 className="text-base font-semibold leading-normal tracking-normal">
          {p.label}{p.value && p.status !== "unclear" && <span className="font-normal">: {p.value}</span>}
        </h3>
        {p.status !== "missing" && <span className="text-sm text-olive">{p.changed ? "Changed by you" : badge(p)}</span>}
      </div>

      {p.noted && p.answer ? (
        <p className="mt-1 text-olive">{p.answer.question} <span className="block text-forest">{shown(p.answer.text)}</span></p>
      ) : p.answer ? (
        <p className="mt-1 text-olive">You asked: {p.answer.question} <span className="said block text-lg text-forest">“{p.answer.text}”</span></p>
      ) : p.source === "request" && p.quotes.length > 0 && (
        <p className="said mt-0.5 text-lg text-forest/90">{p.quotes.map((q) => `“${shown(q)}”`).join("  ")}</p>
      )}
      {(p.status === "unclear" || p.status === "missing") && p.reason && <p className="mt-1 max-w-2xl text-olive">{p.reason}</p>}
      {p.status === "unclear" && !!p.meanings?.length && (
        <details open={spell} className="mt-1 max-w-2xl">
          <summary className="min-h-9 py-1 text-olive hover:text-forest">{p.meanings.length} things this could mean</summary>
          <ul className="mb-2 mt-1 grid gap-x-8 gap-y-1 border-l border-line pl-4 sm:grid-cols-2">{p.meanings.map((m) => <li key={m}>{m}</li>)}</ul>
        </details>
      )}

      {writing ? (
        <form onSubmit={save} className="mt-3 flex flex-wrap gap-2">
          <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setWriting(false)} aria-label={p.label} className="field !w-auto min-w-0 flex-1 basis-56" />
          <button className="btn btn-sage">Save</button>
          <button type="button" className="btn btn-beige" onClick={() => setWriting(false)}>Cancel</button>
        </form>
      ) : (
        <div className="mt-1.5 flex flex-wrap gap-x-5">
          {p.status === "unclear" && <button type="button" className="act" onClick={() => update(relabel(draft, p, "confirmed"), `${p.label} marked Confirmed`)}>Mark confirmed</button>}
          {p.status === "confirmed" && <button type="button" className="act" onClick={() => update(relabel(draft, p, "unclear"), `${p.label} marked Unclear`)}>Mark unclear</button>}
          <button type="button" className="act" onClick={() => { setValue(p.status === "unclear" ? "" : p.value ?? ""); setWriting(true); }}>{p.status === "confirmed" || p.status === "added" ? "Edit" : "Fill in yourself"}</button>
          {p.source === "request" && p.spans.length > 0 && <Move point={p} draft={draft} update={update} />}
          {p.original && <button type="button" className="act" onClick={() => update(restorePoint(draft, p), `${p.label} restored`)}>Restore client wording</button>}
          <button type="button" className="act" onClick={() => update(removePoint(draft, p), p.status === "missing" ? `${p.label} is not needed for this project` : `${p.label} removed`)}>{p.status === "missing" ? "Not needed" : "Remove"}</button>
        </div>
      )}
    </li>
  );
}

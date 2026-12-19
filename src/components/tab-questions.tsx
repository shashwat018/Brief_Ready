"use client";

import { useState } from "react";
import { addQuestion, applyReply, assumption, matchReply, MAX_QUESTIONS, outgoing, packLine, questionsText, slotInfo, suggest, type Style } from "@/lib/review";
import { LONGEST } from "@/lib/code";
import { SAMPLES } from "@/lib/samples";
import type { Draft, Package, Question } from "@/lib/types";
import { Check, Segmented } from "./controls";
import { StatusIcon } from "./marks";
import { PlainNotice } from "./tab-review";
import type { Update } from "./workspace";

export const STYLES: Record<Style, string> = { whatsapp: "WhatsApp", hinglish: "Hinglish", email: "Email", plain: "Plain text" };
const WHY = { 1: "Affects the price", 2: "Blocks the start", 3: "Affects quality" };

interface Props { draft: Draft; update: Update; packages: Package[]; style: Style; setStyle: (s: Style) => void; send: () => void; answerLink: () => void; sendWith: React.ReactNode; onSetup: () => void; shown: (s: string) => string }

export function QuestionsTab({ draft, update, packages, style, setStyle, send, answerLink, sendWith, onSetup, shown }: Props) {
  const [own, setOwn] = useState("");
  const list = draft.questions.filter((q) => q.on);
  const rest = draft.questions.filter((q) => !q.on);
  const full = list.length >= MAX_QUESTIONS;
  const patch = (id: string, change: Partial<Question>) => ({ ...draft, questions: draft.questions.map((q) => (q.id === id ? { ...q, ...change } : q)) });
  const status = (q: Question) => (draft.points.some((p) => p.slot === q.slot && p.status === "unclear") ? "unclear" : draft.points.some((p) => p.slot === q.slot && p.status === "added") ? "added" : "missing");

  return (
    <div className="max-w-3xl">
      <PlainNotice draft={draft} update={update} shown={shown} className="mb-7" />
      {list.length ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Segmented label="Message style" value={style} options={STYLES} onChange={setStyle} />
            <span className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a href="#answers" className="act" onClick={(e) => { e.preventDefault(); document.getElementById("reply")?.focus(); document.getElementById("answers")?.scrollIntoView(); }}>Paste their answers back</a>
              <button type="button" className="btn btn-beige" onClick={answerLink}>Copy the link for your client</button>
              <button type="button" className="btn btn-sage" onClick={send}>Copy {list.length} {list.length === 1 ? "question" : "questions"}</button>
            </span>
          </div>
          {sendWith}
          <p className="mt-4 text-olive">Questions that change your price come first, then the ones that stop you starting. Click any question to reword it.</p>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-7 gap-y-2">
            <Check checked={!!draft.assuming} onChange={(assuming) => update({ ...draft, assuming })} label="Assume unless told otherwise" />
            <Check checked={!!draft.offer} onChange={(offer) => update({ ...draft, offer })} label="Add my packages" />
            <button type="button" className="act" onClick={onSetup}>{packages.length ? `Edit my ${packages.length} ${packages.length === 1 ? "package" : "packages"}` : "Set up a package first"}</button>
          </div>
          {draft.assuming && <p className="mt-2 text-sm text-olive">Where your client said nothing and a sensible default exists, the question goes out as “Unless you say otherwise: …”. They can accept the lot with “Looks good”.</p>}
          {draft.offer && <p className="mt-2 text-sm text-olive">The client can pick a ready offer, like “Package B”.</p>}

          <ol className="mt-5 divide-y divide-line border-y border-line">
            {list.map((q, i) => (
              <li key={q.id} className="grid grid-cols-[2rem_1fr] py-4">
                <span className="text-lg font-semibold text-sea tabular-nums">{i + 1}</span>
                <div>
                  <textarea
                    key={q.text} rows={1} maxLength={LONGEST} defaultValue={q.text} aria-label={`Question ${i + 1}`} className="inline-field text-lg leading-snug"
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (!v) e.target.value = q.text;
                      else if (v !== q.text) update(patch(q.id, { text: v }), "Question reworded");
                    }}
                  />
                  {draft.assuming && (
                    <label className="mt-1.5 block border-l-2 border-plum pl-3">
                      <span className="text-sm text-plum">{assumption(draft, q) ? "You propose" : "No safe answer to assume, so this is asked. Write one to propose it."}</span>
                      <textarea
                        key={assumption(draft, q)} rows={1} maxLength={LONGEST} defaultValue={assumption(draft, q)} className="inline-field !border-line"
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
                        onBlur={(e) => { const v = e.target.value.trim(); if (v !== assumption(draft, q)) update(patch(q.id, { assume: v }), v ? "Assumption changed" : "This will be asked as a question"); }}
                      />
                    </label>
                  )}
                  {q.options && !(draft.assuming && assumption(draft, q)) && <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-olive">{q.options.map((o, j) => <li key={o}>({String.fromCharCode(97 + j)}) {o}</li>)}</ul>}
                  <div className="mt-1 flex flex-wrap items-center gap-x-5">
                    {q.slot && <span className="flex items-center gap-2 text-sm text-olive"><StatusIcon status={status(q)} />{WHY[slotInfo(draft, q.slot)?.rank ?? 2]}</span>}
                    <button
                      type="button" className="act" aria-label={`Remove question ${i + 1}`}
                      onClick={() => update(q.slot ? patch(q.id, { on: false, removed: true }) : { ...draft, questions: draft.questions.filter((x) => x.id !== q.id) }, "Question removed")}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <details className="mt-5">
            <summary className="min-h-11 py-2 text-olive hover:text-forest">See the message as it will be copied</summary>
            <pre className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-line bg-linen p-5 font-sans">{questionsText(outgoing(draft), style, draft.offer ? packages : [])}</pre>
          </details>
        </>
      ) : (
        <p className="text-lg">{rest.length ? "Your list is empty. Add a question from below." : "Every decision on the checklist is settled. Your answer to the client is ready under Reply."}</p>
      )}

      <form className="mt-9" onSubmit={(e) => { e.preventDefault(); if (own.trim()) { update(addQuestion(draft, own.trim()), "Question added"); setOwn(""); } }}>
        <label htmlFor="own" className="font-medium">Write your own question</label>
        <div className="mt-2 flex flex-wrap gap-2">
          <input id="own" maxLength={LONGEST} value={own} disabled={full} onChange={(e) => setOwn(e.target.value)} aria-describedby={full ? "limit" : undefined} className="field !w-auto min-w-0 flex-1 basis-56 disabled:opacity-60" />
          <button className="btn btn-beige" disabled={full}>Add question</button>
        </div>
        {!!own.length && <p className="mt-1 text-sm text-olive tabular-nums">{own.length.toLocaleString("en-IN")} of {LONGEST.toLocaleString("en-IN")}</p>}
        {full && <p id="limit" className="mt-2 text-sm text-olive">Seven is the limit, because clients skip long lists. Remove one to add another.</p>}
      </form>

      {rest.length > 0 && (
        <section className="mt-9">
          <h2 className="text-lg">Not being asked</h2>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {rest.map((q) => (
              <li key={q.id} className="flex items-center justify-between gap-5 py-2.5">
                <span className="text-olive">{q.text}</span>
                <button type="button" className="act shrink-0" disabled={full} aria-label={`Add: ${q.text}`} onClick={() => update(patch(q.id, { on: true, removed: undefined }))}>Add</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Answers draft={draft} update={update} packages={packages} />
    </div>
  );
}

/** What the client wrote back, matched to the questions by number. */
function Answers({ draft, update, packages }: { draft: Draft; update: Update; packages: Package[] }) {
  const [reply, setReply] = useState("");
  const sent = draft.sent ?? outgoing(draft);
  const offered = draft.offered ?? (draft.offer ? packages : []);
  const { matches, unmatched, picked } = matchReply(reply, sent, { lenient: draft.lenient, packages: offered });
  const hints = suggest(unmatched, sent, matches.map((m) => m.n));
  const total = matches.length + (picked ? 1 : 0);
  const demo = SAMPLES.find((s) => s.text === draft.text)?.reply;

  const tryDemo = () => setReply(sent.flatMap((q, i) => (q.slot && demo?.[q.slot] ? [`${i + 1}. ${demo[q.slot]}`] : [])).join("\n"));
  const apply = () => {
    const firm = matches.filter((m) => m.firm).length + (picked ? 1 : 0);
    update(applyReply(draft, matches, picked), `${firm} ${firm === 1 ? "point" : "points"} confirmed by the client`);
    setReply("");
  };

  return (
    <section id="answers" className="mt-11 scroll-mt-16 border-t border-line pt-7">
      {sent.length || offered.length ? (
        <>
          <label htmlFor="reply" className="text-xl font-semibold tracking-tight">Paste the client’s answers</label>
          <p className="mt-1 text-olive">
            Answers are matched by number to {draft.sent ? "the list you last copied" : "your current list"}. Nothing changes until you apply them.
          </p>
          <textarea id="reply" rows={7} value={reply} onChange={(e) => setReply(e.target.value)} placeholder={"1. b\n2. yes\n3. 20 October"} className="field said mt-4 resize-y text-xl leading-normal" />
          {demo && !reply && !draft.log.length && <button type="button" className="btn btn-beige mt-3" onClick={tryDemo}>Try sample answers</button>}

          <div aria-live="polite">
            {total > 0 && (
              <>
                <ul className="mt-7 divide-y divide-line border-y border-line">
                  {picked && (
                    <li className="grid grid-cols-[2rem_1fr] py-3.5">
                      <span className="text-lg font-semibold text-sea">{picked.code}</span>
                      <div>
                        <p className="text-olive">Your package: {packLine(picked.pack)}</p>
                        <p className="said text-xl">“{picked.text}”</p>
                        <p className="mt-1 flex items-center gap-2"><StatusIcon status="confirmed" />Package {picked.pack.price && "and budget "}will be Confirmed</p>
                      </div>
                    </li>
                  )}
                  {matches.map((m) => (
                    <li key={m.n} className="grid grid-cols-[2rem_1fr] py-3.5">
                      <span className="text-lg font-semibold text-sea tabular-nums">{m.n}</span>
                      <div>
                        <p className="text-olive">{m.question.text}</p>
                        <p className="text-lg"><span className="said text-xl">“{m.answer}”</span>{m.value !== m.answer && ` ${m.value}`}</p>
                        <p className="mt-1 flex items-center gap-2"><StatusIcon status={m.firm ? "confirmed" : "unclear"} />{m.firm ? (m.approx ? "Will be Confirmed as approximate" : "Will be Confirmed") : `Stays Unclear. ${m.reason}`}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <button type="button" className="btn btn-sage mt-5" onClick={apply}>Apply {total} {total === 1 ? "answer" : "answers"}</button>
              </>
            )}
            {unmatched.length > 0 && (
              <div className="mt-7 border-l-2 border-ochre-line bg-ochre-bg px-4 py-3">
                <p>Not matched to a question. Put the question number in front, like “2. yes”.</p>
                {unmatched.map((u, i) => <p key={i} className="said mt-1 text-lg">“{u}”</p>)}
                {hints.length > 0 && (
                  <>
                    <p className="mt-3">These parts may answer a question. Add the ones that do:</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {hints.map((h) => <li key={h.n}><button type="button" className="btn btn-beige !whitespace-normal text-left" onClick={() => setReply(`${reply.trimEnd()}\n${h.n}. ${h.text}`)}><span>{h.n}. {h.label}: <span className="said">“{h.text}”</span></span></button></li>)}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="text-lg">There are no open questions to match answers to.</p>
      )}

      {draft.log.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl">What changed</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">{draft.log.map((l, i) => <li key={i} className="whitespace-pre-wrap py-2.5 text-olive">{l}</li>)}</ul>
        </section>
      )}
    </section>
  );
}

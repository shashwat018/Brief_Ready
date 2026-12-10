"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { analyse, MAX_INPUT } from "@/lib/analyse";
import { TYPES } from "@/lib/checklists";
import { myWords } from "@/lib/lexicon";
import { createDraft, isSparse, mask, missingPoints, outgoing, questionsText, readiness, setLenient, setType, unwatchWord, watchAll, watchWord, type Style } from "@/lib/review";
import { SAMPLES } from "@/lib/samples";
import type { Draft, Package, ProjectType } from "@/lib/types";
import { Check } from "./controls";
import { copy } from "./copy";
import { Logo } from "./marks";
import { WipeLink } from "./page-wipe";
import { RequestText } from "./request-text";
import { Setup } from "./setup";
import { BriefTab } from "./tab-brief";
import { QuestionsTab, ReplyTab } from "./tab-questions";
import { ReviewTab, type Filter } from "./tab-review";

const DRAFT = "briefready-draft";
const TERMS = "briefready-terms";
const PACKAGES = "briefready-packages";
const WORDS = "briefready-words";

const STARTER: Package[] = [
  { name: "Starter", summary: "3 pages and a contact form", price: "₹12,000" },
  { name: "Standard", summary: "5 pages, forms and basic SEO", price: "₹25,000" },
  { name: "Pro", summary: "Custom design, editing dashboard and full SEO setup", price: "₹45,000" },
];
const COPIED = "Message copied. Send it, then paste the answer under Reply.";

const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; } catch { return fallback; }
};
const write = (key: string, value: unknown) => {
  // Private windows can refuse storage. The draft still works, it is just not kept.
  try { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); } catch {}
};

const TABS = ["Review", "Brief", "Questions", "Reply"] as const;
type Tab = (typeof TABS)[number];

/** Every change goes through here. Passing a message also offers Undo. */
export type Update = (next: Draft, message?: string) => void;
export type Notify = (message: string) => void;

const NOTES: Record<Draft["engine"], string | null> = {
  model: null,
  sample: "This is a worked example. The team labelled it by hand.",
  rules: "Rules only mode: vague words and missing decisions are flagged, and nothing is marked Confirmed for you. Read each quote and confirm what is right.",
};

const firstTab = (d: Draft | null): Tab => (d && isSparse(d) ? "Questions" : "Review");

export function Workspace({ sample }: { sample: string | null }) {
  const router = useRouter();
  const example = SAMPLES.find((s) => s.id === sample);
  // An example opened by link is never saved, so it cannot replace the user's own draft.
  const [words, setWords] = useState(() => read<string[]>(WORDS, []));
  const [draft, setDraft] = useState<Draft | null>(() => (example ? watchAll(createDraft(example.text, example.extraction), words) : read<Draft | null>(DRAFT, null)));
  const [terms, setTerms] = useState(() => read(TERMS, ""));
  const [packages, setPackages] = useState(() => read(PACKAGES, STARTER));
  const [setup, setSetup] = useState(false);
  const [hide, setHide] = useState(true);
  const [editing, setEditing] = useState(false);
  const [style, setStyle] = useState<Style>("whatsapp");
  const [filter, setFilter] = useState<Filter>("all");
  const [tab, showTab] = useState<Tab>(() => firstTab(draft));
  const [active, setActive] = useState<string[]>([]);
  const [toast, setToast] = useState<{ message: string; undo?: Draft } | null>(null);
  const tabs = useRef<HTMLDivElement>(null);

  useEffect(() => { if (!example) write(DRAFT, draft); }, [draft, example]);
  useEffect(() => write(TERMS, terms), [terms]);
  useEffect(() => write(PACKAGES, packages), [packages]);
  useEffect(() => write(WORDS, words), [words]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 8000 : 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // A row that disappears under the pointer never reports that it was left.
  const setTab = (t: Tab) => { showTab(t); setActive([]); };
  const update: Update = (next, message) => {
    setDraft(next);
    setActive([]);
    setToast(message ? { message, undo: draft ?? undefined } : null);
  };
  const notify: Notify = (message) => setToast({ message });

  const open = (d: Draft) => { const next = watchAll(d, words); setDraft(next); setTab(firstTab(next)); setFilter("all"); setToast(null); scrollTo(0, 0); };
  // Same settings, new reading. Labels start again because the evidence changed.
  const reviewAgain = (d: Draft) => {
    let next = setLenient({ ...watchAll(d, words), assuming: draft!.assuming, offer: draft!.offer }, !!draft!.lenient);
    if (draft!.typed) next = setType(next, draft!.type);
    update(next, "Reviewed again. Your earlier changes were cleared.");
    setEditing(false);
    setTab(firstTab(next));
    setFilter("all");
  };
  const lenient = (on: boolean) => {
    const figures = draft!.points.filter((p) => p.approx && !p.changed && p.source !== "you").map((p) => `“${p.approx}”`).join(", ");
    update(setLenient(draft!, on), !figures ? "There are no approximate figures here to change" : on ? `${figures} accepted as approximate` : `${figures} kept open`);
  };
  // An old Undo would bring back a draft from before the changes made in there.
  const openSetup = () => { setToast(null); setSetup(true); };
  const shown = (s: string) => (hide ? mask(s) : s);
  const offers = packages.filter((p) => p.name.trim() || p.summary.trim());
  const send = async () => {
    const list = outgoing(draft!);
    const offered = draft!.offer ? offers : [];
    if (!(await copy(questionsText(list, style, offered), COPIED, notify))) return;
    // Remember the numbering the client will see, so later edits cannot shift their answers.
    update({ ...draft!, sent: list, offered });
    notify(COPIED);
  };
  const startOver = () => {
    if (example) return router.push("/workspace");
    setToast({ message: "Draft deleted from this browser", undo: draft! });
    setDraft(null);
    setEditing(false);
  };

  const pick = (id: string) => {
    setTab("Review");
    setFilter("all");
    requestAnimationFrame(() => document.getElementById(`point-${id}`)?.scrollIntoView({ block: "center" }));
  };

  const onTabKey = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = (TABS.indexOf(tab) + step + TABS.length) % TABS.length;
    setTab(TABS[next]);
    (tabs.current!.children[next] as HTMLElement).focus();
  };

  const mine = draft ? myWords(draft.text).length : 0;

  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-line px-5 py-3 md:px-8">
        <WipeLink href="/" aria-label="BriefReady home" className="mr-auto"><Logo /></WipeLink>
        {draft && (
          <select aria-label="Try a sample" value={example?.id ?? ""} onChange={(e) => router.push(`/workspace?sample=${e.target.value}`)} className="act order-1 min-h-11 bg-transparent max-sm:min-w-36 max-sm:flex-1 max-sm:basis-0 sm:order-none [&>option]:bg-linen">
            <option value="" disabled>Try a sample</option>
            {SAMPLES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
        <button type="button" onClick={openSetup} className="act order-1 min-h-11 sm:order-none">My terms and packages</button>
        {draft && <button type="button" onClick={startOver} className="btn btn-beige max-sm:px-3">{example ? "Use my own request" : "Delete draft"}</button>}
      </header>

      {!draft ? <Composer onOpen={open} /> : (
        <main className="grid flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
          <section aria-label="The client's message" className="lit lit-text !overflow-visible border-b border-line lg:border-b-0 lg:border-r">
            <div className="p-5 md:p-8 lg:sticky lg:top-0 lg:max-h-svh lg:overflow-y-auto lg:p-10">
              <div className="flex items-baseline justify-between gap-4">
                <h1 className="text-base font-medium tracking-normal text-forest/85">What the client wrote</h1>
                {!editing && <button type="button" className="act !text-forest" onClick={() => setEditing(true)}>Edit message</button>}
              </div>
              {editing ? <Editor text={draft.text} onReview={reviewAgain} onCancel={() => setEditing(false)} /> : (
                <>
                  <div className={`mt-3 max-h-[38svh] overflow-y-auto text-[1.35rem] leading-[1.6] lg:max-h-none lg:overflow-visible ${draft.text.length > 300 ? "lg:text-[1.45rem]" : "lg:text-[1.7rem]"}`}>
                    <RequestText text={shown(draft.text)} points={draft.points} active={active} onActive={setActive} onPick={pick} />
                  </div>
                  <p className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-forest/85">
                    <span className="mark !cursor-default" data-status="confirmed">Confirmed</span>
                    <span className="mark !cursor-default" data-status="unclear">Unclear</span>
                  </p>
                  {mine > 0 && <p className="mt-5 text-sm text-forest/85">This is a chat. {mine} of your own {mine === 1 ? "messages is" : "messages are"} set apart with a dashed line and never used as evidence.</p>}
                  {mask(draft.text) !== draft.text && <Check checked={hide} onChange={setHide} label="Hide phone numbers, emails and links" className="mt-5 text-sm" />}
                </>
              )}
            </div>
          </section>

          <section aria-label="Your draft" className="min-w-0 pb-24">
            <Readiness draft={draft} onType={(t) => update(setType(draft, t), `Checklist changed to ${TYPES[t]}`)} />
            <div ref={tabs} role="tablist" aria-label="Draft" onKeyDown={onTabKey} className="sticky top-0 z-20 flex border-y border-line bg-beige px-2 md:px-3">
              {TABS.map((t) => (
                <button
                  key={t} type="button" role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls="panel" tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}
                  className={`min-h-12 border-b-2 px-3 font-medium -outline-offset-2 transition-colors md:px-5 ${tab === t ? "border-fern text-forest" : "border-transparent text-olive hover:text-forest"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`} className="px-5 py-7 md:px-8">
              {isSparse(draft) && (
                <div className="mb-7 flex max-w-3xl flex-wrap items-center justify-between gap-x-8 gap-y-3 border-l-2 border-ochre-line bg-ochre-bg px-4 py-3">
                  <p>This request is too short to scope. Send these questions first.</p>
                  {draft.questions.some((q) => q.on) && tab !== "Questions" && <button type="button" className="btn btn-beige" onClick={send}>Copy the questions</button>}
                </div>
              )}
              {tab === "Review" && (
                <>
                  {NOTES[draft.engine] && <p className="mb-7 max-w-2xl text-olive">{NOTES[draft.engine]}</p>}
                  {draft.dropped > 0 && <p className="mb-7 text-olive">{draft.dropped} {draft.dropped === 1 ? "point was" : "points were"} left out because the quote is not in the message.</p>}
                  <ReviewTab draft={draft} update={update} active={active} onActive={setActive} filter={filter} setFilter={setFilter} onLenient={lenient} shown={shown} />
                </>
              )}
              {tab === "Brief" && <BriefTab draft={draft} update={update} notify={notify} terms={terms} setTerms={setTerms} shown={shown} />}
              {tab === "Questions" && <QuestionsTab draft={draft} update={update} packages={offers} style={style} setStyle={setStyle} send={send} onSetup={openSetup} />}
              {tab === "Reply" && <ReplyTab draft={draft} update={update} packages={offers} onQuestions={() => setTab("Questions")} />}
            </div>
          </section>
        </main>
      )}

      {setup && (
        <Setup
          terms={terms} setTerms={setTerms} packages={packages} setPackages={setPackages} words={words}
          addWord={(w) => { setWords([...words, w]); if (draft) setDraft(watchWord(draft, w)); }}
          removeWord={(w) => { setWords(words.filter((x) => x !== w)); if (draft) setDraft(unwatchWord(draft, w)); }}
          found={words.filter((w) => draft?.points.some((p) => p.id === `word-${w}`))}
          onClose={() => setSetup(false)}
        />
      )}

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-5">
        {toast && (
          <div className="pointer-events-auto flex items-center gap-5 rounded-[0.65rem] bg-forest px-5 py-3 text-beige">
            <span>{toast.message}</span>
            {toast.undo && <button type="button" className="font-semibold underline underline-offset-4" onClick={() => { setDraft(toast.undo!); setToast(null); }}>Undo</button>}
          </div>
        )}
      </div>
    </div>
  );
}

function Editor({ text, onReview, onCancel }: { text: string; onReview: (d: Draft) => void; onCancel: () => void }) {
  const [value, setValue] = useState(text);
  const [busy, setBusy] = useState(false);
  const over = value.length > MAX_INPUT;
  return (
    <form className="mt-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); onReview(await analyse(value.trim())); }}>
      <textarea autoFocus rows={11} value={value} disabled={busy} onChange={(e) => setValue(e.target.value)} aria-label="The client's message" aria-invalid={over} className="field said resize-y !bg-linen/80 text-xl leading-normal" />
      <p className="mt-1 flex flex-wrap justify-between gap-x-6 text-sm text-forest/85">
        <span>In a chat, start each turn with Client: or Me:</span>
        <span className={`tabular-nums ${over ? "text-brick" : ""}`}>{value.length.toLocaleString("en-IN")} of {MAX_INPUT.toLocaleString("en-IN")}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button className="btn btn-sage" disabled={busy || over || !value.trim() || value.trim() === text}>{busy ? "Reading the message" : "Review again"}</button>
        <button type="button" className="btn btn-beige" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Readiness({ draft, onType }: { draft: Draft; onType: (t: ProjectType) => void }) {
  const { settled, total, percent } = readiness(draft);
  const from = (source: string) => draft.points.filter((p) => p.status === "confirmed" && p.source === source).length;
  const reply = from("reply");
  const open = draft.points.filter((p) => p.status === "unclear").length + missingPoints(draft).length;
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 px-5 py-6 md:px-8">
      <div className="min-w-56 flex-1">
        <p className="text-2xl font-semibold tracking-tight"><span className="text-sea">{settled} of {total}</span> decisions settled</p>
        <div aria-hidden className="mt-3 flex max-w-md gap-1">
          {Array.from({ length: total }, (_, i) => <span key={i} className={`h-2 flex-1 transition-colors duration-500 ${i < settled ? "bg-fern" : "bg-haze"}`} style={{ transitionDelay: `${i * 40}ms` }} />)}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-5 text-sm text-olive">
          <span>{percent}% ready to quote</span>
          <span>{from("request")} confirmed from the request</span>
          {reply > 0 && <span>{reply} from the reply</span>}
          <span>{open} still open</span>
        </p>
      </div>
      <label className="text-sm text-olive">
        Type of project
        <select value={draft.type} onChange={(e) => onType(e.target.value as ProjectType)} className="field mt-1 block min-h-11 text-base [&>option]:bg-linen">
          {Object.entries(TYPES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
    </div>
  );
}

function Composer({ onOpen }: { onOpen: (d: Draft) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const over = text.length > MAX_INPUT;

  const run = async (value: string) => {
    if (!value.trim()) return setError("Paste the client's message first, or open one of the examples.");
    setBusy(true);
    onOpen(await analyse(value.trim()));
  };

  return (
    <main className="lit flex flex-1 items-center">
      <form className="mx-auto w-full max-w-3xl px-5 py-12" onSubmit={(e) => { e.preventDefault(); run(text); }}>
        <h1 className="title text-[2.6rem] md:text-6xl"><label htmlFor="request">Paste what the client sent</label></h1>
        <p className="mt-4 text-lg text-forest/85">Copy it as it is, typos included. Their exact words are the evidence.</p>
        <textarea
          id="request" value={text} rows={7} autoFocus disabled={busy} aria-invalid={over || !!error} aria-describedby="request-help"
          onChange={(e) => { setText(e.target.value); setError(""); }}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !over) { e.preventDefault(); run(text); } }}
          placeholder="Hi, I need a website for my shop…"
          className="field said mt-8 resize-y !bg-linen/80 !p-5 text-2xl leading-normal backdrop-blur-sm"
        />
        <div id="request-help" className="mt-2 flex justify-between gap-6 text-sm">
          <span>
            <span role="alert" className="text-brick">{over ? `Shorten it by ${(text.length - MAX_INPUT).toLocaleString("en-IN")} characters to continue.` : error}</span>
            {!over && !error && <span className="text-forest/85">In a chat, start each turn with Client: or Me: so your own lines are left out.</span>}
          </span>
          <span className="shrink-0 tabular-nums text-forest/85">{text.length.toLocaleString("en-IN")} of {MAX_INPUT.toLocaleString("en-IN")}</span>
        </div>
        <button className="btn btn-sage mt-4 max-sm:w-full" disabled={busy || over}>{busy ? "Reading the message" : "Review this request"}</button>
        <div className="mt-11 border-t border-line pt-6">
          <p className="text-forest/85">Or try one of ours</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {SAMPLES.map((s) => <button key={s.id} type="button" disabled={busy} onClick={() => run(s.text)} className="btn btn-beige">{s.name}</button>)}
          </div>
        </div>
        <p className="mt-8 text-sm text-forest/85">Your draft is saved only in this browser. You can delete it at any time.</p>
      </form>
    </main>
  );
}

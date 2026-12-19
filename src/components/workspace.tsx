"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { analyse, finish, ON_SERVER, secondRead } from "@/lib/analyse";
import { freeWork } from "@/lib/report";
import { learn, NO_LESSONS, type Lessons } from "@/lib/brain";
import { MAX_INPUT, TYPES } from "@/lib/checklists";
import { sheetKey, sheetOf, toMatches } from "@/lib/answers";
import { checkLessons, isAnswersCode, isBriefCode, packDraft, packSheet, unpackAnswers, unpackDraft } from "@/lib/code";
import { reform, startForm } from "@/lib/form";
import { FILE_ACCEPT, readBrief } from "@/lib/read-file";
import { lessonsFrom } from "@/lib/learn";
import { myWords } from "@/lib/lexicon";
import { loadWeights } from "@/lib/own";
import { applyReply, createDraft, factsKey, freshReport, guideOf, isSparse, mask, missingPoints, outgoing, questionsText, readiness, setLenient, setType, unwatchWord, watchAll, watchWord, type Style } from "@/lib/review";
import { SAMPLES } from "@/lib/samples";
import { compare, secondNews } from "@/lib/second";
import type { Draft, Package, ProjectType } from "@/lib/types";
import { Check } from "./controls";
import { copy } from "./copy";
import { Logo } from "./marks";
import { WipeLink } from "./page-wipe";
import { RequestText } from "./request-text";
import { SendWith } from "./send-with";
import { Setup } from "./setup";
import { Result, Steps, Writing } from "./steps";
import { BriefTab } from "./tab-brief";
import { PlanTab } from "./tab-plan";
import { QuestionsTab } from "./tab-questions";
import { ReplyTab } from "./tab-reply";
import { ReviewTab, type Filter } from "./tab-review";
import { Disagree, NotRequest, TypeChoice } from "./second";

const DRAFT = "briefready-draft";
const TERMS = "briefready-terms";
const PACKAGES = "briefready-packages";
const WORDS = "briefready-words";
const LESSONS = "briefready-lessons";

const STARTER: Package[] = [
  { name: "Starter", summary: "3 pages and a contact form", price: "₹12,000" },
  { name: "Standard", summary: "5 pages, forms and basic SEO", price: "₹25,000" },
  { name: "Pro", summary: "Custom design, editing dashboard and full SEO setup", price: "₹45,000" },
];
const DAMAGED = "This brief code is damaged or incomplete. Copy it again from the start to the end.";
const COPIED = "Questions copied. When your client replies, paste their answers under All details and the brief fills itself in.";

const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; } catch { return fallback; }
};
const write = (key: string, value: unknown) => {
  // Private windows can refuse storage. The draft still works, it is just not kept.
  try { if (value) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); } catch {}
};

const LAST = 99;
/** A new message starts at the first page. A brief that already exists opens on its result. */
const withForm = (d: Draft, step = 0): Draft => ({ ...d, form: { ...startForm(d), step } });
const saved = () => { const d = read<Draft | null>(DRAFT, null); return d && !d.form ? withForm(d, LAST) : d; };

const TABS = ["Brief", "Questions", "Plan", "Review", "Reply"] as const;
type Tab = (typeof TABS)[number];

/** Every change goes through here. Passing a message also offers Undo. */
export type Update = (next: Draft, message?: string) => void;
export type Notify = (message: string) => void;
/** The AI that writes the report. Off when the site has no large model. */
export interface Writer { on: boolean; busy: boolean; found: string[]; failed: string; /** False when asking again would fail the same way, so no Try again is offered */ retry: boolean; written: boolean; /** What a free model did for this report */ free: string; run: () => void }

const NOTES: Record<Draft["engine"], string> = {
  own: "BriefReady's own model sorted this message in your browser. It can file things in the wrong place: correct it with Move to, and it learns for the next message.",
  model: "An AI helped sort this message, and every quoted line was checked back against what your client actually wrote. Read it through before you send a price.",
  sample: "This is a worked example, prepared in advance. The team labelled the points by hand and wrote this plan with Claude's help while building BriefReady.",
  rules: "Only word rules were used here: vague words and missing decisions are flagged, and nothing is marked Confirmed for you. Read each quote and confirm what is right.",
};

export function Workspace({ sample }: { sample: string | null }) {
  const router = useRouter();
  const example = SAMPLES.find((s) => s.id === sample);
  // An example opened by link is never saved, so it cannot replace the user's own draft.
  const [words, setWords] = useState(() => read<string[]>(WORDS, []));
  const [draft, setDraft] = useState<Draft | null>(() => (example ? withForm(watchAll(createDraft(example.text, example.extraction), words)) : saved()));
  // Coming back to the workspace opens the saved draft, not an empty box. Said plainly, nobody wonders where the box went.
  const [resumed, setResumed] = useState(() => !example && draft !== null);
  const [terms, setTerms] = useState(() => read(TERMS, ""));
  const [packages, setPackages] = useState(() => read(PACKAGES, STARTER));
  const [setup, setSetup] = useState(false);
  /** The full tabs, for whoever wants every quote and setting */
  const [details, setDetails] = useState(false);
  const [hide, setHide] = useState(true);
  const [editing, setEditing] = useState(false);
  const [style, setStyle] = useState<Style>("whatsapp");
  const [filter, setFilter] = useState<Filter>("all");
  const [tab, showTab] = useState<Tab>(TABS[0]);
  const [active, setActive] = useState<string[]>([]);
  const [lessons, setLessons] = useState<Lessons>(() => checkLessons(read(LESSONS, null)) ?? NO_LESSONS);
  const [toast, setToast] = useState<{ message: string; undo?: Draft; lessons?: Lessons } | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const writing = useRef<AbortController>(null);
  const [job, setJob] = useState<{ key: string; found: string[]; failed: string; retry: boolean } | null>(null);
  const stopReport = () => { writing.current?.abort(); setJob(null); };
  useEffect(() => () => writing.current?.abort(), []);
  // The AI's second reading (I2). The brief is already on the page and never waits for it.
  const reading = useRef<AbortController>(null);
  const latest = useRef(draft);
  useEffect(() => { latest.current = draft; }, [draft]);
  useEffect(() => () => reading.current?.abort(), []);
  const readAgain = async (d: Draft) => {
    reading.current?.abort();
    if (!ON_SERVER || d.engine !== "own") return;
    const now = (reading.current = new AbortController());
    const ai = await secondRead(d.text, now.signal);
    const cur = latest.current;
    // A different message, or one the AI already read, is left as it is.
    if (!ai || now.signal.aborted || !cur || cur.text !== d.text || cur.second) return;
    const next = reform(compare(cur, ai));
    setDraft(next);
    notify(secondNews(next.second!));
  };

  useEffect(() => { if (!example) write(DRAFT, draft); }, [draft, example]);
  useEffect(() => write(TERMS, terms), [terms]);
  useEffect(() => write(PACKAGES, packages), [packages]);
  useEffect(() => write(WORDS, words), [words]);
  useEffect(() => write(LESSONS, lessons.count ? lessons : null), [lessons]);
  // Fetched early, so the first reading is instant. If it fails, reading a message tries again.
  useEffect(() => { loadWeights().catch(() => {}); }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 8000 : 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // A row that disappears under the pointer never reports that it was left.
  const setTab = (t: Tab) => {
    // Start the next tab at its top, not where the last one was scrolled to.
    const past = (document.getElementById("panel")?.getBoundingClientRect().top ?? 0) - (tabs.current?.offsetHeight ?? 0);
    if (past < 0) scrollBy({ top: past, behavior: "instant" });
    showTab(t);
    setActive([]);
  };
  const put: Update = (next, message) => {
    setDraft(next);
    setActive([]);
    setToast(message ? { message, undo: draft ?? undefined, lessons } : null);
  };
  /** A change made by hand also teaches the reader. */
  const update: Update = (next, message) => {
    const taught = draft && !example ? lessonsFrom(draft, next) : [];
    put(next, message && taught.length ? `${message}. Learned for next time.` : message);
    if (taught.length) loadWeights().then((weights) => setLessons((was) => taught.reduce((l, t) => learn(t, { weights, lessons: l }), was)), () => {});
  };
  const notify: Notify = (message) => setToast({ message });

  /** A brief from a code keeps its questions and labels. A new reading starts fresh. */
  const open = (d: Draft, packed = false) => {
    stopReport(); setResumed(false); setDraft(packed ? withForm(d, LAST) : withForm(watchAll(d, words))); setDetails(false); setTab(TABS[0]); setFilter("all"); setToast(null); scrollTo(0, 0);
    if (packed) reading.current?.abort(); else void readAgain(d);
  };
  // Same settings, new reading. Labels start again because the evidence changed.
  const reviewAgain = (d: Draft) => {
    let next = setLenient({ ...watchAll(d, words), assuming: draft!.assuming, offer: draft!.offer, quote: draft!.quote }, !!draft!.lenient);
    if (draft!.typed) next = setType(next, draft!.type);
    stopReport();
    put(withForm(next), "Reviewed again. Your earlier changes were cleared.");
    void readAgain(next);
    setEditing(false);
    setTab(TABS[0]);
    setFilter("all");
  };
  const changeType = (t: ProjectType) => update(reform(setType(draft!, t)), `Checklist changed to ${TYPES[t]}`);
  // The report belongs to the facts it was asked for. After a change it is thrown away.
  const report = async (d: Draft) => {
    stopReport();
    if (!ON_SERVER || freshReport(d)?.letter || freshReport(d)?.proof) return;
    const now = (writing.current = new AbortController()), key = factsKey(d);
    setJob({ key, found: [], failed: "", retry: true });
    const tell = (change: (was: { key: string; found: string[]; failed: string; retry: boolean }) => Partial<{ found: string[]; failed: string; retry: boolean }>) => { if (!now.signal.aborted) setJob((was) => was && { ...was, ...change(was) }); };
    try {
      const done = await finish(d, style, terms, offers, { signal: now.signal, onFound: (part) => tell((was) => ({ found: [...was.found, part] })) });
      if (now.signal.aborted) return;
      setDraft((cur) => (cur && factsKey(cur) === key ? { ...cur, report: done } : cur));
      setJob(null);
    } catch (e) {
      tell(() => ({ failed: (e as Error).message, retry: (e as { retry?: boolean }).retry !== false }));
    }
  };
  /** Pages are saved as they are filled in. What was ticked on the first one teaches the reader once, at the end. */
  const turn = (step: number, end: boolean) => {
    const form = draft!.form!;
    if (end && !form.done && !example) {
      const unticked = { ...draft!, points: draft!.points.map((p) => (form.plain.includes(p.id) && p.changed ? { ...p, status: "unclear" as const, changed: undefined } : p)) };
      const taught = lessonsFrom(unticked, draft!);
      if (taught.length) loadWeights().then((weights) => setLessons((was) => taught.reduce((l, t) => learn(t, { weights, lessons: l }), was)), () => {});
    }
    setToast(null);
    const next = { ...draft!, form: { ...form, step, done: form.done || end } };
    setDraft(next);
    if (end) report(next); else stopReport();
    scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() => document.getElementById("step-title")?.focus({ preventScroll: true }));
  };
  const show = (all: boolean) => { setDetails(all); setActive([]); scrollTo({ top: 0, behavior: "instant" }); };
  const lenient = (on: boolean) => {
    const figures = draft!.points.filter((p) => p.approx && !p.changed && p.source !== "you").map((p) => `“${p.approx}”`).join(", ");
    update(setLenient(draft!, on), !figures ? "There are no approximate figures here to change" : on ? `${figures} accepted as approximate` : `${figures} kept open`);
  };
  // An old Undo would bring back a draft from before the changes made in there.
  const openSetup = () => { setToast(null); setSetup(true); };
  const shown = (s: string) => (hide ? mask(s) : s);
  const offers = packages.filter((p) => p.name.trim() || p.summary.trim());
  const asking = () => {
    const list = outgoing(draft!);
    const offered = draft!.offer ? offers : [];
    // Remember the numbering the client will see, so later edits cannot shift their answers.
    return { text: questionsText(list, style, offered), onSent: () => update({ ...draft!, sent: list, offered }) };
  };
  const send = async () => {
    const { text, onSent } = asking();
    if (!(await copy(text, COPIED, notify))) return;
    onSent();
    notify(COPIED);
  };
  /** One link in place of the list: the client ticks their answers on their own page and sends a link back. */
  const answerLink = async () => {
    const list = outgoing(draft!);
    const link = `${location.origin}/answer#${await packSheet(sheetOf(list))}`;
    if (!(await copy(link, "", () => {}))) return notify("The link could not be copied. Try again.");
    // Packages are not on the client's page, so none was offered with this list.
    update({ ...draft!, sent: list, offered: [] });
    notify("Answer link copied. Send it to the client: they tick their answers and send you a link back.");
  };
  const sendWith = draft?.questions.some((q) => q.on) && <SendWith {...asking()} subject="Questions about your project" notify={notify} className="mt-4" />;
  const share = async () => {
    const link = `${location.origin}/workspace#${await packDraft(draft!, hide)}`;
    await copy(link, "Link copied. It holds the whole brief, so anyone who has it can read it.", notify);
  };
  const startOver = () => {
    stopReport();
    reading.current?.abort();
    if (example) return router.push("/workspace");
    setToast({ message: "Draft deleted from this browser", undo: draft! });
    setResumed(false);
    setDraft(null);
    setEditing(false);
  };

  // The brief is in the part after #, which browsers never send to a server.
  const openLink = useEffectEvent(async () => {
    if (isAnswersCode(location.hash.slice(1))) return openAnswers();
    if (!isBriefCode(location.hash.slice(1))) return;
    const d = await unpackDraft(location.hash);
    history.replaceState(history.state, "", location.pathname + location.search);
    if (!d) return notify(DAMAGED);
    const undo = draft ?? undefined;
    open(d, true);
    setEditing(false);
    setToast({ message: undo ? "Brief opened from the link. Your own draft was replaced." : "Brief opened from the link", undo });
  });
  /** The link back from the client's answer page fills this brief, with Undo. */
  const openAnswers = async () => {
    const got = await unpackAnswers(location.hash);
    history.replaceState(history.state, "", location.pathname + location.search);
    if (!got) return notify("This answer link is damaged or incomplete. Ask the client to send it again.");
    if (!draft) return notify("These are a client’s answers. Open the brief you asked them about, then open their link again.");
    const sent = draft.sent ?? [];
    if (!sent.length || sheetKey(sent) !== got.key) return notify("These answers are for a different list of questions, so nothing was changed.");
    const matches = toMatches(sent, got, draft.lenient);
    if (!matches.length) return notify("The client answered “Not sure” to every question, so nothing was changed.");
    const firm = matches.filter((m) => m.firm).length;
    setDetails(true);
    setTab("Questions");
    update(applyReply(draft, matches), `The client’s answers are in: ${firm} confirmed${matches.length > firm ? `, ${matches.length - firm} still Unclear` : ""}`);
  };
  useEffect(() => {
    const follow = () => void openLink();
    follow();
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);

  const pick = (id: string) => {
    setTab("Review");
    setFilter("all");
    requestAnimationFrame(() => document.getElementById(`point-${id}`)?.scrollIntoView({ block: "center" }));
  };

  const onTabKey = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = (tabList.indexOf(tab) + step + tabList.length) % tabList.length;
    setTab(tabList[next]);
    (tabs.current!.children[next] as HTMLElement).focus();
  };

  const again = useReader(reviewAgain, lessons);
  const mine = draft ? myWords(draft.text).length : 0;
  const guide = draft ? guideOf(draft) : undefined;
  const tabList = TABS.filter((t) => t !== "Plan" || guide);
  const current = draft && job?.key === factsKey(draft) ? job : null;
  const writer: Writer = { on: ON_SERVER, busy: !!current && !current.failed, found: current?.found ?? [], failed: current?.failed ?? "", retry: current?.retry ?? true, written: !!draft && !!freshReport(draft), free: draft ? freeWork(draft) : "", run: () => report(draft!) };

  return (
    <div className="flex min-h-svh flex-col print:block print:min-h-0">
      <header data-screen className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-line px-5 py-3 md:px-8">
        <WipeLink href="/" aria-label="BriefReady home" className="mr-auto"><Logo /></WipeLink>
        {draft && (
          <select aria-label="Try a sample" value={example?.id ?? ""} onChange={(e) => router.push(`/workspace?sample=${e.target.value}`)} className="act order-1 min-h-11 bg-transparent max-sm:min-w-36 max-sm:flex-1 max-sm:basis-0 sm:order-none [&>option]:bg-linen">
            <option value="" disabled>Try a sample</option>
            {SAMPLES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
        {draft && details && <button type="button" onClick={() => show(false)} className="act order-1 min-h-11 sm:order-none">Back to the simple view</button>}
        <button type="button" onClick={openSetup} className="act order-1 min-h-11 sm:order-none">My terms and packages</button>
        {draft && <button type="button" onClick={startOver} className="btn btn-beige max-sm:px-3">{example ? "Use my own request" : "Delete draft"}</button>}
      </header>
      {draft && resumed && (
        <div role="status" data-screen className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-ochre-line bg-ochre-bg px-5 py-3 md:px-8">
          <button type="button" onClick={startOver} className="btn btn-sage">Start a new request</button>
          <p>This is the request you saved in this browser earlier. Starting a new one replaces it, and you can undo that.</p>
        </div>
      )}

      {!draft ? <Composer onOpen={open} lessons={lessons} /> : draft.notRequest?.length && !draft.asRequest ? (
        <NotRequest draft={draft} shown={shown} onNew={startOver} onAnyway={() => { put({ ...draft, asRequest: true }, "Read as a request"); scrollTo({ top: 0, behavior: "instant" }); }} />
      ) : !details ? (
        <Steps draft={draft} save={setDraft} turn={turn} onType={changeType} kept={!example} shown={shown}>
          <Result draft={draft} update={update} notify={notify} terms={terms} packages={offers} style={style} setStyle={setStyle} onSetup={openSetup} send={send} answerLink={answerLink} sendWith={sendWith} share={share} onDetails={() => show(true)} onChange={() => turn(0, false)} shown={shown} writer={writer} />
        </Steps>
      ) : (
        <main className="grid flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
          <section data-screen aria-label="The client's message" className="lit lit-text !overflow-visible border-b border-line lg:border-b-0 lg:border-r">
            <div className="p-5 md:p-8 lg:sticky lg:top-0 lg:max-h-svh lg:overflow-y-auto lg:p-10">
              <div className="flex items-baseline justify-between gap-4">
                <h1 className="text-base font-medium tracking-normal text-forest/85">What the client wrote</h1>
                {!editing && <button type="button" className="act !text-forest" onClick={() => setEditing(true)}>Edit message</button>}
              </div>
              {editing ? <Editor text={draft.text} lessons={lessons} onReview={reviewAgain} onCancel={() => setEditing(false)} /> : (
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

          <section aria-label="Your draft" className="min-w-0 pb-24 print:pb-0">
            <Readiness draft={draft} onType={changeType} />
            <TypeChoice draft={draft} onType={changeType} className="mx-5 mb-6 md:mx-8" />
            <div ref={tabs} role="tablist" aria-label="Draft" onKeyDown={onTabKey} data-screen className="sticky top-0 z-20 flex overflow-x-auto border-y border-line bg-beige px-2 md:px-3">
              {tabList.map((t) => (
                <button
                  key={t} type="button" role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls="panel" tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}
                  className={`min-h-12 border-b-2 px-3 font-medium -outline-offset-2 transition-colors md:px-5 ${tab === t ? "border-fern text-forest" : "border-transparent text-olive hover:text-forest"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`} className="px-5 py-7 md:px-8">
              {draft.why && (
                <div data-screen className="mb-5 flex max-w-3xl flex-wrap items-center justify-between gap-x-8 gap-y-3 border-l-2 border-ochre-line bg-ochre-bg px-4 py-3">
                  {again.busy ? <Progress {...again} /> : <><p>{draft.why}</p><button type="button" className="btn btn-beige" onClick={() => again.run(draft.text)}>Try again</button></>}
                </div>
              )}
              {isSparse(draft) && (
                <div data-screen className="mb-7 flex max-w-3xl flex-wrap items-center justify-between gap-x-8 gap-y-3 border-l-2 border-ochre-line bg-ochre-bg px-4 py-3">
                  <p>This request is too short to scope. Send these questions first.</p>
                  {draft.questions.some((q) => q.on) && tab !== "Questions" && <button type="button" className="btn btn-beige" onClick={send}>Copy the questions</button>}
                </div>
              )}
              {tab === "Review" && (
                <>
                  <p className="mb-7 max-w-2xl text-olive">{NOTES[draft.engine]}</p>
                  <Disagree draft={draft} shown={shown} onPick={pick} className="mb-7" />
                  {draft.dropped > 0 && <p className="mb-7 text-olive">{draft.dropped} {draft.dropped === 1 ? "point was" : "points were"} left out because the quote is not in the message.</p>}
                  <ReviewTab draft={draft} update={update} active={active} onActive={setActive} filter={filter} setFilter={setFilter} onLenient={lenient} shown={shown} />
                </>
              )}
              {tab === "Brief" && <BriefTab share={share} draft={draft} update={update} notify={notify} terms={terms} setTerms={setTerms} shown={shown} />}
              {/^(?:Plan|Reply)$/.test(tab) && ON_SERVER && <div className="mb-7 max-w-4xl"><Writing writer={writer} /></div>}
              {tab === "Plan" && guide && <PlanTab share={share} draft={draft} guide={guide} update={update} notify={notify} terms={terms} setTerms={setTerms} shown={shown} />}
              {tab === "Questions" && <QuestionsTab draft={draft} update={update} packages={offers} style={style} setStyle={setStyle} send={send} answerLink={answerLink} sendWith={sendWith} onSetup={openSetup} shown={shown} />}
              {tab === "Reply" && <ReplyTab draft={draft} update={update} notify={notify} packages={offers} terms={terms} style={style} setStyle={setStyle} onSetup={openSetup} shown={shown} />}
            </div>
          </section>
        </main>
      )}

      {setup && (
        <Setup
          terms={terms} setTerms={setTerms} packages={packages} words={words}
          setPackages={(next) => {
            // The reply remembers a package by its place in the list, so after a removal it could quote the wrong one.
            if (draft && /^\d$/.test(draft.quote ?? "") && next.length < packages.length) put({ ...draft, quote: undefined });
            setPackages(next);
          }}
          addWord={(w) => { setWords([...words, w]); if (draft) setDraft(watchWord(draft, w)); }}
          removeWord={(w) => { setWords(words.filter((x) => x !== w)); if (draft) setDraft(unwatchWord(draft, w)); }}
          found={words.filter((w) => draft?.points.some((p) => p.id === `word-${w}`))}
          lessons={lessons} setLessons={setLessons}
          onClose={() => setSetup(false)}
        />
      )}

      <div role="status" data-screen className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-5">
        {toast && (
          <div className="pointer-events-auto flex items-center gap-5 rounded-[0.65rem] bg-forest px-5 py-3 text-beige">
            <span>{toast.message}</span>
            {toast.undo && <button type="button" className="font-semibold underline underline-offset-4" onClick={() => { setDraft(toast.undo!); if (toast.lessons) setLessons(toast.lessons); setToast(null); }}>Undo</button>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Reads one message at a time and reports each detail as it is found. */
function useReader(onDone: (d: Draft, packed?: boolean) => void, lessons: Lessons) {
  const [found, setFound] = useState<string[] | null>(null);
  const [failed, setFailed] = useState("");
  const stop = useRef<AbortController>(null);
  useEffect(() => () => stop.current?.abort(), []);
  const run = async (text: string) => {
    const now = (stop.current = new AbortController());
    setFound([]);
    setFailed("");
    try {
      const packed = isBriefCode(text);
      const draft = packed ? await unpackDraft(text) : await analyse(text, { lessons, onFound: (label) => setFound((all) => [...(all ?? []), label]), signal: now.signal });
      if (now.signal.aborted) return;
      setFound(null);
      if (draft) onDone(draft, packed); else setFailed(DAMAGED);
    } catch {
      if (now.signal.aborted) return;
      setFound(null);
      setFailed("The reader could not be loaded. Check your connection and try again.");
    }
  };
  return { busy: !!found, found: found ?? [], failed, run, cancel: () => { stop.current?.abort(); setFound(null); } };
}

function Progress({ found, cancel }: Pick<ReturnType<typeof useReader>, "found" | "cancel">) {
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-x-8 gap-y-3">
      <div className="min-w-0 flex-1 basis-64">
        <p role="status" className="font-medium">{found.length ? `Reading. ${found.length} ${found.length === 1 ? "detail" : "details"} so far` : "Reading the message"}</p>
        <div aria-hidden className="reading mt-2" />
        <p aria-hidden className="mt-2 truncate text-sm text-forest/85">{found.length ? found.slice(-3).reverse().join(", ") : ""}</p>
      </div>
      <button type="button" className="btn btn-beige" onClick={cancel}>Cancel</button>
    </div>
  );
}

function Editor({ text, lessons, onReview, onCancel }: { text: string; lessons: Lessons; onReview: (d: Draft) => void; onCancel: () => void }) {
  const [value, setValue] = useState(text);
  const { busy, found, failed, run, cancel } = useReader(onReview, lessons);
  const over = value.length > MAX_INPUT;
  return (
    <form className="mt-3" onSubmit={(e) => { e.preventDefault(); run(value.trim()); }}>
      <textarea autoFocus rows={11} value={value} disabled={busy} onChange={(e) => setValue(e.target.value)} aria-label="The client's message" aria-invalid={over} className="field said resize-y !bg-linen/80 text-xl leading-normal" />
      <p className="mt-1 flex flex-wrap justify-between gap-x-6 text-sm text-forest/85">
        <span>In a chat, start each turn with Client: or Me:</span>
        <span className={`tabular-nums ${over ? "text-brick" : ""}`}>{value.length.toLocaleString("en-IN")} of {MAX_INPUT.toLocaleString("en-IN")}</span>
      </p>
      <p role="alert" className="mt-2 text-brick empty:hidden">{failed}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        {busy ? <Progress found={found} cancel={cancel} /> : (
          <>
            <button className="btn btn-sage" disabled={over || !value.trim() || value.trim() === text}>Review again</button>
            <button type="button" className="btn btn-beige" onClick={onCancel}>Cancel</button>
          </>
        )}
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
    <div data-screen className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 px-5 py-6 md:px-8">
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

function Composer({ onOpen, lessons }: { onOpen: (d: Draft, packed?: boolean) => void; lessons: Lessons }) {
  const [text, setText] = useState("");
  const [empty, setError] = useState("");
  const [reading, setReading] = useState(false);
  const reader = useReader(onOpen, lessons);
  const error = empty || reader.failed;
  const { busy } = reader;
  const over = text.length > MAX_INPUT && !isBriefCode(text);

  const run = (value: string) => {
    if (!value.trim()) return setError("Paste the client's message first, or open one of the examples.");
    reader.run(value.trim());
  };

  /** A brief that arrived as a file. It is read here in the browser and never sent anywhere. */
  const open = async (picked: File | undefined, input: HTMLInputElement) => {
    input.value = "";
    if (!picked) return;
    setError("");
    setReading(true);
    const got = await readBrief(picked);
    setReading(false);
    if ("error" in got) return setError(got.error);
    setText(got.text);
    document.getElementById("request")?.focus();
  };

  return (
    <main className="lit flex flex-1 items-center">
      <form className="mx-auto w-full max-w-3xl px-5 py-12" onSubmit={(e) => { e.preventDefault(); run(text); }}>
        <h1 className="title text-[2.6rem] md:text-6xl"><label htmlFor="request">Paste what the client sent</label></h1>
        <p className="mt-4 text-lg text-forest/85">A line, a chat or a long description, in English or Hinglish. Copy it as it is, typos included, because their exact words are the evidence.</p>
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
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {busy ? <Progress {...reader} /> : (
            <>
              <button className="btn btn-sage max-sm:w-full" disabled={over || reading}>Review this request</button>
              {/* The input comes first so the label can carry the focus ring the hidden input receives. */}
              <input id="brief-file" type="file" accept={FILE_ACCEPT} disabled={reading} className="peer sr-only" onChange={(e) => open(e.target.files?.[0], e.target)} />
              <label htmlFor="brief-file" className={`btn btn-beige max-sm:w-full peer-focus-visible:[outline:2px_solid_var(--color-sea)] peer-focus-visible:[outline-offset:3px] ${reading ? "pointer-events-none opacity-60" : ""}`}>{reading ? "Reading the file\u2026" : "Client sent a PDF? Open it"}</label>
            </>
          )}
        </div>
        <div className="mt-11 border-t border-line pt-6">
          <p className="text-forest/85">Or try one of ours</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {SAMPLES.map((s) => <button key={s.id} type="button" disabled={busy} onClick={() => run(s.text)} className="btn btn-beige">{s.name}</button>)}
          </div>
        </div>
        <p className="mt-8 text-sm text-forest/85">{ON_SERVER ? "Phone numbers, emails and links are hidden before the message goes to an AI model. BriefReady keeps no copy." + (process.env.GOOGLE_STEPS_IN ? " When our first AI is busy, Google’s Gemini steps in, and Google may use that text to improve its products. Leave out anything confidential." : "") : "BriefReady's own model reads the message here in your browser, so it is not sent anywhere."} Your draft is saved only in this browser, and you can delete it at any time. Got a brief link or code? Paste it above to open it.</p>
      </form>
    </main>
  );
}

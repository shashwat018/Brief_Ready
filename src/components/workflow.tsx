"use client";

import { useEffect, useRef } from "react";
import { answer, heading, startForm, stepsOf, ticksFor } from "@/lib/form";
import { replyText } from "@/lib/reply";
import { createDraft, missingPoints, readiness } from "@/lib/review";
import { SAMPLES } from "@/lib/samples";
import type { Draft, Status } from "@/lib/types";
import { STATUS, StatusIcon } from "./marks";

// Every count, question and answer on the tree is what the app itself gives for the bakery example.
const [sample] = SAMPLES;
const read = createDraft(sample.text, sample.extraction);
const draft = { ...read, form: startForm(read) };
const pages = stepsOf(draft, draft.form);
const NOTE = "The shop is closed on Mondays";
const TICKED: Record<string, number[]> = { features: [1], purpose: [0], contact: [1, 2], text: [0], domain: [2], style: [1], updates: [0], revisions: [0, 2] };
const ticked = pages.flatMap((s) => s.items).flatMap((q) => (TICKED[q.slot!] ? [{ q, options: ticksFor(q).options, picked: TICKED[q.slot!].map((i) => ticksFor(q).options[i]) }] : []));
const filled = ticked.reduce<Draft>((d, { q, picked }) => answer(d, d.form!, q, picked, ""), draft);
const answered = answer(filled, filled.form!, pages[0].note, [], NOTE);
const before = readiness(draft);
const after = readiness(answered);
// The first two steps of how the work will be done
const letter = replyText(answered, "plain", "", []).split("How I will make it\n")[1].split("\n\n");

const Label = ({ status, children }: { status: Status; children?: React.ReactNode }) => (
  <p className="flex items-center gap-2 font-medium"><StatusIcon status={status} />{children ?? STATUS[status].name}</p>
);
const found = (status: Status) => answered.points.filter((p) => p.status === status);
const open = [...found("unclear"), ...missingPoints(answered)];
const Box = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 16 16" aria-hidden className={`mt-1 size-4 shrink-0 ${on ? "text-leaf" : "text-olive"}`} fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M1 1h14v14H1z" />{on && <path d="M4 8.5 7 11.5 12 5" strokeWidth="2" />}</svg>
);

const STEPS: { name: string; body: string; settled: number; leaves: React.ReactNode[] }[] = [
  {
    name: "Paste the message", settled: 0,
    body: "From WhatsApp, email, Instagram or Upwork, exactly as it arrived. No account needed.",
    leaves: [<p key="text" className="said text-xl leading-snug">“{sample.text}”</p>],
  },
  {
    name: "Tick the boxes", settled: before.settled,
    body: "BriefReady has read the message and asks only about what is left. Tick what the client told you and skip what you don’t know.",
    leaves: ticked.slice(0, 2).map(({ q, options, picked }) => (
      <div key={q.id}>
        <p className="font-medium">{heading(q)}</p>
        <ul className="mt-2 space-y-1 text-olive">
          {options.map((o) => <li key={o} className="flex gap-2.5"><Box on={picked.includes(o)} /><span>{o}<span className="sr-only">{picked.includes(o) ? ", ticked" : ""}</span></span></li>)}
        </ul>
      </div>
    )),
  },
  {
    name: "Write and press Next", settled: after.settled,
    body: `${["One", "Two", "Three", "Four", "Five"][pages.length - 1]} short pages, each with a box for your own notes at the end. Everything is saved in your browser as you go.`,
    leaves: [<div key="note"><p className="font-medium">{pages[0].note.text}</p><p className="mt-1 text-olive">{NOTE}</p></div>],
  },
  {
    name: "See it all on one page", settled: after.settled,
    body: "What the client wrote, what you ticked and what is still open. Copy the open questions for the client, or save the brief as a PDF.",
    leaves: [
      <div key="confirmed"><Label status="confirmed">{found("confirmed").length} details in the brief</Label><p className="said mt-1 text-lg text-olive">“{found("confirmed").filter((p) => p.quotes.length)[1].quotes[0]}”</p></div>,
      <div key="open"><Label status="missing">{open.length} still open</Label><p className="mt-1 text-olive">{open.map((p) => p.label).join(", ")}</p></div>,
    ],
  },
  {
    name: "Send your reply", settled: after.settled,
    body: "A message in plain words: what you understood, how you will make it, your price and your terms. Edit it, then open it in WhatsApp or your email and press Send.",
    leaves: letter.slice(0, 2).map((p) => <p key={p}>{p}</p>),
  },
];

const Branch = () => (
  <svg viewBox="0 0 64 72" preserveAspectRatio="none" aria-hidden className="branch"><path d="M62 0C62 44 40 68 0 69V71.500C46 72 66 52 66 8Z" /></svg>
);

/** The steps as a tree that grows as the page is scrolled down and folds back on the way up. Without scripts or motion it is simply fully grown. */
export function Workflow() {
  const tree = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = tree.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const buds = [...el.querySelectorAll<HTMLElement>("[data-bud]")];
    let tops: number[] = [], height = 0, tip = -1, frame = 0;
    const grow = () => {
      const goal = Math.max(0, Math.min(innerHeight * 0.86 - el.getBoundingClientRect().top, height));
      // Follows the page a little behind, so that a mouse wheel does not make it jump
      tip = tip < 0 || Math.abs(goal - tip) < 0.5 ? goal : tip + (goal - tip) * 0.16;
      el.style.setProperty("--tip", `${tip}px`);
      buds.forEach((b, i) => {
        // Opens over about a third of the window, and the last ones are open when the trunk ends
        const open = (tip - tops[i]) / Math.min(innerHeight * 0.32, (height - tops[i]) * 0.9);
        b.style.setProperty("--open", Math.max(0, Math.min(open, 1)).toFixed(3));
      });
      frame = tip === goal ? 0 : requestAnimationFrame(grow);
    };
    const wake = () => { frame ||= requestAnimationFrame(grow); };
    const measure = () => {
      const box = el.getBoundingClientRect();
      height = box.height;
      tops = buds.map((b) => b.getBoundingClientRect().top - box.top);
      wake();
    };
    const size = new ResizeObserver(measure);
    size.observe(el);
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    return () => {
      size.disconnect(); cancelAnimationFrame(frame);
      removeEventListener("scroll", wake); removeEventListener("resize", wake);
      el.style.removeProperty("--tip");
      for (const b of buds) b.style.removeProperty("--open");
    };
  }, []);

  return (
    <>
      <div className="mx-auto max-w-2xl md:text-center">
        <h2 className="title text-[2.6rem] md:text-6xl">From a message to an agreed scope</h2>
        <p className="mt-5 text-lg text-olive">Five steps, followed here with the bakery’s message.</p>
      </div>
      <div ref={tree} className="tree mt-12">
        <div aria-hidden className="trunk" />
        <ol>
          {STEPS.map((s, i) => (
            <li key={s.name} className="limb" data-side={i % 2 ? "right" : "left"}>
              <div data-bud="" className="step">
                <Branch />
                <div className="leaf p-6 md:p-7">
                  <h3 className="flex gap-3 text-2xl"><span className="text-sea">{i + 1}</span>{s.name}</h3>
                  <p className="mt-3 text-olive">{s.body}</p>
                  <div aria-hidden className="mt-5 flex gap-1">{Array.from({ length: after.total }, (_, n) => <span key={n} className={`h-1.5 flex-1 ${n < s.settled ? "bg-fern" : "bg-forest/15"}`} />)}</div>
                  <p className="mt-2 text-sm text-olive">{s.settled} of {after.total} decisions settled</p>
                </div>
              </div>
              <ul className="twigs">
                {s.leaves.map((leaf, n) => <li key={n} data-bud=""><Branch /><div className="leaf px-5 py-4">{leaf}</div></li>)}
              </ul>
            </li>
          ))}
        </ol>
      </div>
      <p className="mx-auto flex max-w-md items-center gap-5 pt-8 md:justify-center">
        <span className="text-7xl font-semibold leading-none tracking-tighter text-sea md:text-[9rem]">{after.settled}</span>
        <span className="max-w-44 text-lg leading-snug">of {after.total} decisions settled, and the rest have a name</span>
      </p>
    </>
  );
}

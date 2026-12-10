"use client";

import { useEffect, useRef } from "react";
import { applyReply, createDraft, matchReply, missingPoints, outgoing, readiness } from "@/lib/review";
import { SAMPLES } from "@/lib/samples";
import type { Status } from "@/lib/types";
import { STATUS, StatusIcon } from "./marks";

// Every count, question and answer on the tree is what the app itself gives for the bakery example.
const [sample] = SAMPLES;
const draft = createDraft(sample.text, sample.extraction);
const sent = outgoing(draft);
const { matches } = matchReply(sent.flatMap((q, i) => (q.slot && sample.reply?.[q.slot] ? [`${i + 1}. ${sample.reply[q.slot]}`] : [])).join("\n"), sent);
const before = readiness(draft);
const after = readiness(applyReply(draft, matches));
const gaps = missingPoints(draft);
const firm = matches.find((m) => m.firm)!;
const open = matches.find((m) => !m.firm)!;

const Label = ({ status, children }: { status: Status; children?: React.ReactNode }) => (
  <p className="flex items-center gap-2 font-medium"><StatusIcon status={status} />{children ?? STATUS[status].name}</p>
);
const found = (status: Status) => draft.points.filter((p) => p.status === status);

const STEPS: { name: string; body: string; settled: number; leaves: React.ReactNode[] }[] = [
  {
    name: "Paste the message", settled: 0,
    body: "From WhatsApp, email, Instagram or Upwork, exactly as it arrived. No account needed.",
    leaves: [<p key="text" className="said text-xl leading-snug">“{sample.text}”</p>],
  },
  {
    name: "Review what was said", settled: before.settled,
    body: "Their message stays on screen. Every point is Confirmed, Unclear or Missing, and points back to the words it came from.",
    leaves: [
      <div key="confirmed"><Label status="confirmed">{found("confirmed").length} confirmed</Label><p className="said mt-1 text-lg text-olive">“{found("confirmed")[1].quotes[0]}”</p></div>,
      <div key="unclear"><Label status="unclear">{found("unclear").length} unclear</Label><p className="said mt-1 text-lg text-olive">“{found("unclear")[2].quotes[0]}”</p></div>,
      <div key="missing"><Label status="missing">{gaps.length} missing</Label><p className="mt-1 text-olive">{gaps.slice(0, 2).map((p) => p.label).join(", ")}</p></div>,
    ],
  },
  {
    name: "Edit the draft", settled: before.settled,
    body: "Relabel a point, fill a gap or drop a decision this job does not need. What you write is marked Added by you, so it does not move the count.",
    leaves: [<div key="added"><Label status="added" /><p className="mt-1 text-olive">2 rounds of changes included</p></div>],
  },
  {
    name: "Send the questions", settled: before.settled,
    body: "Seven at most, with what affects the price first. Copy them as a WhatsApp message or an email and send them yourself.",
    leaves: sent.slice(0, 3).map((q, i) => <p key={q.id} className="grid grid-cols-[1.5rem_1fr]"><span className="font-semibold text-sea">{i + 1}</span>{q.text}</p>),
  },
  {
    name: "Paste the reply", settled: after.settled,
    body: "Answers are matched by number. Firm ones become Confirmed, with the question and answer kept as evidence. A “not sure” stays open.",
    leaves: [firm, open].map((m) => (
      <div key={m.n}>
        <Label status={m.firm ? "confirmed" : "unclear"}>{m.firm ? "Now confirmed" : "Stays open"}</Label>
        <p className="mt-1 text-olive">{m.question.text}</p>
        <p className="said text-lg">“{m.answer}”{m.value !== m.answer && <span className="font-sans text-base not-italic"> {m.value}</span>}</p>
      </div>
    )),
  },
];

const Branch = () => (
  <svg viewBox="0 0 64 72" preserveAspectRatio="none" aria-hidden className="branch"><path d="M62 0C62 44 40 68 0 69V71.500C46 72 66 52 66 8Z" /></svg>
);

/** The steps as a tree that grows down the page with the reader. Without scripts or motion it is simply fully grown. */
export function Workflow() {
  const tree = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = tree.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const buds = [...el.querySelectorAll<HTMLElement>("[data-bud]")];
    let tip = 0;
    const grow = () => {
      const box = el.getBoundingClientRect();
      tip = Math.max(tip, Math.min(innerHeight * 0.78 - box.top, box.height));
      el.style.setProperty("--tip", `${tip}px`);
      for (const b of buds) if (b.getBoundingClientRect().top - box.top < tip) b.dataset.bud = "open";
    };
    grow();
    el.dataset.growing = "";
    addEventListener("scroll", grow, { passive: true });
    addEventListener("resize", grow);
    return () => { removeEventListener("scroll", grow); removeEventListener("resize", grow); delete el.dataset.growing; };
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

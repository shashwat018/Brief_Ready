"use client";

import { useEffect, useRef, useState } from "react";
import { clamp, END, mountLogo, Still, useReducedMotion } from "./logo-model";

// A site that uses a large model on its server cannot make the second promise.
const READS = process.env.NEXT_PUBLIC_READER === "server"
  ? ["Personal details are hidden first", "Emails, phone numbers and links are masked before any text goes to the AI. Names and the rest of the message do reach it." + (process.env.GOOGLE_STEPS_IN ? " Google may keep what its AI reads." : "")]
  : ["The message is read on your device", "BriefReady has its own small model inside the page. The text is not sent to anyone."];
const PROMISES = [
  ["It never writes to your client", "You send the text yourself, from your own WhatsApp or inbox."],
  ["Drafts stay in your browser", "There is no account and no database. One click deletes the draft."],
  READS,
  ["It does not price the job", "You get a clear scope. The quote is still yours to make."],
];

/** Glass cards stack up in front of the logo, and it springs forward as each one lands. */
export function Privacy() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stand = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const still = useReducedMotion() || failed;

  useEffect(() => {
    if (still || !root.current || !canvas.current || !stand.current) return;
    const el = root.current, view = canvas.current, image = stand.current;
    const cards = [...el.querySelectorAll<HTMLElement>(".promise")];
    // From -1 to 1 across the window, once there is a mouse to follow
    let mouse: { x: number; y: number } | null = null;
    const follow = (e: PointerEvent) => { if (e.pointerType === "mouse") mouse = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 }; };
    addEventListener("pointermove", follow, { passive: true });

    let pop = 0, speed = 0, leanX = 0, leanY = 0, last = 0;
    const unmount = mountLogo(el, view, ({ group, pieces, sweep, tall, wide, lost }, ms) => {
      const dt = Math.min(ms - last, 50) / 1000;
      last = ms;
      const landed = cards.filter((c) => c.getBoundingClientRect().top <= parseFloat(getComputedStyle(c).top) + 2).length / cards.length;
      // Scrolling does most of it. Moving the mouse down the window does the rest.
      const target = landed * 0.65 + (mouse ? (mouse.y + 1) / 2 : landed) * 0.35;
      speed += ((target - pop) * 95 - speed * 8) * dt;
      pop += speed * dt;
      leanX += ((mouse?.x ?? 0) - leanX) * Math.min(dt * 6, 1);
      leanY += ((mouse?.y ?? 0) - leanY) * Math.min(dt * 6, 1);

      const narrow = innerWidth < 768;
      // On a phone it sits between the header and the first card
      const header = 64, room = (parseFloat(getComputedStyle(cards[0]).top) - header) / innerHeight;
      group.position.set(narrow ? 0 : -0.11 * wide, (narrow ? 0.5 - header / innerHeight - room / 2 : -0.155) * tall, 0);
      group.scale.setScalar((narrow ? clamp((room * tall) / 2.3, 0.1, Math.min(wide / 4.4, 0.6)) : Math.min(1.03, wide * 0.125)) * (0.5 + 0.5 * pop));
      group.rotation.set(0.09 + leanY * 0.03, -0.95 + pop * 0.58 + leanX * 0.14 + Math.sin(ms / 2600) * 0.05, 0);
      sweep.uLead.value = END;
      sweep.uCut.value = -END + 2 * END * clamp(pop * 2.2);
      // The parts in front come out furthest
      for (const { mesh, home } of pieces) mesh.position.set(home.x * (1 + 0.04 * pop), home.y * (1 + 0.04 * pop), home.z * (1 + 1.5 * pop));
      image.style.visibility = lost ? "visible" : "hidden";
    }, () => setFailed(true));
    return () => { unmount(); removeEventListener("pointermove", follow); };
  }, [still]);

  return (
    <section id="privacy" ref={root} aria-labelledby="privacy-title" className="relative">
      <div aria-hidden className="promises-logo absolute inset-0 max-md:top-60"><div className="sticky top-0 h-svh overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[56svh] bg-[radial-gradient(closest-side,#c9dfef_0%,#e8f1f8_42%,transparent_78%)] md:h-full md:-translate-x-[11%] md:translate-y-[14%]" />
        <div ref={stand} className="absolute inset-0 md:-translate-x-[11%] md:translate-y-[14%]"><Still className="absolute inset-x-0 top-20 mx-auto h-[calc(100svh-35.5rem)] max-h-60 w-auto max-w-none md:inset-y-0 md:my-auto md:h-[58svh] md:max-h-none" /></div>
        {!still && <canvas ref={canvas} className="absolute inset-0 size-full" />}
      </div></div>
      <div className="promises relative mx-auto max-w-6xl px-5 md:px-10">
        <div className="promises-title"><h2 id="privacy-title" className="title text-[2.6rem] lg:text-[3.2rem]">You stay in charge, and the client’s message stays private</h2></div>
        <dl>
          {PROMISES.map(([title, body], i) => (
            <div key={title} className="promise" style={{ "--i": i } as React.CSSProperties}>
              <dt className="text-lg font-semibold tracking-tight md:text-xl">{title}</dt>
              <dd className="mt-1 text-sm md:mt-2 lg:text-base">{body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

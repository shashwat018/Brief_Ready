"use client";

import { useEffect, useRef, useState } from "react";
import { VAGUE } from "@/lib/lexicon";
import { packCode } from "@/lib/review";
import type { Package } from "@/lib/types";

const COMMON = "2 rounds of changes included\n50% in advance, 50% on delivery\nDomain and hosting billed separately";
const MAX_PACKAGES = 5;

interface Props {
  terms: string; setTerms: (t: string) => void;
  packages: Package[]; setPackages: (p: Package[]) => void;
  words: string[]; addWord: (w: string) => void; removeWord: (w: string) => void;
  /** Words from the list that the open message uses */
  found: string[];
  onClose: () => void;
}

/** What the freelancer brings to every job. Always shown as theirs, never as the client's. */
export function Setup({ terms, setTerms, packages, setPackages, words, addWord, removeWord, found, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [word, setWord] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => { const d = dialog.current!; if (!d.open) d.showModal(); }, []);

  const patch = (i: number, change: Partial<Package>) => setPackages(packages.map((p, n) => (n === i ? { ...p, ...change } : p)));

  const submitWord = (e: React.FormEvent) => {
    e.preventDefault();
    const w = word.trim().toLowerCase().replace(/\s+/g, " ");
    if (!w) return;
    if (words.includes(w) || VAGUE[w.replace(/-/g, " ")]) return setNote(`“${w}” is already watched.`);
    addWord(w);
    setWord("");
    setNote("");
  };

  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => e.target === dialog.current && dialog.current.close()} aria-labelledby="setup-title" className="drawer">
      <div className="flex min-h-full flex-col">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-6 border-b border-line bg-linen px-6 py-5">
          <div>
            <h2 id="setup-title" className="title text-3xl">My terms and packages</h2>
            <p className="mt-1.5 text-olive">Saved in this browser as you type. The client sees these as your proposal, never as something they said.</p>
          </div>
          <button type="button" className="btn btn-sage" onClick={() => dialog.current!.close()}>Done</button>
        </header>

        <div className="space-y-11 px-6 py-7">
          <section>
            <h3 className="text-lg"><label htmlFor="terms">My terms</label></h3>
            <p className="mt-1 text-olive">One per line. Added to every brief and scope.</p>
            <textarea id="terms" rows={4} value={terms} onChange={(e) => setTerms(e.target.value)} placeholder={COMMON} className="field mt-3" />
            {!terms.trim() && <button type="button" className="act" onClick={() => setTerms(COMMON)}>Start with these common terms</button>}
          </section>

          <section>
            <h3 className="text-lg">My packages</h3>
            <p className="mt-1 text-olive">The prices here are examples. Put in your own, then turn packages on under Questions.</p>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {packages.map((p, i) => {
                const code = packCode(i);
                return (
                  <li key={i} className="grid grid-cols-[2rem_1fr] py-4">
                    <span className="text-lg font-semibold leading-10 text-sea">{code}</span>
                    <div className="grid grid-cols-[1fr_8rem] gap-2">
                      <input value={p.name} onChange={(e) => patch(i, { name: e.target.value })} aria-label={`Package ${code} name`} placeholder="Name" className="field" />
                      <input value={p.price} onChange={(e) => patch(i, { price: e.target.value })} aria-label={`Package ${code} price`} placeholder="Price" className="field" />
                      <input value={p.summary} onChange={(e) => patch(i, { summary: e.target.value })} aria-label={`Package ${code} contents`} placeholder="What it includes" className="field col-span-2" />
                      <button type="button" className="act w-fit" aria-label={`Remove package ${code}`} onClick={() => setPackages(packages.filter((_, n) => n !== i))}>Remove</button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="btn btn-beige mt-4" disabled={packages.length >= MAX_PACKAGES} onClick={() => setPackages([...packages, { name: "", summary: "", price: "" }])}>Add a package</button>
          </section>

          <section>
            <h3 className="text-lg"><label htmlFor="word">Words I want flagged</label></h3>
            <p className="mt-1 text-olive">Add words your clients use that have caused trouble before.</p>
            <form className="mt-3 flex gap-2" onSubmit={submitWord}>
              <input id="word" value={word} maxLength={40} onChange={(e) => { setWord(e.target.value); setNote(""); }} placeholder="sleek" className="field min-w-0 flex-1" />
              <button className="btn btn-beige">Add word</button>
            </form>
            <p role="status" className="mt-2 text-sm text-ochre empty:hidden">{note}</p>
            {words.length > 0 && (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {words.map((w) => (
                  <li key={w} className="flex items-center justify-between gap-4 py-1.5">
                    <span><span className="said text-lg">“{w}”</span>{found.includes(w) && <span className="ml-3 text-sm text-ochre">In this message</span>}</span>
                    <button type="button" className="act" aria-label={`Stop flagging ${w}`} onClick={() => removeWord(w)}>Remove</button>
                  </li>
                ))}
              </ul>
            )}
            <details className="mt-3">
              <summary className="min-h-11 py-2 text-olive hover:text-forest">{Object.keys(VAGUE).length} words are always flagged</summary>
              <p className="text-olive">{Object.keys(VAGUE).join(", ")}</p>
            </details>
          </section>
        </div>
      </div>
    </dialog>
  );
}

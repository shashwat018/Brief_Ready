"use client";

import { guideOf } from "@/lib/review";
import type { Draft } from "@/lib/types";
import { copy } from "./copy";
import type { Notify } from "./workspace";

interface Props { name: "Brief" | "Scope" | "Plan"; draft: Draft; terms: string; notify: Notify; text: (d: Draft, terms: string, md?: boolean) => string; share: () => void }

/** Copy, download or print what is on the tab. */
export function Export({ name, draft, terms, notify, text, share }: Props) {
  const low = name.toLowerCase();
  const download = () => {
    const url = URL.createObjectURL(new Blob([text(draft, terms, true)], { type: "text/markdown" }));
    Object.assign(document.createElement("a"), { href: url, download: `project-${low}.md` }).click();
    URL.revokeObjectURL(url);
    notify(`${name} downloaded`);
  };
  // Browsers suggest the page title as the file name.
  const print = () => {
    const title = document.title;
    document.title = [name, guideOf(draft)?.title].filter(Boolean).join(", ");
    window.print();
    document.title = title;
  };
  return (
    <div className="flex flex-wrap gap-3">
      <button type="button" className="btn btn-sage" onClick={() => copy(text(draft, terms), `${name} copied`, notify)}>Copy {low}</button>
      <button type="button" className="btn btn-beige" onClick={print}>Save as PDF</button>
      <button type="button" className="btn btn-beige" onClick={download}>Download text</button>
      <button type="button" className="btn btn-beige" onClick={share}>Copy brief link</button>
    </div>
  );
}

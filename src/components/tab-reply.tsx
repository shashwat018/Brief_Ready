"use client";

import { TYPES } from "@/lib/checklists";
import { askedOfYou, pickedPack, priceOf } from "@/lib/reply";
import { letterOf } from "@/lib/report";
import { packCode, packLine, type Style } from "@/lib/review";
import type { Draft, Package } from "@/lib/types";
import { Segmented } from "./controls";
import { copy } from "./copy";
import { SendWith } from "./send-with";
import { STYLES } from "./tab-questions";
import type { Notify, Update } from "./workspace";

interface Props { draft: Draft; update: Update; notify: Notify; packages: Package[]; terms: string; style: Style; setStyle: (s: Style) => void; onSetup: () => void; shown: (s: string) => string; /** Only the message and Copy */ simple?: boolean }

/** The message that goes back to the client, written from the brief and free to edit. */
export function ReplyTab({ draft, update, notify, packages, terms, style, setStyle, onSetup, shown, simple }: Props) {
  const price = priceOf(draft, packages);
  const picked = pickedPack(draft);
  const asked = askedOfYou(draft);
  const edited = draft.letter !== undefined;
  const text = letterOf(draft, style, terms, packages);
  const rewrite = (change: Partial<Draft> = {}) => update({ ...draft, ...change, letter: undefined }, edited ? "Reply written again" : undefined);
  // So that "Package B" in the client's answer is understood.
  const onSent = () => { if (price === "all" || /^\d$/.test(price)) update({ ...draft, offered: packages }); };
  const send = async () => {
    const done = "Reply copied. Read it once more before you send it.";
    if (!(await copy(text, done, notify))) return;
    onSent();
    notify(done);
  };

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {simple ? <h2 className="text-2xl">Your reply to the client</h2> : <Segmented label="Message style" value={style} options={STYLES} onChange={(s) => { setStyle(s); if (edited) rewrite(); }} />}
        <button type="button" className="btn btn-sage" onClick={send}>Copy reply</button>
      </div>
      {!simple && <><p className="mt-4 text-olive">Your answer to the client, in words: what you understood, how you will make it, the price and your terms. The steps are for this type of project: {TYPES[draft.type]}. If that is wrong, change the type at the top. You can edit the text too.</p>

      <div className="mt-5 flex flex-wrap items-end gap-x-6 gap-y-2">
        <label className="min-w-0 max-w-full text-sm text-olive">
          Price in the reply
          <select value={price} onChange={(e) => rewrite({ quote: e.target.value })} className="field mt-1 block min-h-11 max-w-full text-base [&>option]:bg-linen">
            <option value="none">No price yet</option>
            {picked && <option value="picked">{picked.label}, chosen by the client</option>}
            {packages.map((p, i) => <option key={i} value={i}>Package {packCode(i)}: {packLine(p)}</option>)}
            {packages.length > 1 && <option value="all">All my packages</option>}
          </select>
          {price === "none" && <span className="mt-1 block">Settle the open questions first.</span>}
        </label>
        <button type="button" className="act min-h-11" onClick={onSetup}>Edit my terms and packages</button>
      </div></>}

      {asked.length > 0 && (
        <div className="mt-6 border-l-2 border-ochre-line bg-ochre-bg px-4 py-3">
          <p>The client asked you this. Check that your reply answers it:</p>
          {asked.map((q) => <p key={q} className="said mt-1 text-lg">“{shown(q)}”</p>)}
        </div>
      )}

      <textarea
        value={text} rows={18} aria-label="Your reply to the client" onChange={(e) => update({ ...draft, letter: e.target.value })}
        className="field mt-6 resize-y !p-5 leading-relaxed [field-sizing:content]"
      />
      <SendWith text={text} subject="Your project" notify={notify} onSent={onSent} className="mt-4" />
      {edited && (
        <p className="mt-2 flex flex-wrap items-baseline gap-x-5 text-olive">
          You changed this text, so it no longer follows the brief.
          <button type="button" className="act" onClick={() => rewrite()}>Write it again</button>
        </p>
      )}
    </div>
  );
}

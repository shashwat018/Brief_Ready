"use client";

import { useEffect, useState } from "react";
import { choicesOf, NOT_SURE, type Answer, type Sheet } from "@/lib/answers";
import { LONGEST, packAnswers, unpackSheet } from "@/lib/code";
import { sendLinks } from "@/lib/send";
import { copy } from "./copy";
import { Logo } from "./marks";

/** "Not sure" is the last choice of every question, so its place is the number of real choices. */
type Ticked = Record<number, number>;

/**
 * The page the client opens from the freelancer's link, on their phone, with no sign in.
 * Their answers go back in a second link, which they send to the freelancer themselves.
 */
export function AnswerPage() {
  const [sheet, setSheet] = useState<Sheet | null | undefined>(undefined);
  const [ticked, setTicked] = useState<Ticked>({});
  const [words, setWords] = useState<Record<number, string>>({});
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => { unpackSheet(location.hash).then(setSheet); }, []);

  if (sheet === undefined) return <Frame><p className="text-olive">Opening the questions</p></Frame>;
  if (!sheet) return (
    <Frame>
      <h1 className="title text-4xl md:text-5xl">This link is not complete</h1>
      <p className="mt-4 max-w-xl text-lg">Part of the link may have been cut off when it was copied. Ask the person who sent it to send it again.</p>
    </Frame>
  );

  const answered = sheet.questions.filter((q, i) => (ticked[i] !== undefined && ticked[i] < choicesOf(q).length) || words[i]?.trim()).length;
  const finish = async (e: React.FormEvent) => {
    e.preventDefault();
    const answers = sheet.questions.flatMap((q, i): Answer[] => {
      const pick = ticked[i] !== undefined && ticked[i] < choicesOf(q).length ? ticked[i] : undefined;
      const text = words[i]?.trim() || undefined;
      // Words written next to a ticked choice go along with it.
      return pick !== undefined || text ? [{ n: i + 1, ...(pick !== undefined && { pick }), ...(text && { text }) }] : [];
    });
    setLink(`${location.origin}/workspace#${await packAnswers({ key: sheet.key, answers })}`);
    setNote("");
    scrollTo(0, 0);
  };

  if (link) {
    const text = `My answers to your questions: ${link}`;
    return (
      <Frame>
        <h1 className="title text-4xl md:text-5xl">Your answers are ready</h1>
        <p className="mt-4 max-w-xl text-lg">Send this link back to the person who asked. Your answers are inside the link itself, so nothing is saved anywhere else.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {sendLinks(text, "My answers", /Windows/.test(navigator.userAgent)).filter((l) => !l.paste && l.app !== "Gmail").map(({ app, href }) => (
            <a key={app} href={href} {...(!href.startsWith("mailto:") && { target: "_blank", rel: "noreferrer" })} className="btn btn-sage">Send with {app}</a>
          ))}
          <button type="button" className="btn btn-beige" onClick={() => copy(link, "Link copied", setNote)}>Copy the link</button>
        </div>
        <p aria-live="polite" className="mt-3 min-h-6 text-olive">{note}</p>
        <button type="button" className="act mt-6" onClick={() => setLink("")}>Change my answers</button>
      </Frame>
    );
  }

  return (
    <Frame>
      <h1 className="title text-4xl md:text-5xl">A few questions about your project</h1>
      <p className="mt-4 max-w-xl text-lg">Tick the answer that fits, write it in your own words, or both: everything you write is sent along. If you do not know yet, choose “{NOT_SURE}”: that is a fine answer.</p>
      <form className="mt-8" onSubmit={finish}>
        <ol className="divide-y divide-line border-y border-line">
          {sheet.questions.map((q, i) => {
            const choices = [...choicesOf(q).map((c) => c.label), NOT_SURE];
            return (
              <li key={i} className="py-6">
                <fieldset>
                  <legend className="text-lg font-medium"><span className="mr-2 font-semibold text-sea tabular-nums">{i + 1}.</span>{q.text}</legend>
                  <div className="mt-3 grid gap-2">
                    {choices.map((c, j) => (
                      <label key={c} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line bg-linen px-3 py-2 has-checked:border-sea has-checked:bg-mist">
                        <input type="radio" name={`q${i}`} checked={ticked[i] === j} onChange={() => setTicked({ ...ticked, [i]: j })} className="size-5 shrink-0 accent-sea" />
                        {c}
                      </label>
                    ))}
                  </div>
                  <label className="mt-3 block">
                    <span className="text-sm text-olive">{choices.length > 1 ? "Anything to add, or your answer in your own words" : "Your answer"}</span>
                    <textarea rows={2} maxLength={LONGEST} value={words[i] ?? ""} onChange={(e) => setWords({ ...words, [i]: e.target.value })} className="field mt-1 resize-y" />
                  </label>
                  {/* The link holds up to this much per answer, so the box stops there and says so. */}
                  {!!words[i]?.length && <p className="mt-1 text-right text-sm text-olive tabular-nums">{words[i].length.toLocaleString("en-IN")} of {LONGEST.toLocaleString("en-IN")}</p>}
                </fieldset>
              </li>
            );
          })}
        </ol>
        <p className="mt-6 text-olive">{answered} of {sheet.questions.length} answered. Anything left blank counts as “{NOT_SURE}”.</p>
        <button className="btn btn-sage mt-4">Make my answer link</button>
      </form>
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line px-5 py-3 md:px-8"><Logo /></header>
      <main className="mx-auto max-w-2xl px-5 py-10 md:px-8">{children}</main>
    </>
  );
}

import { hash, judge, mask, type Match } from "./review.ts";
import type { Question } from "./types.ts";

/**
 * The client answer page (Round 3, I3). The freelancer sends one link that holds the numbered questions,
 * the client ticks their answers on their phone, and a second link carries the answers back.
 * Both travel after the #, so no server ever sees them and nothing is stored.
 */

/** What the client's page needs: the questions as they were sent, and a key that ties the answers to that list. */
export interface Sheet { key: string; questions: Pick<Question, "text" | "options" | "yesNo" | "assume">[] }

/** One answer, by question number. `pick` is the place of the choice the client ticked, `text` their own words. Neither means "Not sure". */
export interface Answer { n: number; pick?: number; text?: string }

export interface Answers { key: string; answers: Answer[] }

/** Always offered, and always leaves the point open: the client is never pushed into an answer. */
export const NOT_SURE = "Not sure";

/** The list the client was sent, so answers to an older or changed list are never applied to this one. */
export const sheetKey = (sent: Question[]) => hash(JSON.stringify(sent.map((q) => [q.text, q.options ?? [], !!q.yesNo, q.assume ?? ""])));

/** Phone numbers, emails and links are left out: the link passes through chats. */
export const sheetOf = (sent: Question[]): Sheet => ({
  key: sheetKey(sent),
  questions: sent.map(({ text, options, yesNo, assume }) => ({ text: mask(text), options: options?.map(mask), yesNo, assume: assume && mask(assume) })),
});

/** The choices shown for one question. `say` is what the answer means to the freelancer's side. */
export function choicesOf(q: Sheet["questions"][number]): { label: string; say: string }[] {
  if (q.assume) return [{ label: "Yes, that is right", say: "yes" }];
  if (q.options?.length) return q.options.map((o) => ({ label: o, say: o }));
  // Said as the client ticked it, so the brief shows "Yes", not "yes".
  if (q.yesNo) return [{ label: "Yes", say: "Yes" }, { label: "No", say: "No" }];
  return [];
}

/**
 * The client's answers as matches, ready for applyReply. A ticked option is the client's own choice, so it is
 * Confirmed. Written words go through the same check as a pasted reply, so "maybe" still stays Unclear.
 * Words written next to a ticked choice are kept with it as the client's evidence, and vague ones keep the point open.
 */
export function toMatches(sent: Question[], { answers }: Answers, lenient = false): Match[] {
  const seen = new Set<number>();
  return answers.flatMap(({ n, pick, text }): Match[] => {
    const question = sent[n - 1];
    if (!question || seen.has(n)) return [];
    seen.add(n);
    const choice = pick === undefined ? undefined : choicesOf(question)[pick];
    const words = text?.trim();
    if (!choice) return words ? [{ n, question, answer: words, ...judge(question, words, lenient) }] : [];
    const ticked = question.options?.includes(choice.say) ? { value: choice.say, firm: true } : judge(question, choice.say, lenient);
    if (!words) return [{ n, question, answer: choice.label, ...ticked }];
    // The choice still says what was picked. A word such as "maybe" in what they added means it is not settled yet.
    const added = judge(question, words, lenient);
    const soft = !added.firm && added.reason && !/bare yes or no/.test(added.reason);
    return [{ n, question, answer: `${choice.label}. ${words}`, ...ticked, ...(soft && { firm: false, reason: added.reason }) }];
  });
}

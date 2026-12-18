import type { Lessons } from "./brain.ts";
import { MAX_INPUT } from "./checklists.ts";
import { clientOnly } from "./lexicon.ts";
import { eachLine } from "./lines.ts";
import { readOwn } from "./own.ts";
import { makeReport, reportInput, type Short, type Written } from "./report.ts";
import { createDraft, mask, syncQuestions, type Style } from "./review.ts";
import { SAMPLES } from "./samples.ts";
import { ownSaysNotRequest, SECOND_WAIT, SecondReading, toExtraction } from "./second.ts";
import type { Draft, Extraction, Package, Report } from "./types.ts";

/**
 * BriefReady's own model reads every message in the browser, without a key. A site with an AI on its server,
 * see README.md, also asks it for a second reading and for the report. The own reader's brief never waits for either.
 */
export const ON_SERVER = process.env.NEXT_PUBLIC_READER === "server";

const WHY: Record<string, string> = {
  off: "The AI is not connected.",
  // Visitors cannot do anything about this one. The owner finds "credit" in the server log.
  credit: "The AI is not available right now.",
  busy: "The AI is busy right now.",
  failed: "The AI could not finish this.",
  // Not a failure: nothing was asked of the AI. Read with the sentence the page adds after it,
  // this says the message had no sentences the AI could quote, so BriefReady wrote the report itself.
  noquote: "The message had no sentences the AI could quote.",
  // The AI answered, but every sentence and pick failed the check against the client's own words, so
  // nothing survived to show. A second try can word it differently, so Try again stays.
  unmatched: "The AI's answer could not be matched to the client's words.",
  long: `The message is over ${MAX_INPUT.toLocaleString("en-IN")} characters, which is too long for the AI.`,
};
/**
 * Asking again cannot change these, so the page offers no Try again. Try again sends the same draft,
 * so a message that was too long is too long again, and one with no sentences still has none. Every
 * other code can come out differently next time, including the ones a visitor can do nothing about.
 */
const FINAL = new Set(["noquote", "long"]);

/** True when asking the AI again could give a different answer. */
export const canRetry = (code: string) => !FINAL.has(code);

/** Carries a sentence that can be shown to the user. Without one, the own reader is the one that was chosen. */
class Unread extends Error {
  /** False when the same request would fail the same way, so no Try again is offered. */
  retry: boolean;
  constructor(message: string, retry = true) { super(message); this.retry = retry; }
}

async function ask<T>(path: "analyse" | "report", body: object, { onFound, signal }: Options): Promise<T> {
  const limit = AbortSignal.timeout(290_000);
  const res = await fetch(`/api/${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
  });
  if (!res.ok || !res.body) {
    const { error, minutes } = await res.json();
    throw new Unread(error === "limit" ? `The AI has reached its limit. Try again in ${minutes > 90 ? `${Math.ceil(minutes / 60)} hours` : `${minutes} min`}.` : WHY[error], canRetry(error));
  }
  let done: T | undefined;
  await eachLine(res.body, ({ found, result, error }) => {
    if (error) throw new Unread(WHY[error] ?? "", canRetry(error));
    if (found) onFound?.(found);
    done = result;
  });
  if (!done) throw new Unread(WHY.failed);
  return done;
}

/**
 * The AI's own reading of the message, masked first, or null when the AI is off, busy, at its limit, slow or wrong.
 * Nothing waits for it: the own reader's brief is already on the page, and after SECOND_WAIT the answer is dropped.
 */
export async function secondRead(text: string, signal?: AbortSignal, wait = SECOND_WAIT): Promise<Extraction | null> {
  const request = mask(text);
  if (!ON_SERVER || !request.trim() || request.length > MAX_INPUT || SAMPLES.some((s) => s.text === text.trim())) return null;
  const limit = AbortSignal.timeout(wait);
  try {
    const read = SecondReading.safeParse(await ask("analyse", { request }, { signal: signal ? AbortSignal.any([signal, limit]) : limit }));
    return read.success ? toExtraction(read.data) : null;
  } catch {
    return null;
  }
}

/** The report for a finished brief. Throws an error with a sentence for the user, and the built-in plan stays. */
export async function finish(d: Draft, style: Style, terms: string, packages: Package[], options: Options = {}): Promise<Report> {
  try {
    const input = reportInput(d, style, terms, packages);
    const report = makeReport(d, style, terms, packages, await ask<Written | Short>("report", input, options), input);
    if (!report) throw new Unread(WHY.unmatched);
    return report;
  } catch (e) {
    options.signal?.throwIfAborted();
    throw e instanceof Unread ? e : new Unread(WHY.failed);
  }
}

interface Options { lessons?: Lessons; onFound?: (label: string) => void; signal?: AbortSignal }

/** BriefReady's own reader, always. Throws when the signal is aborted, or when the own model cannot be loaded. */
export async function analyse(text: string, { lessons, signal }: Options = {}): Promise<Draft> {
  const sample = SAMPLES.find((s) => s.text === text.trim());
  if (sample) return createDraft(sample.text, sample.extraction);
  const draft = createDraft(text, await readOwn(text, lessons), clientOnly(mask(text)));
  signal?.throwIfAborted();
  if (!ownSaysNotRequest(draft)) return draft;
  // With no request in it, the reader's kind of project is a guess from nothing: "Happy Diwali" came out as a video.
  // So it starts as "Something else", and if the freelancer says it is a request after all, they pick the kind.
  return syncQuestions({ ...draft, type: "other", notRequest: ["ours"] }, true);
}

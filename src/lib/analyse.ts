import type { Lessons } from "./brain.ts";
import { MAX_INPUT } from "./checklists.ts";
import { clientOnly } from "./lexicon.ts";
import { eachLine } from "./lines.ts";
import { readOwn } from "./own.ts";
import type { SecondReading } from "./model.ts";
import { makeReport, reportInput, type Short, type Written } from "./report.ts";
import { createDraft, mask, type Style } from "./review.ts";
import { SAMPLES } from "./samples.ts";
import type { Draft, Extraction, Package, Report } from "./types.ts";

/**
 * BriefReady's own model reads every message in the browser, without a key. A site can choose a large model
 * on its server instead, see README.md. The own model then steps in when that one cannot be used.
 */
export const ON_SERVER = process.env.NEXT_PUBLIC_READER === "server";

const WHY: Record<string, string> = {
  off: "The AI is not connected.",
  // Visitors cannot do anything about this one. The owner finds "credit" in the server log.
  credit: "The AI is not available right now.",
  busy: "The AI is busy right now.",
  failed: "The AI could not finish this.",
  long: `The message is over ${MAX_INPUT.toLocaleString("en-IN")} characters, which is too long for the AI.`,
};
/** Carries a sentence that can be shown to the user. Without one, the own reader is the one that was chosen. */
class Unread extends Error {}

async function ask<T>(path: "analyse" | "report" | "second", body: object, { onFound, signal }: Options): Promise<T> {
  const limit = AbortSignal.timeout(290_000);
  const res = await fetch(`/api/${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
  });
  if (!res.ok || !res.body) {
    const { error, minutes } = await res.json();
    throw new Unread(error === "limit" ? `The AI has reached its limit. Try again in ${minutes > 90 ? `${Math.ceil(minutes / 60)} hours` : `${minutes} min`}.` : WHY[error]);
  }
  let done: T | undefined;
  await eachLine(res.body, ({ found, result, error }) => {
    if (error) throw new Unread(WHY[error] ?? "");
    if (found) onFound?.(found);
    done = result;
  });
  if (!done) throw new Unread(WHY.failed);
  return done;
}

async function readOnServer(request: string, options: Options): Promise<Extraction> {
  if (request.length > MAX_INPUT) throw new Unread(WHY.long);
  const { title, summary, ...said } = await ask<Omit<Extraction, "engine" | "guide"> & { title: string; summary: string }>("analyse", { request }, options);
  return {
    ...said, engine: "model",
    // The plan around this comes from the library until the report is written.
    guide: { title, summary, plan: [], needs: [], excluded: [], checks: [], risks: [] },
  };
}

/**
 * Round 3, I2: the AI reads the masked message as a second reader, after our own draft is on the screen.
 * Null when there is no AI, it is busy or slow, or anything fails: the draft then stays exactly as it is.
 */
export async function secondReading(d: Draft, signal?: AbortSignal): Promise<SecondReading | null> {
  if (!ON_SERVER || d.engine !== "own" || d.text.length > MAX_INPUT) return null;
  const limit = AbortSignal.timeout(25_000);
  try {
    return await ask<SecondReading>("second", { request: mask(d.text) }, { signal: signal ? AbortSignal.any([signal, limit]) : limit });
  } catch {
    return null;
  }
}

/** The report for a finished brief. Throws an error with a sentence for the user, and the built-in plan stays. */
export async function finish(d: Draft, style: Style, terms: string, packages: Package[], options: Options = {}): Promise<Report> {
  try {
    const input = reportInput(d, style, terms, packages);
    const report = makeReport(d, style, terms, packages, await ask<Written | Short>("report", input, options), input);
    if (!report) throw new Unread(WHY.failed);
    return report;
  } catch (e) {
    options.signal?.throwIfAborted();
    throw e instanceof Unread ? e : new Unread(WHY.failed);
  }
}

interface Options { lessons?: Lessons; onFound?: (label: string) => void; signal?: AbortSignal }

/** Throws when the signal is aborted, or when the own model cannot be loaded. */
export async function analyse(text: string, { lessons, onFound, signal }: Options = {}): Promise<Draft> {
  const sample = SAMPLES.find((s) => s.text === text.trim());
  if (sample) return createDraft(sample.text, sample.extraction);
  const request = mask(text), quoted = clientOnly(request);
  let why: string | undefined;
  if (ON_SERVER) {
    try {
      return createDraft(text, await readOnServer(request, { onFound, signal }), quoted);
    } catch (e) {
      signal?.throwIfAborted();
      const reason = e instanceof Unread ? e.message : WHY.failed;
      why = reason ? `${reason} BriefReady's own reader read this message.` : undefined;
    }
  }
  return { ...createDraft(text, await readOwn(text, lessons), quoted), why };
}

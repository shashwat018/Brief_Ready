import { ReadError } from "./model.ts";

// Server only. What both AI routes share: who may ask, how often, and the stream.

const HOUR = 3_600_000;
// A finished brief asks twice: the AI's second reading at Review, and the report at Finish.
const PER_HOUR = Number(process.env.READS_PER_HOUR) || 40;
const PER_DAY = Number(process.env.READS_PER_DAY) || 500;

// ponytail: counted in this server's memory, so several servers each count alone and a restart clears it.
// The live site uses Groq's free plan, whose own limits are the hard stop. Use a shared store when traffic needs one.
const visits = new Map<string, number[]>();
let day = { start: 0, count: 0 };

/** Minutes to wait, or 0 when this visitor may go on. */
function wait(who: string) {
  const now = Date.now();
  if (now - day.start > 24 * HOUR) { day = { start: now, count: 0 }; visits.clear(); }
  const recent = (visits.get(who) ?? []).filter((t) => now - t < HOUR);
  if (day.count >= PER_DAY) return Math.ceil((day.start + 24 * HOUR - now) / 60_000);
  if (recent.length >= PER_HOUR) return Math.ceil((recent[0] + HOUR - now) / 60_000);
  day.count++;
  visits.set(who, [...recent, now]);
  return 0;
}

/** The most an AI job may take. Under the 60 seconds the routes are allowed to run, so the visitor always gets an answer. */
export const AI_LIMIT = 55_000;

/** The reasons our own code gives as text: ours, and the stop reasons Claude can send. A new one logs as "string" until it is added here. */
const REASONS = new Set(["time limit", "nothing to look up", "max_tokens", "stop_sequence", "tool_use", "pause_turn", "refusal", "model_context_window_exceeded"]);

/**
 * What the log may say about why a job failed: an error's name, a status number, or one of REASONS.
 * Anything else could hold part of the message, so only its kind is kept.
 */
export const logged = (cause: unknown) =>
  cause instanceof Error ? cause.name : typeof cause === "number" || (typeof cause === "string" && REASONS.has(cause)) ? cause : typeof cause;

const refuse = (status: number, error: string, more = {}, headers: HeadersInit = {}) => Response.json({ error, ...more }, { status, headers });

/**
 * Answers with one JSON object per line: { found } for each part as it is ready, then { result } or { error }.
 * `parse` returns null for a request that makes no sense. What is sent is never stored or logged.
 */
export async function serve<T>(req: Request, name: string, most: number, parse: (body: unknown) => T | null, run: (input: T, signal: AbortSignal, found: (part: string) => void) => Promise<unknown>, ready = () => true) {
  // Browsers set this header themselves, so other sites cannot spend our budget through their visitors.
  if (!["same-origin", null].includes(req.headers.get("sec-fetch-site"))) return refuse(403, "failed");
  // A character can take six bytes when escaped.
  if (Number(req.headers.get("content-length")) > most * 6 + 1000) return refuse(413, "long");
  const raw = await req.text();
  if (raw.length > most * 6 + 1000) return refuse(413, "long");
  let input: T | null = null;
  try { input = parse(JSON.parse(raw)); } catch {}
  if (input === null) return refuse(400, "failed");
  // Nothing here can do this job, so the browser does it. Such a visit must not use up the hourly limit.
  if (!ready()) return refuse(503, "own");
  const minutes = wait(req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local");
  // Retry-After is the standard way to say it, for any program that calls the route instead of our page.
  if (minutes) return refuse(429, "limit", { minutes }, { "Retry-After": String(minutes * 60) });

  const stop = new AbortController();
  req.signal.addEventListener("abort", () => stop.abort());
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(out) {
      const send = (line: object) => { if (!stop.signal.aborted) out.enqueue(encoder.encode(JSON.stringify(line) + "\n")); };
      send({ started: true });
      // A job that ignores its signal still ends here: the visitor is told the AI is busy and keeps the built-in report.
      const late = new AbortController();
      const timer = setTimeout(() => late.abort(new ReadError("busy", "time limit")), AI_LIMIT);
      const over = new Promise<never>((_, fail) => late.signal.addEventListener("abort", () => fail(late.signal.reason)));
      try {
        send({ result: await Promise.race([run(input, AbortSignal.any([stop.signal, late.signal]), (found) => send({ found })), over]) });
      } catch (e) {
        const error = e instanceof ReadError ? e : new ReadError("failed", e);
        // The kind of failure only. Model errors can repeat parts of the message.
        if (!stop.signal.aborted && error.code !== "own") console.error(`${name}:`, error.code, logged(error.cause));
        send({ error: error.code });
      } finally {
        // Also when sending the error fails, so no timer is left running after the answer.
        clearTimeout(timer);
      }
      if (!stop.signal.aborted) out.close();
    },
    cancel: () => stop.abort(),
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}

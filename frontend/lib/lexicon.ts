// Words that feel precise to the sender but have several readings.
// First draft: the rules engine owner replaces this with the full list.

interface Vague { slot: string; meanings: string[] }

const look = (...meanings: string[]): Vague => ({ slot: "style", meanings });
const when = (...meanings: string[]): Vague => ({ slot: "deadline", meanings });
const cost = (...meanings: string[]): Vague => ({ slot: "budget", meanings });

export const VAGUE: Record<string, Vague> = {
  professional: look("Polished custom design", "Well written copy", "Own domain and business email", "Reviews and certifications", "Found on Google"),
  modern: look("Lots of white space", "Bold type", "Animation", "Newer than the current one"),
  simple: look("Few pages", "Little text", "Easy to update", "Low cost"),
  clean: look("Lots of white space", "Few colours", "Little text"),
  premium: look("Custom design", "Professional photos", "Dark or muted colours"),
  minimal: look("Few elements", "Few colours", "Few pages"),
  minimalist: look("Few elements", "Few colours"),
  elegant: look("Serif type", "Muted colours", "Slow animation"),
  classy: look("Muted colours", "Custom type"),
  attractive: look("Strong photos", "Bright colours", "Animation"),
  beautiful: look("Strong photos", "Custom illustration"),
  nice: look("Like a site you have seen", "Better than the current one"),
  cool: look("Animation", "Bold colours"),
  catchy: look("Bold headline", "Bright colours"),
  unique: look("Custom illustration", "Unusual layout"),
  stylish: look("Custom type", "Fashion style photos"),
  energetic: look("Fast cuts", "Loud music", "Bold captions"),
  cinematic: look("Wide framing", "Colour grading", "Slow pace"),
  "eye catching": look("Bright colours", "Animation"),
  "make it pop": look("Brighter colours", "Bigger headline", "More contrast"),
  vibe: look("Colours", "Photos", "Tone of the text"),
  basic: look("Few pages", "Few features"),
  asap: when("This week", "Before an event", "As soon as you are free"),
  urgent: when("This week", "Within two weeks"),
  urgently: when("This week", "Within two weeks"),
  quickly: when("A short project", "An early date"),
  quick: when("A short project", "An early date"),
  fast: when("An early date", "A site that loads quickly"),
  soon: when("This month", "Next month"),
  cheap: cost("A fixed low budget", "Fewer features"),
  affordable: cost("A fixed low budget", "Payment in parts"),
  reasonable: cost("The market rate", "A fixed budget"),
  "low budget": cost("A fixed low budget", "Fewer features"),
  "user friendly": look("Easy on a phone", "Few steps", "Large text"),
  seamless: look("Few steps", "No page reloads"),
  pop: look("Brighter colours", "Animation", "Bold photos"),
  flexible: cost("Open to your suggestion", "No limit set yet", "Payment in parts"),
  "uber like": { slot: "tasks", meanings: ["Live map tracking", "Instant matching", "Separate apps for each side", "Ratings", "Split payouts"] },
};

const HEDGES = ["maybe", "ideally", "hopefully", "might", "shayad", "dekhte hai", "perhaps", "probably", "possibly", "around", "approx", "approximately", "roughly", "about(?=\\s+[₹$\\d])", "if possible", "later", "at some point", "sort of", "kind of", "or so", "not sure", "don['’]?t know", "you decide", "up to you", "whatever", "depends", "tbd"];

const words = (list: string[]) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.join("|")})(?![\\p{L}\\p{N}])`, "giu");

const vagueRe = words(Object.keys(VAGUE).sort((a, b) => b.length - a.length).map((w) => w.replace(/ /g, "[\\s-]+").replace(/^pop$/, "pop(?![\\s-]*up)")));
const hedgeRe = words(HEDGES);

export const findVague = (text: string) =>
  [...text.matchAll(vagueRe)].map((m) => ({ quote: m[0], ...VAGUE[m[0].toLowerCase().replace(/[\s-]+/g, " ")] }));

export const findHedges = (text: string) => [...text.matchAll(hedgeRe)].map((m) => m[0]);

/** The first vague word or hedge, or undefined when the text is firm. */
export const softWord = (text: string) => findVague(text)[0]?.quote ?? findHedges(text)[0];

const FIGURE = String.raw`(?:around|about|approx\.?|approximately|roughly)\s+(?:₹|\$|£|€|rs\.?\s?|inr\s?|usd\s?)?\d[\d,.]*(?:\s?(?:k|lakhs?|lacs?)\b)?(?<![.,])`;
export const approxRe = new RegExp(`(?<![\\p{L}\\p{N}])${FIGURE}`, "giu");

/** "around 25k" when that is all that keeps the quote open, otherwise undefined. */
export function approxAt(text: string, start: number, end: number) {
  const m = new RegExp(`^${FIGURE}`, "iu").exec(text.slice(start));
  if (!m) return undefined;
  const quote = text.slice(start, end);
  return softWord(quote.replace(/^\S+\s*/, "")) ? undefined : quote.length > m[0].length ? quote : m[0];
}

/** The words around a match, up to the nearest punctuation. "3.5" and "30,000" are not broken up. */
export function clauseAt(text: string, start: number, end: number) {
  const stop = /[!?;\n]|[.,](?!\d)/g;
  const from = [...text.slice(0, start).matchAll(stop)].at(-1);
  const to = [...text.slice(end).matchAll(stop)][0];
  return { text: text.slice(from ? from.index + 1 : 0, to ? end + to.index : text.length).trim(), question: to?.[0] === "?" };
}

// ---------- Chats ----------

const TAG = /^\s*(client|customer|me|you|freelancer)\s*:/i;

/** In a chat with "Client:" and "Me:" tags, the parts the freelancer wrote. Untagged lines belong to the last speaker. */
export function myWords(text: string) {
  const spans: { start: number; end: number }[] = [];
  let mine = false, at = 0;
  for (const line of text.split("\n")) {
    const who = TAG.exec(line)?.[1].toLowerCase();
    if (who) mine = who !== "client" && who !== "customer";
    if (mine && line.trim()) {
      const last = spans.at(-1);
      if (last && !who) last.end = at + line.length;
      else spans.push({ start: at, end: at + line.length });
    }
    at += line.length + 1;
  }
  return spans;
}

/** Blanks the freelancer's own lines without moving anything, so they can never count as evidence. */
export const clientOnly = (text: string) =>
  myWords(text).reduce((t, { start, end }) => t.slice(0, start) + t.slice(start, end).replace(/[^\n]/g, " ") + t.slice(end), text);

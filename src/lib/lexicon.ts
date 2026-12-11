// Words that feel precise to the sender but have several readings.
// The groups follow ISO/IEC/IEEE 29148, which calls these words unverifiable: a reader cannot tell
// whether the finished work meets them. Each word carries the readings a freelancer should offer the client.
// Groups: quality, speed, amount, comparison, open scope, and the hedges at the end.

interface Vague { slot: string; meanings: string[] }

const look = (...meanings: string[]): Vague => ({ slot: "style", meanings });
const when = (...meanings: string[]): Vague => ({ slot: "deadline", meanings });
const cost = (...meanings: string[]): Vague => ({ slot: "budget", meanings });
const many = (...meanings: string[]): Vague => ({ slot: "quantity", meanings });
const does = (...meanings: string[]): Vague => ({ slot: "tasks", meanings });
const who = (...meanings: string[]): Vague => ({ slot: "audience", meanings });
const aim = (...meanings: string[]): Vague => ({ slot: "goals", meanings });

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

  // Quality words. They describe a feeling, so two people can both be right and still disagree.
  luxury: look("Dark or muted colours", "Large photos", "Slow animation", "Custom type"),
  sleek: look("Thin type", "Few colours", "Smooth animation"),
  trendy: look("Like a site you have seen this year", "Bold colours", "Large type"),
  fresh: look("New colours", "New photos", "A different layout"),
  bold: look("Large type", "Strong colours", "Big photos"),
  playful: look("Bright colours", "Rounded shapes", "Illustration"),
  warm: look("Earth colours", "Photos of people", "Friendly wording"),
  friendly: look("Informal wording", "Rounded shapes", "Photos of people"),
  vibrant: look("Bright colours", "Strong contrast"),
  calm: look("Muted colours", "Lots of white space", "Little animation"),
  classic: look("Serif type", "Few colours", "A layout that will not date"),
  traditional: look("Serif type", "Muted colours", "Familiar layout"),
  rustic: look("Earth colours", "Texture", "Hand drawn parts"),
  corporate: look("Blue or grey", "Photos of staff", "Formal wording"),
  "high quality": look("Custom design, not a template", "Professional photos", "Checked copy"),
  "top notch": look("Custom design, not a template", "Professional photos"),
  "world class": look("Custom design, not a template", "Professional photos", "Tested on real users"),
  "next level": look("Animation", "Custom illustration", "Better than the current one"),
  standout: look("Unusual layout", "Strong colours", "Custom illustration"),
  "out of the box": look("An idea nobody else uses", "Unusual layout"),
  creative: look("Custom illustration", "Unusual layout", "Your own idea"),
  innovative: look("A feature nobody else has", "Unusual layout"),
  "cutting edge": look("Newest tools", "Animation", "A feature nobody else has"),
  "state of the art": look("Newest tools", "A feature nobody else has"),
  futuristic: look("Dark colours", "Animation", "Thin type"),
  aesthetic: look("Matching colours", "Careful spacing", "Chosen photos"),
  "visually appealing": look("Strong photos", "Matching colours"),
  impactful: look("Large type", "Strong photos", "One clear message"),
  engaging: look("Animation", "Short text", "Questions to the reader"),
  interactive: does("Things move when clicked", "Forms", "A quiz or a calculator"),
  dynamic: does("Content the client can change", "Animation", "Results that update"),
  immersive: look("Full screen photos or video", "Sound", "Animation"),
  polished: look("Even spacing", "Checked copy", "No rough edges"),
  slick: look("Smooth animation", "Few colours"),
  "well designed": look("Even spacing", "Matching colours", "Clear order"),
  "good looking": look("Strong photos", "Matching colours"),
  neat: look("Even spacing", "Few colours"),
  tidy: look("Even spacing", "Less text"),
  crisp: look("Sharp photos", "Short text"),
  smooth: does("No page reloads", "Fast loading", "Few steps"),
  intuitive: does("Few steps", "No instructions needed", "Familiar layout"),
  "easy to use": does("Few steps", "Large buttons", "No instructions needed"),
  "easy to update": does("A page where the client edits text", "No code needed"),
  lightweight: does("Fast loading", "Few features", "Small files"),
  robust: does("It keeps working when something fails", "Tested", "Handles many people at once"),
  scalable: does("It handles many more people later", "More features can be added"),
  secure: does("Login", "Encrypted data", "Regular updates"),
  "mobile friendly": does("It fits a phone screen", "Large tap targets", "Fast on mobile data"),
  responsive: does("It fits every screen size", "It is laid out again on a phone"),
  optimised: does("Fast loading", "Found on Google", "Small files"),
  optimized: does("Fast loading", "Found on Google", "Small files"),

  // Speed words. None of them is a date.
  immediately: when("Today", "This week"),
  "right away": when("Today", "This week"),
  "as soon as possible": when("This week", "Before an event", "As soon as you are free"),
  "at the earliest": when("This week", "Within two weeks"),
  shortly: when("This week", "This month"),
  "in a few days": when("Three days", "A week"),
  "in a week or two": when("One week", "Two weeks"),
  "by next week": when("The coming Monday", "The coming Friday"),
  "by month end": when("The last working day", "The last day of the month"),
  "within the month": when("Four weeks from now", "The last day of the month"),
  "time sensitive": when("A fixed date you have not given yet", "Before an event"),
  "on priority": when("Before your other work", "This week"),
  jaldi: when("This week", "As soon as you are free"),
  turant: when("Today", "This week"),

  // Money words. None of them is an amount.
  "tight budget": cost("A fixed low budget", "Fewer features", "Payment in parts"),
  "limited budget": cost("A fixed low budget", "Fewer features"),
  "small budget": cost("A fixed low budget", "Fewer features"),
  "nominal charges": cost("A fixed low budget", "A short first job"),
  economical: cost("A fixed low budget", "Fewer features"),
  "cost effective": cost("A fixed low budget", "Fewer features", "Lower running costs"),
  "value for money": cost("More features for the same amount", "A lower rate"),
  "market rate": cost("What you charge other clients", "What they were quoted before"),
  "standard rate": cost("What you charge other clients", "A rate card"),
  negotiable: cost("The amount can move", "Payment in parts", "A smaller first job"),
  "within budget": cost("A figure they have not given yet", "The figure they gave before"),
  "best price": cost("A discount on your rate", "The lowest you will go"),
  "good rate": cost("A discount on your rate", "The market rate"),

  // Amount words. They do not say how many.
  "a few": many("Two or three", "Up to five"),
  "a couple": many("Two", "Two or three"),
  several: many("Three or four", "Five or more"),
  some: many("A number they have not decided", "As many as needed"),
  many: many("Ten or more", "As many as needed"),
  multiple: many("Two or more", "A number they have not decided"),
  numerous: many("Ten or more", "As many as needed"),
  handful: many("Three or four", "Up to five"),
  "a lot": many("Ten or more", "As many as needed"),
  "plenty of": many("Ten or more", "As many as needed"),
  "as many as needed": many("A number you both agree now", "No limit, charged per item"),
  unlimited: many("No limit, charged per item", "A fair use limit you set"),
  "bulk": many("Ten or more", "A number they have not decided"),
  kuch: many("Two or three", "A number they have not decided"),
  thoda: many("A little", "A number they have not decided"),

  // Comparisons. A brand name is not a requirement until the client says which part they mean.
  "something like": look("The look", "The features", "The way it is laid out"),
  "similar to": look("The look", "The features", "The way it is laid out"),
  "inspired by": look("The look", "The feeling", "A few parts only"),
  "on the lines of": look("The look", "The features"),
  "same as": look("The look copied closely", "The same features"),
  "like theirs": look("The look", "The features"),
  "you know the type": look("A reference they have in mind", "A site you have built before"),

  // Open scope. The list does not end, so the work has no edge.
  etc: many("Items you both list now", "Whatever comes up, charged per item"),
  "and so on": many("Items you both list now", "Whatever comes up, charged per item"),
  "and more": many("Items you both list now", "Whatever comes up, charged per item"),
  "all the usual": many("The items you list now", "Whatever a project of this kind usually has"),
  "the works": many("Every item you offer", "The items you list now"),
  "full package": many("Every item you offer", "The items you list now"),
  "end to end": does("Every stage from start to handover", "Only the stages you list now"),
  "one stop": does("Every stage from start to handover", "Only the stages you list now"),
  everything: many("Every item you offer", "The items you list now"),
  "whatever you think": look("You choose and they approve", "You choose and it is final"),
  "complete solution": does("Every stage from start to handover", "Only the stages you list now"),
  "fully functional": does("Every feature you list now", "Every feature a product of this kind usually has"),
  "all features": does("Every feature you list now", "Every feature a product of this kind usually has"),
  "future proof": does("It can take more features later", "It will not need rebuilding for some years"),

  // Who it is for, and what it is for. Both change the work.
  everyone: who("Anybody who finds it", "A group they have not named yet"),
  "general public": who("Anybody who finds it", "A group they have not named yet"),
  "young audience": who("Under 18", "18 to 25", "25 to 35"),
  "our kind of customer": who("A group they have not named yet", "The people who buy today"),
  // Found in the labelled messages, where the lexicon missed them.
  rough: look("A first version to work from", "An outline, not the finished thing"),
  comprehensive: many("Every item you list now", "Whatever a job of this kind usually covers"),
  regular: many("Weekly", "Every two weeks", "Monthly"),
  "easy to navigate": does("Few steps", "A clear menu", "Search"),
  "easy to understand": look("Short sentences", "No jargon", "Examples"),
  "easy to manage": does("A page where the client edits content", "No code needed"),

  "more sales": aim("More orders on the site", "More enquiries", "A higher order value"),
  "more traffic": aim("More visitors", "More visitors who buy", "A higher place on Google"),
  "go viral": aim("Many shares", "A number of views they have not named"),
  "brand awareness": aim("More people who know the name", "More followers", "Press coverage"),
  "better engagement": aim("More comments and shares", "Longer visits", "More repeat visitors"),
  "grow our business": aim("More orders", "More enquiries", "A new kind of customer"),
};

// Hedges. The client has not settled this yet, whatever else the sentence says.
const HEDGES = ["maybe", "ideally", "hopefully", "might", "shayad", "dekhte hai", "perhaps", "probably", "possibly", "around", "approx", "approximately", "roughly", "about(?=\\s+[₹$\\d])", "if possible", "later", "at some point", "sort of", "kind of", "or so", "not sure", "don['’]?t know", "you decide", "up to you", "whatever", "depends", "tbd",
  "we['’]?ll see", "let['’]?s see", "think about it", "thinking of", "thinking about", "considering", "open to", "no idea", "not decided", "not fixed", "to be decided", "to be confirmed", "subject to change", "can change", "for now", "tentative", "tentatively", "provisional", "ballpark", "give or take", "more or less", "somewhere", "something like that", "or something", "or similar", "and similar", "if needed", "if required", "if you think", "as you see fit", "as needed", "when possible", "whenever", "sometime", "someday", "down the line", "in future", "in the future", "second phase", "phase two", "pata nahi", "baad mein", "soch rahe", "ho sakta hai", "agar possible", "a bit"];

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

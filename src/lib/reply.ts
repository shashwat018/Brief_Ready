import { SECTIONS } from "./checklists.ts";
import { featuresIn } from "./know.ts";
import { mask, ownTerms, packCode, packLine, sectionOf, slotInfo, type Style } from "./review.ts";
import type { Draft, Package, Point, ProjectType, Section } from "./types.ts";

/**
 * The message that goes back to the client: what was understood, how the work will be done, the price and the terms.
 * Facts come only from confirmed points. Prices come only from the freelancer's own packages.
 */

type Lang = "en" | "hi";
interface How { /** One paragraph per stage. The features follow the one at `at`. */ steps: string[]; at: number; /** To start, I need … */ need: string[] }

const HOW: Record<ProjectType, Record<Lang, How>> = {
  website: {
    en: { at: 2, need: ["the text for each page or notes for it", "the logo and photos in original size", "the domain login, if you already have a domain"], steps: [
      "First we agree the list of pages and collect the text, photos and logo in one place.",
      "Then I design one page, for phones first, and show it to you. I design the other pages only after you approve that one.",
      "Next I build the approved pages.",
      "Before launch I test everything on a small phone and on a computer. Then I connect the domain, hand over the logins and show you how to make changes.",
    ] },
    hi: { at: 2, need: ["har page ka text ya uske points", "logo aur photos original size mein", "domain ka login, agar domain pehle se hai"], steps: [
      "Sabse pehle hum pages ki list final karenge aur text, photos aur logo ek jagah collect karenge.",
      "Phir hum ek page design karenge, pehle phone ke liye, aur aapko dikhayenge. Aapke approve karne ke baad hi baaki pages design honge.",
      "Uske baad approved pages banenge.",
      "Launch se pehle sab kuch chhote phone aur computer dono pe test hoga. Phir domain connect karke aapko logins denge aur changes karna sikha denge.",
    ] },
  },
  webapp: {
    en: { at: 2, need: ["one person who knows the daily work and can answer questions", "samples of the forms or sheets you use today", "a list of the users and what each one may do"], steps: [
      "First I look at how the work is done today, step by step, and we agree what goes into the first version.",
      "Then I sketch the main screens and go through them with someone who will really use them. It is easy to change things at that point.",
      "Next I build it in small parts and show you a working part every week.",
      "When it is ready, a few of your people do real work in it and I fix what gets in their way.",
      "For the launch I set up backups and train the users. The old way can run alongside for a short time, so nothing stops.",
    ] },
    hi: { at: 2, need: ["ek person jo daily kaam jaanta ho aur sawaalon ke jawab de sake", "abhi use hone wale forms ya sheets ke samples", "users ki list aur kaun kya kar sakta hai"], steps: [
      "Sabse pehle hum dekhenge ki abhi kaam step by step kaise hota hai, aur hum first version final karenge.",
      "Phir main screens ka sketch banayenge aur use karne wale kisi person ke saath check karenge. Us time changes karna easy hota hai.",
      "Uske baad chhote parts mein build karenge aur har hafte ek chalta hua part dikhayenge.",
      "Ready hone par aapke kuch log usme asli kaam karenge, aur jo dikkat aayegi hum fix karenge.",
      "Launch par backup set karenge aur users ko training denge. Thode din purana tareeka bhi saath chalega, taaki kaam na ruke.",
    ] },
  },
  mobile: {
    en: { at: 2, need: ["the app name, icon and store text", "app store accounts in your name", "one person who will run the admin side"], steps: [
      "First we pick the few things the app must do on day one. The rest can follow in an update.",
      "Then I design the main path through the app and share a version you can click through on your own phone.",
      "Next I build the app and the admin side you will use, and share test versions often.",
      "Before it goes out I test it on an older phone with slow internet. Then I prepare the store page and send the app for review.",
    ] },
    hi: { at: 2, need: ["app ka naam, icon aur store text", "aapke naam par app store account", "ek person jo admin side chalayega"], steps: [
      "Sabse pehle hum decide karenge ki app pehle din kya kya karega. Baaki cheezein update mein aa sakti hain.",
      "Phir hum app ka main flow design karenge aur ek clickable version denge jo aap apne phone pe dekh sakte hain.",
      "Uske baad app aur aapka admin side banega, aur test versions hum share karta rahenge.",
      "Launch se pehle purane phone aur slow internet pe test karenge. Phir store page ready karke app review ke liye bhejenge.",
    ] },
  },
  branding: {
    en: { at: 3, need: ["the exact name and spelling", "all text that goes on the items", "sizes from the printer, if anything is printed"], steps: [
      "First I ask what the brand should be known for and look at similar brands, so that yours stands apart.",
      "Then I sketch widely and show you only the strongest concepts, each one in real use and not on a blank page.",
      "You choose one and I refine it. I also check that it still works very small and in a single colour.",
      "At the end I apply it to the agreed items and send you the files, with a short guide on how to use them.",
    ] },
    hi: { at: 3, need: ["exact naam aur spelling", "items par aane wala pura text", "agar print hoga toh printer se sizes"], steps: [
      "Sabse pehle hum samjhenge ki brand kis cheez ke liye jaana jaaye, aur similar brands dekhenge taaki aapka alag dikhe.",
      "Phir hum kaafi sketches banakar sirf best concepts dikhayenge, real use mein, khaali page par nahi.",
      "Aap ek choose karenge aur hum use refine karenge. Yeh bhi check karenge ki bahut chhote size aur ek colour mein bhi sahi dikhe.",
      "End mein agreed items par apply karke files denge, saath mein ek chhoti guide ki kaise use karna hai.",
    ] },
  },
  video: {
    en: { at: 3, need: ["all footage in original quality", "your logo and any text shown on screen", "one video you like"], steps: [
      "First I go through all the material, check picture and sound, and note the best moments. If something is missing, I tell you at once.",
      "Then we agree the direction, using one video you like, the story and the music.",
      "Next I send a first cut at full length, without effects, so you can approve the order before I polish it.",
      "After that I finish the colour, sound and on-screen text, and export it in the agreed shape.",
    ] },
    hi: { at: 3, need: ["saara footage original quality mein", "logo aur screen par aane wala text", "ek video jo aapko pasand ho"], steps: [
      "Sabse pehle hum saara material dekhenge, picture aur sound check karenge aur best moments note karenge. Kuch missing hua toh turant batayenge.",
      "Phir hum direction final karenge: ek reference video, story aur music.",
      "Uske baad full length ka first cut bhejenge, bina effects ke, taaki polish karne se pehle aap order approve kar sakein.",
      "Phir colour, sound aur on-screen text finish karke agreed shape mein export karenge.",
    ] },
  },
  content: {
    en: { at: 2, need: ["two pieces of writing you like", "someone who can answer questions on the subject", "any words or claims to avoid"], steps: [
      "First we agree who will read it, the tone and the order of the topics.",
      "Then I write an outline and one full piece. We settle the tone on that one before I write more.",
      "Next I research and write the rest, check the facts and keep the sources.",
      "At the end I make the agreed changes and deliver everything in the format you need.",
    ] },
    hi: { at: 2, need: ["do articles ya posts jo aapko pasand hon", "ek person jo subject par sawaalon ke jawab de sake", "jin words ya claims se bachna hai"], steps: [
      "Sabse pehle hum decide karenge ki padhne wala kaun hai, tone kaisi hogi aur topics ka order kya hoga.",
      "Phir hum outline aur ek pura piece likhenge. Tone usi par final karenge, uske baad aage likhenge.",
      "Uske baad baaki research karke likhenge, facts check karenge aur sources rakhenge.",
      "End mein agreed changes karke aapke format mein deliver karenge.",
    ] },
  },
  marketing: {
    en: { at: 2, need: ["admin access to the pages and ad accounts", "your logo, photos and current offers", "one person who can approve posts quickly"], steps: [
      "First we agree one main result and how we count it, and I write down where the numbers are today.",
      "Then I get access to the accounts, check that results can be measured and plan the first month.",
      "Next I make the posts or ads and send them to you for approval. I start small, compare versions and put more into what works.",
      "After that you get one short report a month, with what worked, what I stopped and what comes next.",
    ] },
    hi: { at: 2, need: ["pages aur ad accounts ka admin access", "logo, photos aur current offers", "ek person jo posts jaldi approve kar sake"], steps: [
      "Sabse pehle hum ek main result decide karenge aur use kaise count karna hai, aur hum aaj ke numbers note karenge.",
      "Phir accounts ka access lekar check karenge ki results measure ho rahe hain, aur pehle mahine ka plan banayenge.",
      "Uske baad posts ya ads banakar aapko approval ke liye bhejenge. Chhota start karke versions compare karenge, aur jo chalega us par zyada focus karenge.",
      "Phir har mahine ek chhoti report milegi: kya chala, kya band kiya aur aage kya karna hai.",
    ] },
  },
  other: {
    en: { at: 2, need: ["all the material in its final version", "one example of a result you like", "one person who approves the work"], steps: [
      "First we write down exactly what I will deliver and how much of it, and I collect everything I have to work from.",
      "Then I finish one small part and show it to you. I carry on only after you approve it.",
      "Next I work through the rest in the parts we agreed, so you can see progress along the way.",
      "At the end I check everything against our list, make the agreed changes and deliver the final files.",
    ] },
    hi: { at: 2, need: ["saara material final version mein", "ek example jo aapko pasand ho", "ek person jo kaam approve karega"], steps: [
      "Sabse pehle hum likh lenge ki exactly kya aur kitna deliver hoga, aur hum saara material collect karenge.",
      "Phir hum ek chhota part complete karke dikhayenge. Aapke approve karne ke baad hi aage badhenge.",
      "Uske baad baaki kaam agreed parts mein karenge, taaki aap progress dekhte rahein.",
      "End mein list se check karke, agreed changes karke final files denge.",
    ] },
  },
};

const T = {
  en: {
    hi: "Hi! Thank you for your message. Here is what I understood and how I would do it.", short: "Hi! Thank you for your message. Here is how I would do it.",
    understood: "What I understood", how: "How I will make it", price: "Price", work: "How I work", next: "Next step",
    dated: "I will plan these stages around your date and tell you early if something puts it at risk.",
    undated: "Once we have fixed the final date, I will give you a date for each stage.",
    need: (l: string) => `To start, I need ${l}.`,
    later: "I will send you the price as soon as the open points are clear, so that it does not change later.", now: "I will send you the price next, for exactly this work.",
    chosen: (code: string, what: string, cost: string) => `You chose package ${code}${what && `: ${what}`}.${cost && ` The price is ${cost}.`}`,
    one: (code: string, p: Package) => `For this I suggest package ${code}${p.name.trim() && `, ${p.name.trim()}`}.${p.summary.trim() && ` It includes: ${end(p.summary)}`}${p.price.trim() && ` The price is ${p.price.trim()}.`}`,
    all: "You can choose one of my packages:", propose: "I also propose", without: "Not included",
    open: (l: string, sent: boolean) => `A few points are still open: ${l}. ${sent ? "I have sent you short questions about them." : "I will send you short questions about them."}`,
    start: "Once I have your answers, I can start with the first stage.", reply: (code: string) => `If this works for you, reply “Package ${code}”.`, pick: "Reply with the one that fits, for example “Package A”.", go: "If this is right, let me know and I will start with the first stage.",
    noted: "I have also noted the other details in your message.", words: "In your words", and: "and", more: "a few smaller details",
    unknown: "Hi! Thank you for your message. Could you tell me what you would like me to make, and by when? Then I will send you a plan and a price.",
  },
  hi: {
    hi: "Hi! Message ke liye thanks. Humne jo samjha aur kaam kaise hoga, woh neeche likha hai.", short: "Hi! Message ke liye thanks. Kaam kaise hoga, woh neeche likha hai.",
    understood: "Humne kya samjha", how: "Kaam kaise hoga", price: "Price", work: "Hamari terms", next: "Next step",
    dated: "Hum yeh stages aapki date ke hisaab se plan karenge, aur kuch late hone ka risk hua toh pehle hi bata denge.",
    undated: "Final date fix hote hi har stage ki date bata denge.",
    need: (l: string) => `Start karne ke liye humein chahiye: ${l}.`,
    later: "Open points clear hote hi price bhej denge, taaki baad mein change na ho.", now: "Isi kaam ke hisaab se price hum ab bhej denge.",
    chosen: (code: string, what: string, cost: string) => `Aapne package ${code} choose kiya hai${what && `: ${what}`}.${cost && ` Price ${cost} hai.`}`,
    one: (code: string, p: Package) => `Iske liye hum package ${code}${p.name.trim() && `, ${p.name.trim()},`} suggest karenge.${p.summary.trim() && ` Isme hai: ${end(p.summary)}`}${p.price.trim() && ` Price ${p.price.trim()} hai.`}`,
    all: "Aap in packages mein se ek choose kar sakte hain:", propose: "Hamara suggestion", without: "Included nahi hai",
    open: (l: string, sent: boolean) => `Kuch points abhi open hain: ${l}. ${sent ? "Inke sawaal humne aapko bhej diye hain." : "Inke chhote sawaal hum aapko bhej denge."}`,
    start: "Answers milte hi pehla stage start kar denge.", reply: (code: string) => `Theek lage toh “Package ${code}” reply kar dein.`, pick: "Jo sahi lage woh reply karein, jaise “Package A”.", go: "Sab sahi hai toh bata dein, hum pehla stage start kar denge.",
    noted: "Message ki baaki details bhi note kar li hain.", words: "Aapke words mein", and: "aur", more: "kuch chhoti details",
    unknown: "Hi! Message ke liye thanks. Aap kya banwana chahte hain aur kab tak, yeh bata dein? Phir hum plan aur price bhej denge.",
  },
};

const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Keeps names and short forms such as "SEO" and "I" as they are. */
const low = (s: string) => s.trim().replace(/^(?!I\b)\p{Lu}(?=\p{Ll}*(?!\p{L}))/u, (c) => c.toLowerCase());
const end = (s: string) => s.trim().replace(/[.,;:]+$/, "") + (/[!?]$/.test(s.trim()) ? "" : ".");
const join = (list: string[], and: string) => (list.length > 1 ? `${list.slice(0, -1).join(", ")}${list.some((l) => / (?:and|aur|or|ya) /.test(l)) ? "," : ""} ${and} ${list.at(-1)}` : list[0] ?? "");

const SWAP: Record<string, string> = {
  "i'm": "you are", "i am": "you are", "i was": "you were", "i've": "you have", "i'll": "you will", "i'd": "you would", i: "you", me: "you", my: "your", mine: "yours", myself: "yourself",
  "we're": "you are", "we've": "you have", "we'll": "you will", "we'd": "you would", we: "you", us: "you", our: "your", ours: "yours", ourselves: "yourselves",
  "you're": "I am", "you are": "I am", "you've": "I have", "you'll": "I will", "you'd": "I would", your: "my", yours: "mine", yourself: "myself",
};
const OBJECT = /\b(?:to|for|with|from|about|of|by|let|give|send|tell|show|ask|call|pay|need|want|help|like|and)\s+$/i;
/** The client's "we sell our cakes" as the freelancer says it back: "you sell your cakes". */
export const turn = (s: string) =>
  s.replace(/\b(?:(?:i|you) am|i was|you are|(?:i|we|you)['’](?:m|re|ve|ll|d)|i|me|my|mine|myself|we|us|our|ours|ourselves|you|your|yours|yourself)\b/gi, (w, at: number) => {
    if (w === "US") return w;
    const key = w.toLowerCase().replace("’", "'");
    return key === "you" ? (OBJECT.test(s.slice(0, at)) ? "me" : "I") : SWAP[key] ?? w;
  });

const HINGLISH = /\b(?:hai|hain|hu|hoon|chahiye|nahi|nahin|karna|karni|karo|kar|mein|aur|ka|ke|ki|ek|mujhe|hamare|hamaare|apne|apna|mera|meri|mere|hum|humein|hamara|hamari|jaye|jaaye|wala|wale|wali|abhi|bhi|liye|bhai|haan|sab|kuch|tak|denge|dunga|hoga)\b/i;
const VERB = /\b(?:am|is|are|was|were|have|has|had|need|needs|want|wants|should|must|can|could|will|would|run|own|make|sell|like|prefer|offer|work|don['’]t|doesn['’]t|can['’]t|won['’]t)\b|['’](?:m|re|ve|ll)\b/i;
const STARTS = /^(?:i|we|it|they|this|these|there|he|she|my|our|the|all|every|each|only|nobody|people|\p{L}+)(?:['’]\p{L}+)?\s/iu;
const NOT_START = /^(?:to|with|which|where|who|that|and|or|but|for|in|on|by|about|such|as|if|when|so|also|maybe|like|let|can|could|would|do|does|is|are|how|what)\b/i;
const CHATTER = /\b(?:here['’]s what|reaching out|hope (?:you|this)|came across|impressed|looking forward|let (?:me|us) know|feel free|your (?:work|profile|portfolio|thoughts|input|opinion|proposal)|detailed proposal)\b|\?\s*$/i;
/** Said to set the scene, or answered elsewhere in the message */
const SKIP = /^(?:Asked of you|Paid before|How it works today|When the client is available|Package [A-Z])$/;

const bare = (s: string) => s.trim()
  .replace(/^(?:hi|hello|hey|namaste|dear)\b[^,.!]{0,30}[,.!]\s*/i, "")
  // "Hey I need a logo" has no comma after the greeting.
  .replace(/^(?:hi|hello|hey|namaste)\s+(?=(?:i|we)\b)/i, "")
  .replace(/^(?:i['’]m|i am|this is|my name is)\s+[^,]{2,40},\s*(?:and\s+)?(?=(?:i|we)\b)/i, "")
  .replace(/^(?:(?:so|also|and|but|plus|aur|bhai|subject:|however,?|specifically,?|honestly,?|as you (?:know|are aware),?|please note that|(?:regarding|as for|in terms of)[^,]{2,40},)\s+)+/i, "")
  .replace(/^(?:where|so that|that|which means)\s+(?=(?:\S+\s+){1,2}(?:can|should|will|must)\b)/i, "").replace(/,?\s*(?:please|pls|plz)$/i, "");

const NOTED: Record<string, string> = { text: "The text", revisions: "Changes and approval", done: "At the end you get" };
/** The freelancer writes "They want a page for their teachers". The client reads "You want a page for your teachers". */
function note(value: string) {
  if (/^(?:i|we|our|my)\b/i.test(value)) return up(end(turn(value)));
  if (!/^(?:they|their|(?:the )?client)\b/i.test(value)) return `Also mentioned: ${end(value)}`;
  return up(end(value.replace(/^(?:the )?client(?!['’])/i, "they").replace(/^(they (?:also )?)(want|need|like|prefer|own|sell)s\b/i, "$1$2").replace(/^(they (?:also )?)has\b/i, "$1have")
    .replace(/\b(?:they|them)\b/gi, "you").replace(/\btheir\b/gi, "your")));
}

function fact(p: Point): string {
  if (p.noted && p.label === "Also mentioned") return note(p.value ?? "");
  if (p.source === "reply" && p.label.endsWith("?")) return `${p.label} ${up(end(turn(p.value ?? "")))}`;
  if (p.noted && NOTED[p.slot]) return `${NOTED[p.slot]}: ${end(low(turn(p.value ?? "")))}`;
  const first = p.source === "request" && p.quotes.length === 1 ? p.quotes[0] : "";
  const raw = bare(first || p.value || p.quotes.join(", "));
  if (p.label === "For later") return `For later: ${end(low(turn(raw)))}`;
  if (first && /^(?:need|want|require)\s/i.test(raw)) return `You ${end(low(turn(raw)))}`;
  // "Budget is 30,000" can stand alone. "By 5 March" needs to say what it is about.
  if (first && STARTS.test(raw) && !NOT_START.test(raw) && (/^(?:i|we)\s/i.test(raw) || VERB.test(raw.replace(/\b(?:that|which|who)\s+\S+/gi, "")))) return up(end(turn(raw)));
  // It was said plainly, but where it belongs is not certain, so it gets no label.
  if (p.status === "unclear") return p.slot === "deliverable" ? `You wrote: “${raw}”.` : "";
  if (p.label === "About the client") return "";
  const value = turn(bare(p.value ?? raw));
  if (p.slot === "deliverable" && p.source === "request") {
    if (/^(?:edit|design|build|make|create|translate|write|redesign|develop|update|manage|set up|help|convert|type|draw|record)\b/i.test(value)) return `You need me to ${end(low(value))}`;
    if (/^(?:for|in|on|you|I)\b/i.test(value)) return up(end(value));
    const one = /^(?:new |simple |small |modern )*(?:website|site|web app|landing page|online (?:shop|store)|mobile app|app|logo|video|reel|dashboard|portal|system|tool|brochure|poster)\b/i.test(value);
    return `You need ${one ? (/^(?:app|online)/i.test(value) ? "an " : "a ") : ""}${end(low(value))}`;
  }
  if (p.slot === "pages") return `The pages are: ${end(value)}`;
  return p.label === "Feature" ? `It should have: ${end(low(value))}` : `${p.label}: ${end(value)}`;
}

/** Longer than this and nobody reads it */
const MOST = 12;

/** The package the client picked in an answer, or undefined */
export const pickedPack = (d: Draft) => d.points.find((p) => p.source === "reply" && /^Package [A-Z]$/.test(p.label));

/** What the reply says about money: "none", "all", "picked" or a package's place in the list. */
export const priceOf = (d: Draft, packages: Package[]) => {
  const at = d.quote ?? (pickedPack(d) ? "picked" : d.offer && packages.length ? "all" : "none");
  return (at === "picked" && !pickedPack(d)) || (at === "all" && !packages.length) || (/^\d$/.test(at) && !packages[+at]) ? "none" : at;
};

export const askedOfYou = (d: Draft) => d.points.filter((p) => p.label === "Asked of you").flatMap((p) => p.quotes);

export function replyText(d: Draft, style: Style, terms: string, packages: Package[]) {
  const lang: Lang = style === "hinglish" ? "hi" : "en";
  const t = T[lang], how = HOW[d.type][lang];
  const title = (s: string) => (style === "whatsapp" || style === "hinglish" ? `*${s}*` : s);
  const order = Object.keys(SECTIONS) as Section[];
  const rank = (p: Point) => (p.label === "About the client" ? -2 : p.slot === "deliverable" ? -1 : order.indexOf(sectionOf(p.slot)));
  const picked = pickedPack(d);

  // Around a vague word the reader cuts a sentence in pieces. Said back, it has to be what they wrote.
  const whole = (p: Point): Point => {
    if (d.engine !== "own" || p.source !== "request" || p.spans.length < 2) return p;
    const text = d.text.slice(Math.min(...p.spans.map((s) => s.start)), Math.max(...p.spans.map((s) => s.end)));
    return text.length < 300 && !text.includes("\n") ? { ...p, quotes: [text], value: text } : p;
  };
  const single = d.points.map(whole)
    .filter((p) => (p.status === "confirmed" || (p.plain && p.status === "unclear" && !p.changed)) && !p.quotes.some((q) => CHATTER.test(q)) && !SKIP.test(p.label) && !(picked && p.source === "reply" && p.slot === "budget") && [...p.quotes, ...(p.noted ? [p.value ?? ""] : [])].every((q) => mask(q) === q))
    .map((p) => ({ ...p }));
  // "We need a system" and "where teachers mark attendance" are two points, but one sentence.
  const tails = single.filter((p) => {
    if (d.engine !== "own" || p.source !== "request" || !/^(?:where|which|that|so that|with)\b/i.test(p.quotes[0] ?? "")) return false;
    const head = single.find((o) => o.slot === "deliverable" && o.spans.length && o.spans.at(-1)!.end <= p.spans[0].start && !d.text.slice(o.spans.at(-1)!.end, p.spans[0].start).trim());
    if (!head) return false;
    head.spans = [{ start: head.spans[0].start, end: p.spans.at(-1)!.end }];
    head.quotes = [d.text.slice(head.spans[0].start, head.spans[0].end)];
    return true;
  });
  const known = single.filter((p) => !tails.includes(p)).sort((a, b) => rank(a) - rank(b));
  // The subject of an email repeats what the text says better.
  const body = known.filter((p) => !/^subject:/i.test(p.quotes[0] ?? ""));
  const facts = body.length ? body : known;
  // Hinglish is not turned around word by word. It is given back as they wrote it.
  const theirs = facts.filter((p) => p.source === "request" && HINGLISH.test(p.quotes.join(" ")));
  const said = facts.filter((p) => !theirs.includes(p)).map((p) => [p, fact(p)] as const).filter(([, s]) => s);
  const each = [...new Set(said.map(([, s]) => s))];
  // "You need a logo." adds nothing next to "You need a logo and labels."
  const told = each.filter((s) => !each.some((o) => o !== s && o.startsWith(`${s.slice(0, -1)} `)));
  const understood = [...told.slice(0, MOST), ...(told.length > MOST ? [t.noted] : []), ...(theirs.length ? [`${t.words}: ${theirs.map((p) => `“${p.quotes.map(bare).join(", ")}”`).join(", ")}.`] : [])].join(" ");
  // What was just said back is not called open in the same message.
  const settled = [...said.map(([p]) => p), ...theirs, ...tails];
  const clear = (slot: string) => settled.some((p) => p.slot === slot) && d.points.every((p) => p.slot !== slot || p.status !== "unclear" || settled.some((s) => s.id === p.id));
  const open = d.questions.filter((q) => q.on && q.slot && !clear(q.slot)).map((q) => low(slotInfo(d, q.slot!)!.label));
  const left = open.length > 5 ? [...open.slice(0, 4), t.more] : open;
  // Nothing understood and nothing named to make, not even unclearly: a plan, a price and a list of what to send would be
  // for a job nobody asked for. Found on the live site, where a greeting made into a brief anyway got "Here is how I would do it".
  if (!understood && !d.points.some((p) => p.slot === "deliverable" && p.status !== "missing")) {
    return style === "email" ? `Subject: Your message\n\nHello,\n\n${t.unknown.replace(/^Hi! /, "")}\n\nBest regards` : t.unknown;
  }

  const built = featuresIn(known, d.type).map((f) => f.say[lang]);
  const steps = how.steps.map((s, i) => (i === how.at ? [s, ...built].join(" ") : s));
  const dated = clear("deadline") && !settled.some((p) => p.slot === "deadline" && /^no fixed date/i.test(p.value ?? ""));

  const at = priceOf(d, packages);
  const price = at === "picked" ? t.chosen(picked!.label.slice(-1), picked!.value ?? "", d.points.find((p) => p.slot === "budget" && p.source === "reply" && p.answer?.text === picked!.answer?.text)?.value?.replace(/ for package [A-Z]$/, "") ?? "")
    : at === "all" ? [t.all, ...packages.map((p, i) => `Package ${packCode(i)}: ${packLine(p)}`)].join("\n")
    : at === "none" ? (open.length ? t.later : t.now) : t.one(packCode(+at), {
      // Sent alone, "Everything in A" says nothing.
      ...packages[+at], summary: packages[+at].summary.replace(/^(?:everything|all) (?:in|from) (?:package )?([A-Z])\b/i, (same, c: string) => packages.find((_, i) => i !== +at && packCode(i) === c.toUpperCase())?.summary.trim().replace(/\.$/, "") || same),
    });

  const own = ownTerms(terms), out = /^not included:\s*/i;
  const without = own.filter((l) => out.test(l)).map((l) => low(l.replace(out, "").replace(/\.$/, "")));
  const mine = d.points.filter((p) => p.status === "added").map((p) => `${low(p.label)}: ${low(p.value ?? "").replace(/\.$/, "")}`);
  const work = [
    ...own.filter((l) => !out.test(l)).map((l) => up(end(l))),
    ...(mine.length ? [`${t.propose} ${mine.join("; ")}.`] : []),
    ...(without.length ? [`${t.without}: ${join(without, t.and)}.`] : []),
  ].join(" ");

  const next = [
    ...(open.length ? [t.open(join(left, t.and), !!d.sent)] : []),
    at === "all" ? t.pick : /^\d$/.test(at) ? t.reply(packCode(+at)) : "",
    open.length ? t.start : /^(?:none|picked)$/.test(at) ? t.go : "",
  ].filter(Boolean).join(" ");

  const part = (name: string, ...body: string[]) => (body.some(Boolean) ? [[title(name), ...body.filter(Boolean)].join("\n")] : []);
  const hello = understood ? t.hi : t.short;
  return [
    style === "email" ? `Subject: How I would do your project\n\nHello,\n\n${hello.replace(/^Hi! /, "")}` : hello,
    ...part(t.understood, understood),
    ...part(t.how, [...steps, `${dated ? t.dated : t.undated} ${t.need(join(how.need, t.and))}`].join("\n\n")),
    ...part(t.price, price), ...part(t.work, work), ...part(t.next, next),
    ...(style === "email" ? ["Best regards"] : []),
  ].join("\n\n");
}

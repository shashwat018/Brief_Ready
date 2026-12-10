import { askedBy, SLOTS } from "./checklists.ts";
import { applyReply, asksNow, judge, missingPoints, plainPoints, sectionOf, slotInfo, syncQuestions } from "./review.ts";
import type { Draft, Form, Point, ProjectType, Question, Section } from "./types.ts";

/**
 * The tick boxes: every open decision in a few short steps. An answer goes through the same code as a pasted reply,
 * so it keeps its question as evidence, and taking it back brings back what the client wrote.
 */

interface Ticks { options: string[]; /** More than one can be ticked */ many?: boolean; /** Asks for a detail in their own words */ write?: string; date?: boolean }

/** Boxes for the standard questions. A question about the client's own wording brings its own. */
const TICKS: Record<string, Ticks> = {
  purpose: { options: ["Business or services", "Portfolio", "Online shop"], many: true },
  features: { options: ["Contact you", "Book a time", "Order online", "Pay online", "Log in", "None of these"], many: true },
  pages: { options: ["Home", "About", "Services", "Prices", "Gallery", "Contact"], many: true, write: "Any other pages" },
  budget: { options: [], write: "The amount, for example ₹30,000" },
  deadline: { options: ["No fixed date"], date: true },
  media: { options: ["Yes, both", "Only the logo", "Only photos", "Not yet"] },
  domain: { options: ["Yes, both", "Only the domain", "Not yet"] },
  style: { options: ["Simple and calm", "Bold and lively", "Formal", "Friendly", "Like our other material"], many: true, write: "An example they like" },
  contact: { options: ["Form", "Phone call", "WhatsApp", "Email"], many: true },
  revisions: { options: ["One person approves", "Several people approve", "2 rounds of changes", "3 rounds of changes"], many: true },
  done: { options: ["Final files", "Source files", "Logins", "A short lesson on using it"], many: true },
  users: { options: ["Customers", "Staff", "Managers"], many: true, write: "How many people?" },
  tasks: { options: ["Book a time", "Order online", "Pay online", "Track something", "See reports", "Get reminders"], many: true },
  accounts: { options: ["Yes, everyone", "Only staff", "No"] },
  payments: { options: ["Yes, in the first version", "Later", "No"] },
  integrations: { options: ["WhatsApp", "Google Sheets or Excel", "Accounting software", "None"], many: true },
  data: { options: ["Yes, in a spreadsheet", "Yes, in another system", "Only on paper", "No"] },
  support: { options: ["You, for 30 days", "You, every month", "Our own team"] },
  assets: { options: ["Logo", "Colours and fonts", "Business card", "Packaging or labels", "Social media kit", "Brochure"], many: true, write: "Anything else to design" },
  concepts: { options: ["1 concept", "2 concepts", "3 concepts"] },
  name: { options: ["The name is final", "The name can change", "There is a tagline"], many: true },
  files: { options: ["PNG or JPG", "PDF", "SVG", "MP4", "Source files"], many: true },
  length: { options: ["Under 30 seconds", "30 to 60 seconds", "1 to 3 minutes", "Longer"], write: "How many videos?" },
  footage: { options: ["All of it is ready", "Some is still missing", "It has to be filmed"] },
  format: { options: ["Vertical 9:16", "Square 1:1", "Wide 16:9"], many: true },
  music: { options: ["You choose the music", "We send the music", "With a voice over", "No voice over"], many: true },
  volume: { options: [], write: "For example 4 articles, 800 words each" },
  research: { options: ["Source material", "Someone to interview", "Neither"], many: true },
  seo: { options: ["Yes, we have keywords", "Yes, you choose them", "No"] },
  goals: { options: ["More enquiries", "More sales", "More followers", "More visits"], many: true, write: "How will they count it?" },
  audience: { options: ["People nearby", "The whole country", "Other businesses", "Students or parents"], many: true },
  channels: { options: ["Instagram", "Facebook", "Google", "YouTube", "LinkedIn", "WhatsApp"], many: true },
  period: { options: ["One time", "Every month for 3 months", "Every month for 6 months", "Every month, no end date"] },
  adspend: { options: [], write: "The amount, for example ₹10,000 a month" },
  access: { options: ["Yes, before you start", "Only some of them", "Not yet"] },
  quantity: { options: [], write: "For example 200 pages, A4" },
  material: { options: ["Documents", "Photos", "Samples", "Nothing yet"], many: true },
  place: { options: ["Remote", "On site"], write: "If on site, where?" },
  language: { options: ["English", "Hindi"], many: true, write: "Any other language" },
  found: { options: ["Google search", "Instagram or Facebook", "Paid ads", "A link we send them"], many: true },
  situation: { options: ["On paper", "In Excel or Google Sheets", "On WhatsApp", "In other software", "It is new"], many: true, write: "What is the biggest problem with it?" },
  devices: { options: ["Computer", "Phone", "Tablet"], many: true },
  alerts: { options: ["Email", "WhatsApp", "SMS", "No messages"], many: true, write: "When should one go out?" },
  privacy: { options: ["Health", "Money or bank details", "About children", "Business secrets", "Only names and contacts", "None"], many: true },
  offline: { options: ["Yes, all of it", "Only some parts", "No"] },
  phone: { options: ["Camera", "Location", "Notifications", "Fingerprint or face", "None of these"], many: true },
  admin: { options: ["We will", "You will", "Nothing to look after"] },
  income: { options: ["It is free", "People pay once", "Monthly subscription", "Sales inside the app", "Adverts"], many: true },
  mark: { options: ["Only the name", "A symbol and the name", "Initials", "A character", "You suggest"] },
  colours: { options: ["You choose", "Keep our colours"], write: "Colours to use or avoid" },
  rivals: { options: [], write: "Names of two or three" },
  kind: { options: ["Reel or short", "Advert", "Explainer", "Event or wedding", "Interview or podcast", "Lesson"] },
  action: { options: ["Follow the page", "Visit the shop or site", "Buy or book", "Share it", "Just enjoy it"], many: true },
  writing: { options: ["Blog articles", "Website pages", "Product descriptions", "Social media captions", "Emails", "Scripts"], many: true },
  byline: { options: ["Ours", "Yours", "No name"] },
  offer: { options: ["One product or service", "A special offer", "The whole brand"], write: "Which one?" },
  before: { options: ["Posts on social media", "Paid ads", "Leaflets or banners", "Nothing yet"], many: true, write: "What worked best?" },
  area: { options: ["Our neighbourhood", "Our city", "All of India", "Other countries"], many: true, write: "Names of the places" },
  report: { options: ["Every week", "Every month", "Once, at the end"] },
  parts: { options: ["All at once", "In parts"], write: "Which part first?" },
};

/** Boxes that only make sense in one field */
const FIELD: Partial<Record<ProjectType, Record<string, Ticks>>> = {
  website: { done: { options: ["The website online", "All logins", "A short lesson on editing it", "Design files"], many: true } },
  webapp: {
    tasks: { options: ["Enter daily records", "Approve something", "Search and filter", "See reports", "Track progress", "Take bookings or orders"], many: true, write: "The most important one" },
    done: { options: ["The system online", "Source code", "Admin login", "Training for the staff", "A written guide"], many: true },
    style: { options: ["Simple, few buttons", "Everything on one screen", "Like our present software", "In our brand colours"], many: true, write: "Software they like" },
  },
  mobile: {
    users: { options: ["Customers", "Our staff", "Drivers or field workers", "Anyone"], many: true, write: "How many people?" },
    done: { options: ["The app in the store", "Source code", "Store logins", "Admin login"], many: true },
    style: { options: ["Simple and calm", "Bright and playful", "Dark", "In our brand colours"], many: true, write: "An app they like" },
  },
  branding: {
    deliverable: { options: ["A new brand", "A change to our brand", "Only a logo"] },
    files: { options: ["SVG", "PDF for print", "PNG without background", "Source files"], many: true },
    style: { options: ["Minimal", "Traditional", "Playful", "Luxury", "Handmade"], many: true, write: "A logo they like or dislike" },
    done: { options: ["Logo files", "Colours and fonts on one page", "Files ready for print", "Source files"], many: true },
  },
  video: {
    files: { options: ["MP4 for posting", "Best quality file", "Thumbnail picture", "Project files"], many: true },
    style: { options: ["Fast cuts", "Calm and cinematic", "Funny", "Documentary"], many: true, write: "A video they like" },
    done: { options: ["The final video", "A version for each platform", "A subtitle file", "Project files"], many: true },
  },
  content: {
    audience: { options: ["New customers", "Present customers", "Other businesses", "Experts in the field"], many: true },
    style: { options: ["Friendly", "Formal", "Expert", "Funny", "Very simple words"], many: true, write: "A text they like" },
    done: { options: ["In Google Docs or Word", "Published on our site", "With pictures", "With titles for Google"], many: true },
  },
  marketing: {
    style: { options: ["Friendly", "Bold offers", "Premium", "Funny", "Informative"], many: true, write: "A page they like" },
    done: { options: ["Logins to all accounts", "All pictures and texts", "A final report", "A plan for going on"], many: true },
  },
  other: {
    audience: { options: ["Only us", "Our customers", "An office or authority", "The public"], many: true },
    style: { options: ["Like our sample", "Simple and clean", "Formal", "You decide"], write: "Where is the example?" },
    done: { options: ["Everything is delivered", "Checked and corrected", "Originals returned"], many: true },
  },
};

export const NOTE = "Anything to add?";
const isNote = (q: Question) => q.slot === null;

export function ticksFor(q: Question): Ticks {
  const std = TICKS[q.slot ?? ""];
  const asked = q.slot && SLOTS[q.slot] ? askedBy(q.slot, q.text) : undefined;
  const own = asked?.length === 1 ? FIELD[asked[0]]?.[q.slot!] : undefined;
  if (own) return own;
  if (std && asked) return std;
  if (asksNow(q)) return { options: q.options! };
  const options = q.options ?? (q.yesNo ? ["Yes", "No"] : q.slot === "style" ? [] : std?.options ?? []);
  return { options, many: q.options ? q.slot === "style" : std?.many && !q.yesNo, write: std?.write ?? (options.length || std?.date ? undefined : "Write the answer"), date: std?.date };
}

/** The boxes are the examples, so the question does not repeat them. */
export const heading = (q: Question) => q.text.replace(/ For example [^?]*[.]$/, "");

const ALONE = /^(?:None|Neither|No|Nothing|Not|Both|It is (?:free|new))\b/;
/** Ticks or clears one box. "None of these" cannot stand next to another one. */
export const toggle = ({ many }: Ticks, picked: string[], option: string) =>
  picked.includes(option) ? picked.filter((o) => o !== option)
  : many && !ALONE.test(option) ? [...picked.filter((o) => !ALONE.test(o)), option] : [option];

export function startForm(d: Draft): Form {
  const plain = plainPoints(d);
  const open = [...new Set([...d.points.filter((p) => p.status !== "confirmed" && p.status !== "added"), ...missingPoints(d)].map((p) => p.slot))];
  const list = open.flatMap((slot): Question[] => {
    const unclear = d.points.filter((p) => p.slot === slot && p.status === "unclear" && !plain.includes(p));
    // "Maybe a blog" and "perhaps payments" are two decisions.
    const wishes = unclear.filter((p) => p.question && asksNow(p.question));
    const rest = unclear.filter((p) => !wishes.includes(p));
    const info = rest.find((p) => p.question)?.question ?? slotInfo(d, slot);
    const known = d.points.some((p) => p.slot === slot && (p.status === "confirmed" || plain.includes(p)));
    return [
      ...wishes.map((p) => ({ ...p.question!, id: `form-${p.id}`, slot, on: true })),
      ...(info && !asksNow(info) && (rest.length || !known) ? [{ text: info.text, options: info.options, yesNo: info.yesNo, id: `form-${slot}`, slot, on: true }] : []),
    ];
  });
  return { list, plain: plain.map((p) => p.id), step: 0, answers: {} };
}

const GROUPS: { title: string; sections: Section[] }[] = [
  { title: "What it should do", sections: ["overview", "deliverables", "features"] },
  { title: "Content and style", sections: ["content", "constraints"] },
  { title: "Time, money and finish", sections: ["timeline", "budget", "done"] },
];
/** More than this on one page looks like work. */
const MOST = 5;

export interface Step { title: string; items: Question[]; /** The box to write in, at the end */ note: Question }

export function stepsOf(d: Draft, form: Form): Step[] {
  const order = (q: Question) => slotInfo(d, q.slot!)?.rank ?? 2;
  const made = new Set(Object.values(form.answers).flatMap((a) => a.made));
  // Left out once it is settled somewhere else, such as by a pasted reply. Answers given here never hide a question.
  const live = (q: Question) => form.answers[q.id] || d.questions.some((o) => o.slot === q.slot) || d.points.some((p) => p.slot === q.slot && made.has(p.id));
  return GROUPS.flatMap(({ title, sections }, g) => {
    const items = form.list.filter((q) => sections.includes(sectionOf(q.slot!)) && live(q))
      .map((q, i) => ({ q, i })).sort((a, b) => order(a.q) - order(b.q) || a.i - b.i).map(({ q }) => q);
    const pages = Math.max(Math.ceil(items.length / MOST), g === 0 && form.plain.length ? 1 : 0), size = Math.ceil(items.length / (pages || 1));
    return Array.from({ length: pages }, (_, i): Step => ({
      title: i ? `${title}, continued` : title, items: items.slice(i * size, (i + 1) * size),
      note: { id: `note-${g}-${i}`, slot: null, text: NOTE, on: true },
    }));
  });
}

const ISO = /^\d{4}-\d\d-\d\d$/;
const spoken = (text: string) => (ISO.test(text) ? new Date(`${text}T00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : text.trim());

/** Saves one answer. An empty one takes it back. */
export function answer(d: Draft, form: Form, q: Question, picked: string[], text: string): Draft {
  const { [q.id]: old, ...others } = form.answers;
  const base: Draft = { ...d, points: old ? [...d.points.filter((p) => !old.made.includes(p.id)), ...old.was] : d.points };
  const said = [...picked, spoken(text)].filter(Boolean).join(", ");
  if (!said) return { ...syncQuestions(base, true), form: { ...form, answers: text ? { ...others, [q.id]: { picked, text, made: [], was: [] } } : others } };

  // A ticked box is a clear answer. "Around 30k" in the writing box is not.
  const { firm, reason, approx } = text.trim() && !ISO.test(text) ? judge({ ...q, options: undefined, yesNo: true }, text.trim(), !!d.lenient) : { firm: true };
  const next = applyReply(base, [{ n: 0, question: q, answer: said, value: said, firm, reason, approx: approx && said }]);
  const made = next.points.filter((p) => !base.points.includes(p));
  const section = GROUPS[Number(q.id.split("-")[1])]?.sections[0];
  const points = next.points.map((p): Point => (made.includes(p) ? { ...p, noted: true, quotes: [], ...(isNote(q) && { slot: `own:${section}:${q.id}`, label: "Also mentioned" }) } : p));
  return {
    ...syncQuestions({ ...next, points }, true), log: d.log, sent: d.sent, offered: d.offered,
    form: { ...form, answers: { ...others, [q.id]: { picked, text, made: made.map((p) => p.id), was: base.points.filter((p) => !next.points.includes(p)) } } },
  };
}

/** Ticks or unticks something the reader found but was not sure about. */
export const agree = (d: Draft, form: Form, p: Point, on: boolean): Draft =>
  ({ ...syncQuestions({ ...d, points: d.points.map((x) => (x.id === p.id ? { ...x, value: x.value ?? x.quotes.join(", "), status: on ? "confirmed" : "unclear", changed: on || undefined } : x)) }, true), form });

/** Another checklist asks other questions. Answers already given stay. */
export function reform(d: Draft): Draft {
  const now = startForm(d);
  if (!d.form) return d;
  const kept = d.form.list.filter((q) => d.form!.answers[q.id]);
  return { ...d, form: { ...now, plain: d.form.plain, answers: d.form.answers, list: [...kept, ...now.list.filter((q) => !kept.some((k) => k.id === q.id))] } };
}

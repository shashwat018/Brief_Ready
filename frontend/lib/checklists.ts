import type { ProjectType, Section } from "./types.ts";

/** The longest message that can be read at once, in characters */
export const MAX_INPUT = 15_000;

export interface Slot {
  section: Section;
  label: string;
  /** 1 changes the price, 2 blocks the start, 3 affects quality */
  rank: 1 | 2 | 3;
  ask: string;
  options?: string[];
  yesNo?: boolean;
  /** Finds a mention */
  cue?: RegExp;
  /** The client's words that already answer this, when they were filed under something else */
  said?: RegExp;
}

export const SECTIONS: Record<Section, string> = {
  overview: "Overview",
  deliverables: "Deliverables",
  features: "Features",
  content: "Content",
  timeline: "Timeline",
  budget: "Budget",
  constraints: "Constraints",
  done: "Definition of done",
};

export const TYPES: Record<ProjectType, string> = {
  website: "Website",
  webapp: "Web app",
  mobile: "Mobile app",
  branding: "Branding",
  video: "Video",
  content: "Content writing",
  marketing: "Marketing",
  other: "Something else",
};

const money = /(?:₹|rs\.?|inr|\$|usd)\s?\d[\d,.]*\s?(?:k|lakhs?|lacs?)?\b|\b\d[\d,.]*\s?(?:k|lakhs?|lacs?|rupees|dollars)\b/gi;
const dates = /\b(?:by|before|until|on)\s+(?:the\s+)?(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:(?:next|this)\s+)?\w+|(?:next|this)\s+\w+|diwali|holi|eid|christmas|new year|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)\b|\b(?:in|within)\s+\d+\s+(?:days?|weeks?|months?)\b/gi;

export const SLOTS: Record<string, Slot> = {
  deliverable: { section: "overview", label: "What is being made", rank: 1, ask: "What exactly do you need made?", cue: /\b(?:web\s?site|site|landing page|web app|dashboard|portal|mobile app|app|logo|branding|brand identity|reels?|videos?|articles?|blog posts?)\b/gi },
  purpose: { section: "overview", label: "Purpose and audience", rank: 1, ask: "What is it for?", options: ["Business or services", "Portfolio", "Online shop", "Something else"], cue: /\b(?:customers?|clients|students|our shop|our business|portfolio)\b/gi },
  features: { section: "features", label: "What visitors can do", rank: 1, ask: "Should visitors be able to do any of these?", options: ["Contact you", "Book", "Pay", "None of these"], cue: /\b(?:booking|bookings|payments?|online orders?|contact form|log ?in|search|chat)\b/gi },
  pages: { section: "deliverables", label: "Pages", rank: 1, ask: "Which pages do you need? For example Home, About, Services, Gallery, Contact.", cue: /\b(?:\d+\s+pages?|home ?page|about page|contact page|gallery|menu|services page|blog)\b/gi },
  budget: { section: "budget", label: "Budget", rank: 1, ask: "What budget have you set aside, in which currency, and is it fixed?", cue: money },
  deadline: { section: "timeline", label: "Deadline", rank: 2, ask: "What exact date do you need this by?", cue: dates },
  text: { section: "content", label: "Who writes the text", rank: 2, ask: "Who writes the text?", options: ["We will send it", "You write it", "We share it between us"], cue: /\b(?:content|copy|text)\b/gi },
  media: { section: "content", label: "Photos and logo", rank: 2, ask: "Do you have a logo and photos ready to send?", yesNo: true, cue: /\b(?:photos?|pictures?|images?|logo)\b/gi },
  domain: { section: "constraints", label: "Domain and hosting", rank: 2, ask: "Do you already own a domain name and hosting?", yesNo: true, cue: /\b(?:domain|hosting)\b/gi },
  style: { section: "constraints", label: "Style", rank: 3, ask: "Can you share two or three examples you like, and say what you like about each?" },
  contact: { section: "features", label: "How people get in touch", rank: 3, ask: "How should people reach you from the site?", options: ["Form", "Phone call", "WhatsApp", "Email"] },
  updates: { section: "content", label: "Who updates it later", rank: 3, ask: "After launch, who will update the content?", options: ["We will", "You will", "It will rarely change"] },
  revisions: { section: "done", label: "Revision rounds and approver", rank: 3, ask: "Who gives the final approval, and how many rounds of changes do you expect?", cue: /\b(?:revisions?|rounds? of changes)\b/gi },
  done: { section: "done", label: "Definition of done", rank: 3, ask: "What needs to be handed over for you to call this finished?" },

  users: { section: "overview", label: "Who uses it", rank: 1, ask: "Who will use it, and roughly how many people?", cue: /\b(?:\d+\s+)?(?:customers?|staff|admins?|drivers|students|members|users)\b/gi },
  tasks: { section: "features", label: "Main things people do in it", rank: 1, ask: "What are the three most important things a person should be able to do?", cue: /\b(?:track|manage|book|order|upload|report|reports|search|chat|notifications?)\b/gi },
  accounts: { section: "features", label: "Accounts and roles", rank: 1, ask: "Do people need to log in?", yesNo: true, cue: /\b(?:log ?in|sign ?up|accounts?|otp)\b/gi },
  payments: { section: "features", label: "Payments", rank: 1, ask: "Will it take payments?", yesNo: true, cue: /\b(?:payments?|upi|razorpay|stripe|checkout)\b/gi },
  integrations: { section: "constraints", label: "Connections to other tools", rank: 1, ask: "Does it need to connect to anything you already use?", cue: /\b(?:integrat\w+|google sheets|whatsapp|tally|excel|zoho)\b/gi },
  platforms: { section: "deliverables", label: "Platforms", rank: 1, ask: "Which phones should it run on?", options: ["Android", "iPhone", "Both"], cue: /\b(?:android|ios|iphone)\b/gi },
  data: { section: "content", label: "Existing data", rank: 2, ask: "Is there existing data to bring in?", yesNo: true, cue: /\b(?:existing data|spreadsheet|database)\b/gi },
  store: { section: "done", label: "App store publishing", rank: 2, ask: "Who owns the app store accounts it will be published under?", options: ["We do", "You do", "Not set up yet"], cue: /\b(?:play store|app store)\b/gi },
  support: { section: "done", label: "Support after launch", rank: 3, ask: "Who fixes problems after launch, and for how long?", cue: /\b(?:maintenance|support)\b/gi },

  assets: { section: "deliverables", label: "Items to design", rank: 1, ask: "Which items do you need? For example logo, colours, business card, packaging, social media kit.", cue: /\b(?:logo|business cards?|packaging|letterhead|brochure|banner)\b/gi },
  concepts: { section: "deliverables", label: "Number of concepts", rank: 1, ask: "How many first concepts do you want to choose from?", cue: /\b\d+\s+(?:concepts?|options?|designs?)\b/gi },
  name: { section: "content", label: "Final name and tagline", rank: 2, ask: "Is the name final, and is there a tagline?", cue: /\b(?:tagline|slogan|called|named)\b/gi },
  existing: { section: "constraints", label: "Existing brand material", rank: 2, ask: "Is there existing brand material that has to stay?", yesNo: true, cue: /\b(?:rebrand|current logo|old logo|redesign)\b/gi },
  usage: { section: "constraints", label: "Where it will be used", rank: 2, ask: "Where will this be used first?", options: ["Online", "Print", "Both"], cue: /\b(?:instagram|youtube|facebook|linkedin|print|tv)\b/gi },
  files: { section: "done", label: "Final files", rank: 2, ask: "Which file formats do you need at the end?", cue: /\b(?:mp4|png|svg|pdf|psd|ai files?|source files?)\b/gi },

  length: { section: "deliverables", label: "Length and number of videos", rank: 1, ask: "How many videos, and how long is each one?", cue: /\b\d+\s?(?:-\s?)?(?:sec(?:ond)?s?|min(?:ute)?s?)\b/gi },
  footage: { section: "content", label: "Footage", rank: 1, ask: "How much footage is there, and is all of it ready?", cue: /\b(?:raw footage|footage|clips|shoot)\b/gi },
  captions: { section: "features", label: "Captions and graphics", rank: 1, ask: "Do you want captions or animated graphics?", options: ["Captions", "Graphics", "Both", "Neither"], cue: /\b(?:captions?|subtitles?|animations?|graphics)\b/gi },
  format: { section: "deliverables", label: "Shape of the video", rank: 2, ask: "Which shape do you need?", options: ["Vertical 9:16", "Square 1:1", "Wide 16:9"], cue: /\b(?:vertical|horizontal|square|9:16|16:9)\b/gi },
  music: { section: "content", label: "Music and voice", rank: 2, ask: "Who chooses the music, and is there a voice over?", cue: /\b(?:music|song|voice ?over)\b/gi },
  script: { section: "content", label: "Script or story", rank: 2, ask: "Is there a script or a story to follow?", yesNo: true, cue: /\b(?:script|storyboard)\b/gi },

  volume: { section: "deliverables", label: "Number and length of pieces", rank: 1, ask: "How many pieces, and roughly how many words each?", cue: /\b\d[\d,]*\s+(?:articles?|posts?|blogs?|words)\b/gi },
  topics: { section: "content", label: "Topics", rank: 1, ask: "Are the topics decided, or should I propose them?", options: ["Decided", "Please propose"], cue: /\b(?:topics?|keywords?)\b/gi },
  research: { section: "content", label: "Research and sources", rank: 1, ask: "Will you give me source material or someone to interview?", yesNo: true, cue: /\b(?:research|interview|sources)\b/gi },
  seo: { section: "features", label: "Search keywords", rank: 2, ask: "Should it target specific search keywords?", yesNo: true, cue: /\bseo\b/gi },
  publish: { section: "done", label: "Who publishes it", rank: 2, ask: "Who uploads and publishes the finished pieces?", options: ["We will", "You will"], cue: /\b(?:publish|upload|wordpress)\b/gi },

  goals: { section: "overview", label: "Goal and how it is measured", rank: 1, ask: "What result do you want, and how will you measure it?", cue: /\b(?:leads|followers|sales|reach|traffic|enquiries)\b/gi },
  audience: { section: "overview", label: "Purpose and audience", rank: 1, ask: "Who is this for, and what should it do for them?", cue: /\b(?:customers?|clients|students|audience|for (?:my|our) \w+)\b/gi },
  channels: { section: "deliverables", label: "Channels", rank: 1, ask: "Which channels should this run on?", options: ["Instagram", "Facebook", "Google", "Other"], cue: /\b(?:instagram|facebook|google|youtube|linkedin|whatsapp|email)\b/gi },
  period: { section: "timeline", label: "One time or ongoing", rank: 1, ask: "Is this one time or every month, and for how long?", cue: /\b(?:monthly|per month|every month|weekly|one time|\d+ months?)\b/gi },
  adspend: { section: "budget", label: "Advertising money", rank: 1, ask: "How much will you spend on ads, apart from my fee?", cue: /\b(?:ad spend|ads? budget)\b/gi },
  access: { section: "constraints", label: "Access to accounts", rank: 2, ask: "Can you give me access to the accounts I will need?", yesNo: true, cue: /\b(?:access|password|admin)\b/gi },
  quantity: { section: "deliverables", label: "How many and what size", rank: 1, ask: "How many do you need, and in what size or length?", cue: /\b\d[\d,]*\s+(?!days?\b|weeks?\b|months?\b|years?\b|k\b|lakhs?\b|lacs?\b|rupees|dollars)[a-z]{3,}\b/gi },
  material: { section: "content", label: "What the client sends", rank: 2, ask: "What will you send me to work from, and when?", cue: /\b(?:files?|documents?|photos?|samples?|references?)\b/gi },

  // Only some kinds of project need these.
  current: { section: "overview", label: "Website today", rank: 2, ask: "Do you have a website now?", options: ["No, this is the first", "Yes, replace it", "Yes, add to it"], said: /\b(?:(?:current|existing|old|present) (?:web ?)?site|redesign\w*|revamp\w*|first (?:ever )?(?:web ?)?site|(?:no|don['’]t have an?|do not have an?) (?:web ?)?site)\b/i },
  language: { section: "features", label: "Languages", rank: 2, ask: "Which languages should it be in?" },
  found: { section: "features", label: "How people find it", rank: 3, ask: "How will people find the site?", said: /\b(?:seo|google (?:search|rank\w*)|rank on google|found on google)\b/i },

  situation: { section: "overview", label: "How it works today", rank: 2, ask: "How is this work done today?" },
  devices: { section: "deliverables", label: "Devices", rank: 2, ask: "Which devices will people use it on?", said: /\b(?:(?:on|from) (?:a |the |their |our |any )?(?:phones?|mobiles?|tablets?|ipads?|laptops?|computers?|desktops?)|mobile[- ]friendly|phone pe)\b/i },
  alerts: { section: "features", label: "Automatic messages", rank: 2, ask: "Should it send messages by itself?", said: /\b(?:reminders?|notifications?|notify|alerts?)\b/i },
  privacy: { section: "constraints", label: "Private information", rank: 2, ask: "Which private information will it hold?", said: /\b(?:patient (?:records?|data|files?)|medical records?|bank details|aadhaar|confidential|nda)\b/i },

  offline: { section: "features", label: "Use without internet", rank: 2, ask: "Does it have to work without internet?", said: /\b(?:offline|without (?:the )?(?:internet|network|wi-?fi)|(?:no|bad|poor|weak) (?:network|signal|internet))\b/i },
  phone: { section: "features", label: "Parts of the phone it uses", rank: 2, ask: "Which parts of the phone does it need?", said: /\b(?:camera|gps|live location|push notifications?|scan\w*|fingerprint)\b/i },
  admin: { section: "features", label: "Who runs it behind the scenes", rank: 2, ask: "Who looks after orders, users and content behind the app?", said: /\badmin (?:panel|side|page|dashboard|app)\b/i },
  income: { section: "overview", label: "How the app earns money", rank: 2, ask: "How should the app earn money?", said: /\b(?:subscriptions?|in-?app purchases?|free (?:app|to use)|commission|paid app)\b/i },

  mark: { section: "deliverables", label: "Kind of logo", rank: 2, ask: "What kind of logo do you have in mind?", said: /\b(?:word ?mark|monogram|initials|mascot|symbol|icon with)\b/i },
  colours: { section: "constraints", label: "Colours", rank: 3, ask: "Are there colours to use or to avoid?", said: /\b(?:colou?rs?|red|blue|green|yellow|gold|golden|pink|purple|orange|black and white|pastel)\b/i },
  rivals: { section: "overview", label: "Competitors", rank: 3, ask: "Which brands will customers compare you with?", said: /\b(?:competitors?|competition|rivals?)\b/i },

  kind: { section: "overview", label: "Kind of video", rank: 2, ask: "What kind of video is it?", said: /\b(?:reels?|shorts|advert\w*|commercial|explainer|wedding (?:film|video)|interviews?|podcast|vlogs?|tutorials?|testimonials?|trailer|teaser)\b/i },
  action: { section: "overview", label: "What viewers should do next", rank: 3, ask: "What should people do after watching?" },

  writing: { section: "deliverables", label: "Kind of writing", rank: 2, ask: "What kind of writing is it?", said: /\b(?:blogs?|articles?|web ?site (?:text|copy|content)|product descriptions?|captions?|newsletters?|emails?|case stud(?:y|ies)|scripts?|e-?books?)\b/i },
  byline: { section: "constraints", label: "Whose name is on it", rank: 2, ask: "Whose name will it be published under?", said: /\b(?:ghost ?writ\w*|by-?line|under (?:my|our|your) name)\b/i },

  offer: { section: "overview", label: "What to promote first", rank: 2, ask: "What should be promoted first?" },
  before: { section: "overview", label: "Tried so far", rank: 2, ask: "What have you tried so far?", said: /\b(?:(?:previous|last|old) (?:agency|campaigns?)|(?:we|i)(?:['’]ve| have)? (?:already )?(?:tried|ran|run) (?:some |a few )?(?:ads|campaigns?|posts))\b/i },
  area: { section: "constraints", label: "Area to reach", rank: 2, ask: "Where are the people you want to reach?", said: /\b(?:all over india|pan[- ]india|worldwide|local (?:customers|people|area)|near(?:by| us| our))\b/i },
  report: { section: "done", label: "Reports", rank: 3, ask: "How often do you want a report?", said: /\b(?:weekly|monthly) reports?\b/i },

  parts: { section: "timeline", label: "Delivery in parts", rank: 2, ask: "Do you need everything at once, or in parts?", said: /\b(?:in (?:parts|batches|phases|stages)|one by one|all at once)\b/i },

  place: { section: "constraints", label: "Remote or on site", rank: 2, ask: "Is this remote or on site? If it is on site, where?", cue: /\b(?:remote|on ?site|at (?:my|our) \w+)\b/gi },
};

// Within one rank, questions are asked in this order.
export const CHECKLISTS: Record<ProjectType, string[]> = {
  website: ["features", "pages", "purpose", "budget", "deliverable", "deadline", "text", "media", "domain", "current", "language", "style", "contact", "found", "updates", "revisions", "done"],
  webapp: ["tasks", "users", "accounts", "payments", "integrations", "budget", "deliverable", "deadline", "situation", "data", "privacy", "devices", "alerts", "domain", "style", "support", "revisions", "done"],
  mobile: ["tasks", "platforms", "users", "accounts", "payments", "budget", "deliverable", "deadline", "store", "offline", "phone", "admin", "income", "data", "style", "support", "revisions", "done"],
  branding: ["assets", "concepts", "audience", "budget", "deliverable", "deadline", "name", "existing", "usage", "mark", "files", "style", "colours", "rivals", "revisions", "done"],
  video: ["length", "footage", "captions", "audience", "budget", "deliverable", "deadline", "kind", "format", "language", "music", "script", "usage", "files", "style", "action", "revisions", "done"],
  content: ["volume", "topics", "audience", "research", "budget", "deliverable", "deadline", "writing", "language", "seo", "byline", "publish", "usage", "style", "revisions", "done"],
  marketing: ["goals", "channels", "period", "audience", "adspend", "budget", "deliverable", "deadline", "offer", "area", "before", "media", "text", "access", "style", "report", "revisions", "done"],
  other: ["quantity", "audience", "budget", "deliverable", "deadline", "material", "place", "parts", "privacy", "files", "style", "revisions", "done"],
};

/** How each field asks about a decision that other fields need too. The meaning stays the same, so the answers still match. */
export const ASKS: Record<ProjectType, Record<string, string | { ask: string; options: string[] }>> = {
  website: {
    budget: "How much do you want to spend on the website, in which currency, and is it fixed?",
    deliverable: "In one line, what kind of website do you need?",
    deadline: "On which date should the website be online?",
    text: "Who writes the text for the pages?",
    media: "Do you have a logo and photos ready for the website?",
    domain: "Do you already own a domain name and hosting?",
    language: "Which languages should the website be in?",
    style: "Which websites do you like, and what do you like about each?",
    revisions: "Who approves the pages, and how many rounds of changes do you expect?",
    done: "What should you have in hand when the website is finished?",
  },
  webapp: {
    tasks: "Which three jobs must people be able to get done in it?",
    users: "Who will work with it, and roughly how many people?",
    accounts: "Does everyone need their own login?",
    payments: "Should people be able to pay in it?",
    budget: "What budget is set aside for the first version, in which currency, and is it fixed?",
    deliverable: "Which work should the system take over?",
    deadline: "From which date do people have to work with it?",
    data: "Are there old records to bring into the system?",
    privacy: "Which private information will it hold?",
    domain: "Do you already have a web address and hosting for it?",
    style: "Which software do you find easy to use, and why?",
    support: "Who fixes problems once people work with it, and for how long?",
    revisions: "Who tests and approves each part, and how many rounds of changes do you expect?",
    done: "What do you need to receive before you call the system finished?",
  },
  mobile: {
    tasks: "What are the three most important things a person should do in the app?",
    users: "Who will install the app, and roughly how many people?",
    accounts: "Do people need an account to use the app?",
    payments: "Will people pay inside the app?",
    budget: "How much do you want to spend on the first version of the app, in which currency, and is it fixed?",
    deliverable: "In one line, what is the app for?",
    deadline: "On which date should people be able to download the app?",
    data: "Is there data that has to be in the app on the first day?",
    style: "Which apps do you enjoy using, and what do you like about them?",
    support: "Who keeps the app working after new phone updates, and for how long?",
    revisions: "Who tries out and approves the app, and how many rounds of changes do you expect?",
    done: "What do you need to receive when the app is finished?",
  },
  branding: {
    audience: "Who should notice the brand, and what should they think of it?",
    budget: "What is the budget for the design, without printing, and in which currency?",
    deliverable: "Is this a new brand, or a change to one you have?",
    deadline: "On which date do you need the final design files?",
    usage: "Where will people see the new design first?",
    files: "Which file formats do you or your printer need?",
    style: "Which logos do you like, and which ones do you dislike?",
    revisions: "Who chooses the final design, and how many rounds of changes do you expect?",
    done: "What should be in the final design package?",
  },
  video: {
    audience: "Who should watch it, and what should they remember?",
    budget: "What is the budget for the video, in which currency, and does it include filming?",
    deliverable: "What is the video about?",
    deadline: "On which date must the video be ready to show?",
    language: "Which languages are spoken or written in the video?",
    usage: { ask: "Where will the video be shown first?", options: ["Instagram or Facebook", "YouTube", "Our website", "At an event"] },
    files: "Which versions of the video do you need at the end?",
    style: "Which videos do you like, and what do you like about the way they are made?",
    revisions: "Who approves the cut, and how many rounds of changes do you expect?",
    done: "What do you need to receive to call the video finished?",
  },
  content: {
    audience: "Who will read it, and what should they do afterwards?",
    budget: "What is the budget, for each piece or each month, and in which currency?",
    deliverable: "What do you need written?",
    deadline: "On which date do you need the first text?",
    language: "Which languages should I write in?",
    usage: { ask: "Where will the texts appear first?", options: ["Our website", "Social media", "Email", "Print"] },
    style: "Which brand or writer sounds the way you want to sound?",
    revisions: "Who reads and approves the drafts, and how many rounds of changes do you expect?",
    done: "How should the finished texts reach you?",
  },
  marketing: {
    audience: "Who do you want as a customer?",
    budget: "What is the budget for my work, without the ad money, and in which currency?",
    deliverable: "What should I take care of: posts, ads, both or something else?",
    deadline: "On which date should the campaign start?",
    media: "Do you have a logo and photos I can use in posts and ads?",
    text: "Who writes the posts and ads?",
    style: "Whose posts or ads do you like, and why?",
    revisions: "Who approves posts before they go out, and how many rounds of changes do you expect?",
    done: "What do you want to have when the campaign ends?",
  },
  other: {
    audience: "Who will use the result, and what for?",
    budget: "What budget have you set aside for this work, in which currency, and is it fixed?",
    deliverable: "What exactly do you need done?",
    deadline: "On which date do you need the finished work?",
    privacy: "Which private information is in the material?",
    files: "In which format do you need the result?",
    style: "Can you show me an example of how the result should look?",
    revisions: "Who checks the result, and how many rounds of corrections do you expect?",
    done: "How will we both know that the work is complete?",
  },
};
/** The question and its options for this field */
export function askOf(type: ProjectType, slot: string) {
  const own = ASKS[type][slot], std = SLOTS[slot];
  return typeof own === "object" ? { text: own.ask, options: own.options } : { text: own ?? std.ask, options: std.options, yesNo: std.yesNo };
}
/** The fields that ask exactly this, or undefined when the freelancer or a model worded the question */
export const askedBy = (slot: string, text: string) => {
  const types = (Object.keys(TYPES) as ProjectType[]).filter((t) => askOf(t, slot).text === text);
  return types.length || text === SLOTS[slot].ask ? types : undefined;
};

/** What to propose when the freelancer would rather assume than ask. Nobody can safely assume a budget, a date or a purpose. */
export const ASSUME: Record<string, string> = {
  features: "A contact form only, with no booking or online payment.",
  pages: "Five pages: Home, About, Services, Gallery and Contact.",
  text: "You send the final text.",
  media: "You send the logo and photos.",
  domain: "You own the domain and hosting, or buy them in your name.",
  style: "I choose the style and show you one sample before I do the rest.",
  contact: "A contact form and a phone link.",
  updates: "The content rarely changes, so there is no editing dashboard.",
  revisions: "One person approves the work, and two rounds of changes are included.",
  done: "The work is finished when you approve the agreed items.",
  accounts: "Nobody needs to log in.",
  payments: "No online payments in the first version.",
  integrations: "No connections to other tools in the first version.",
  platforms: "Android first.",
  data: "There is no existing data to bring in.",
  store: "You own the app store accounts.",
  support: "I fix faults for 30 days after launch.",
  concepts: "Two first concepts to choose from.",
  name: "The name is final and there is no tagline.",
  existing: "Nothing from the old brand has to stay.",
  files: "Ready to use files, without the source files.",
  footage: "You send all the footage before I start.",
  captions: "Captions, without animated graphics.",
  format: "Vertical 9:16.",
  music: "I choose licence free music, with no voice over.",
  script: "There is no script. I build the story from the footage.",
  topics: "You send the topics.",
  research: "I use public sources only.",
  seo: "No specific search keywords.",
  publish: "You publish the finished pieces.",
  adspend: "You pay for the ads directly, apart from my fee.",
  access: "You give me access to the accounts before I start.",
  place: "The work is remote.",
  current: "There is no website yet, so nothing has to be moved.",
  language: "One language, the one you write to me in.",
  found: "People come through links you share. Work on Google results is separate.",
  devices: "It works on computers and phones, in the browser.",
  alerts: "No automatic messages in the first version.",
  offline: "It needs an internet connection.",
  phone: "It does not use the camera or the location.",
  admin: "You look after it yourself on a simple admin page.",
  income: "The app is free to use.",
  mark: "A symbol together with the name.",
  colours: "I choose the colours and show them with the first concepts.",
  byline: "It is published under your name.",
  report: "One short report a month.",
  parts: "I deliver everything at once.",
};

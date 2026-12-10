import type { ProjectType, Section } from "./types.ts";

export interface Slot {
  section: Section;
  label: string;
  /** 1 changes the price, 2 blocks the start, 3 affects quality */
  rank: 1 | 2 | 3;
  ask: string;
  options?: string[];
  yesNo?: boolean;
  /** Finds a mention in rules only mode */
  cue?: RegExp;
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
};

// Within one rank, questions are asked in this order.
export const CHECKLISTS: Record<ProjectType, string[]> = {
  website: ["features", "pages", "purpose", "budget", "deliverable", "deadline", "text", "media", "domain", "style", "contact", "updates", "revisions", "done"],
  webapp: ["tasks", "users", "accounts", "payments", "integrations", "budget", "deliverable", "deadline", "data", "domain", "style", "support", "revisions", "done"],
  mobile: ["tasks", "platforms", "users", "accounts", "payments", "budget", "deliverable", "deadline", "store", "data", "style", "support", "revisions", "done"],
  branding: ["assets", "concepts", "budget", "deliverable", "deadline", "name", "existing", "usage", "files", "style", "revisions", "done"],
  video: ["length", "footage", "captions", "budget", "deliverable", "deadline", "format", "music", "script", "usage", "files", "style", "revisions", "done"],
  content: ["volume", "topics", "research", "budget", "deliverable", "deadline", "seo", "publish", "usage", "style", "revisions", "done"],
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
};

import { CHECKLISTS, SLOTS } from "./checklists.ts";
import type { ProjectType, Section } from "./types.ts";

type Home = Section | Partial<Record<ProjectType | "else", string>>;

/**
 * Everything BriefReady's own reader can recognise. The order is the order of the trained weights,
 * so add new topics at the end and run npm run train.
 * A topic lands in the checklist slot of the same name when the project has one. If not, `home` says where.
 */
export const TOPICS: Record<string, { label: string; home: Home }> = {
  deliverable: { label: "What is being made", home: "overview" },
  about: { label: "About the client", home: "overview" },
  situation: { label: "How it works today", home: "overview" },
  audience: { label: "Who it is for", home: { website: "purpose", webapp: "users", mobile: "users", else: "own:overview" } },
  goals: { label: "Goal", home: "overview" },
  features: { label: "Feature", home: { webapp: "tasks", mobile: "tasks", else: "own:features" } },
  accounts: { label: "Accounts and login", home: { website: "features", else: "own:features" } },
  payments: { label: "Payments", home: { website: "features", else: "own:features" } },
  integrations: { label: "Connections to other tools", home: "constraints" },
  pages: { label: "Pages", home: "deliverables" },
  contact: { label: "How people get in touch", home: "features" },
  budget: { label: "Budget", home: "budget" },
  payterms: { label: "How they want to pay", home: "budget" },
  adspend: { label: "Advertising money", home: "budget" },
  deadline: { label: "Deadline", home: "timeline" },
  period: { label: "One time or ongoing", home: "timeline" },
  availability: { label: "When the client is available", home: "timeline" },
  quantity: { label: "How many and how long", home: { video: "length", content: "volume", else: "own:deliverables" } },
  format: { label: "Size or shape", home: "deliverables" },
  concepts: { label: "First concepts", home: "deliverables" },
  assets: { label: "Items to design", home: "deliverables" },
  platforms: { label: "Where it has to work", home: "deliverables" },
  store: { label: "App store publishing", home: "done" },
  text: { label: "Who writes the text", home: "content" },
  media: { label: "Photos and logo", home: "content" },
  material: { label: "What the client sends", home: "content" },
  data: { label: "Existing data", home: "content" },
  footage: { label: "Footage", home: "content" },
  captions: { label: "Captions and graphics", home: "features" },
  music: { label: "Music and voice", home: "content" },
  script: { label: "Script or story", home: "content" },
  topics: { label: "Topics", home: "content" },
  research: { label: "Research and sources", home: "content" },
  seo: { label: "Being found on Google", home: "features" },
  channels: { label: "Channels", home: { video: "usage", branding: "usage", content: "usage", else: "own:constraints" } },
  usage: { label: "Where it will be used", home: "constraints" },
  language: { label: "Languages", home: "features" },
  style: { label: "Style", home: "constraints" },
  existing: { label: "What has to stay", home: "constraints" },
  avoid: { label: "Not wanted", home: "constraints" },
  domain: { label: "Domain and hosting", home: "constraints" },
  access: { label: "Access to accounts", home: "constraints" },
  place: { label: "Remote or on site", home: "constraints" },
  rules: { label: "Rules to follow", home: "constraints" },
  updates: { label: "Who updates it later", home: "content" },
  support: { label: "Support after launch", home: "done" },
  revisions: { label: "Changes and approval", home: "done" },
  files: { label: "Final files", home: "done" },
  done: { label: "Definition of done", home: "done" },
  publish: { label: "Who publishes it", home: "done" },
  name: { label: "Name and tagline", home: "content" },
  ask: { label: "Asked of you", home: "overview" },
  aside: { label: "Not part of the project", home: "overview" },
};

export const TOPIC_IDS = Object.keys(TOPICS);
export const TYPE_IDS = Object.keys(CHECKLISTS) as ProjectType[];

/** Where a topic is filed for this type of project */
export function slotFor(topic: string, type: ProjectType) {
  if (SLOTS[topic] && CHECKLISTS[type].includes(topic)) return topic;
  const { home } = TOPICS[topic];
  return typeof home === "string" ? `own:${home}` : home[type] ?? home.else!;
}

/** The topic a filed point teaches. Undefined when the slot could hold several. */
export function topicOf(slot: string, type: ProjectType, label = "") {
  const named = TOPIC_IDS.find((t) => TOPICS[t].label === label);
  if (named || TOPICS[slot]) return named ?? slot;
  return TOPIC_IDS.find((t) => t !== "aside" && slotFor(t, type) === slot && !slot.startsWith("own:"));
}

export type ProjectType = "website" | "webapp" | "mobile" | "branding" | "video" | "content" | "marketing" | "other";

export type Section =
  | "overview" | "deliverables" | "features" | "content"
  | "timeline" | "budget" | "constraints" | "done";

/** "added" is a fact the freelancer typed. It is never shown as something the client said. */
export type Status = "confirmed" | "unclear" | "missing" | "added";

/**
 * What the analyse endpoint returns. This is the contract with the backend.
 * Missing items are deliberately absent: they come from the checklist, not from the model.
 */
export interface Extraction {
  /** "own" is BriefReady's own model. "rules" is only in drafts saved by older versions. */
  engine: "own" | "model" | "rules" | "sample";
  projectType: ProjectType;
  points: ExtractedPoint[];
  /** Word for word parts that say nothing about the project, such as a greeting */
  asides?: string[];
  /** Decisions this project needs that the checklist does not have */
  gaps?: { section: Section; label: string; affects: "price" | "start" | "quality"; why: string; question: Ask }[];
  guide?: Guide;
  /** The reader says this message is not a request for work at all */
  notRequest?: boolean;
}

export interface Ask { text: string; options?: string[]; yesNo?: boolean }

/** Advice for the freelancer. Never shown as something the client said. */
export interface Guide {
  title: string;
  /** What the client wants, in plain words. Sentences with a figure the client never wrote are removed. */
  summary: string;
  plan: { stage: string; tasks: string[] }[];
  /** What the client has to send or decide */
  needs: string[];
  /** Worth stating as not included */
  excluded: string[];
  /** How both sides can tell it is finished */
  checks: string[];
  risks: { title: string; why: string; action: string; quotes: string[] }[];
}

/** Written by a large model when the pages are finished */
export interface Report {
  guide: Guide;
  /** Not set when it broke a rule, see checkReport */
  letter?: string;
  /** Ids of the library notes it used */
  used: string[];
  /** Set when a free model wrote it: the client's words behind each note it chose. The plan is then the built-in one. */
  proof?: Record<string, string>;
  /** The facts it was written for. After a change it is no longer shown. */
  key: string;
  /** The same for the prices, terms and style in the letter */
  reply: string;
}

/** An extra decision, with its own slot like "own:features:g2" */
export interface Gap extends Ask { slot: string; label: string; rank: 1 | 2 | 3; why: string }

export interface ExtractedPoint {
  /** A slot id from checklists.ts */
  slot: string;
  label: string;
  /** What is confirmed. May not say more than the quotes do. */
  value?: string;
  status: "confirmed" | "unclear";
  /** Copied word for word from the request */
  quotes: string[];
  /** One line, shown for unclear points */
  reason?: string;
  /** What a vague word could mean. Offered to the client, never assumed. */
  meanings?: string[];
  /** Separate deliverables for the checklist, e.g. one per page */
  items?: string[];
  /** Replaces the slot's standard question */
  question?: Ask;
  /** Said plainly, but the reader is not sure enough. The freelancer can confirm it in one click. */
  plain?: boolean;
}

export interface Span { start: number; end: number }

export interface Point extends Omit<ExtractedPoint, "status"> {
  id: string;
  status: Status;
  spans: Span[];
  source: "request" | "reply" | "you";
  /** The freelancer relabelled this point */
  changed?: boolean;
  /** Client wording to go back to after an edit */
  original?: Point;
  /** The figure, when the only thing open is a word like "around". Lenient mode accepts it. */
  approx?: string;
  /** Evidence for points settled by a client reply */
  answer?: { question: string; text: string };
  /** The freelancer ticked or wrote down this answer, so it has no quotes: these are not the client's exact words. */
  noted?: boolean;
}

export interface Question extends Ask {
  id: string;
  /** null for a question the freelancer wrote */
  slot: string | null;
  /** In the list to send. Seven at most. */
  on: boolean;
  /** Taken out by the freelancer, so it comes back only when they add it */
  removed?: boolean;
  /** What to propose in place of asking. Empty means always ask. */
  assume?: string;
}

/** What was ticked and written in the steps */
export interface Form {
  /** The questions as they were at the start, so a page does not change while it is filled in */
  list: Question[];
  /** Ids of points to agree with on the first page */
  plain: string[];
  /** One past the last page is the result */
  step: number;
  /** The result was opened, so the reader has learned from the first page */
  done?: boolean;
  /** `made` are the points an answer added and `was` the ones it replaced, so it can be taken back. */
  answers: Record<string, { picked: string[]; text: string; made: string[]; was: Point[] }>;
}

/** A ready made offer from the freelancer. Its letter is its place in the list. */
export interface Package { name: string; summary: string; price: string }

export interface Draft {
  text: string;
  engine: Extraction["engine"];
  type: ProjectType;
  /** Everything except missing items, which are derived */
  points: Point[];
  /** Checklist slots the freelancer said this project does not need */
  skipped: string[];
  questions: Question[];
  /** The numbered list as last copied, so replies match what the client received */
  sent: Question[] | null;
  /** The packages that went out with that list */
  offered?: Package[] | null;
  /** Accept approximate figures */
  lenient?: boolean;
  /** Propose an assumption in place of each question that has one */
  assuming?: boolean;
  /** Add the packages to the message */
  offer?: boolean;
  /** What the reply says about the price. Not set means BriefReady picks. See priceOf in reply.ts. */
  quote?: string;
  /** The reply as the freelancer rewrote it */
  letter?: string;
  /** Not in brief links. Whoever opens one sees the result. */
  form?: Form;
  /** The freelancer chose the project type */
  typed?: boolean;
  log: string[];
  /** Points discarded because their quote is not in the request */
  dropped: number;
  gaps?: Gap[];
  guide?: Guide;
  /** Use guideOf and letterOf, which leave out an outdated one. */
  report?: Report;
  /** Parts of the message that need no place in the brief */
  asides?: Span[];
  /** Parts the freelancer put aside themselves. The reader's own asides live above; these are a decision, not a guess,
   * so they stay out of the leftover text even when they are worded as an ask. A draft or a link saved before the two
   * were separated keeps its dismissals in `asides`, so one worded as an ask is offered again, once. */
  ignored?: Span[];
  /** Why another reader than the chosen one read this message */
  why?: string;
  /** What the AI's second reading changed (Round 3, I2) */
  second?: import("./second.ts").Second;
  /** Which readers say this is not a request for work. The brief waits until the freelancer says it is. */
  notRequest?: ("ours" | "ai")[];
  /** The freelancer said it is a request after all */
  asRequest?: boolean;
}

export type ProjectType = "website" | "webapp" | "mobile" | "branding" | "video" | "content";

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
  engine: "model" | "rules" | "sample";
  projectType: ProjectType;
  points: ExtractedPoint[];
}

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
  question?: { text: string; options?: string[]; yesNo?: boolean };
  /** Rules only mode: a plain number, date or name that the freelancer can confirm in one click */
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
}

export interface Question {
  id: string;
  /** null for a question the freelancer wrote */
  slot: string | null;
  text: string;
  options?: string[];
  yesNo?: boolean;
  /** In the list to send. Seven at most. */
  on: boolean;
  /** What to propose in place of asking. Empty means always ask. */
  assume?: string;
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
  /** The freelancer chose the project type */
  typed?: boolean;
  log: string[];
  /** Points discarded because their quote is not in the request */
  dropped: number;
}

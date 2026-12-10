/**
 * BriefReady shared data contract.
 *
 * Owner: Gagandeepsingh. Changes only after a group message and an OK from
 * Suhan and Stuti. Pure types and constants: no runtime dependencies, so the
 * browser, the API route, the rules engine and the tests can all import it.
 *
 * Items marked PROPOSED are not in the build plan's section 5. They fill a gap
 * the plan implies (for example, the API takes `prescanHits` but the plan never
 * defines their shape). Accept, change or remove each one at review.
 */

// ---------------------------------------------------------------------------
// Limits (shared by client and server so both enforce the same numbers)
// ---------------------------------------------------------------------------

/** Input is rejected above this many characters, on the client and the server. */
export const MAX_INPUT_CHARS = 6000;

/** At most this many numbered questions are shown; the rest go under "More things to ask later". */
export const MAX_QUESTIONS = 7;

/** Every question offers between these many answer options. */
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 5;

// ---------------------------------------------------------------------------
// Enumerations. Each is a const array plus a type, so Zod schemas can reuse
// the arrays (z.enum(LABELS)) without repeating the values.
// ---------------------------------------------------------------------------

export const LABELS = ["confirmed", "unclear", "missing"] as const;
export type Label = (typeof LABELS)[number];

export const PROJECT_TYPES = [
  "website",
  "webApp",
  "mobileApp",
  "branding",
  "video",
  "contentWriting",
] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

/** Sort order for questions: price first, then start, then quality. */
export const PRIORITIES = ["price", "start", "quality"] as const;
export type Priority = (typeof PRIORITIES)[number];

/** Where a point came from. `clientReply` is added in Round 3 (I2), not now. */
export const POINT_SOURCES = ["request", "user"] as const;
export type PointSource = (typeof POINT_SOURCES)[number];

export const BRIEF_KEYS = [
  "overview",
  "deliverables",
  "features",
  "content",
  "timeline",
  "budget",
  "constraints",
  "done",
] as const;
export type BriefKey = (typeof BRIEF_KEYS)[number];

export const BRIEF_FIELD_STATUSES = ["confirmed", "toBeConfirmed"] as const;
export type BriefFieldStatus = (typeof BRIEF_FIELD_STATUSES)[number];

export const CHECKLIST_STATUSES = ["agreed", "tbc"] as const;
export type ChecklistStatus = (typeof CHECKLIST_STATUSES)[number];

export const MODES = ["full", "rulesOnly"] as const;
export type Mode = (typeof MODES)[number];

/** PROPOSED. Lexicon categories from the plan's lexicon section. */
export const VAGUE_CATEGORIES = [
  "quality", // modern, clean, simple, professional
  "speed", // ASAP, quickly, urgent, soon
  "amount", // some, a few, around, approx
  "comparison", // like + brand, similar to, inspired by
  "openScope", // etc, and so on, basic, full, everything
  "hedge", // maybe, probably, later, if possible
] as const;
export type VagueCategory = (typeof VAGUE_CATEGORIES)[number];

// ---------------------------------------------------------------------------
// Core objects shown to the user
// ---------------------------------------------------------------------------

/**
 * One point in the review panel.
 *
 * Positions: the server returns `start`/`end` in the MASKED text. The browser
 * converts them to the ORIGINAL text with Suhan's mapping function before
 * rendering. `end` is exclusive, as in String.prototype.slice.
 */
export interface Point {
  id: string;
  label: Label;
  /** The point in plain words. */
  text: string;
  /** Exact words from the request. Absent for `missing`. */
  quote?: string;
  start?: number;
  end?: number;
  /** Plain reason a client would understand, e.g. why it is Unclear. */
  reason?: string;
  /** Checklist slot this point covers, e.g. "website03". */
  slotId?: string;
  source: PointSource;
  /** True only when the verifier found the quote. Never true for user additions. */
  quoteChecked: boolean;
  /** Set by any user edit; drives the "Changed by you" footer. */
  changedByUser: boolean;
}

export interface Question {
  /** 1 to MAX_QUESTIONS. */
  number: number;
  text: string;
  /** MIN_OPTIONS to MAX_OPTIONS options. */
  options: string[];
  priority: Priority;
  /** Set when the question comes from a Missing slot. */
  slotId?: string;
  /** Set when the question comes from an Unclear point. */
  pointId?: string;
}

export interface BriefField {
  key: BriefKey;
  value: string;
  status: BriefFieldStatus;
  /** For "To be confirmed, see question N". */
  questionNumber?: number;
  source: PointSource;
}

export interface ChecklistItem {
  text: string;
  status: ChecklistStatus;
  ticked: boolean;
  slotId?: string;
}

// ---------------------------------------------------------------------------
// API: POST /api/analyse
// ---------------------------------------------------------------------------

/** PROPOSED. One lexicon hit found by the prescan, positions in the masked text. */
export interface PrescanHit {
  term: string;
  category: VagueCategory;
  start: number;
  end: number;
}

/** PROPOSED name; the shape is the plan's request body. */
export interface AnalyseRequest {
  maskedText: string;
  prescanHits: PrescanHit[];
  /** Only used in rules only mode, when the user picks the project type. */
  chosenTypes?: ProjectType[];
}

export interface AnalyseResult {
  mode: Mode;
  projectTypes: ProjectType[];
  /** 0 to 1. */
  typeConfidence: number;
  points: Point[];
  /** The numbered questions, at most MAX_QUESTIONS. */
  questions: Question[];
  /**
   * PROPOSED. Candidates beyond the first MAX_QUESTIONS, for the collapsed
   * "More things to ask later" list. The plan describes this list but gives
   * it no field. These carry no meaningful `number` until promoted; use 0.
   */
  laterQuestions?: Question[];
  brief: BriefField[];
  checklist: ChecklistItem[];
  /** User-safe messages, e.g. that rules only mode was used. Never raw errors. */
  warnings: string[];
}

/** PROPOSED. Body of 400 and 429 responses: a message safe to show as is. */
export interface ApiError {
  error: string;
}

// ---------------------------------------------------------------------------
// Internal: model output, before the verifier
// ---------------------------------------------------------------------------

/** The model never proposes `missing`; only code decides what is Missing. */
export type SuggestedLabel = Exclude<Label, "missing">;

export interface DraftQuestion {
  text: string;
  /** 2 to 4 plain options, per prompt rule 6. */
  options: string[];
}

export interface Proposal {
  text: string;
  quote: string;
  suggestedLabel: SuggestedLabel;
  slotId?: string;
  reason?: string;
  /** Required for `unclear` proposals by the prompt; optional in the type. */
  draftQuestion?: DraftQuestion;
}

export interface ModelOutput {
  projectTypes: ProjectType[];
  typeConfidence: number;
  proposals: Proposal[];
}

// ---------------------------------------------------------------------------
// Checklists (Siddhant writes the data, Suhan's slot check reads it)
// ---------------------------------------------------------------------------

export interface Slot {
  /** e.g. "website01". */
  id: string;
  projectType: ProjectType;
  label: string;
  /** 8 to 15 keywords, including Indian English forms (rs, ₹, lakh, k). */
  keywords: string[];
  question: string;
  /** 2 to 5 options, the last being "Something else". */
  options: string[];
  priority: Priority;
  critical: boolean;
  briefKey: BriefKey;
}

// ---------------------------------------------------------------------------
// Test set label files (Siddhant and Shashwat)
// ---------------------------------------------------------------------------

export interface LabelledVagueWord {
  word: string;
  start: number;
  end: number;
}

export interface LabelFile {
  id: string;
  text: string;
  projectTypes: ProjectType[];
  /** Quotes the labeller accepts as Confirmed. */
  confirmed: string[];
  vagueWords: LabelledVagueWord[];
  missingSlots: string[];
  labeller: string;
}

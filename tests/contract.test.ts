import { describe, expect, it } from "vitest";
import {
  BRIEF_KEYS,
  LABELS,
  MAX_INPUT_CHARS,
  MAX_QUESTIONS,
  PRIORITIES,
  PROJECT_TYPES,
} from "@/lib/contract";

// Guards the values every member builds against. If one of these fails,
// someone changed contract.ts without the agreed review.
describe("contract constants", () => {
  it("keeps the limits from the build plan", () => {
    expect(MAX_INPUT_CHARS).toBe(6000);
    expect(MAX_QUESTIONS).toBe(7);
  });

  it("has exactly three labels", () => {
    expect(LABELS).toEqual(["confirmed", "unclear", "missing"]);
  });

  it("orders priorities price, then start, then quality", () => {
    expect(PRIORITIES).toEqual(["price", "start", "quality"]);
  });

  it("covers the six project types", () => {
    expect(PROJECT_TYPES).toHaveLength(6);
  });

  it("has the eight brief fields in display order", () => {
    expect(BRIEF_KEYS).toEqual([
      "overview", "deliverables", "features", "content",
      "timeline", "budget", "constraints", "done",
    ]);
  });
});

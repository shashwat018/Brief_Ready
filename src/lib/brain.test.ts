import assert from "node:assert/strict";
import { test } from "vitest";
import { NO_LESSONS, projectType, segments } from "./brain.ts";
import { clientOnly } from "./lexicon.ts";
import { loadWeights } from "./own.ts";
import { mask } from "./review.ts";

const reader = { weights: await loadWeights(), lessons: NO_LESSONS };
const typeOf = (message: string) => {
  const text = clientOnly(mask(message));
  return projectType(segments(text, reader), reader).type;
};

/**
 * Publicity work. A client writes "PR", and before training/phrases.txt had these words the reader
 * filed it under content writing or branding, so the plan talked about outlines and sources.
 */
test("it reads publicity work as marketing", () => {
  for (const message of [
    "Hey I need a high quality idea for the PR of my product which is a flashlight",
    "I need a PR campaign for my new flashlight brand",
    "we need a press release for our new flashlight",
    "looking for someone to handle publicity for our product launch",
    "need help with public relations for our startup",
    "we want media coverage for our launch",
  ]) assert.equal(typeOf(message), "marketing", message);
});

/** The same words must not pull the other kinds of project towards marketing. */
test("it still reads the other kinds of project", () => {
  for (const [message, type] of [
    ["I want a modern website for my bakery, budget around 25k", "website"],
    ["we need a mobile friendly website for our clinic", "website"],
    ["a responsive website for our shop", "website"],
    ["need a dashboard to manage our inventory", "webapp"],
    ["we want an android app for our customers", "mobile"],
    ["need a logo and packaging for my coffee brand", "branding"],
    ["we need a 30 second reel for instagram", "video"],
    ["we need 10 blog articles about travel", "content"],
    ["looking for a copywriter for our website copy", "content"],
    ["need someone to run our instagram ads", "marketing"],
    ["I need a document translated into Tamil", "other"],
  ] as const) assert.equal(typeOf(message), type, message);
});

import assert from "node:assert/strict";
import { test } from "vitest";
import { pointsInRange } from "./review.ts";
import type { Point } from "./types.ts";

/** I1b. Three points on one message: "Five pages" 0-10, "a gallery" 15-24, "by Diwali" 30-39. */
const POINTS = [
  { id: "p0", spans: [{ start: 0, end: 10 }] },
  { id: "p1", spans: [{ start: 15, end: 24 }] },
  { id: "p2", spans: [{ start: 30, end: 39 }] },
] as unknown as Point[];

test("I1b: a selection names every point whose evidence lies inside it", () => {
  assert.deepEqual(pointsInRange(POINTS, 0, 10), ["p0"]);
  assert.deepEqual(pointsInRange(POINTS, 0, 24), ["p0", "p1"]);
  assert.deepEqual(pointsInRange(POINTS, 0, 39), ["p0", "p1", "p2"]);
  assert.deepEqual(pointsInRange(POINTS, 25, 29), []);
});

test("I1b: a part of a quote is enough, and the selection may be dragged backwards", () => {
  assert.deepEqual(pointsInRange(POINTS, 3, 5), ["p0"]);
  assert.deepEqual(pointsInRange(POINTS, 24, 3), ["p0", "p1"]);
});

test("I1b: touching at one character is not overlapping, and an empty selection lights nothing", () => {
  assert.deepEqual(pointsInRange(POINTS, 10, 15), []);
  assert.deepEqual(pointsInRange(POINTS, 10, 10), []);
  assert.deepEqual(pointsInRange(POINTS, 9, 15), ["p0"]);
});

test("I1b: a point with no evidence is never lit", () => {
  const none = [{ id: "p9", spans: [] }] as unknown as Point[];
  assert.deepEqual(pointsInRange(none, 0, 100), []);
});

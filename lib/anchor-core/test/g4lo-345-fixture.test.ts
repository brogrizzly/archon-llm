import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { digestJson } from "../src/index.js";

/**
 * Geometry-only fixture: checks a six-coordinate displacement whose only
 * nonzero components are x=3 m and y=4 m. It does not evaluate G4LO's
 * unresolved numerator or Pi operator and does not authorize a state change.
 */
const fixture = {
  label: "G4LO geometry fixture only — 3-4-5 displacement and replay",
  baseRevision: 4,
  proposalId: "fixture-displacement-345",
  reference: { x: 0, y: 0, t: 0, d: 0, a: 0, e: 0 },
  proposed: { x: 3, y: 4, t: 0, d: 0, a: 0, e: 0 },
  units: { x: "m", y: "m", t: "fixture-unit", d: "fixture-unit", a: "fixture-unit", e: "fixture-unit" },
  scales: { x: 1, y: 1, t: 1, d: 1, a: 1, e: 1 },
} as const;

function evaluateGeometryFixture() {
  const keys = ["x", "y", "t", "d", "a", "e"] as const;
  const normalizedDeltas = Object.fromEntries(
    keys.map((key) => [
      key,
      (fixture.proposed[key] - fixture.reference[key]) / fixture.scales[key],
    ]),
  );
  const denominator = Math.sqrt(
    keys.reduce((sum, key) => sum + normalizedDeltas[key] ** 2, 0),
  );
  const replayRecord = {
    fixture: fixture.label,
    baseRevision: fixture.baseRevision,
    proposalId: fixture.proposalId,
    normalizedDeltas,
    denominator,
  };
  return { ...replayRecord, replayDigest: digestJson(replayRecord) };
}

describe("separately labeled G4LO 3-4-5 geometry fixture", () => {
  it("computes a 5-unit displacement without resolving G4LO semantics", () => {
    const result = evaluateGeometryFixture();
    assert.deepEqual(result.normalizedDeltas, {
      x: 3,
      y: 4,
      t: 0,
      d: 0,
      a: 0,
      e: 0,
    });
    assert.equal(result.denominator, 5);
    assert.match(result.replayDigest, /^[a-f0-9]{64}$/);
  });

  it("replays the same fixture deterministically from the same base", () => {
    assert.deepEqual(evaluateGeometryFixture(), evaluateGeometryFixture());
  });
});

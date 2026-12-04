import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateG4loDisplacementFixture,
  G4LO_DISPLACEMENT_FIXTURE,
} from "../src/index.js";

describe("editable G4LO displacement fixture", () => {
  it("calculates the normalized 3-4-5 denominator with declared fixed coordinates", () => {
    const result = calculateG4loDisplacementFixture(3, 4);
    assert.equal(result.denominator, 5);
    assert.equal(result.isNoOp, false);
    assert.deepEqual(result.reference, { x: 0, y: 0, t: 0, d: 0, a: 0, e: 0 });
    assert.deepEqual(result.proposed, { x: 3, y: 4, t: 0, d: 0, a: 0, e: 0 });
    assert.deepEqual(result.normalizedDeltas, {
      x: 3,
      y: 4,
      t: 0,
      d: 0,
      a: 0,
      e: 0,
    });
    assert.deepEqual(G4LO_DISPLACEMENT_FIXTURE.scales, {
      x: 1,
      y: 1,
      t: 1,
      d: 1,
      a: 1,
      e: 1,
    });
  });

  it("returns an explicit zero-displacement no-op without dividing by zero", () => {
    const result = calculateG4loDisplacementFixture(0, 0);
    assert.equal(result.denominator, 0);
    assert.equal(result.isNoOp, true);
  });

  it("supports negative and fractional movement without changing the fixture scales", () => {
    const negative = calculateG4loDisplacementFixture(-3, 4);
    assert.equal(negative.denominator, 5);
    assert.equal(negative.normalizedDeltas.x, -3);
    assert.equal(negative.normalizedDeltas.y, 4);
    const fractional = calculateG4loDisplacementFixture(0.5, 0.5);
    assert.equal(fractional.denominator, Math.sqrt(0.5));
  });

  it("rejects non-finite or out-of-range input", () => {
    assert.throws(() => calculateG4loDisplacementFixture(Number.NaN, 1), RangeError);
    assert.throws(
      () => calculateG4loDisplacementFixture(1_000_001, 0),
      RangeError,
    );
    assert.throws(
      () => calculateG4loDisplacementFixture("3" as unknown as number, 4),
      RangeError,
    );
    assert.throws(
      () => calculateG4loDisplacementFixture(3, null as unknown as number),
      RangeError,
    );
    assert.throws(
      () => calculateG4loDisplacementFixture(Number.POSITIVE_INFINITY, 0),
      RangeError,
    );
  });

  it("accepts the documented maximum input without overflow", () => {
    const result = calculateG4loDisplacementFixture(
      G4LO_DISPLACEMENT_FIXTURE.maximumAbsoluteInput,
      0,
    );
    assert.equal(result.denominator, 1_000_000);
    assert.equal(result.isNoOp, false);
  });
});

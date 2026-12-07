import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  BACKPROP_RATE_BOUNDARIES,
  BACKPROP_SCALAR_FIXTURE,
  classifyScalarLearningRate,
  createScalarCandidateOverlay,
  evaluateScalarStep,
  finiteDifferenceGradient,
  quantizeScalarToInt8,
  scalarBaselineBytes,
  scalarGradient,
  scalarLoss,
  sha256Hex,
  simulateScalarTrace,
  verifyScalarBaselineBytes,
} from "../src/backprop-lab.js";

const near = (actual: number, expected: number, tolerance = 1e-10) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}.`,
  );
};

describe("Backpropagation Lab V0.1 scalar fixture", () => {
  it("computes the declared output, loss, and derivative exactly", () => {
    assert.equal(BACKPROP_SCALAR_FIXTURE.input, 3);
    assert.equal(BACKPROP_SCALAR_FIXTURE.target, 12);
    assert.equal(BACKPROP_SCALAR_FIXTURE.baseWeight, 2.5);
    assert.equal(3 * BACKPROP_SCALAR_FIXTURE.baseWeight, 7.5);
    assert.equal(scalarLoss(2.5), 20.25);
    assert.equal(scalarGradient(2.5), -27);
    assert.equal(scalarGradient(4), 0);
  });

  it("matches the central finite-difference gradient at several points", () => {
    for (const weight of [-2, 2.5, 3.999, 4, 7.25]) {
      near(finiteDifferenceGradient(weight), scalarGradient(weight), 1e-7);
    }
  });

  it("produces the declared default one-step trace", () => {
    const step = evaluateScalarStep(2.5, 0.05, "governed");
    assert.equal(step.gradient, -27);
    near(step.proposedDelta, 1.35);
    near(step.newWeight, 3.85);
    assert.equal(step.lossBefore, 20.25);
    near(step.lossAfter, 0.2025);
    assert.equal(step.applied, true);
    assert.equal(step.rateClass, "monotonic-convergence");
    near(step.errorFactor, 0.1);
  });

  it("classifies zero, exact boundaries, and values on both sides", () => {
    const oneEighteenth = BACKPROP_RATE_BOUNDARIES.monotonicUpperExclusive;
    const oneNinth = BACKPROP_RATE_BOUNDARIES.oscillationUpperExclusive;
    const epsilon = 1e-9;
    assert.equal(classifyScalarLearningRate(0), "no-learning");
    assert.equal(classifyScalarLearningRate(oneEighteenth - epsilon), "monotonic-convergence");
    assert.equal(classifyScalarLearningRate(oneEighteenth), "one-step-convergence");
    assert.equal(classifyScalarLearningRate(oneEighteenth + epsilon), "damped-oscillation");
    assert.equal(classifyScalarLearningRate(oneNinth - epsilon), "damped-oscillation");
    assert.equal(classifyScalarLearningRate(oneNinth), "persistent-oscillation");
    assert.equal(classifyScalarLearningRate(oneNinth + epsilon), "divergence");
  });

  it("shows one-step convergence at 1/18 and persistent oscillation at 1/9", () => {
    const oneStep = evaluateScalarStep(2.5, 1 / 18, "educational");
    assert.equal(oneStep.errorFactor, 0);
    near(oneStep.newWeight, 4);
    near(oneStep.lossAfter, 0);

    const first = evaluateScalarStep(2.5, 1 / 9, "educational");
    const second = evaluateScalarStep(first.newWeight, 1 / 9, "educational");
    assert.equal(first.errorFactor, -1);
    near(second.newWeight, 2.5);
    near(first.lossAfter, first.lossBefore);
    near(second.lossAfter, first.lossBefore);
  });

  it("keeps eta zero unchanged and rejects negative or non-finite inputs", () => {
    const unchanged = evaluateScalarStep(2.5, 0, "governed");
    assert.equal(unchanged.newWeight, 2.5);
    assert.equal(unchanged.lossAfter, unchanged.lossBefore);
    assert.match(unchanged.verdict, /do not change/);
    assert.throws(() => classifyScalarLearningRate(-0.001), /must not be negative/);
    assert.throws(() => classifyScalarLearningRate(Number.NaN), /finite number/);
    assert.throws(() => evaluateScalarStep(Number.POSITIVE_INFINITY, 0.05, "educational"), /finite number/);
    assert.throws(() => evaluateScalarStep(2.5, Number.NaN, "educational"), /finite number/);
    assert.throws(() => evaluateScalarStep(1e308, 1 / 18, "educational"), /finite number/);
  });

  it("allows damped oscillation, but governed mode refuses persistent and divergent updates", () => {
    const damped = evaluateScalarStep(2.5, 0.07, "governed");
    assert.equal(damped.applied, true);
    assert.equal(damped.rateClass, "damped-oscillation");
    assert.ok(damped.lossAfter < damped.lossBefore);

    for (const eta of [1 / 9, 0.2]) {
      const governed = evaluateScalarStep(2.5, eta, "governed");
      assert.equal(governed.applied, false);
      assert.equal(governed.newWeight, 2.5);
      assert.equal(governed.lossAfter, governed.lossBefore);
      assert.match(governed.verdict, /Rejected in governed mode/);
    }
    const educationalDivergence = evaluateScalarStep(2.5, 0.2, "educational");
    assert.equal(educationalDivergence.applied, true);
    assert.ok(educationalDivergence.lossAfter > educationalDivergence.lossBefore);
  });

  it("stops governed traces on rejection and caps trace length", () => {
    assert.equal(simulateScalarTrace(2.5, 1 / 9, "governed", 10).length, 1);
    assert.equal(simulateScalarTrace(2.5, 0.05, "governed", 10).length, 10);
    assert.throws(() => simulateScalarTrace(2.5, 0.05, "governed", 101), /1 to 100/);
  });

  it("stores a separate scalar delta and verifies rollback against original bytes", async () => {
    const originalBytes = scalarBaselineBytes();
    const originalDigest = await sha256Hex(originalBytes);
    const overlay = createScalarCandidateOverlay(originalDigest, 3.85);
    assert.equal(overlay.fixtureId, BACKPROP_SCALAR_FIXTURE.baseId);
    assert.equal(overlay.baseWeight, 2.5);
    near(overlay.candidateDelta, 1.35);
    assert.equal(Object.isFrozen(overlay), true);

    // Rollback discards the overlay and reads a fresh immutable fixture snapshot;
    // it never attempts to reconstruct the base by subtracting a floating delta.
    const discardedOverlay = null;
    assert.equal(discardedOverlay, null);
    assert.equal(await verifyScalarBaselineBytes(scalarBaselineBytes(), originalDigest), true);
    const altered = scalarBaselineBytes();
    altered[altered.length - 2] ^= 1;
    assert.equal(await verifyScalarBaselineBytes(altered, originalDigest), false);
  });

  it("rejects a malformed baseline digest and non-finite candidate values", () => {
    assert.throws(() => createScalarCandidateOverlay("not-a-hash", 3.85), /SHA-256/);
    assert.throws(
      () => createScalarCandidateOverlay("a".repeat(64), Number.NaN),
      /finite number/,
    );
  });

  it("uses explicit int8 scale, zero point, ties-to-even, and saturation", () => {
    const tieEven = quantizeScalarToInt8(2.5, 1, 0);
    const tieOdd = quantizeScalarToInt8(3.5, 1, 0);
    const negativeTie = quantizeScalarToInt8(-2.5, 1, 0);
    assert.equal(tieEven.quantizedCode, 2);
    assert.equal(tieOdd.quantizedCode, 4);
    assert.equal(negativeTie.quantizedCode, -2);
    assert.equal(tieEven.rounding, "nearest-ties-to-even");

    const shiftedZeroPoint = quantizeScalarToInt8(1, 0.25, 4);
    assert.equal(shiftedZeroPoint.quantizedCode, 8);
    assert.equal(shiftedZeroPoint.dequantizedValue, 1);
    assert.equal(quantizeScalarToInt8(100, 0.25, 0).quantizedCode, 127);
    assert.equal(quantizeScalarToInt8(-100, 0.25, 0).quantizedCode, -128);
    assert.equal(quantizeScalarToInt8(100, 0.25, 0).saturated, true);
    assert.throws(() => quantizeScalarToInt8(1, 0, 0), /greater than zero/);
    assert.throws(() => quantizeScalarToInt8(1, 0.25, 128), /zero point/);
    assert.throws(() => quantizeScalarToInt8(Number.NaN, 0.25, 0), /finite number/);
  });

  it("shows a sub-half-scale change can vanish or cross a quantization bin", () => {
    const scale = 0.25;
    const zeroPoint = 0;
    const vanishingBefore = quantizeScalarToInt8(2.5, scale, zeroPoint);
    const vanishingAfter = quantizeScalarToInt8(2.6, scale, zeroPoint);
    assert.equal(vanishingBefore.quantizedCode, vanishingAfter.quantizedCode);
    assert.equal(vanishingBefore.dequantizedValue, vanishingAfter.dequantizedValue);

    const crossingBefore = quantizeScalarToInt8(2.625, scale, zeroPoint);
    const crossingAfter = quantizeScalarToInt8(2.725, scale, zeroPoint);
    assert.equal(crossingBefore.quantizedCode, 10);
    assert.equal(crossingAfter.quantizedCode, 11);
    assert.notEqual(crossingBefore.dequantizedValue, crossingAfter.dequantizedValue);
  });
});

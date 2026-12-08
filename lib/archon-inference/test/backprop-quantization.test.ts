import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  compareFusedAndSeparatePatchBuffers,
  quantizeAffineInt8,
  quantizeSymmetricInt8,
  runNineNeighborSearch,
  runStage06PatchCases,
  zeroDisplacementRatio,
} from "../src/backprop-quantization.js";
import { COUPLED_FIXTURE } from "../src/backprop-coupled-experiment.js";

describe("Backpropagation Stage 06 quantization-aware toy patches", () => {
  it("uses signed symmetric [-127,127] rounding-to-even, zero range, and saturation", () => {
    const ties = quantizeSymmetricInt8([0.5, -0.5, 1.5, -1.5], 1);
    assert.deepEqual(ties.codes, [0, 0, 2, -2]);
    assert.equal(ties.zeroPoint, 0);
    assert.equal(ties.style, "symmetric-signed");
    const zeros = quantizeSymmetricInt8([0, 0]);
    assert.equal(zeros.scale, 1);
    assert.deepEqual(zeros.codes, [0, 0]);
    assert.equal(zeros.residualNorm, 0);
    const outlier = quantizeSymmetricInt8([100, -100], 0.1);
    assert.deepEqual(outlier.codes, [127, -127]);
    assert.equal(outlier.saturationCount, 2);
  });

  it("uses affine signed INT8 with include-zero calibration and explicit zero point", () => {
    const affine = quantizeAffineInt8([-1, 2], true);
    assert.equal(affine.style, "affine-signed");
    assert.ok(Math.abs(affine.scale - 3 / 255) < 1e-15);
    assert.equal(affine.zeroPoint, -43);
    assert.deepEqual(affine.codes, [-128, 127]);
    assert.ok(affine.dequantized.every(Number.isFinite));
    const zeroRange = quantizeAffineInt8([0, 0], true);
    assert.equal(zeroRange.scale, 1);
    assert.equal(zeroRange.zeroPoint, 0);
    assert.deepEqual(zeroRange.codes, [0, 0]);
  });

  it("reports the pinned micro-patch disappearing and the true baseline quantization error", () => {
    const report = runStage06PatchCases();
    const micro = report.cases.find((item) => item.caseId === "Q6.1")!;
    assert.equal(micro.quantized?.changedCodeCount, 0);
    assert.equal(micro.survivalDisplacementRatio, 0);
    assert.ok(report.baselineQuantizationError > 0);
    assert.equal(micro.status, "REJECTED_PARITY");
    assert.ok(micro.quantizedTargetLoss! > micro.f32TargetLoss);
  });

  it("rejects pinned-scale saturation, revalidates clipped B, and accepts recalibrated B", () => {
    const report = runStage06PatchCases();
    const pinned = report.cases.find((item) => item.caseId === "Q6.2-pinned-reject")!;
    const clipped = report.cases.find((item) => item.caseId === "Q6.2-pinned-clipped")!;
    const recalibrated = report.cases.find((item) => item.caseId === "Q6.2-recalibrated")!;
    assert.equal(pinned.status, "REJECTED_SCALE_PIN");
    assert.ok(pinned.quantized!.saturationCount > 0);
    assert.equal(clipped.status, "REJECTED_PARITY");
    assert.ok(clipped.quantizedTargetLoss! > 0.01);
    assert.equal(recalibrated.status, "ACCEPTED");
    assert.ok(recalibrated.quantizedTargetLoss! <= 0.01);
    assert.ok(recalibrated.quantizedAnchorLoss! <= 0.05);
    assert.equal(recalibrated.calibration, "recalibrated-candidate");
  });

  it("checks pinned A against frozen target and anchor references", () => {
    const report = runStage06PatchCases();
    const result = report.cases.find((item) => item.caseId === "Q6.3")!;
    assert.equal(result.status, "ACCEPTED");
    assert.deepEqual(result.f32Candidate, [1, 2]);
    assert.ok(result.quantizedTargetLoss! <= 0.01);
    assert.ok(result.quantizedAnchorLoss! <= 0.05);
    assert.ok(result.quantized!.residualNorm > 0);
  });

  it("runs deterministic nine-neighbor search, honors masks, and preflights budget", () => {
    const base = COUPLED_FIXTURE.base;
    const center = [29 / 13, 2 / 13] as const;
    const full = runNineNeighborSearch({
      base,
      center,
      scale: 0.02,
      mask: [1, 1],
      evaluationBudget: 9,
    });
    assert.equal(full.evaluationAttempts, 9);
    assert.equal(full.evaluationUnits, 9);
    assert.equal(full.status, "ACCEPTED");
    assert.ok((full.feasibleCandidates ?? 0) > 0);
    assert.deepEqual(full.selectedCodes, [112, 7]);

    const partial = runNineNeighborSearch({
      base,
      center,
      scale: 0.02,
      mask: [1, 0],
      evaluationBudget: 9,
    });
    assert.equal(partial.evaluationAttempts, 3);
    assert.equal(partial.evaluationUnits, 3);
    assert.equal(partial.status, "NO_FEASIBLE_NEIGHBOR");
    assert.ok(partial.trace!.every((line) => !line.includes("mask fail")));

    const noBudget = runNineNeighborSearch({
      base,
      center,
      scale: 0.02,
      mask: [1, 1],
      evaluationBudget: 8,
    });
    assert.equal(noBudget.status, "REJECTED_BUDGET");
    assert.equal(noBudget.evaluationUnits, 0);
    assert.match(noBudget.reason, /preflight/i);
  });

  it("allows displacement survival ratios above one and marks zero denominator N/A", () => {
    const base = [2.01, 1] as const;
    const candidate = [2.011, 1] as const;
    const baseQ = quantizeSymmetricInt8(base, 0.02);
    const candidateQ = quantizeSymmetricInt8(candidate, 0.02);
    const ratio = zeroDisplacementRatio(
      base,
      candidate,
      baseQ.dequantized as readonly [number, number],
      candidateQ.dequantized as readonly [number, number],
    );
    assert.ok(ratio !== null && ratio > 1);
    assert.equal(zeroDisplacementRatio(base, base, base, base), null);
    assert.deepEqual(baseQ.codes, [100, 50]);
    assert.deepEqual(candidateQ.codes, [101, 50]);
  });

  it("compares fused requantization with separate quantized patch buffers", () => {
    const comparison = compareFusedAndSeparatePatchBuffers(
      [2, 1],
      [[-1, 1], [3 / 13, -11 / 13]],
      2 / 127,
    );
    assert.deepEqual(comparison.fused, [1.2283464566929134, 1.1496062992125984]);
    assert.deepEqual(comparison.separate, [1.2283464670181274, 1.1653543710708618]);
    assert.ok(Math.abs(comparison.maxAbsDifference - 0.015748071858263435) < 1e-12);
    assert.match(comparison.note, /Toy arithmetic only/);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  COUPLED_FIXTURE,
  COUPLED_INTERSECTIONS,
  centralDifferenceGradient,
  coupledAnchorConstraint,
  coupledAnchorConstraintGradient,
  coupledAnchorLoss,
  coupledAnchorLossGradient,
  coupledTargetGradient,
  coupledTargetLoss,
  coupledTargetResidual,
  lineCircleFeasible,
  partialMaskFeasibility,
  runAllCoupledExperiments,
  runCoupledExperiment,
  unconstrainedTargetLimit,
} from "../src/backprop-coupled-experiment.js";

describe("Backpropagation Stages 02/03 coupled two-weight fixture", () => {
  it("checks the feasible line-circle geometry and rejects target constants 10 and 14", () => {
    const maximum = Math.sqrt(65);
    assert.equal(lineCircleFeasible(7), true);
    assert.equal(lineCircleFeasible(10), false);
    assert.equal(lineCircleFeasible(14), false);
    assert.equal(lineCircleFeasible(Number.POSITIVE_INFINITY), false);
    assert.ok(7 <= maximum);
    assert.ok(10 > maximum);
    assert.ok(14 > maximum);
    for (const point of COUPLED_INTERSECTIONS) {
      assert.ok(Math.abs(coupledTargetResidual(point)) < 1e-12);
      assert.ok(Math.abs(coupledAnchorConstraint(point)) < 1e-12);
      assert.equal(coupledTargetLoss(point), 0);
      assert.equal(coupledAnchorLoss(point), 0);
    }
    assert.deepEqual(COUPLED_INTERSECTIONS[0], [1, 2]);
    assert.ok(Math.abs(COUPLED_INTERSECTIONS[1]![0] - 29 / 13) < 1e-15);
    assert.ok(Math.abs(COUPLED_INTERSECTIONS[1]![1] - 2 / 13) < 1e-15);
  });

  it("matches the exact base, gradient, first update, and losses", () => {
    const base = COUPLED_FIXTURE.base;
    assert.deepEqual(base, [2, 1]);
    assert.equal(coupledTargetResidual(base), 1);
    assert.equal(coupledTargetLoss(base), 1);
    assert.equal(coupledAnchorConstraint(base), 0);
    assert.equal(coupledAnchorLoss(base), 0);
    assert.deepEqual(coupledTargetGradient(base), [6, 4]);
    assert.deepEqual(coupledAnchorLossGradient(base), [0, 0]);
    const rawDelta = [-0.05 * 6, -0.05 * 4] as const;
    const candidate = [2 + rawDelta[0], 1 + rawDelta[1]] as const;
    assert.ok(Math.abs(rawDelta[0] + 0.3) < 1e-15);
    assert.equal(rawDelta[1], -0.2);
    assert.ok(Math.abs(candidate[0] - 1.7) < 1e-15);
    assert.equal(candidate[1], 0.8);
    assert.ok(Math.abs(coupledTargetLoss(candidate) - 0.09) < 1e-12);
    assert.ok(Math.abs(coupledAnchorLoss(candidate) - 2.1609) < 1e-12);
  });

  it("checks analytic target and anchor gradients against central differences", () => {
    for (const point of [[2, 1], [1.7, 0.8], [29 / 13, 2 / 13]] as const) {
      const numericTarget = centralDifferenceGradient(coupledTargetLoss, point);
      const analyticTarget = coupledTargetGradient(point);
      const numericAnchor = centralDifferenceGradient(coupledAnchorLoss, point);
      const analyticAnchor = coupledAnchorLossGradient(point);
      for (let index = 0; index < 2; index += 1) {
        assert.ok(Math.abs(numericTarget[index]! - analyticTarget[index]!) < 1e-7);
        assert.ok(Math.abs(numericAnchor[index]! - analyticAnchor[index]!) < 1e-7);
      }
    }
    assert.deepEqual(coupledAnchorConstraintGradient([2, 1]), [4, 2]);
  });

  it("calculates the target-only limiting point and its anchor loss exactly", () => {
    const limit = unconstrainedTargetLimit([1, 1]);
    assert.ok(Math.abs(limit[0] - 23 / 13) < 1e-15);
    assert.ok(Math.abs(limit[1] - 11 / 13) < 1e-15);
    assert.ok(coupledTargetLoss(limit) < 1e-25);
    assert.ok(Math.abs(coupledAnchorLoss(limit) - 225 / 169) < 1e-12);
  });

  it("computes approximate feasibility for both partial masks rather than assuming it", () => {
    const w2Frozen = partialMaskFeasibility([1, 0]);
    const w1Frozen = partialMaskFeasibility([0, 1]);
    assert.ok(w2Frozen);
    assert.ok(w1Frozen);
    assert.equal(w2Frozen.intervalsOverlap, false);
    assert.equal(w1Frozen.intervalsOverlap, false);
    assert.ok(w2Frozen.targetCompatibleInterval[1] < w2Frozen.anchorCompatibleInterval[0]);
    assert.ok(w1Frozen.targetCompatibleInterval[1] < w1Frozen.anchorCompatibleInterval[0]);
  });

  it("requires explicit human approval and rejects invalid masks/rates", () => {
    const unauthorized = runCoupledExperiment({
      regime: "unconstrained-sgd",
      mask: [1, 1],
      humanApproved: false,
    });
    assert.equal(unauthorized.status, "REJECTED_UNAUTHORIZED");
    assert.equal(unauthorized.evaluationUnits, 0);
    assert.throws(() =>
      runCoupledExperiment({
        regime: "unconstrained-sgd",
        mask: [1, 2] as never,
        humanApproved: true,
      }),
    );
    assert.throws(() =>
      runCoupledExperiment({
        regime: "unconstrained-sgd",
        mask: [1, 1],
        humanApproved: true,
        learningRate: Number.NaN,
      }),
    );
  });

  it("records all four matched regimes for both masks within the 50-unit cap", () => {
    const results = runAllCoupledExperiments(true);
    assert.equal(results.length, 8);
    assert.deepEqual(
      results.map((result) => `${result.regime}:${result.mask.join("")}`),
      [
        "unconstrained-sgd:11",
        "reject-only-gate:11",
        "tangent-projected:11",
        "anchor-regularized-sgd:11",
        "unconstrained-sgd:10",
        "reject-only-gate:10",
        "tangent-projected:10",
        "anchor-regularized-sgd:10",
      ],
    );
    for (const result of results) {
      assert.equal(result.authorized, true);
      assert.equal(result.initialMetrics.targetLoss, 1);
      assert.equal(result.initialMetrics.anchorLoss, 0);
      assert.ok(result.evaluationUnits <= 50);
      assert.equal(
        result.attemptedSteps,
        result.acceptedSteps + result.rejectedSteps,
      );
      assert.equal(result.gradientEvaluations + 1, result.validationEvaluations);
      assert.ok(result.trace.every((step) => step.evaluationUnitsCharged === 0 || step.evaluationUnitsCharged === 2));
    }
  });

  it("finds a full-mask feasible tangent-projected candidate without freezing either weight", () => {
    const result = runCoupledExperiment({
      regime: "tangent-projected",
      mask: [1, 1],
      humanApproved: true,
    });
    assert.equal(result.status, "FEASIBLE");
    assert.ok(result.finalMetrics.targetLoss <= 0.01);
    assert.ok(result.finalMetrics.anchorLoss <= 0.05);
    assert.ok(result.finalMetrics.driftFromBase <= 1.6);
    assert.ok(result.attemptedSteps <= 50);
    assert.ok(result.evaluationUnits <= 50);
    assert.ok(result.final[0] > 2);
    assert.ok(result.final[1] < 1);
    assert.ok(result.trace.some((step) => step.accepted));
  });

  it("preserves failure evidence for raw, reject-only, tangent-masked, and regularized controls", () => {
    const [raw, reject, tangent, regularized, rawMasked, rejectMasked, tangentMasked, regularizedMasked] =
      runAllCoupledExperiments(true);
    assert.equal(raw?.status, "BUDGET_EXHAUSTED");
    assert.ok(raw!.finalMetrics.targetLoss < 1e-20);
    assert.ok(raw!.finalMetrics.anchorLoss > 1);
    assert.equal(reject?.status, "NOT_FEASIBLE");
    assert.equal(reject?.acceptedSteps, 0);
    assert.equal(tangentMasked?.status, "NOT_FEASIBLE");
    assert.equal(tangentMasked?.attemptedSteps, 1);
    assert.equal(regularized?.lambda, 0.25);
    assert.equal(regularized?.status, "BUDGET_EXHAUSTED");
    assert.ok(regularized!.finalMetrics.anchorLoss > 0.05);
    assert.ok(rawMasked!.finalMetrics.targetLoss < 1e-20);
    assert.ok(rawMasked!.finalMetrics.anchorLoss > 1);
    assert.equal(rejectMasked?.acceptedSteps, 0);
    assert.ok(regularizedMasked!.finalMetrics.anchorLoss > 0.05);
  });

  it("preflights cost and counts budget-rejected attempts without charging work", () => {
    const result = runCoupledExperiment({
      regime: "unconstrained-sgd",
      mask: [1, 1],
      humanApproved: true,
      maxAttempts: 10,
      evaluationBudget: 2,
    });
    assert.equal(result.status, "BUDGET_EXHAUSTED");
    assert.equal(result.evaluationUnits, 1);
    assert.equal(result.attemptedSteps, 1);
    assert.equal(result.rejectedSteps, 1);
    assert.equal(result.gradientEvaluations, 0);
    assert.equal(result.validationEvaluations, 1);
    assert.equal(result.trace[0]?.evaluationUnitsCharged, 0);
    assert.match(result.stopReason, /preflight/);
  });

  it("rejects non-finite candidate updates after charging bounded evaluation costs", () => {
    const result = runCoupledExperiment({
      regime: "unconstrained-sgd",
      mask: [1, 1],
      humanApproved: true,
      learningRate: 1e308,
      maxAttempts: 2,
      evaluationBudget: 10,
    });
    assert.equal(result.status, "NOT_FEASIBLE");
    assert.equal(result.attemptedSteps, 1);
    assert.equal(result.acceptedSteps, 0);
    assert.equal(result.rejectedSteps, 1);
    assert.equal(result.evaluationUnits, 3);
    assert.match(result.stopReason, /non-finite/i);
  });
});

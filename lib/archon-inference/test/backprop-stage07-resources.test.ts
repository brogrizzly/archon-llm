import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createStage07Ledger,
  integrateMeasuredPower,
  paretoNondominatedFeasible,
  preflightStage07Operation,
  recordStage07ActualCost,
  runStage07MatchedComparison,
  stage07Efficiency,
  type ResourceVector,
  type Stage07Budget,
} from "../src/backprop-stage07-resources.js";

const limits: Stage07Budget = {
  maxInferenceOps: 4,
  maxTrainingOps: 4,
  maxValidationEvals: 8,
  maxStorageBytes: 64,
  maxAttempts: 4,
  maxElapsedSeconds: null,
  maxEnergyJoules: null,
  maxPeakMemoryBytes: null,
  maxHeatJoules: null,
};

const zeroCost: ResourceVector = {
  inferenceOps: 0,
  trainingOps: 0,
  validationEvals: 0,
  storageBytes: 0,
  elapsedSeconds: null,
  elapsedIsMeasured: false,
  energyJoules: null,
  energyIsMeasured: false,
  peakMemoryBytes: null,
  peakMemoryIsMeasured: false,
  heatJoules: null,
  heatIsMeasured: false,
  temperatureDeltaC: null,
  batteryPercentDelta: null,
};

describe("Backpropagation Stage 07 resource-constrained learning math", () => {
  it("computes target gain and only divides by valid positive measured denominators", () => {
    assert.deepEqual(
      stage07Efficiency(20, 5, {
        elapsedSeconds: 3,
        elapsedIsMeasured: true,
        energyJoules: 10,
        energyIsMeasured: true,
      }),
      {
        targetGain: 15,
        gainPerElapsedSecond: 5,
        elapsedMetricStatus: "MEASURED_POSITIVE_DENOMINATOR",
        gainPerJoule: 1.5,
        jouleMetricStatus: "MEASURED_POSITIVE_DENOMINATOR",
      },
    );
    const negativeGain = stage07Efficiency(5, 10, {
      elapsedSeconds: 2,
      elapsedIsMeasured: true,
      energyJoules: 4,
      energyIsMeasured: true,
    });
    assert.equal(negativeGain.targetGain, -5);
    assert.equal(negativeGain.gainPerJoule, -1.25);
    const zeroDenominator = stage07Efficiency(5, 4, {
      elapsedSeconds: 0,
      elapsedIsMeasured: true,
      energyJoules: 0,
      energyIsMeasured: true,
    });
    assert.equal(zeroDenominator.gainPerElapsedSecond, null);
    assert.equal(zeroDenominator.elapsedMetricStatus, "INVALID_DENOMINATOR");
    assert.equal(zeroDenominator.gainPerJoule, null);
    assert.equal(zeroDenominator.jouleMetricStatus, "INVALID_DENOMINATOR");
    const unknown = stage07Efficiency(5, 4, {
      elapsedSeconds: null,
      elapsedIsMeasured: false,
      energyJoules: null,
      energyIsMeasured: false,
    });
    assert.equal(unknown.gainPerElapsedSecond, null);
    assert.equal(unknown.elapsedMetricStatus, "UNKNOWN_NOT_MEASURED");
    const falselyUnmeasured = stage07Efficiency(5, 4, {
      elapsedSeconds: 1,
      elapsedIsMeasured: false,
      energyJoules: null,
      energyIsMeasured: false,
    });
    assert.equal(falselyUnmeasured.gainPerElapsedSecond, null);
    assert.equal(unknown.gainPerJoule, null);
    assert.equal(unknown.jouleMetricStatus, "UNKNOWN_NOT_MEASURED");
  });

  it("integrates energy only from measured, ordered power samples", () => {
    assert.equal(integrateMeasuredPower([
      { elapsedSeconds: 0, watts: 5, measured: true },
      { elapsedSeconds: 1_800, watts: 5, measured: true },
    ]), 9_000);
    assert.equal(integrateMeasuredPower([
      { elapsedSeconds: 0, watts: 10, measured: true },
      { elapsedSeconds: 2, watts: 0, measured: true },
    ]), 10);
    assert.equal(integrateMeasuredPower([
      { elapsedSeconds: 0, watts: 5, measured: true },
      { elapsedSeconds: 2, watts: 5, measured: false },
    ]), null);
    assert.equal(integrateMeasuredPower([
      { elapsedSeconds: 1, watts: 5, measured: true },
      { elapsedSeconds: 1, watts: 5, measured: true },
    ]), null);
  });

  it("preflights worst-case operation costs and counts rejected requests", () => {
    let ledger = createStage07Ledger(limits);
    const over = preflightStage07Operation(ledger, "training", {
      ...zeroCost,
      trainingOps: 5,
    });
    assert.equal(over.accepted, false);
    assert.equal(over.ledger.attemptedOperations, 1);
    assert.equal(over.ledger.actual.trainingOps, 0);
    assert.equal(over.ledger.events.at(-1)?.kind, "PRECHECK_REJECTED");

    const fit = preflightStage07Operation(over.ledger, "training", {
      ...zeroCost,
      trainingOps: 2,
    });
    assert.equal(fit.accepted, true);
    const actual = recordStage07ActualCost(
      fit.ledger,
      "training",
      { ...zeroCost, trainingOps: 1, validationEvals: 1, storageBytes: 3 },
      { ...zeroCost, trainingOps: 2, validationEvals: 2, storageBytes: 8 },
    );
    assert.equal(actual.withinBudget, true);
    assert.equal(actual.ledger.recordedOperations, 1);
    assert.equal(actual.ledger.actual.trainingOps, 1);
    assert.equal(actual.ledger.actual.validationEvals, 1);
    assert.equal(actual.ledger.actual.storageBytes, 3);
  });

  it("records actual overrun, aborts later work, and never rolls resource counts back", () => {
    let ledger = createStage07Ledger(limits);
    const admitted = preflightStage07Operation(ledger, "validation", {
      ...zeroCost,
      validationEvals: 1,
    });
    const overrun = recordStage07ActualCost(
      admitted.ledger,
      "validation",
      { ...zeroCost, validationEvals: 2 },
      { ...zeroCost, validationEvals: 1 },
    );
    ledger = overrun.ledger;
    assert.equal(overrun.withinBudget, false);
    assert.equal(ledger.actual.validationEvals, 2);
    assert.equal(ledger.stopped, true);
    assert.equal(ledger.events.at(-1)?.kind, "ABORTED_OVERRUN");
    const later = preflightStage07Operation(ledger, "inference", {
      ...zeroCost,
      inferenceOps: 1,
    });
    assert.equal(later.accepted, false);
    assert.equal(later.ledger.actual.validationEvals, 2);
    assert.equal(later.ledger.events.at(-1)?.kind, "PRECHECK_REJECTED");
  });

  it("requires a worst-case measured bound when an energy or elapsed budget is enabled", () => {
    const budgeted = createStage07Ledger({
      ...limits,
      maxElapsedSeconds: 10,
      maxEnergyJoules: 5,
    });
    const missing = preflightStage07Operation(budgeted, "training", {
      ...zeroCost,
      trainingOps: 1,
    });
    assert.equal(missing.accepted, false);
    assert.equal(missing.ledger.attemptedOperations, 1);
    const bounded = preflightStage07Operation(missing.ledger, "training", {
      ...zeroCost,
      trainingOps: 1,
      elapsedSeconds: 2,
      elapsedIsMeasured: true,
      energyJoules: 3,
      energyIsMeasured: true,
    });
    assert.equal(bounded.accepted, true);
  });

  it("records failed work and unknown measured-cost overruns without erasing attempted costs", () => {
    const budgeted = createStage07Ledger({
      ...limits,
      maxElapsedSeconds: 10,
    });
    const worstCase: ResourceVector = {
      ...zeroCost,
      trainingOps: 1,
      elapsedSeconds: 2,
      elapsedIsMeasured: true,
    };
    const admitted = preflightStage07Operation(budgeted, "training", worstCase);
    assert.equal(admitted.accepted, true);
    const failed = recordStage07ActualCost(
      admitted.ledger,
      "training",
      { ...zeroCost, trainingOps: 1 },
      worstCase,
      "FAILED",
      "validation threw after one training step",
    );
    assert.equal(failed.withinBudget, false);
    assert.equal(failed.ledger.actual.trainingOps, 1);
    assert.equal(failed.ledger.recordedOperations, 1);
    assert.equal(failed.ledger.stopped, true);
    assert.equal(failed.ledger.events.at(-1)?.outcome, "FAILED");
    assert.match(failed.ledger.events.at(-1)?.detail ?? "", /validation threw/);

    const invalidBound = preflightStage07Operation(createStage07Ledger(limits), "storage", {
      ...zeroCost,
      elapsedSeconds: 3,
      elapsedIsMeasured: false,
    });
    assert.equal(invalidBound.accepted, false);
  });

  it("keeps battery observations separate from energy and marks missing readings unknown", () => {
    let ledger = createStage07Ledger(limits);
    const admitted = preflightStage07Operation(ledger, "inference", {
      ...zeroCost,
      inferenceOps: 1,
    });
    const recorded = recordStage07ActualCost(
      admitted.ledger,
      "inference",
      { ...zeroCost, inferenceOps: 1, batteryPercentDelta: -1 },
      { ...zeroCost, inferenceOps: 1 },
    );
    ledger = recorded.ledger;
    assert.equal(ledger.actual.batteryPercentDelta, -1);
    assert.equal(ledger.actual.energyJoules, null);
    assert.equal(ledger.actual.energyIsMeasured, false);
    assert.equal(ledger.actual.elapsedSeconds, null);
    assert.equal(ledger.actual.peakMemoryBytes, null);
    assert.equal(ledger.actual.heatJoules, null);
    assert.equal(ledger.actual.temperatureDeltaC, null);
  });

  it("preflights measured peak memory and heat separately and records an overrun", () => {
    const budgeted = createStage07Ledger({
      ...limits,
      maxPeakMemoryBytes: 1_024,
      maxHeatJoules: 100,
    });
    const reserved: ResourceVector = {
      ...zeroCost,
      trainingOps: 1,
      peakMemoryBytes: 800,
      peakMemoryIsMeasured: true,
      heatJoules: 50,
      heatIsMeasured: true,
    };
    const admitted = preflightStage07Operation(budgeted, "training", reserved);
    assert.equal(admitted.accepted, true);
    const overrun = recordStage07ActualCost(
      admitted.ledger,
      "training",
      {
        ...zeroCost,
        trainingOps: 1,
        peakMemoryBytes: 900,
        peakMemoryIsMeasured: true,
        heatJoules: 20,
        heatIsMeasured: true,
        temperatureDeltaC: 0.4,
      },
      reserved,
    );
    assert.equal(overrun.withinBudget, false);
    assert.equal(overrun.ledger.actual.peakMemoryBytes, 900);
    assert.equal(overrun.ledger.actual.heatJoules, 20);
    assert.equal(overrun.ledger.actual.temperatureDeltaC, 0.4);
    assert.equal(overrun.ledger.stopped, true);
  });

  it("produces deterministic matched comparisons and a feasible-only Pareto set", () => {
    const first = runStage07MatchedComparison();
    const second = runStage07MatchedComparison();
    assert.deepEqual(first, second);
    assert.equal(first.elapsedSeconds, null);
    assert.equal(first.energyJoules, null);
    assert.equal(first.batteryPercentDelta, null);
    assert.equal(first.peakMemoryBytes, null);
    assert.equal(first.heatJoules, null);
    assert.equal(first.temperatureDeltaC, null);
    assert.ok(first.candidates.some((row) => row.id === "tangent-projected" && row.feasible));
    assert.ok(first.candidates.some((row) => row.id === "f32-analytic-patch-A" && row.feasible));
    assert.ok(first.candidates.some((row) => row.id === "f32-analytic-patch-B" && row.feasible));
    assert.ok(first.candidates.some((row) => row.id === "Q6.4" && row.feasible));
    assert.ok(first.candidates.some((row) => row.id === "unconstrained-sgd" && !row.feasible));
    assert.ok(first.candidates.some((row) => row.id === "anchor-regularized-sgd" && !row.feasible));
    assert.ok(first.nondominatedFeasibleIds.length > 0);
    assert.ok(first.nondominatedFeasibleIds.includes("f32-analytic-patch-B"));
    assert.ok(first.nondominatedFeasibleIds.every((id) =>
      first.candidates.find((row) => row.id === id)?.feasible,
    ));
  });

  it("filters dominated and infeasible candidates from the Pareto result", () => {
    const front = paretoNondominatedFeasible([
      { id: "best", targetGain: 1, anchorRegression: 0, inferenceOps: 0, trainingOps: 1, validationEvals: 1, evaluationUnits: 2, storageBytes: 4, feasible: true, evidence: "x" },
      { id: "dominated", targetGain: 0.8, anchorRegression: 0.1, inferenceOps: 0, trainingOps: 1, validationEvals: 2, evaluationUnits: 3, storageBytes: 5, feasible: true, evidence: "x" },
      { id: "infeasible", targetGain: 2, anchorRegression: 0, inferenceOps: 0, trainingOps: 1, validationEvals: 0, evaluationUnits: 1, storageBytes: 1, feasible: false, evidence: "x" },
      { id: "tradeoff", targetGain: 0.9, anchorRegression: 0, inferenceOps: 0, trainingOps: 0, validationEvals: 1, evaluationUnits: 1, storageBytes: 3, feasible: true, evidence: "x" },
    ]);
    assert.deepEqual(front, ["best", "tradeoff"]);
  });
});

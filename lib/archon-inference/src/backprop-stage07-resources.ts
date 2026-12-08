import {
  COUPLED_FIXTURE,
  runAllCoupledExperiments,
  type WeightVector,
} from "./backprop-coupled-experiment.js";
import { runStage06PatchCases } from "./backprop-quantization.js";

export type ResourceOperation = "inference" | "training" | "validation" | "storage";

export interface ResourceVector {
  readonly inferenceOps: number;
  readonly trainingOps: number;
  readonly validationEvals: number;
  readonly storageBytes: number;
  readonly elapsedSeconds: number | null;
  readonly elapsedIsMeasured: boolean;
  readonly energyJoules: number | null;
  readonly energyIsMeasured: boolean;
  readonly peakMemoryBytes: number | null;
  readonly peakMemoryIsMeasured: boolean;
  readonly heatJoules: number | null;
  readonly heatIsMeasured: boolean;
  readonly temperatureDeltaC: number | null;
  readonly batteryPercentDelta: number | null;
}

export interface Stage07Budget {
  readonly maxInferenceOps: number;
  readonly maxTrainingOps: number;
  readonly maxValidationEvals: number;
  readonly maxStorageBytes: number;
  readonly maxAttempts: number;
  readonly maxElapsedSeconds: number | null;
  readonly maxEnergyJoules: number | null;
  readonly maxPeakMemoryBytes: number | null;
  readonly maxHeatJoules: number | null;
}

export interface Stage07CostLedger {
  readonly schema: "archon-stage07-resource-ledger-v0.1";
  readonly budget: Stage07Budget;
  readonly attemptedOperations: number;
  readonly recordedOperations: number;
  readonly actual: ResourceVector;
  readonly events: readonly Stage07CostEvent[];
  readonly stopped: boolean;
}

export interface Stage07CostEvent {
  readonly sequence: number;
  readonly kind: "PRECHECK_REJECTED" | "PREFLIGHT_PASSED" | "ACTUAL_COST_RECORDED" | "ABORTED_OVERRUN";
  readonly operation: ResourceOperation;
  readonly outcome?: "COMPLETED" | "FAILED";
  readonly detail: string;
  readonly requestedWorstCase: ResourceVector | null;
  readonly actualCost: ResourceVector | null;
  readonly remainingAfter: ResourceVector;
}

export interface Stage07Efficiency {
  readonly targetGain: number;
  readonly gainPerElapsedSecond: number | null;
  readonly elapsedMetricStatus: "MEASURED_POSITIVE_DENOMINATOR" | "UNKNOWN_NOT_MEASURED" | "INVALID_DENOMINATOR";
  readonly gainPerJoule: number | null;
  readonly jouleMetricStatus: "MEASURED_POSITIVE_DENOMINATOR" | "UNKNOWN_NOT_MEASURED" | "INVALID_DENOMINATOR";
}

export interface ParetoCandidate {
  readonly id: string;
  readonly targetGain: number;
  readonly anchorRegression: number;
  readonly inferenceOps: number;
  readonly trainingOps: number;
  readonly validationEvals: number;
  readonly evaluationUnits: number;
  readonly storageBytes: number;
  readonly feasible: boolean;
  readonly evidence: string;
}

export interface Stage07Comparison {
  readonly schema: "archon-stage07-matched-toy-comparison-v0.1";
  readonly fixture: "two-weight-analytic";
  readonly budgetEvaluationUnitsPerRun: number;
  readonly candidates: readonly ParetoCandidate[];
  readonly nondominatedFeasibleIds: readonly string[];
  readonly elapsedSeconds: null;
  readonly energyJoules: null;
  readonly peakMemoryBytes: null;
  readonly heatJoules: null;
  readonly temperatureDeltaC: null;
  readonly batteryPercentDelta: null;
  readonly note: string;
}

const resourceKeys = [
  "inferenceOps",
  "trainingOps",
  "validationEvals",
  "storageBytes",
] as const;

function finiteNonnegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function validResourceVector(value: ResourceVector): boolean {
  const numeric = [
    value.inferenceOps,
    value.trainingOps,
    value.validationEvals,
    value.storageBytes,
  ];
  return (
    numeric.every(finiteNonnegative) &&
    (value.elapsedSeconds === null || finiteNonnegative(value.elapsedSeconds)) &&
    (value.energyJoules === null || finiteNonnegative(value.energyJoules)) &&
    (value.peakMemoryBytes === null || finiteNonnegative(value.peakMemoryBytes)) &&
    (value.heatJoules === null || finiteNonnegative(value.heatJoules)) &&
    (value.temperatureDeltaC === null || Number.isFinite(value.temperatureDeltaC)) &&
    (value.batteryPercentDelta === null || Number.isFinite(value.batteryPercentDelta)) &&
    (value.elapsedIsMeasured ? value.elapsedSeconds !== null : value.elapsedSeconds === null) &&
    (value.energyIsMeasured ? value.energyJoules !== null : value.energyJoules === null) &&
    (value.peakMemoryIsMeasured ? value.peakMemoryBytes !== null : value.peakMemoryBytes === null) &&
    (value.heatIsMeasured ? value.heatJoules !== null : value.heatJoules === null)
  );
}

function safeActualResource(): ResourceVector {
  return Object.freeze({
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
  });
}

function freezeBudget(budget: Stage07Budget): Stage07Budget {
  for (const key of [
    "maxInferenceOps",
    "maxTrainingOps",
    "maxValidationEvals",
    "maxStorageBytes",
    "maxAttempts",
  ] as const) {
    if (!Number.isInteger(budget[key]) || budget[key] < 0) {
      throw new RangeError(`${key} must be a non-negative integer.`);
    }
  }
  for (const [name, value] of [
    ["maxElapsedSeconds", budget.maxElapsedSeconds],
    ["maxEnergyJoules", budget.maxEnergyJoules],
    ["maxPeakMemoryBytes", budget.maxPeakMemoryBytes],
    ["maxHeatJoules", budget.maxHeatJoules],
  ] as const) {
    if (value !== null && !finiteNonnegative(value)) {
      throw new RangeError(`${name} must be null or a finite non-negative number.`);
    }
  }
  return Object.freeze({ ...budget });
}

export function createStage07Ledger(budget: Stage07Budget): Stage07CostLedger {
  return Object.freeze({
    schema: "archon-stage07-resource-ledger-v0.1",
    budget: freezeBudget(budget),
    attemptedOperations: 0,
    recordedOperations: 0,
    actual: safeActualResource(),
    events: Object.freeze([]),
    stopped: false,
  });
}

function remainingResource(ledger: Stage07CostLedger): ResourceVector {
  return Object.freeze({
    inferenceOps: ledger.budget.maxInferenceOps - ledger.actual.inferenceOps,
    trainingOps: ledger.budget.maxTrainingOps - ledger.actual.trainingOps,
    validationEvals: ledger.budget.maxValidationEvals - ledger.actual.validationEvals,
    storageBytes: ledger.budget.maxStorageBytes - ledger.actual.storageBytes,
    elapsedSeconds:
      ledger.budget.maxElapsedSeconds === null
        ? null
        : ledger.recordedOperations === 0
          ? ledger.budget.maxElapsedSeconds
          : ledger.actual.elapsedSeconds === null
            ? null
            : ledger.budget.maxElapsedSeconds - ledger.actual.elapsedSeconds,
    energyJoules:
      ledger.budget.maxEnergyJoules === null
        ? null
        : ledger.recordedOperations === 0
          ? ledger.budget.maxEnergyJoules
          : ledger.actual.energyJoules === null || !ledger.actual.energyIsMeasured
            ? null
            : ledger.budget.maxEnergyJoules - ledger.actual.energyJoules,
    peakMemoryBytes:
      ledger.budget.maxPeakMemoryBytes === null
        ? null
        : ledger.recordedOperations === 0
          ? ledger.budget.maxPeakMemoryBytes
          : ledger.actual.peakMemoryBytes === null || !ledger.actual.peakMemoryIsMeasured
            ? null
            : ledger.budget.maxPeakMemoryBytes - ledger.actual.peakMemoryBytes,
    heatJoules:
      ledger.budget.maxHeatJoules === null
        ? null
        : ledger.recordedOperations === 0
          ? ledger.budget.maxHeatJoules
          : ledger.actual.heatJoules === null || !ledger.actual.heatIsMeasured
            ? null
            : ledger.budget.maxHeatJoules - ledger.actual.heatJoules,
    elapsedIsMeasured: ledger.actual.elapsedIsMeasured,
    energyIsMeasured: ledger.actual.energyIsMeasured,
    peakMemoryIsMeasured: ledger.actual.peakMemoryIsMeasured,
    heatIsMeasured: ledger.actual.heatIsMeasured,
    temperatureDeltaC: ledger.actual.temperatureDeltaC,
    batteryPercentDelta: ledger.actual.batteryPercentDelta,
  });
}

function appendCostEvent(
  ledger: Stage07CostLedger,
  event: Omit<Stage07CostEvent, "sequence" | "remainingAfter">,
  updates: Partial<Pick<Stage07CostLedger, "attemptedOperations" | "recordedOperations" | "actual" | "stopped">> = {},
): Stage07CostLedger {
  const base = { ...ledger, ...updates };
  const nextEvent = Object.freeze({
    ...event,
    sequence: ledger.events.length + 1,
    remainingAfter: remainingResource(base),
  });
  return Object.freeze({
    ...base,
    events: Object.freeze([...ledger.events, nextEvent]),
  });
}

function fitsBudget(
  ledger: Stage07CostLedger,
  worstCase: ResourceVector,
): { readonly fits: boolean; readonly reason: string } {
  if (!validResourceVector(worstCase)) {
    return { fits: false, reason: "Worst-case resource vector is invalid or mislabels a measurement." };
  }
  const remaining = remainingResource(ledger);
  for (const key of resourceKeys) {
    if (!finiteNonnegative(worstCase[key]) || worstCase[key] > remaining[key]) {
      return { fits: false, reason: `${key} worst-case cost ${worstCase[key]} exceeds remaining ${remaining[key]}.` };
    }
  }
  if (ledger.attemptedOperations + 1 > ledger.budget.maxAttempts) {
    return { fits: false, reason: "Worst-case attempt count exceeds the remaining attempt budget." };
  }
  if (ledger.budget.maxElapsedSeconds !== null) {
    if (
      worstCase.elapsedSeconds === null ||
      remaining.elapsedSeconds === null ||
      worstCase.elapsedSeconds > remaining.elapsedSeconds
    ) return { fits: false, reason: "Elapsed-time budget is configured but no bounded worst-case time is available." };
  }
  if (ledger.budget.maxEnergyJoules !== null) {
    if (
      worstCase.energyJoules === null ||
      !worstCase.energyIsMeasured ||
      remaining.energyJoules === null ||
      worstCase.energyJoules > remaining.energyJoules
    ) return { fits: false, reason: "Energy budget is configured but positive measured worst-case energy is unavailable." };
  }
  if (ledger.budget.maxPeakMemoryBytes !== null) {
    if (
      worstCase.peakMemoryBytes === null ||
      !worstCase.peakMemoryIsMeasured ||
      (ledger.recordedOperations > 0 &&
        (!ledger.actual.peakMemoryIsMeasured || ledger.actual.peakMemoryBytes === null)) ||
      Math.max(worstCase.peakMemoryBytes, ledger.actual.peakMemoryBytes ?? 0) >
        ledger.budget.maxPeakMemoryBytes
    ) return { fits: false, reason: "Memory budget is configured but bounded measured peak-memory cost is unavailable." };
  }
  if (ledger.budget.maxHeatJoules !== null) {
    if (
      worstCase.heatJoules === null ||
      !worstCase.heatIsMeasured ||
      remaining.heatJoules === null ||
      worstCase.heatJoules > remaining.heatJoules
    ) return { fits: false, reason: "Heat budget is configured but bounded measured heat-energy cost is unavailable." };
  }
  return { fits: true, reason: "Worst-case cost fits all declared remaining budgets." };
}

export function preflightStage07Operation(
  ledger: Stage07CostLedger,
  operation: ResourceOperation,
  worstCase: ResourceVector,
): { readonly ledger: Stage07CostLedger; readonly accepted: boolean; readonly reason: string } {
  const attemptedOperations = ledger.attemptedOperations + 1;
  if (ledger.stopped) {
    const rejected = appendCostEvent(
      ledger,
      {
        kind: "PRECHECK_REJECTED",
        operation,
        detail: "Ledger is stopped; operation was not admitted.",
        requestedWorstCase: worstCase,
        actualCost: null,
      },
      { attemptedOperations },
    );
    return Object.freeze({ ledger: rejected, accepted: false, reason: "Ledger is stopped." });
  }
  const decision = fitsBudget(ledger, worstCase);
  if (!decision.fits) {
    const rejected = appendCostEvent(
      ledger,
      {
        kind: "PRECHECK_REJECTED",
        operation,
        detail: decision.reason,
        requestedWorstCase: worstCase,
        actualCost: null,
      },
      { attemptedOperations },
    );
    return Object.freeze({ ledger: rejected, accepted: false, reason: decision.reason });
  }
  const admitted = appendCostEvent(
    ledger,
    {
        kind: "PREFLIGHT_PASSED",
      operation,
      detail: "Preflight passed. Actual usage must be recorded even if the operation later fails.",
      requestedWorstCase: worstCase,
      actualCost: null,
    },
    { attemptedOperations },
  );
  return Object.freeze({ ledger: admitted, accepted: true, reason: decision.reason });
}

export function recordStage07ActualCost(
  ledger: Stage07CostLedger,
  operation: ResourceOperation,
  actual: ResourceVector,
  reserved: ResourceVector,
  outcome: "COMPLETED" | "FAILED" = "COMPLETED",
  failureDetail?: string,
): { readonly ledger: Stage07CostLedger; readonly withinBudget: boolean; readonly reason: string } {
  const preflight = ledger.events.at(-1);
  if (preflight?.kind !== "PREFLIGHT_PASSED" || preflight.operation !== operation) {
    throw new Error("A matching successful worst-case preflight is required before recording operation costs.");
  }
  if (!validResourceVector(actual) || !validResourceVector(reserved)) {
    throw new RangeError("Actual or reserved resource readings are invalid or mislabelled.");
  }

  const firstRecordedOperation = ledger.recordedOperations === 0;
  const combined: ResourceVector = Object.freeze({
    inferenceOps: ledger.actual.inferenceOps + actual.inferenceOps,
    trainingOps: ledger.actual.trainingOps + actual.trainingOps,
    validationEvals: ledger.actual.validationEvals + actual.validationEvals,
    storageBytes: ledger.actual.storageBytes + actual.storageBytes,
    elapsedSeconds:
      !actual.elapsedIsMeasured ||
      (!firstRecordedOperation && !ledger.actual.elapsedIsMeasured) ||
      actual.elapsedSeconds === null
        ? null
        : firstRecordedOperation
          ? actual.elapsedSeconds
          : (ledger.actual.elapsedSeconds ?? 0) + actual.elapsedSeconds,
    elapsedIsMeasured:
      actual.elapsedIsMeasured &&
      (firstRecordedOperation || ledger.actual.elapsedIsMeasured),
    energyJoules:
      !actual.energyIsMeasured ||
      (!firstRecordedOperation && !ledger.actual.energyIsMeasured) ||
      actual.energyJoules === null
        ? null
        : firstRecordedOperation
          ? actual.energyJoules
          : (ledger.actual.energyJoules ?? 0) + actual.energyJoules,
    energyIsMeasured:
      actual.energyIsMeasured &&
      (firstRecordedOperation || ledger.actual.energyIsMeasured),
    peakMemoryBytes:
      !actual.peakMemoryIsMeasured ||
      (!firstRecordedOperation && !ledger.actual.peakMemoryIsMeasured) ||
      actual.peakMemoryBytes === null
        ? null
        : firstRecordedOperation
          ? actual.peakMemoryBytes
          : Math.max(ledger.actual.peakMemoryBytes ?? 0, actual.peakMemoryBytes),
    peakMemoryIsMeasured:
      actual.peakMemoryIsMeasured &&
      (firstRecordedOperation || ledger.actual.peakMemoryIsMeasured),
    heatJoules:
      !actual.heatIsMeasured ||
      (!firstRecordedOperation && !ledger.actual.heatIsMeasured) ||
      actual.heatJoules === null
        ? null
        : firstRecordedOperation
          ? actual.heatJoules
          : (ledger.actual.heatJoules ?? 0) + actual.heatJoules,
    heatIsMeasured:
      actual.heatIsMeasured &&
      (firstRecordedOperation || ledger.actual.heatIsMeasured),
    temperatureDeltaC:
      firstRecordedOperation
        ? actual.temperatureDeltaC
        : ledger.actual.temperatureDeltaC === null || actual.temperatureDeltaC === null
          ? null
          : Math.max(Math.abs(ledger.actual.temperatureDeltaC), Math.abs(actual.temperatureDeltaC)),
    batteryPercentDelta:
      firstRecordedOperation
        ? actual.batteryPercentDelta
        : ledger.actual.batteryPercentDelta === null || actual.batteryPercentDelta === null
          ? null
          : ledger.actual.batteryPercentDelta + actual.batteryPercentDelta,
  });
  const numeric = [
    actual.inferenceOps,
    actual.trainingOps,
    actual.validationEvals,
    actual.storageBytes,
  ];
  const exceedsReserved =
    numeric.some((value, index) => value > [
      reserved.inferenceOps,
      reserved.trainingOps,
      reserved.validationEvals,
      reserved.storageBytes,
    ][index]!) ||
    (reserved.elapsedIsMeasured && !actual.elapsedIsMeasured) ||
    (reserved.elapsedSeconds !== null &&
      actual.elapsedSeconds !== null &&
      actual.elapsedSeconds > reserved.elapsedSeconds) ||
    (reserved.energyIsMeasured && !actual.energyIsMeasured) ||
    (reserved.energyJoules !== null &&
      actual.energyJoules !== null &&
      actual.energyJoules > reserved.energyJoules) ||
    (reserved.peakMemoryIsMeasured && !actual.peakMemoryIsMeasured) ||
    (reserved.peakMemoryBytes !== null &&
      actual.peakMemoryBytes !== null &&
      actual.peakMemoryBytes > reserved.peakMemoryBytes) ||
    (reserved.heatIsMeasured && !actual.heatIsMeasured) ||
    (reserved.heatJoules !== null &&
      actual.heatJoules !== null &&
      actual.heatJoules > reserved.heatJoules);
  const exceedsBudget =
    combined.inferenceOps > ledger.budget.maxInferenceOps ||
    combined.trainingOps > ledger.budget.maxTrainingOps ||
    combined.validationEvals > ledger.budget.maxValidationEvals ||
    combined.storageBytes > ledger.budget.maxStorageBytes ||
    (ledger.budget.maxElapsedSeconds !== null && !combined.elapsedIsMeasured) ||
    (ledger.budget.maxElapsedSeconds !== null &&
      combined.elapsedSeconds !== null &&
      combined.elapsedSeconds > ledger.budget.maxElapsedSeconds) ||
    (ledger.budget.maxEnergyJoules !== null && !combined.energyIsMeasured) ||
    (ledger.budget.maxEnergyJoules !== null &&
      combined.energyJoules !== null &&
      combined.energyJoules > ledger.budget.maxEnergyJoules) ||
    (ledger.budget.maxPeakMemoryBytes !== null && !combined.peakMemoryIsMeasured) ||
    (ledger.budget.maxPeakMemoryBytes !== null &&
      combined.peakMemoryBytes !== null &&
      combined.peakMemoryBytes > ledger.budget.maxPeakMemoryBytes) ||
    (ledger.budget.maxHeatJoules !== null && !combined.heatIsMeasured) ||
    (ledger.budget.maxHeatJoules !== null &&
      combined.heatJoules !== null &&
      combined.heatJoules > ledger.budget.maxHeatJoules);
  const overrun = exceedsReserved || exceedsBudget;
  const recorded = appendCostEvent(
    ledger,
    {
      kind: overrun ? "ABORTED_OVERRUN" : "ACTUAL_COST_RECORDED",
      operation,
      outcome,
      detail: failureDetail
        ? `Operation failed after resource accounting: ${failureDetail}`
        : overrun
        ? "Actual use exceeded reserved or total budget; actual costs remain recorded and further work must stop."
        : "Actual resource use recorded; missing readings remain unknown.",
      requestedWorstCase: reserved,
      actualCost: actual,
    },
    {
      actual: combined,
      stopped: ledger.stopped || overrun,
      recordedOperations: ledger.recordedOperations + 1,
    },
  );
  return Object.freeze({
    ledger: recorded,
    withinBudget: !overrun,
    reason: overrun ? "Overrun recorded; ledger stopped without reversing elapsed/resource counters." : "Actual costs recorded.",
  });
}

export function stage07Efficiency(
  oldTargetLoss: number,
  newTargetLoss: number,
  input: {
    readonly elapsedSeconds: number | null;
    readonly elapsedIsMeasured: boolean;
    readonly energyJoules: number | null;
    readonly energyIsMeasured: boolean;
  },
): Stage07Efficiency {
  if (!Number.isFinite(oldTargetLoss) || !Number.isFinite(newTargetLoss)) {
    throw new RangeError("Target losses must be finite.");
  }
  const targetGain = oldTargetLoss - newTargetLoss;
  const elapsed = input.elapsedSeconds;
  const elapsedValid =
    input.elapsedIsMeasured &&
    elapsed !== null &&
    Number.isFinite(elapsed) &&
    elapsed > 0;
  const gainPerElapsedSecond =
    elapsedValid
      ? targetGain / elapsed
      : null;
  const energyValid =
    input.energyIsMeasured &&
    input.energyJoules !== null &&
    Number.isFinite(input.energyJoules) &&
    input.energyJoules > 0;
  return Object.freeze({
    targetGain,
    gainPerElapsedSecond,
    elapsedMetricStatus: elapsedValid
      ? "MEASURED_POSITIVE_DENOMINATOR"
      : input.elapsedIsMeasured
        ? "INVALID_DENOMINATOR"
        : "UNKNOWN_NOT_MEASURED",
    gainPerJoule: energyValid ? targetGain / input.energyJoules! : null,
    jouleMetricStatus: energyValid
      ? "MEASURED_POSITIVE_DENOMINATOR"
      : input.energyIsMeasured
        ? "INVALID_DENOMINATOR"
        : "UNKNOWN_NOT_MEASURED",
  });
}

export function integrateMeasuredPower(samples: readonly {
  readonly elapsedSeconds: number;
  readonly watts: number;
  readonly measured: boolean;
}[]): number | null {
  if (
    samples.length < 2 ||
    samples.some((sample) =>
      !sample.measured ||
      !Number.isFinite(sample.elapsedSeconds) ||
      !Number.isFinite(sample.watts) ||
      sample.watts < 0
    )
  ) return null;
  let joules = 0;
  for (let index = 1; index < samples.length; index += 1) {
    const previous = samples[index - 1]!;
    const current = samples[index]!;
    const deltaSeconds = current.elapsedSeconds - previous.elapsedSeconds;
    if (deltaSeconds <= 0) return null;
    joules += ((previous.watts + current.watts) / 2) * deltaSeconds;
  }
  return Number.isFinite(joules) ? joules : null;
}

export function paretoNondominatedFeasible(
  candidates: readonly ParetoCandidate[],
): readonly string[] {
  const eligible = candidates.filter((candidate) =>
    candidate.feasible &&
    Number.isFinite(candidate.targetGain) &&
    finiteNonnegative(candidate.anchorRegression) &&
    finiteNonnegative(candidate.evaluationUnits) &&
    finiteNonnegative(candidate.storageBytes),
  );
  const dominates = (a: ParetoCandidate, b: ParetoCandidate) => {
    const noWorse =
      a.targetGain >= b.targetGain &&
      a.anchorRegression <= b.anchorRegression &&
      a.evaluationUnits <= b.evaluationUnits &&
      a.storageBytes <= b.storageBytes;
    const strictlyBetter =
      a.targetGain > b.targetGain ||
      a.anchorRegression < b.anchorRegression ||
      a.evaluationUnits < b.evaluationUnits ||
      a.storageBytes < b.storageBytes;
    return noWorse && strictlyBetter;
  };
  return Object.freeze(eligible
    .filter((candidate) => !eligible.some((other) => other.id !== candidate.id && dominates(other, candidate)))
    .map(({ id }) => id)
    .sort());
}

export function runStage07MatchedComparison(): Stage07Comparison {
  const coupled = runAllCoupledExperiments(true, 50);
  const fullMask = coupled.filter((run) => run.mask[0] === 1 && run.mask[1] === 1);
  const candidateRows: ParetoCandidate[] = fullMask.map((run) => ({
    id: run.regime,
    targetGain: run.initialMetrics.targetLoss - run.finalMetrics.targetLoss,
    anchorRegression: Math.max(0, run.finalMetrics.anchorLoss - run.initialMetrics.anchorLoss),
    inferenceOps: 0,
    trainingOps: run.gradientEvaluations,
    validationEvals: run.validationEvaluations,
    evaluationUnits: run.evaluationUnits,
    storageBytes: 0,
    feasible:
      run.status === "FEASIBLE" &&
      run.finalMetrics.targetLoss <= COUPLED_FIXTURE.targetThreshold &&
      run.finalMetrics.anchorLoss <= COUPLED_FIXTURE.anchorThreshold &&
      run.finalMetrics.driftFromBase <= COUPLED_FIXTURE.radius,
    evidence: `Matched base, η=${COUPLED_FIXTURE.learningRate}, and 50 evaluation-unit cap; ${run.status}.`,
  }));

  const f32Candidates: ReadonlyArray<{
    readonly id: string;
    readonly weights: WeightVector;
  }> = [
    { id: "f32-analytic-patch-A", weights: Object.freeze([1, 2]) },
    { id: "f32-analytic-patch-B", weights: Object.freeze([29 / 13, 2 / 13]) },
  ];
  for (const candidate of f32Candidates) {
    const [w1, w2] = candidate.weights;
    const targetLoss = (3 * w1 + 2 * w2 - 7) ** 2;
    const anchorLoss = (w1 ** 2 + w2 ** 2 - 5) ** 2;
    candidateRows.push({
      id: candidate.id,
      targetGain: 1 - targetLoss,
      anchorRegression: Math.max(0, anchorLoss),
      inferenceOps: 0,
      trainingOps: 0,
      validationEvals: 2,
      evaluationUnits: 2,
      storageBytes: 8,
      feasible:
        targetLoss <= COUPLED_FIXTURE.targetThreshold &&
        anchorLoss <= COUPLED_FIXTURE.anchorThreshold,
      evidence: `Stage 04/05 analytical F32 fixture at (${w1},${w2}); one 8-byte two-value patch payload; 2 validation bundles.`,
    });
  }

  const quantized = runStage06PatchCases();
  for (const item of quantized.cases.filter((row) =>
    (row.caseId === "Q6.3" || row.caseId === "Q6.4") &&
    row.status === "ACCEPTED" &&
    row.quantizedTargetLoss !== null &&
    row.quantizedAnchorLoss !== null
  )) {
    const targetLoss = item.quantizedTargetLoss!;
    const anchorLoss = item.quantizedAnchorLoss!;
    candidateRows.push({
      id: item.caseId,
      targetGain: item.baselineTargetLoss - targetLoss,
      anchorRegression: Math.max(0, anchorLoss - item.baselineAnchorLoss),
      inferenceOps: 0,
      trainingOps: 0,
      validationEvals: item.evaluationUnits,
      evaluationUnits: item.evaluationUnits,
      storageBytes: 6,
      feasible:
        targetLoss <= COUPLED_FIXTURE.targetThreshold &&
        anchorLoss <= COUPLED_FIXTURE.anchorThreshold,
      evidence: `${item.calibration}; ${item.evaluationAttempts} candidate evaluation(s); dequantized F32 arithmetic.`,
    });
  }

  return Object.freeze({
    schema: "archon-stage07-matched-toy-comparison-v0.1",
    fixture: "two-weight-analytic",
    budgetEvaluationUnitsPerRun: 50,
    candidates: Object.freeze(candidateRows.map((row) => Object.freeze(row))),
    nondominatedFeasibleIds: paretoNondominatedFeasible(candidateRows),
    elapsedSeconds: null,
    energyJoules: null,
    peakMemoryBytes: null,
    heatJoules: null,
    temperatureDeltaC: null,
    batteryPercentDelta: null,
    note: "Ordinary arithmetic/evaluation counts are software proxies. No elapsed-time, joule, battery, heat, phone, or model-scale result is measured. Pareto dominance applies only to these declared finite toy metrics.",
  });
}

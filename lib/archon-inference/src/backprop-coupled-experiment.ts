/**
 * Deterministic two-weight calculus and governance comparison.
 *
 * This is a finite software experiment, not neural-network training and not a
 * claim about preventing catastrophic forgetting in a language model.
 */
export const COUPLED_FIXTURE = Object.freeze({
  base: Object.freeze([2, 1] as const),
  targetThreshold: 0.01,
  anchorThreshold: 0.05,
  maxAttempts: 50,
  maxEvaluationUnits: 50,
  radius: 1.6,
  learningRate: 0.05,
  anchorLambda: 0.25,
  anchorRadiusSquared: 5,
  rawTargetAtBase: 7,
  anchorTarget: 5,
});

export type WeightVector = readonly [number, number];
export type AuthorityMask = readonly [0 | 1, 0 | 1];
export type CoupledRegime =
  | "unconstrained-sgd"
  | "reject-only-gate"
  | "tangent-projected"
  | "anchor-regularized-sgd";

export interface CoupledMetrics {
  readonly targetLoss: number;
  readonly anchorLoss: number;
  readonly targetGain: number;
  readonly anchorGain: number;
  readonly driftFromBase: number;
}

export interface CoupledGates {
  readonly x: boolean;
  readonly y: boolean;
  readonly t: boolean;
  readonly d: boolean;
  readonly a: boolean;
  readonly e: boolean;
}

export interface CoupledStepTrace {
  readonly attempt: number;
  readonly before: WeightVector;
  readonly analyticTargetGradient: WeightVector;
  readonly analyticAnchorGradient: WeightVector;
  readonly methodGradient: WeightVector;
  readonly rawDelta: WeightVector;
  readonly proposed: WeightVector;
  readonly after: WeightVector;
  readonly accepted: boolean;
  readonly reason: string;
  readonly targetLossBefore: number;
  readonly targetLossCandidate: number | null;
  readonly anchorLossCandidate: number | null;
  readonly targetGainCandidate: number | null;
  readonly stepNorm: number | null;
  readonly driftFromBase: number;
  readonly evaluationUnitsCharged: number;
  readonly evaluationUnitsRemaining: number;
  readonly gates: CoupledGates;
}

export interface CoupledRunResult {
  readonly schema: "archon-coupled-stage02-03-run-v0.1";
  readonly regime: CoupledRegime;
  readonly mask: AuthorityMask;
  readonly authorized: boolean;
  readonly status:
    | "FEASIBLE"
    | "NOT_FEASIBLE"
    | "REJECTED_UNAUTHORIZED"
    | "BUDGET_EXHAUSTED"
    | "STEP_LIMIT";
  readonly stopReason: string;
  readonly initial: WeightVector;
  readonly final: WeightVector;
  readonly initialMetrics: CoupledMetrics;
  readonly finalMetrics: CoupledMetrics;
  readonly attemptedSteps: number;
  readonly acceptedSteps: number;
  readonly rejectedSteps: number;
  readonly evaluationUnits: number;
  readonly evaluationUnitsRemaining: number;
  readonly gradientEvaluations: number;
  readonly validationEvaluations: number;
  readonly lambda: number | null;
  readonly trace: readonly CoupledStepTrace[];
}

export interface PartialMaskFeasibility {
  readonly mask: AuthorityMask;
  readonly frozenCoordinate: "w1" | "w2";
  readonly targetCompatibleInterval: readonly [number, number];
  readonly anchorCompatibleInterval: readonly [number, number];
  readonly intervalsOverlap: boolean;
  readonly targetResidualAtAnchorMidpoint: number;
  readonly conclusion: string;
}

export const COUPLED_INTERSECTIONS: readonly WeightVector[] = Object.freeze([
  Object.freeze([1, 2] as const),
  Object.freeze([29 / 13, 2 / 13] as const),
]);

function vec(a: number, b: number): WeightVector {
  return Object.freeze([a, b] as const);
}

function finiteVector(w: WeightVector): boolean {
  return Number.isFinite(w[0]) && Number.isFinite(w[1]);
}

function dot(a: WeightVector, b: WeightVector): number {
  return a[0] * b[0] + a[1] * b[1];
}

function sub(a: WeightVector, b: WeightVector): WeightVector {
  return vec(a[0] - b[0], a[1] - b[1]);
}

function add(a: WeightVector, b: WeightVector): WeightVector {
  return vec(a[0] + b[0], a[1] + b[1]);
}

function scale(a: WeightVector, factor: number): WeightVector {
  return vec(a[0] * factor, a[1] * factor);
}

function norm(a: WeightVector): number {
  return Math.hypot(a[0], a[1]);
}

export function coupledTargetResidual(w: WeightVector): number {
  return 3 * w[0] + 2 * w[1] - COUPLED_FIXTURE.rawTargetAtBase;
}

export function coupledTargetLoss(w: WeightVector): number {
  const residual = coupledTargetResidual(w);
  return residual * residual;
}

export function coupledAnchorConstraint(w: WeightVector): number {
  return dot(w, w) - COUPLED_FIXTURE.anchorRadiusSquared;
}

export function coupledAnchorLoss(w: WeightVector): number {
  const residual = coupledAnchorConstraint(w);
  return residual * residual;
}

export function coupledTargetGradient(w: WeightVector): WeightVector {
  const residual = coupledTargetResidual(w);
  return vec(2 * residual * 3, 2 * residual * 2);
}

export function coupledAnchorLossGradient(w: WeightVector): WeightVector {
  const residual = coupledAnchorConstraint(w);
  return vec(4 * residual * w[0], 4 * residual * w[1]);
}

export function coupledAnchorConstraintGradient(w: WeightVector): WeightVector {
  return vec(2 * w[0], 2 * w[1]);
}

export function lineCircleFeasible(targetConstant: number): boolean {
  return Number.isFinite(targetConstant) && Math.abs(targetConstant) <= Math.sqrt(65);
}

export function coupledMetrics(w: WeightVector): CoupledMetrics {
  const targetLoss = coupledTargetLoss(w);
  const anchorLoss = coupledAnchorLoss(w);
  return Object.freeze({
    targetLoss,
    anchorLoss,
    targetGain: coupledTargetLoss(COUPLED_FIXTURE.base) - targetLoss,
    anchorGain: coupledAnchorLoss(COUPLED_FIXTURE.base) - anchorLoss,
    driftFromBase: norm(sub(w, COUPLED_FIXTURE.base)),
  });
}

export function centralDifferenceGradient(
  fn: (w: WeightVector) => number,
  w: WeightVector,
  h = 1e-6,
): WeightVector {
  if (!finiteVector(w) || !Number.isFinite(h) || h <= 0) {
    throw new RangeError("Finite weights and a positive finite step are required.");
  }
  const first = (fn(vec(w[0] + h, w[1])) - fn(vec(w[0] - h, w[1]))) / (2 * h);
  const second = (fn(vec(w[0], w[1] + h)) - fn(vec(w[0], w[1] - h))) / (2 * h);
  if (!Number.isFinite(first) || !Number.isFinite(second)) {
    throw new RangeError("Finite-difference gradient is non-finite.");
  }
  return vec(first, second);
}

export function unconstrainedTargetLimit(mask: AuthorityMask): WeightVector {
  if (mask[0] === 1 && mask[1] === 1) {
    const residual = coupledTargetResidual(COUPLED_FIXTURE.base);
    const denom = 2 * (9 + 4);
    const step = (2 * residual) / denom;
    return vec(2 - 3 * step, 1 - 2 * step);
  }
  if (mask[0] === 1 && mask[1] === 0) {
    return vec(5 / 3, 1);
  }
  if (mask[0] === 0 && mask[1] === 1) {
    return vec(2, 1.5);
  }
  return COUPLED_FIXTURE.base;
}

export function partialMaskFeasibility(
  mask: AuthorityMask,
): PartialMaskFeasibility | null {
  const sqrtAnchorBand = Math.sqrt(COUPLED_FIXTURE.anchorThreshold);
  if (mask[0] === 1 && mask[1] === 0) {
    const targetInterval = Object.freeze([
      (7 - 2 - Math.sqrt(COUPLED_FIXTURE.targetThreshold)) / 3,
      (7 - 2 + Math.sqrt(COUPLED_FIXTURE.targetThreshold)) / 3,
    ] as const);
    const anchorInterval = Object.freeze([
      Math.sqrt(4 - sqrtAnchorBand),
      Math.sqrt(4 + sqrtAnchorBand),
    ] as const);
    return Object.freeze({
      mask,
      frozenCoordinate: "w2",
      targetCompatibleInterval: targetInterval,
      anchorCompatibleInterval: anchorInterval,
      intervalsOverlap:
        Math.max(targetInterval[0], anchorInterval[0]) <=
        Math.min(targetInterval[1], anchorInterval[1]),
      targetResidualAtAnchorMidpoint:
        3 * ((anchorInterval[0] + anchorInterval[1]) / 2) + 2 - 7,
      conclusion:
        "With w2 frozen at 1, the target-compatible and anchor-compatible w1 intervals do not overlap for the declared approximate thresholds.",
    });
  }
  if (mask[0] === 0 && mask[1] === 1) {
    const targetInterval = Object.freeze([
      (7 - 3 * 2 - Math.sqrt(COUPLED_FIXTURE.targetThreshold)) / 2,
      (7 - 3 * 2 + Math.sqrt(COUPLED_FIXTURE.targetThreshold)) / 2,
    ] as const);
    const anchorSquaredLow = 5 - sqrtAnchorBand - 4;
    const anchorSquaredHigh = 5 + sqrtAnchorBand - 4;
    const anchorInterval = Object.freeze([
      Math.sqrt(Math.max(0, anchorSquaredLow)),
      Math.sqrt(Math.max(0, anchorSquaredHigh)),
    ] as const);
    return Object.freeze({
      mask,
      frozenCoordinate: "w1",
      targetCompatibleInterval: targetInterval,
      anchorCompatibleInterval: anchorInterval,
      intervalsOverlap:
        Math.max(targetInterval[0], anchorInterval[0]) <=
        Math.min(targetInterval[1], anchorInterval[1]),
      targetResidualAtAnchorMidpoint:
        6 + 2 * ((anchorInterval[0] + anchorInterval[1]) / 2) - 7,
      conclusion:
        "With w1 frozen at 2, the declared target and anchor bands are tested by interval overlap; the result is computed, not inferred from exact infeasibility.",
    });
  }
  return null;
}

function gatesFor(
  w: WeightVector,
  mask: AuthorityMask,
  attempt: number,
  budgetPass: boolean,
  current: WeightVector,
): CoupledGates {
  const metrics = coupledMetrics(w);
  const step = norm(sub(w, current));
  return Object.freeze({
    x: coupledTargetLoss(current) - metrics.targetLoss > 0,
    y: metrics.anchorLoss <= COUPLED_FIXTURE.anchorThreshold,
    t: attempt <= COUPLED_FIXTURE.maxAttempts,
    d: step <= COUPLED_FIXTURE.radius && metrics.driftFromBase <= COUPLED_FIXTURE.radius,
    a: mask.every((value) => value === 0 || value === 1),
    e: budgetPass,
  });
}

function retractedCandidate(
  w: WeightVector,
  rawDelta: WeightVector,
  mask: AuthorityMask,
): { readonly candidate: WeightVector; readonly valid: boolean; readonly reason: string } {
  let candidate = add(w, rawDelta);
  const currentConstraint = coupledAnchorConstraint(w);
  const candidateNorm = norm(candidate);
  if (!Number.isFinite(candidateNorm) || candidateNorm === 0) {
    return { candidate: w, valid: false, reason: "Circle retraction is undefined." };
  }
  candidate = scale(candidate, Math.sqrt(COUPLED_FIXTURE.anchorRadiusSquared) / candidateNorm);
  candidate = vec(
    mask[0] === 1 ? candidate[0] : w[0],
    mask[1] === 1 ? candidate[1] : w[1],
  );
  const frozenPreserved =
    (mask[0] === 1 || candidate[0] === w[0]) &&
    (mask[1] === 1 || candidate[1] === w[1]);
  const circleError = Math.abs(coupledAnchorConstraint(candidate));
  const valid = frozenPreserved && circleError <= 1e-10 && Math.abs(currentConstraint) <= 1e-8;
  return {
    candidate: valid ? candidate : w,
    valid,
    reason: valid
      ? "Circle retraction passed final radius and frozen-coordinate rechecks."
      : "Circle retraction failed final radius or authority-mask recheck.",
  };
}

function tangentGradient(w: WeightVector, targetGradient: WeightVector, mask: AuthorityMask): WeightVector {
  const maskedTarget = vec(
    mask[0] ? targetGradient[0] : 0,
    mask[1] ? targetGradient[1] : 0,
  );
  const normal = coupledAnchorConstraintGradient(w);
  const maskedNormal = vec(
    mask[0] ? normal[0] : 0,
    mask[1] ? normal[1] : 0,
  );
  const normalSquared = dot(maskedNormal, maskedNormal);
  if (normalSquared <= 0) return vec(0, 0);
  const coefficient = dot(maskedTarget, maskedNormal) / normalSquared;
  return vec(
    mask[0] ? maskedTarget[0] - coefficient * maskedNormal[0] : 0,
    mask[1] ? maskedTarget[1] - coefficient * maskedNormal[1] : 0,
  );
}

function targetAtMaskedLimit(mask: AuthorityMask): boolean {
  const limit = unconstrainedTargetLimit(mask);
  return Math.abs(coupledTargetResidual(limit)) <= 1e-12;
}

export function runCoupledExperiment(input: {
  readonly regime: CoupledRegime;
  readonly mask: AuthorityMask;
  readonly humanApproved: boolean;
  readonly learningRate?: number;
  readonly lambda?: number;
  readonly maxAttempts?: number;
  readonly evaluationBudget?: number;
}): CoupledRunResult {
  const learningRate = input.learningRate ?? COUPLED_FIXTURE.learningRate;
  const lambda =
    input.lambda ??
    (input.regime === "anchor-regularized-sgd"
      ? COUPLED_FIXTURE.anchorLambda
      : null);
  const maxAttempts = input.maxAttempts ?? COUPLED_FIXTURE.maxAttempts;
  const evaluationBudget = input.evaluationBudget ?? COUPLED_FIXTURE.maxEvaluationUnits;
  if (
    !Number.isFinite(learningRate) ||
    learningRate <= 0 ||
    !Number.isInteger(maxAttempts) ||
    maxAttempts < 1 ||
    maxAttempts > COUPLED_FIXTURE.maxAttempts ||
    !Number.isInteger(evaluationBudget) ||
    evaluationBudget < 1 ||
    evaluationBudget > COUPLED_FIXTURE.maxEvaluationUnits ||
    !input.mask.every((value) => value === 0 || value === 1) ||
    (lambda !== null && (!Number.isFinite(lambda) || lambda < 0))
  ) {
    throw new RangeError("Invalid rate, budget, mask, or regularization coefficient.");
  }
  const mask = Object.freeze([...input.mask]) as AuthorityMask;
  const initial = COUPLED_FIXTURE.base;
  if (!input.humanApproved) {
    return Object.freeze({
      schema: "archon-coupled-stage02-03-run-v0.1",
      regime: input.regime,
      mask,
      authorized: false,
      status: "REJECTED_UNAUTHORIZED",
      stopReason: "Explicit local human approval is required before a toy run.",
      initial,
      final: initial,
      initialMetrics: coupledMetrics(initial),
      finalMetrics: coupledMetrics(initial),
      attemptedSteps: 0,
      acceptedSteps: 0,
      rejectedSteps: 0,
      evaluationUnits: 0,
      evaluationUnitsRemaining: evaluationBudget,
      gradientEvaluations: 0,
      validationEvaluations: 0,
      lambda,
      trace: Object.freeze([]),
    });
  }

  let current: WeightVector = initial;
  let evaluationUnits = 0;
  let gradientEvaluations = 0;
  let validationEvaluations = 0;
  let attemptedSteps = 0;
  let acceptedSteps = 0;
  let rejectedSteps = 0;
  let status: CoupledRunResult["status"] = "STEP_LIMIT";
  let stopReason = "Attempt limit reached before the declared target and anchor gates passed.";
  const trace: CoupledStepTrace[] = [];

  // The baseline is one complete objective/constraint observation.
  if (evaluationBudget < 1) {
    throw new RangeError("Budget must cover the immutable-base baseline observation.");
  }
  evaluationUnits += 1;
  validationEvaluations += 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    attemptedSteps += 1;
    const unitsBeforeAttempt = evaluationUnits;
    // Every regime is charged one combined gradient/forward observation and
    // one candidate validation. Preflight both before evaluating either.
    if (evaluationBudget - evaluationUnits < 2) {
      const before = current;
      const metrics = coupledMetrics(before);
      const failedGates = gatesFor(before, mask, attempt, false, before);
      trace.push(Object.freeze({
        attempt,
        before,
        analyticTargetGradient: coupledTargetGradient(before),
        analyticAnchorGradient: coupledAnchorLossGradient(before),
        methodGradient: vec(0, 0),
        rawDelta: vec(0, 0),
        proposed: before,
        after: before,
        accepted: false,
        reason: "Budget preflight rejected the attempt before gradient or candidate evaluation.",
        targetLossBefore: metrics.targetLoss,
        targetLossCandidate: null,
        anchorLossCandidate: null,
        targetGainCandidate: null,
        stepNorm: null,
        driftFromBase: metrics.driftFromBase,
        evaluationUnitsCharged: 0,
        evaluationUnitsRemaining: evaluationBudget - evaluationUnits,
        gates: failedGates,
      }));
      rejectedSteps += 1;
      status = "BUDGET_EXHAUSTED";
      stopReason = "Insufficient remaining evaluation units for the two-unit preflight.";
      break;
    }

    const before = current;
    evaluationUnits += 1;
    gradientEvaluations += 1;
    const targetGradient = coupledTargetGradient(before);
    const anchorGradient = coupledAnchorLossGradient(before);
    let methodGradient = targetGradient;
    if (input.regime === "anchor-regularized-sgd") {
      methodGradient = add(targetGradient, scale(anchorGradient, lambda ?? 0));
    } else if (input.regime === "tangent-projected") {
      methodGradient = tangentGradient(before, targetGradient, mask);
    }
    methodGradient = vec(
      mask[0] ? methodGradient[0] : 0,
      mask[1] ? methodGradient[1] : 0,
    );
    const rawDelta = scale(methodGradient, -learningRate);
    let proposed = add(before, rawDelta);
    let projectionValid = true;
    let projectionReason = "No projection applied by this regime.";

    if (input.regime === "tangent-projected") {
      const retraction = retractedCandidate(before, rawDelta, mask);
      proposed = retraction.candidate;
      projectionValid = retraction.valid;
      projectionReason = retraction.reason;
    }

    // Restore frozen coordinates before validation, then fail if any method
    // attempted to move them. This makes the final recheck explicit.
    proposed = vec(mask[0] ? proposed[0] : before[0], mask[1] ? proposed[1] : before[1]);
    if (!finiteVector(proposed) || !finiteVector(rawDelta)) {
      evaluationUnits += 1;
      validationEvaluations += 1;
      rejectedSteps += 1;
      const metrics = coupledMetrics(before);
      trace.push(Object.freeze({
        attempt,
        before,
        analyticTargetGradient: targetGradient,
        analyticAnchorGradient: anchorGradient,
        methodGradient,
        rawDelta,
        proposed,
        after: before,
        accepted: false,
        reason: "Non-finite proposal rejected; evaluation costs remain charged.",
        targetLossBefore: metrics.targetLoss,
        targetLossCandidate: null,
        anchorLossCandidate: null,
        targetGainCandidate: null,
        stepNorm: null,
        driftFromBase: metrics.driftFromBase,
        evaluationUnitsCharged: evaluationUnits - unitsBeforeAttempt,
        evaluationUnitsRemaining: evaluationBudget - evaluationUnits,
        gates: gatesFor(before, mask, attempt, true, before),
      }));
      status = "NOT_FEASIBLE";
      stopReason = "A non-finite proposal was rejected.";
      break;
    }

    evaluationUnits += 1;
    validationEvaluations += 1;
    const beforeMetrics = coupledMetrics(before);
    const proposedMetrics = coupledMetrics(proposed);
    const stepNorm = norm(sub(proposed, before));
    const hasFiniteMetrics =
      Number.isFinite(proposedMetrics.targetLoss) &&
      Number.isFinite(proposedMetrics.anchorLoss) &&
      Number.isFinite(proposedMetrics.driftFromBase);
    const constraintsPass =
      hasFiniteMetrics &&
      proposedMetrics.anchorLoss <= COUPLED_FIXTURE.anchorThreshold &&
      stepNorm <= COUPLED_FIXTURE.radius &&
      proposedMetrics.driftFromBase <= COUPLED_FIXTURE.radius &&
      projectionValid;
    const improvementPass = proposedMetrics.targetLoss < beforeMetrics.targetLoss;
    const shouldGate =
      input.regime === "reject-only-gate" ||
      input.regime === "tangent-projected";
    const accepted =
      hasFiniteMetrics &&
      finiteVector(proposed) &&
      (input.regime === "unconstrained-sgd" ||
        input.regime === "anchor-regularized-sgd" ||
        (shouldGate && improvementPass && constraintsPass));
    const reason = !hasFiniteMetrics || !finiteVector(proposed)
      ? "Non-finite candidate metrics rejected; gradient and validation evaluation costs remain charged."
      : !projectionValid
      ? projectionReason
      : !improvementPass && shouldGate
        ? "Candidate did not improve target loss; rejected without changing active weights."
        : !constraintsPass && shouldGate
          ? "Candidate failed target, anchor, drift, mask, or post-projection recheck."
          : input.regime === "unconstrained-sgd"
            ? "Unconstrained SGD control accepted the bounded finite proposal."
            : input.regime === "anchor-regularized-sgd"
              ? `Regularized SGD accepted a finite proposal using λ=${lambda}; hard gates are reported, not imposed during this control run.`
            : "Candidate improved target loss and passed anchor, drift, authority, and budget checks; the final target-loss threshold is evaluated separately.";
    const gates = gatesFor(proposed, mask, attempt, true, before);
    if (accepted) {
      current = proposed;
      acceptedSteps += 1;
    } else {
      rejectedSteps += 1;
    }
    trace.push(Object.freeze({
      attempt,
      before,
      analyticTargetGradient: targetGradient,
      analyticAnchorGradient: anchorGradient,
      methodGradient,
      rawDelta,
      proposed,
      after: current,
      accepted,
      reason,
      targetLossBefore: beforeMetrics.targetLoss,
      targetLossCandidate: proposedMetrics.targetLoss,
      anchorLossCandidate: proposedMetrics.anchorLoss,
      targetGainCandidate: beforeMetrics.targetLoss - proposedMetrics.targetLoss,
      stepNorm,
      driftFromBase: proposedMetrics.driftFromBase,
      evaluationUnitsCharged: evaluationUnits - unitsBeforeAttempt,
      evaluationUnitsRemaining: evaluationBudget - evaluationUnits,
      gates,
    }));

    if (!hasFiniteMetrics || !finiteVector(proposed)) {
      status = "NOT_FEASIBLE";
      stopReason = "Non-finite candidate loss or state was rejected after charging its evaluation costs.";
      break;
    }

    const currentMetrics = coupledMetrics(current);
    const isFeasible =
      currentMetrics.targetLoss <= COUPLED_FIXTURE.targetThreshold &&
      currentMetrics.anchorLoss <= COUPLED_FIXTURE.anchorThreshold &&
      currentMetrics.driftFromBase <= COUPLED_FIXTURE.radius;
    if (isFeasible) {
      status = "FEASIBLE";
      stopReason = "Declared target, frozen-anchor, cumulative-drift, authority-mask, and evaluation-budget checks passed.";
      break;
    }
    if (input.regime === "reject-only-gate" && !accepted) {
      // The gate is intentionally reject-only; repeating an identical base
      // proposal cannot improve. Record one rejected attempt, then stop.
      status = "NOT_FEASIBLE";
      stopReason = "Reject-only gate retained the base after its first failed candidate.";
      break;
    }
    if (
      input.regime === "tangent-projected" &&
      !accepted &&
      norm(methodGradient) <= 1e-14
    ) {
      status = "NOT_FEASIBLE";
      stopReason = "No target-improving direction remains inside the authorized tangent subspace.";
      break;
    }
  }

  const finalMetrics = coupledMetrics(current);
  if (status === "STEP_LIMIT" && evaluationUnits >= evaluationBudget) {
    status = "BUDGET_EXHAUSTED";
    stopReason = "Evaluation budget exhausted before all declared gates passed.";
  }
  return Object.freeze({
    schema: "archon-coupled-stage02-03-run-v0.1",
    regime: input.regime,
    mask,
    authorized: true,
    status,
    stopReason,
    initial,
    final: current,
    initialMetrics: coupledMetrics(initial),
    finalMetrics,
    attemptedSteps,
    acceptedSteps,
    rejectedSteps,
    evaluationUnits,
    evaluationUnitsRemaining: evaluationBudget - evaluationUnits,
    gradientEvaluations,
    validationEvaluations,
    lambda,
    trace: Object.freeze(trace),
  });
}

export function runAllCoupledExperiments(
  humanApproved: boolean,
  evaluationBudget = COUPLED_FIXTURE.maxEvaluationUnits,
): readonly CoupledRunResult[] {
  const regimes: readonly CoupledRegime[] = [
    "unconstrained-sgd",
    "reject-only-gate",
    "tangent-projected",
    "anchor-regularized-sgd",
  ];
  const masks: readonly AuthorityMask[] = [[1, 1], [1, 0]];
  return Object.freeze(
    masks.flatMap((mask) =>
      regimes.map((regime) =>
        runCoupledExperiment({
          regime,
          mask,
          humanApproved,
          evaluationBudget,
        }),
      ),
    ),
  );
}

export const STAGE02_03_INTERPRETATION = Object.freeze({
  feasibility:
    "Both exact intersections are accepted; the approximate thresholds and masks are checked independently.",
  control:
    "The unconstrained and regularized controls report hard-gate status but do not enforce target or anchor gates during each update.",
  constrained:
    "Reject-only and tangent-projected methods apply per-candidate target, anchor, drift, authority-mask, and budget checks.",
  limitation:
    "This deterministic two-weight analytic fixture does not establish preservation of capabilities in a language model.",
});

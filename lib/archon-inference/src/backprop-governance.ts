import { scalarGradient, scalarLoss, sha256Hex } from "./backprop-lab.js";

/**
 * Proposed Archon update-governance mapping using the six G4LO symbols as a
 * research template. It is not the canonical G4LO S semantics and is not wired
 * into model training or inference.
 */
export const STAGE03_DEFAULT_POLICY = Object.freeze({
  targetImprovementEpsilon: 0.25,
  anchorLossTolerance: 1,
  strictEtaMin: 0,
  strictEtaMax: 0.1,
  clippedEtaMin: 0,
  clippedEtaMax: 0.2,
  perStepL2Limit: 0.5,
  cumulativeL2Limit: 0.5,
  cumulativeLinfLimit: 0.5,
  maxComputeProxyUnits: 4,
  maxValidationChecks: 4,
});

export interface Stage03Policy {
  readonly targetImprovementEpsilon: number;
  readonly anchorLossTolerance: number;
  readonly strictEtaMin: number;
  readonly strictEtaMax: number;
  readonly clippedEtaMin: number;
  readonly clippedEtaMax: number;
  readonly perStepL2Limit: number;
  readonly cumulativeL2Limit: number;
  readonly cumulativeLinfLimit: number;
  readonly maxComputeProxyUnits: number;
  readonly maxValidationChecks: number;
}

export type Stage03Mode = "strict" | "authorized-clipped";
export type Stage03GateStatus = "PASSED" | "FAILED" | "NOT_EVALUATED";
export type Stage03GateKey = "x" | "y" | "t" | "d" | "a" | "e";

export interface Stage03GateReport {
  readonly x: Stage03GateStatus;
  readonly y: Stage03GateStatus;
  readonly t: Stage03GateStatus;
  readonly d: Stage03GateStatus;
  readonly a: Stage03GateStatus;
  readonly e: Stage03GateStatus;
}

export type Stage03Outcome =
  | "ACCEPTED"
  | "ACCEPTED_CLIPPED"
  | "REJECTED_INVALID"
  | "REJECTED_UNAUTHORIZED"
  | "REJECTED_EXPIRED"
  | "REJECTED_ATTEMPT_CAP"
  | "REJECTED_RATE_ENVELOPE"
  | "REJECTED_CLIP_AUTHORIZATION"
  | "REJECTED_BUDGET"
  | "REJECTED_MASK"
  | "REJECTED_PENDING_ACTIVATION"
  | "REJECTED_NONFINITE"
  | "REJECTED_DRIFT"
  | "REJECTED_TARGET_IMPROVEMENT"
  | "REJECTED_ANCHOR_REGRESSION";

export interface Stage03ProposalResult {
  readonly outcome: Stage03Outcome;
  readonly reason: string;
  readonly gates: Stage03GateReport;
  readonly attempt: number;
  readonly eta: number | null;
  readonly mode: Stage03Mode | null;
  readonly rawGradient: readonly number[] | null;
  readonly maskedGradient: readonly number[] | null;
  readonly rawDelta: readonly number[] | null;
  readonly appliedDelta: readonly number[] | null;
  readonly rawCandidateWeights: readonly number[] | null;
  readonly candidateWeights: readonly number[] | null;
  readonly targetLossBefore: number | null;
  readonly targetLossAfter: number | null;
  readonly targetImprovement: number | null;
  readonly frozenAnchorReferenceLoss: number;
  readonly anchorLossAfter: number | null;
  readonly stepL2: number | null;
  readonly cumulativeL2: number | null;
  readonly cumulativeLinf: number | null;
  readonly computeProxyUnits: number;
  readonly validationChecks: number;
  readonly elapsedMs: number;
}

export interface Stage03CandidateOverlay {
  readonly baseSha256: string;
  readonly weights: readonly number[];
  readonly deltaFromBase: readonly number[];
  readonly acceptedAttempt: number;
}

export interface Stage03SessionEvent {
  readonly sequence: number;
  readonly kind:
    | "session-authorized"
    | "authorization-rejected"
    | "proposal"
    | "rejection"
    | "accepted-change"
    | "activation"
    | "activation-rejected"
    | "rollback";
  readonly attemptedStep?: number;
  readonly elapsedMs: number;
  readonly detail: string;
  readonly eta?: number | null;
  readonly mode?: Stage03Mode | null;
  readonly gates?: Stage03GateReport;
  readonly baseSha256?: string;
  readonly weights?: readonly number[];
  readonly computeProxyUnits: number;
  readonly validationChecks: number;
}

export interface Stage03Session {
  readonly schema: "archon-stage03-governance-toy-v0.1";
  readonly baseWeights: readonly number[];
  readonly baseSha256: string;
  readonly frozenAnchorReferenceLoss: number;
  readonly policy: Stage03Policy;
  readonly sessionStartedAtMs: number;
  readonly sessionAuthorized: boolean;
  readonly authorizationId: string | null;
  readonly authorizedAtMs: number | null;
  readonly expiresAtMs: number | null;
  readonly maxAttemptedSteps: number;
  readonly allowClippedProposal: boolean;
  readonly parameterMask: readonly number[] | null;
  readonly attemptedSteps: number;
  readonly computeProxyUnits: number;
  readonly validationChecks: number;
  readonly elapsedMs: number;
  readonly pendingOverlay: Stage03CandidateOverlay | null;
  readonly activeOverlay: Stage03CandidateOverlay | null;
  readonly events: readonly Stage03SessionEvent[];
}

export interface CreateStage03SessionInput {
  readonly baseWeights: readonly number[];
  readonly startedAtMs: number;
  readonly policy?: Partial<Stage03Policy>;
}

export interface AuthorizeStage03SessionInput {
  readonly confirmed: boolean;
  readonly authorizationId: string;
  readonly nowMs: number;
  readonly durationMs: number;
  readonly maxAttemptedSteps: number;
  readonly allowClippedProposal: boolean;
  readonly parameterMask: readonly number[];
}

export interface Stage03ProposalInput {
  readonly eta: number;
  readonly mode: Stage03Mode;
  readonly nowMs: number;
}

const MAX_TOY_WEIGHTS = 64;
const PROJECTION_TOLERANCE = 1e-12;

function finite(value: number): boolean {
  return Number.isFinite(value);
}

function frozenNumbers(values: readonly number[]): readonly number[] {
  return Object.freeze([...values]);
}

function cloneEvents(
  events: readonly Stage03SessionEvent[],
  event: Omit<Stage03SessionEvent, "sequence">,
): readonly Stage03SessionEvent[] {
  return Object.freeze([
    ...events,
    Object.freeze({ ...event, sequence: events.length + 1 }),
  ]);
}

function validatePolicy(policy: Stage03Policy): void {
  const nonnegative = [
    ["targetImprovementEpsilon", policy.targetImprovementEpsilon],
    ["anchorLossTolerance", policy.anchorLossTolerance],
    ["strictEtaMin", policy.strictEtaMin],
    ["strictEtaMax", policy.strictEtaMax],
    ["clippedEtaMin", policy.clippedEtaMin],
    ["clippedEtaMax", policy.clippedEtaMax],
    ["perStepL2Limit", policy.perStepL2Limit],
    ["cumulativeL2Limit", policy.cumulativeL2Limit],
    ["cumulativeLinfLimit", policy.cumulativeLinfLimit],
  ] as const;
  for (const [name, value] of nonnegative) {
    if (!finite(value) || value < 0) {
      throw new RangeError(`${name} must be finite and non-negative.`);
    }
  }
  if (
    policy.strictEtaMin > policy.strictEtaMax ||
    policy.clippedEtaMin > policy.clippedEtaMax ||
    policy.strictEtaMax > policy.clippedEtaMax
  ) {
    throw new RangeError("Learning-rate envelopes are inconsistent.");
  }
  for (const [name, value] of [
    ["maxComputeProxyUnits", policy.maxComputeProxyUnits],
    ["maxValidationChecks", policy.maxValidationChecks],
  ] as const) {
    if (!Number.isInteger(value) || value < 1) {
      throw new RangeError(`${name} must be a positive integer.`);
    }
  }
}

function encodeWeights(weights: readonly number[]): Uint8Array {
  return new TextEncoder().encode(JSON.stringify({
    schema: "archon-stage03-base-v0.1",
    weights: [...weights],
  }));
}

function targetLoss(weights: readonly number[]): number {
  return weights.reduce((total, weight) => total + scalarLoss(weight), 0);
}

function anchorLoss(weights: readonly number[]): number {
  return weights.reduce((total, weight) => {
    const error = (2 * weight) - 5;
    return total + error * error;
  }, 0);
}

function normL2(values: readonly number[]): number {
  return Math.hypot(...values);
}

function normLinf(values: readonly number[]): number {
  return values.reduce((largest, value) => Math.max(largest, Math.abs(value)), 0);
}

function within(value: number, maximum: number): boolean {
  return finite(value) && value <= maximum + PROJECTION_TOLERANCE;
}

function withElapsed(session: Stage03Session, nowMs: number): Stage03Session {
  const elapsedMs = finite(nowMs)
    ? Math.max(session.elapsedMs, Math.max(0, nowMs - session.sessionStartedAtMs))
    : session.elapsedMs;
  return { ...session, elapsedMs };
}

function appendEvent(
  session: Stage03Session,
  event: Omit<
    Stage03SessionEvent,
    "sequence" | "elapsedMs" | "computeProxyUnits" | "validationChecks"
  >,
): Stage03Session {
  const nextEvent = {
    ...event,
    elapsedMs: session.elapsedMs,
    computeProxyUnits: session.computeProxyUnits,
    validationChecks: session.validationChecks,
  };
  return {
    ...session,
    events: cloneEvents(session.events, nextEvent),
  };
}

function blankGates(): Stage03GateReport {
  return {
    x: "NOT_EVALUATED",
    y: "NOT_EVALUATED",
    t: "NOT_EVALUATED",
    d: "NOT_EVALUATED",
    a: "NOT_EVALUATED",
    e: "NOT_EVALUATED",
  };
}

export async function createStage03Session(
  input: CreateStage03SessionInput,
): Promise<Stage03Session> {
  const weights = [...input.baseWeights];
  if (
    weights.length < 1 ||
    weights.length > MAX_TOY_WEIGHTS ||
    weights.some((weight) => !finite(weight))
  ) {
    throw new TypeError(`Base weights must contain 1–${MAX_TOY_WEIGHTS} finite values.`);
  }
  if (!finite(input.startedAtMs) || input.startedAtMs < 0) {
    throw new TypeError("Session start time must be finite and non-negative.");
  }
  const policy: Stage03Policy = Object.freeze({
    ...STAGE03_DEFAULT_POLICY,
    ...input.policy,
  });
  validatePolicy(policy);
  const baseWeights = frozenNumbers(weights);
  const baseSha256 = await sha256Hex(encodeWeights(baseWeights));
  const referenceLoss = anchorLoss(baseWeights);
  if (!finite(referenceLoss)) throw new TypeError("Frozen anchor reference loss must be finite.");
  return Object.freeze({
    schema: "archon-stage03-governance-toy-v0.1",
    baseWeights,
    baseSha256,
    frozenAnchorReferenceLoss: referenceLoss,
    policy,
    sessionStartedAtMs: input.startedAtMs,
    sessionAuthorized: false,
    authorizationId: null,
    authorizedAtMs: null,
    expiresAtMs: null,
    maxAttemptedSteps: 0,
    allowClippedProposal: false,
    parameterMask: null,
    attemptedSteps: 0,
    computeProxyUnits: 0,
    // The frozen base anchor evaluation is part of the validation budget.
    validationChecks: 1,
    elapsedMs: 0,
    pendingOverlay: null,
    activeOverlay: null,
    events: Object.freeze([]),
  });
}

export function authorizeStage03Session(
  previous: Stage03Session,
  input: AuthorizeStage03SessionInput,
): { readonly session: Stage03Session; readonly accepted: boolean; readonly reason: string } {
  const session = withElapsed(previous, input.nowMs);
  const id = input.authorizationId.trim();
  const maskValid =
    Array.isArray(input.parameterMask) &&
    input.parameterMask.length === session.baseWeights.length &&
    input.parameterMask.every((value) => value === 0 || value === 1);
  const valid =
    input.confirmed === true &&
    id.length > 0 &&
    finite(input.nowMs) &&
    finite(input.durationMs) &&
    input.durationMs > 0 &&
    finite(input.nowMs + input.durationMs) &&
    Number.isInteger(input.maxAttemptedSteps) &&
    input.maxAttemptedSteps > 0 &&
    typeof input.allowClippedProposal === "boolean" &&
    maskValid &&
    input.nowMs >= previous.sessionStartedAtMs;
  if (!valid) {
    const rejected = appendEvent(session, {
      kind: "authorization-rejected",
      detail: "Session approval, duration, attempt limit, timestamp, or binary parameter mask failed validation.",
      baseSha256: session.baseSha256,
    });
    return Object.freeze({
      session: Object.freeze(rejected),
      accepted: false,
      reason: "Invalid session authorization or parameter mask.",
    });
  }

  const authorized = Object.freeze({
    ...session,
    sessionAuthorized: true,
    authorizationId: id,
    authorizedAtMs: input.nowMs,
    expiresAtMs: input.nowMs + input.durationMs,
    maxAttemptedSteps: input.maxAttemptedSteps,
    allowClippedProposal: input.allowClippedProposal,
    parameterMask: frozenNumbers(input.parameterMask),
  });
  const withEvent = appendEvent(authorized, {
    kind: "session-authorized",
    detail: `Local human confirmation recorded for ${input.maxAttemptedSteps} attempts; clipped proposals ${input.allowClippedProposal ? "allowed" : "not allowed"}. This is not identity authentication.`,
    baseSha256: authorized.baseSha256,
  });
  return Object.freeze({
    session: Object.freeze(withEvent),
    accepted: true,
    reason: "Local research session explicitly authorized.",
  });
}

function rejection(
  session: Stage03Session,
  result: Stage03ProposalResult,
): { readonly session: Stage03Session; readonly result: Stage03ProposalResult } {
  const withEvent = appendEvent(session, {
    kind: "rejection",
    attemptedStep: result.attempt,
    detail: `${result.outcome}: ${result.reason}`,
    eta: result.eta,
    mode: result.mode,
    gates: result.gates,
    baseSha256: session.baseSha256,
  });
  return Object.freeze({
    session: Object.freeze(withEvent),
    result: Object.freeze(result),
  });
}

function buildResult(
  session: Stage03Session,
  fields: Omit<
    Stage03ProposalResult,
    | "attempt"
    | "computeProxyUnits"
    | "validationChecks"
    | "elapsedMs"
    | "frozenAnchorReferenceLoss"
  >,
): Stage03ProposalResult {
  return {
    ...fields,
    attempt: session.attemptedSteps,
    frozenAnchorReferenceLoss: session.frozenAnchorReferenceLoss,
    computeProxyUnits: session.computeProxyUnits,
    validationChecks: session.validationChecks,
    elapsedMs: session.elapsedMs,
  };
}

function failProposal(
  session: Stage03Session,
  fields: {
    outcome: Stage03Outcome;
    reason: string;
    gates: Stage03GateReport;
    eta: number | null;
    mode: Stage03Mode | null;
    rawGradient?: readonly number[] | null;
    maskedGradient?: readonly number[] | null;
    rawDelta?: readonly number[] | null;
    appliedDelta?: readonly number[] | null;
    rawCandidateWeights?: readonly number[] | null;
    candidateWeights?: readonly number[] | null;
    targetLossBefore?: number | null;
    targetLossAfter?: number | null;
    targetImprovement?: number | null;
    anchorLossAfter?: number | null;
    stepL2?: number | null;
    cumulativeL2?: number | null;
    cumulativeLinf?: number | null;
  },
): { readonly session: Stage03Session; readonly result: Stage03ProposalResult } {
  return rejection(
    session,
    buildResult(session, {
      outcome: fields.outcome,
      reason: fields.reason,
      gates: fields.gates,
      eta: fields.eta,
      mode: fields.mode,
      rawGradient: fields.rawGradient ?? null,
      maskedGradient: fields.maskedGradient ?? null,
      rawDelta: fields.rawDelta ?? null,
      appliedDelta: fields.appliedDelta ?? null,
      rawCandidateWeights: fields.rawCandidateWeights ?? null,
      candidateWeights: fields.candidateWeights ?? null,
      targetLossBefore: fields.targetLossBefore ?? null,
      targetLossAfter: fields.targetLossAfter ?? null,
      targetImprovement: fields.targetImprovement ?? null,
      anchorLossAfter: fields.anchorLossAfter ?? null,
      stepL2: fields.stepL2 ?? null,
      cumulativeL2: fields.cumulativeL2 ?? null,
      cumulativeLinf: fields.cumulativeLinf ?? null,
    }),
  );
}

export function proposeStage03Update(
  previous: Stage03Session,
  input: Stage03ProposalInput,
): { readonly session: Stage03Session; readonly result: Stage03ProposalResult } {
  const attemptedStep = previous.attemptedSteps + 1;
  const timed = withElapsed(
    { ...previous, attemptedSteps: attemptedStep },
    input.nowMs,
  );
  const mode =
    input.mode === "strict" || input.mode === "authorized-clipped"
      ? input.mode
      : null;
  const eta = finite(input.eta) ? input.eta : null;
  let session = appendEvent(timed, {
    kind: "proposal",
    attemptedStep,
    detail: "User-triggered Stage 03 toy proposal recorded before validation.",
    eta,
    mode,
    baseSha256: timed.baseSha256,
  });
  let gates = blankGates();

  if (!finite(input.nowMs) || eta === null || !mode) {
    return failProposal(session, {
      outcome: "REJECTED_INVALID",
      reason: "Proposal time, learning rate, or mode is invalid or non-finite.",
      gates,
      eta,
      mode,
    });
  }
  if (!session.sessionAuthorized || !session.authorizationId || !session.parameterMask) {
    gates = { ...gates, a: "FAILED" };
    return failProposal(session, {
      outcome: "REJECTED_UNAUTHORIZED",
      reason: "A locally confirmed human session and binary parameter mask are required.",
      gates,
      eta,
      mode,
    });
  }
  if (session.expiresAtMs === null || input.nowMs >= session.expiresAtMs) {
    gates = { ...gates, t: "FAILED" };
    return failProposal(session, {
      outcome: "REJECTED_EXPIRED",
      reason: "The explicitly authorized session has expired.",
      gates,
      eta,
      mode,
    });
  }
  if (attemptedStep > session.maxAttemptedSteps) {
    gates = { ...gates, t: "FAILED" };
    return failProposal(session, {
      outcome: "REJECTED_ATTEMPT_CAP",
      reason: "The attempted-step/session cap has been reached.",
      gates,
      eta,
      mode,
    });
  }
  if (session.pendingOverlay) {
    gates = { ...gates, t: "FAILED" };
    return failProposal(session, {
      outcome: "REJECTED_PENDING_ACTIVATION",
      reason: "Review and explicitly activate or roll back the pending candidate before another proposal.",
      gates,
      eta,
      mode,
    });
  }

  const etaMinimum = mode === "strict"
    ? session.policy.strictEtaMin
    : session.policy.clippedEtaMin;
  const etaMaximum = mode === "strict"
    ? session.policy.strictEtaMax
    : session.policy.clippedEtaMax;
  if (eta < etaMinimum || eta > etaMaximum) {
    gates = { ...gates, t: "FAILED" };
    return failProposal(session, {
      outcome: "REJECTED_RATE_ENVELOPE",
      reason: mode === "strict"
        ? `η is outside the strict learning-rate envelope [${etaMinimum}, ${etaMaximum}].`
        : `η is outside the authorized clipped-proposal envelope [${etaMinimum}, ${etaMaximum}].`,
      gates,
      eta,
      mode,
    });
  }
  if (mode === "authorized-clipped" && !session.allowClippedProposal) {
    gates = { ...gates, t: "FAILED", a: "FAILED" };
    return failProposal(session, {
      outcome: "REJECTED_CLIP_AUTHORIZATION",
      reason: "Clipped-proposal mode was not separately authorized for this session.",
      gates,
      eta,
      mode,
    });
  }
  gates = { ...gates, t: "PASSED", a: "PASSED" };

  const mask = session.parameterMask;
  if (
    mask.length !== session.baseWeights.length ||
    mask.some((value) => value !== 0 && value !== 1)
  ) {
    gates = { ...gates, a: "FAILED" };
    return failProposal(session, {
      outcome: "REJECTED_MASK",
      reason: "The session mask is not a dimension-matched binary parameter mask.",
      gates,
      eta,
      mode,
    });
  }

  // Preflight reserves one gradient evaluation and one paired target/anchor
  // validation before either operation is run. Attempt accounting already
  // advanced above, including this budget-rejected attempt.
  const computeAvailable =
    session.computeProxyUnits < session.policy.maxComputeProxyUnits;
  const validationAvailable =
    session.validationChecks < session.policy.maxValidationChecks;
  if (!computeAvailable || !validationAvailable) {
    gates = { ...gates, e: "FAILED" };
    return failProposal(session, {
      outcome: "REJECTED_BUDGET",
      reason: `Preflight budget unavailable: compute ${session.computeProxyUnits}/${session.policy.maxComputeProxyUnits}; validation ${session.validationChecks}/${session.policy.maxValidationChecks}. No gradient or candidate validation was run.`,
      gates,
      eta,
      mode,
    });
  }
  gates = { ...gates, e: "PASSED" };

  const currentWeights =
    session.activeOverlay?.weights ?? session.baseWeights;
  session = Object.freeze({
    ...session,
    computeProxyUnits: session.computeProxyUnits + 1,
  });
  let rawGradient: number[];
  try {
    rawGradient = currentWeights.map((weight) => scalarGradient(weight));
  } catch {
    return failProposal(session, {
      outcome: "REJECTED_NONFINITE",
      reason: "Gradient calculation failed; its compute proxy remains charged.",
      gates,
      eta,
      mode,
    });
  }
  if (rawGradient.some((value) => !finite(value))) {
    return failProposal(session, {
      outcome: "REJECTED_NONFINITE",
      reason: "Gradient contained a non-finite value; its compute proxy remains charged.",
      gates,
      eta,
      mode,
      rawGradient,
    });
  }
  const maskedGradient = rawGradient.map((gradient, index) =>
    mask[index] === 1 ? gradient : 0,
  );
  const rawDelta = maskedGradient.map((gradient) => -eta * gradient);
  const rawCandidateWeights = currentWeights.map(
    (weight, index) => weight + rawDelta[index]!,
  );
  if (
    maskedGradient.some((value) => !finite(value)) ||
    rawDelta.some((value) => !finite(value)) ||
    rawCandidateWeights.some((value) => !finite(value))
  ) {
    return failProposal(session, {
      outcome: "REJECTED_NONFINITE",
      reason: "Masked gradient or raw proposal contained a non-finite value; compute remains charged.",
      gates,
      eta,
      mode,
      rawGradient,
      maskedGradient,
      rawDelta,
      rawCandidateWeights,
    });
  }

  const proposedStepNorm = normL2(rawDelta);
  const perStepScale =
    proposedStepNorm > session.policy.perStepL2Limit && proposedStepNorm > 0
      ? session.policy.perStepL2Limit / proposedStepNorm
      : 1;
  const stepAfterCap = rawDelta.map((value) => value * perStepScale);
  const tentativeWeights = currentWeights.map(
    (weight, index) => weight + stepAfterCap[index]!,
  );
  let cumulativeDelta = tentativeWeights.map(
    (weight, index) => weight - session.baseWeights[index]!,
  );
  cumulativeDelta = cumulativeDelta.map((value) =>
    Math.max(
      -session.policy.cumulativeLinfLimit,
      Math.min(session.policy.cumulativeLinfLimit, value),
    ),
  );
  const cumulativeBeforeL2 = normL2(cumulativeDelta);
  if (
    cumulativeBeforeL2 > session.policy.cumulativeL2Limit &&
    cumulativeBeforeL2 > 0
  ) {
    const cumulativeScale =
      session.policy.cumulativeL2Limit / cumulativeBeforeL2;
    cumulativeDelta = cumulativeDelta.map((value) => value * cumulativeScale);
  }
  const candidateWeights = session.baseWeights.map(
    (weight, index) => weight + cumulativeDelta[index]!,
  );
  const appliedDelta = candidateWeights.map(
    (weight, index) => weight - currentWeights[index]!,
  );
  const stepL2 = normL2(appliedDelta);
  const cumulativeL2 = normL2(cumulativeDelta);
  const cumulativeLinf = normLinf(cumulativeDelta);

  const finiteProjection =
    candidateWeights.every(finite) &&
    appliedDelta.every(finite) &&
    finite(stepL2) &&
    finite(cumulativeL2) &&
    finite(cumulativeLinf);
  const finalMaskPass = mask.every(
    (allowed, index) => allowed === 1 || appliedDelta[index] === 0,
  );
  const finalDriftPass =
    finiteProjection &&
    finalMaskPass &&
    within(stepL2, session.policy.perStepL2Limit) &&
    within(cumulativeL2, session.policy.cumulativeL2Limit) &&
    within(cumulativeLinf, session.policy.cumulativeLinfLimit);
  if (!finalDriftPass) {
    gates = { ...gates, d: "FAILED" };
    return failProposal(session, {
      outcome: finiteProjection ? "REJECTED_DRIFT" : "REJECTED_NONFINITE",
      reason: "Final projection check failed the binary mask, per-step L2 cap, cumulative L2/Linf trust region, or finite-value check. Compute remains charged.",
      gates,
      eta,
      mode,
      rawGradient,
      maskedGradient,
      rawDelta,
      appliedDelta,
      rawCandidateWeights,
      candidateWeights,
      stepL2,
      cumulativeL2,
      cumulativeLinf,
    });
  }
  gates = { ...gates, d: "PASSED" };

  // One paired validation check covers target objective plus the frozen
  // held-out anchor fixture. Debit before evaluation so later rejection cannot
  // roll the counter back.
  session = Object.freeze({
    ...session,
    validationChecks: session.validationChecks + 1,
  });
  let targetLossBefore: number;
  let targetLossAfter: number;
  let anchorLossAfter: number;
  try {
    targetLossBefore = targetLoss(currentWeights);
    targetLossAfter = targetLoss(candidateWeights);
    anchorLossAfter = anchorLoss(candidateWeights);
  } catch {
    return failProposal(session, {
      outcome: "REJECTED_NONFINITE",
      reason: "Target or anchor validation failed; its validation counter remains charged.",
      gates,
      eta,
      mode,
      rawGradient,
      maskedGradient,
      rawDelta,
      appliedDelta,
      rawCandidateWeights,
      candidateWeights,
      stepL2,
      cumulativeL2,
      cumulativeLinf,
    });
  }
  if (
    !finite(targetLossBefore) ||
    !finite(targetLossAfter) ||
    !finite(anchorLossAfter)
  ) {
    return failProposal(session, {
      outcome: "REJECTED_NONFINITE",
      reason: "Target or anchor loss was non-finite; compute and validation counters remain charged.",
      gates,
      eta,
      mode,
      rawGradient,
      maskedGradient,
      rawDelta,
      appliedDelta,
      rawCandidateWeights,
      candidateWeights,
      targetLossBefore,
      targetLossAfter,
      anchorLossAfter,
      stepL2,
      cumulativeL2,
      cumulativeLinf,
    });
  }

  const targetImprovement = targetLossBefore - targetLossAfter;
  if (targetImprovement > session.policy.targetImprovementEpsilon) {
    gates = { ...gates, x: "PASSED" };
  } else {
    gates = { ...gates, x: "FAILED" };
  }
  if (
    anchorLossAfter <=
    session.frozenAnchorReferenceLoss + session.policy.anchorLossTolerance
  ) {
    gates = { ...gates, y: "PASSED" };
  } else {
    gates = { ...gates, y: "FAILED" };
  }

  if (gates.x !== "PASSED") {
    return failProposal(session, {
      outcome: "REJECTED_TARGET_IMPROVEMENT",
      reason: `Target loss improvement ${targetImprovement} did not exceed epsilon ${session.policy.targetImprovementEpsilon}. Compute and validation counters remain charged.`,
      gates,
      eta,
      mode,
      rawGradient,
      maskedGradient,
      rawDelta,
      appliedDelta,
      rawCandidateWeights,
      candidateWeights,
      targetLossBefore,
      targetLossAfter,
      targetImprovement,
      anchorLossAfter,
      stepL2,
      cumulativeL2,
      cumulativeLinf,
    });
  }
  if (gates.y !== "PASSED") {
    return failProposal(session, {
      outcome: "REJECTED_ANCHOR_REGRESSION",
      reason: `Held-out anchor loss ${anchorLossAfter} exceeded frozen reference ${session.frozenAnchorReferenceLoss} plus tolerance ${session.policy.anchorLossTolerance}. Compute and validation counters remain charged.`,
      gates,
      eta,
      mode,
      rawGradient,
      maskedGradient,
      rawDelta,
      appliedDelta,
      rawCandidateWeights,
      candidateWeights,
      targetLossBefore,
      targetLossAfter,
      targetImprovement,
      anchorLossAfter,
      stepL2,
      cumulativeL2,
      cumulativeLinf,
    });
  }

  const clipped = rawDelta.some(
    (value, index) => Math.abs(value - appliedDelta[index]!) > PROJECTION_TOLERANCE,
  );
  const outcome = clipped ? "ACCEPTED_CLIPPED" : "ACCEPTED";
  const overlay: Stage03CandidateOverlay = Object.freeze({
    baseSha256: session.baseSha256,
    weights: frozenNumbers(candidateWeights),
    deltaFromBase: frozenNumbers(
      candidateWeights.map((weight, index) => weight - session.baseWeights[index]!),
    ),
    acceptedAttempt: attemptedStep,
  });
  session = Object.freeze({ ...session, pendingOverlay: overlay });
  const result = buildResult(session, {
    outcome,
    reason: clipped
      ? "All six proposed governance gates passed after clipping and final mask/drift rechecks; candidate awaits separate activation approval."
      : "All six proposed governance gates passed; candidate awaits separate activation approval.",
    gates,
    eta,
    mode,
    rawGradient: frozenNumbers(rawGradient),
    maskedGradient: frozenNumbers(maskedGradient),
    rawDelta: frozenNumbers(rawDelta),
    appliedDelta: frozenNumbers(appliedDelta),
    rawCandidateWeights: frozenNumbers(rawCandidateWeights),
    candidateWeights: frozenNumbers(candidateWeights),
    targetLossBefore,
    targetLossAfter,
    targetImprovement,
    anchorLossAfter,
    stepL2,
    cumulativeL2,
    cumulativeLinf,
  });
  const accepted = appendEvent(session, {
    kind: "accepted-change",
    attemptedStep,
    detail: `${outcome}; candidate stored as a pending, base-hash-bound toy overlay. Activation still needs explicit approval.`,
    eta,
    mode,
    gates,
    baseSha256: session.baseSha256,
    weights: overlay.weights,
  });
  return Object.freeze({
    session: Object.freeze(accepted),
    result: Object.freeze(result),
  });
}

export function activateStage03Candidate(
  previous: Stage03Session,
  input: { readonly explicitHumanApproval: boolean; readonly nowMs: number },
): { readonly session: Stage03Session; readonly activated: boolean; readonly reason: string } {
  const session = withElapsed(previous, input.nowMs);
  const valid =
    input.explicitHumanApproval === true &&
    session.sessionAuthorized &&
    session.expiresAtMs !== null &&
    finite(input.nowMs) &&
    input.nowMs < session.expiresAtMs &&
    session.pendingOverlay !== null;
  if (!valid) {
    const rejected = appendEvent(session, {
      kind: "activation-rejected",
      detail: "Activation requires a pending candidate, an unexpired human-authorized session, and separate explicit approval.",
      baseSha256: session.baseSha256,
    });
    return Object.freeze({
      session: Object.freeze(rejected),
      activated: false,
      reason: "Activation authorization or session state failed.",
    });
  }
  const activated = Object.freeze({
    ...session,
    activeOverlay: session.pendingOverlay,
    pendingOverlay: null,
  });
  const withEvent = appendEvent(activated, {
    kind: "activation",
    detail: "Pending toy overlay activated after separate local human approval; no model runtime was changed.",
    baseSha256: session.baseSha256,
    weights: activated.activeOverlay!.weights,
  });
  return Object.freeze({
    session: Object.freeze(withEvent),
    activated: true,
    reason: "Toy overlay activated in the isolated Stage 03 fixture.",
  });
}

export async function rollbackStage03Session(
  previous: Stage03Session,
  nowMs: number,
): Promise<{ readonly session: Stage03Session; readonly verified: boolean }> {
  const timed = withElapsed(previous, nowMs);
  const verified = await (async () => {
    try {
      const bytes = encodeWeights(timed.baseWeights);
      return (await sha256Hex(bytes)) === timed.baseSha256;
    } catch {
      return false;
    }
  })();
  const rolledBack = Object.freeze({
    ...timed,
    pendingOverlay: null,
    activeOverlay: null,
  });
  const withEvent = appendEvent(rolledBack, {
    kind: "rollback",
    detail: verified
      ? "Toy overlays discarded; original immutable base bytes re-read and SHA-256 verified. Attempt, compute, validation, and elapsed counters were preserved."
      : "Toy overlays discarded, but immutable base hash verification failed. Counters were preserved.",
    baseSha256: timed.baseSha256,
  });
  return Object.freeze({
    session: Object.freeze(withEvent),
    verified,
  });
}

export function stage03CurrentWeights(session: Stage03Session): readonly number[] {
  return session.activeOverlay?.weights ?? session.baseWeights;
}

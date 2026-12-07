/**
 * Stage 01 teaching fixture only. This scalar is not a neural-network weight
 * and is not connected to an Archon checkpoint or training loop.
 */
export const BACKPROP_SCALAR_FIXTURE = Object.freeze({
  input: 3,
  target: 12,
  baseWeight: 2.5,
  baseId: "archon-backprop-scalar-v0.1",
});

export const BACKPROP_RATE_BOUNDARIES = Object.freeze({
  monotonicUpperExclusive: 1 / 18,
  oscillationUpperExclusive: 1 / 9,
});

export type ScalarRateClass =
  | "no-learning"
  | "monotonic-convergence"
  | "one-step-convergence"
  | "damped-oscillation"
  | "persistent-oscillation"
  | "divergence";

export type ScalarUpdateMode = "educational" | "governed";

export interface ScalarStep {
  readonly oldWeight: number;
  readonly gradient: number;
  readonly eta: number;
  readonly proposedDelta: number;
  readonly proposedWeight: number;
  readonly verdict: string;
  readonly applied: boolean;
  readonly newWeight: number;
  readonly lossBefore: number;
  readonly lossAfter: number;
  readonly rateClass: ScalarRateClass;
  readonly errorFactor: number;
}

export interface ScalarCandidateOverlay {
  readonly fixtureId: typeof BACKPROP_SCALAR_FIXTURE.baseId;
  readonly baseSha256: string;
  readonly baseWeight: number;
  readonly candidateWeight: number;
  readonly candidateDelta: number;
}

export interface Int8ScalarPreview {
  readonly value: number;
  readonly scale: number;
  readonly zeroPoint: number;
  readonly roundedCodeBeforeSaturation: number;
  readonly quantizedCode: number;
  readonly dequantizedValue: number;
  readonly saturated: boolean;
  readonly rounding: "nearest-ties-to-even";
}

function assertFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
}

export function scalarOutput(weight: number): number {
  assertFinite(weight, "Weight");
  return BACKPROP_SCALAR_FIXTURE.input * weight;
}

export function scalarLoss(weight: number): number {
  const error = scalarOutput(weight) - BACKPROP_SCALAR_FIXTURE.target;
  return error * error;
}

export function scalarGradient(weight: number): number {
  assertFinite(weight, "Weight");
  return 18 * weight - 72;
}

export function classifyScalarLearningRate(eta: number): ScalarRateClass {
  assertFinite(eta, "Learning rate");
  if (eta < 0) throw new RangeError("Learning rate must not be negative.");
  if (eta === 0) return "no-learning";
  if (eta < BACKPROP_RATE_BOUNDARIES.monotonicUpperExclusive) {
    return "monotonic-convergence";
  }
  if (eta === BACKPROP_RATE_BOUNDARIES.monotonicUpperExclusive) {
    return "one-step-convergence";
  }
  if (eta < BACKPROP_RATE_BOUNDARIES.oscillationUpperExclusive) {
    return "damped-oscillation";
  }
  if (eta === BACKPROP_RATE_BOUNDARIES.oscillationUpperExclusive) {
    return "persistent-oscillation";
  }
  return "divergence";
}

export function evaluateScalarStep(
  weight: number,
  eta: number,
  mode: ScalarUpdateMode,
): ScalarStep {
  assertFinite(weight, "Weight");
  const rateClass = classifyScalarLearningRate(eta);
  const gradient = scalarGradient(weight);
  const proposedDelta = -eta * gradient;
  const proposedWeight = weight + proposedDelta;
  assertFinite(proposedDelta, "Proposed weight delta");
  assertFinite(proposedWeight, "Proposed weight");
  const lossBefore = scalarLoss(weight);
  const proposedLoss = scalarLoss(proposedWeight);
  assertFinite(proposedLoss, "Proposed loss");

  const unstable =
    rateClass === "persistent-oscillation" || rateClass === "divergence";
  const applied = !(mode === "governed" && unstable);
  const newWeight = applied ? proposedWeight : weight;
  const lossAfter = applied ? proposedLoss : lossBefore;
  const verdict = applied
    ? rateClass === "no-learning"
      ? "Accepted: η = 0, so the weight and loss do not change."
      : `Accepted in ${mode} mode: ${rateClass.replaceAll("-", " ")}.`
    : `Rejected in governed mode: ${rateClass.replaceAll("-", " ")} is not an allowed update.`;

  return Object.freeze({
    oldWeight: weight,
    gradient,
    eta,
    proposedDelta,
    proposedWeight,
    verdict,
    applied,
    newWeight,
    lossBefore,
    lossAfter,
    rateClass,
    errorFactor: 1 - 18 * eta,
  });
}

export function simulateScalarTrace(
  initialWeight: number,
  eta: number,
  mode: ScalarUpdateMode,
  steps: number,
): readonly ScalarStep[] {
  if (!Number.isInteger(steps) || steps < 1 || steps > 100) {
    throw new RangeError("Simulation steps must be an integer from 1 to 100.");
  }
  const trace: ScalarStep[] = [];
  let weight = initialWeight;
  for (let index = 0; index < steps; index += 1) {
    const step = evaluateScalarStep(weight, eta, mode);
    trace.push(step);
    if (!step.applied) break;
    weight = step.newWeight;
  }
  return Object.freeze(trace);
}

export function createScalarCandidateOverlay(
  baseSha256: string,
  candidateWeight: number,
  baseWeight = BACKPROP_SCALAR_FIXTURE.baseWeight,
): ScalarCandidateOverlay {
  if (!/^[a-f0-9]{64}$/u.test(baseSha256)) {
    throw new TypeError("Candidate overlay must bind to a SHA-256 baseline digest.");
  }
  assertFinite(baseWeight, "Baseline weight");
  assertFinite(candidateWeight, "Candidate weight");
  return Object.freeze({
    fixtureId: BACKPROP_SCALAR_FIXTURE.baseId,
    baseSha256,
    baseWeight,
    candidateWeight,
    candidateDelta: candidateWeight - baseWeight,
  });
}

export function scalarBaselineBytes(): Uint8Array {
  return new TextEncoder().encode(
    JSON.stringify({
      fixtureId: BACKPROP_SCALAR_FIXTURE.baseId,
      input: BACKPROP_SCALAR_FIXTURE.input,
      target: BACKPROP_SCALAR_FIXTURE.target,
      baseWeight: BACKPROP_SCALAR_FIXTURE.baseWeight,
    }),
  );
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto is unavailable; baseline verification cannot continue.");
  }
  const stableBytes = new Uint8Array(bytes.byteLength);
  stableBytes.set(bytes);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", stableBytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function verifyScalarBaselineBytes(
  bytes: Uint8Array,
  expectedSha256: string,
): Promise<boolean> {
  if (!/^[a-f0-9]{64}$/u.test(expectedSha256)) return false;
  return (await sha256Hex(bytes)) === expectedSha256;
}

function roundNearestTiesToEven(value: number): number {
  const lower = Math.floor(value);
  const fraction = value - lower;
  if (fraction < 0.5) return lower;
  if (fraction > 0.5) return lower + 1;
  return lower % 2 === 0 ? lower : lower + 1;
}

export function quantizeScalarToInt8(
  value: number,
  scale: number,
  zeroPoint: number,
): Int8ScalarPreview {
  assertFinite(value, "Scalar value");
  assertFinite(scale, "Quantization scale");
  if (scale <= 0) throw new RangeError("Quantization scale must be greater than zero.");
  if (!Number.isInteger(zeroPoint) || zeroPoint < -128 || zeroPoint > 127) {
    throw new RangeError("INT8 zero point must be an integer from -128 to 127.");
  }

  const scaled = value / scale;
  const lowerSaturationBoundary = -128 - zeroPoint;
  const upperSaturationBoundary = 127 - zeroPoint;
  let roundedCodeBeforeSaturation: number;
  if (scaled <= lowerSaturationBoundary - 1) {
    roundedCodeBeforeSaturation = lowerSaturationBoundary - 1;
  } else if (scaled >= upperSaturationBoundary + 1) {
    roundedCodeBeforeSaturation = upperSaturationBoundary + 1;
  } else {
    roundedCodeBeforeSaturation = roundNearestTiesToEven(scaled);
  }
  const unclampedCode = roundedCodeBeforeSaturation + zeroPoint;
  const quantizedCode = Math.max(-128, Math.min(127, unclampedCode));
  return Object.freeze({
    value,
    scale,
    zeroPoint,
    roundedCodeBeforeSaturation,
    quantizedCode,
    dequantizedValue: (quantizedCode - zeroPoint) * scale,
    saturated: unclampedCode !== quantizedCode,
    rounding: "nearest-ties-to-even",
  });
}

export function finiteDifferenceGradient(
  weight: number,
  stepSize = 1e-6,
): number {
  assertFinite(weight, "Weight");
  assertFinite(stepSize, "Finite-difference step size");
  if (stepSize <= 0) {
    throw new RangeError("Finite-difference step size must be positive.");
  }
  return (
    scalarLoss(weight + stepSize) - scalarLoss(weight - stepSize)
  ) / (2 * stepSize);
}

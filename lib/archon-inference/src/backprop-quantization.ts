import {
  COUPLED_FIXTURE,
  coupledAnchorLoss,
  coupledTargetLoss,
  type AuthorityMask,
  type WeightVector,
} from "./backprop-coupled-experiment.js";

export type Int8Style = "symmetric-signed" | "affine-signed";

export interface QuantizedTensor {
  readonly style: Int8Style;
  readonly codes: readonly number[];
  readonly scale: number;
  readonly zeroPoint: number;
  readonly minUsed: number;
  readonly maxUsed: number;
  readonly changedCodeCount: number;
  readonly saturationCount: number;
  readonly dequantized: readonly number[];
  readonly residualNorm: number;
}

export interface QuantizedPatchCase {
  readonly caseId: string;
  readonly description: string;
  readonly calibration: "pinned-base" | "recalibrated-candidate" | "fixed-lattice";
  readonly status:
    | "ACCEPTED"
    | "REJECTED_SCALE_PIN"
    | "REJECTED_PARITY"
    | "REJECTED_MASK"
    | "REJECTED_DRIFT"
    | "REJECTED_BUDGET"
    | "NO_FEASIBLE_NEIGHBOR";
  readonly reason: string;
  readonly base: WeightVector;
  readonly f32Candidate: WeightVector;
  readonly quantized: QuantizedTensor | null;
  readonly baselineTargetLoss: number;
  readonly baselineAnchorLoss: number;
  readonly f32TargetLoss: number;
  readonly f32AnchorLoss: number;
  readonly quantizedTargetLoss: number | null;
  readonly quantizedAnchorLoss: number | null;
  readonly survivalDisplacementRatio: number | null;
  readonly evaluationAttempts: number;
  readonly evaluationUnits: number;
  readonly feasibleCandidates?: number;
  readonly selectedCodes?: readonly number[] | null;
  readonly trace?: readonly string[];
}

export interface Stage06Report {
  readonly schema: "archon-stage06-quantized-patch-toy-v0.1";
  readonly computeLabel: "DEQUANTIZED_FLOAT32_TOY_ARITHMETIC";
  readonly cases: readonly QuantizedPatchCase[];
  readonly baselineQuantizationError: number;
  readonly fusedSeparateComparison: {
    readonly fused: WeightVector;
    readonly separate: WeightVector;
    readonly maxAbsDifference: number;
    readonly note: string;
  };
  readonly limitations: readonly string[];
}

const roundTiesToEven = (value: number): number => {
  if (!Number.isFinite(value)) throw new TypeError("Rounding input must be finite.");
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction < 0.5) return floor;
  if (fraction > 0.5) return floor + 1;
  return Math.abs(floor % 2) === 0 ? floor : floor + 1;
};

function assertValues(values: readonly number[]): void {
  if (values.length === 0 || !values.every(Number.isFinite)) {
    throw new TypeError("Quantization requires a non-empty vector of finite values.");
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function quantizeSymmetricInt8(
  values: readonly number[],
  pinnedScale?: number,
  referenceCodes?: readonly number[],
): QuantizedTensor {
  assertValues(values);
  if (pinnedScale !== undefined && (!Number.isFinite(pinnedScale) || pinnedScale <= 0)) {
    throw new RangeError("Pinned symmetric scale must be finite and positive.");
  }
  const maxAbs = Math.max(...values.map(Math.abs));
  const scale = pinnedScale ?? (maxAbs === 0 ? 1 : maxAbs / 127);
  const rounded = values.map((value) => roundTiesToEven(value / scale));
  const saturation = rounded.map((value) => value < -127 || value > 127);
  const codes = rounded.map((value) => clamp(value, -127, 127));
  const dequantized = codes.map((code) => code * scale);
  const residualNorm = Math.hypot(...dequantized.map((value, index) => value - values[index]!));
  return Object.freeze({
    style: "symmetric-signed",
    codes: Object.freeze(codes),
    scale,
    zeroPoint: 0,
    minUsed: -127,
    maxUsed: 127,
    changedCodeCount: referenceCodes
      ? codes.filter((code, index) => code !== referenceCodes[index]).length
      : 0,
    saturationCount: saturation.filter(Boolean).length,
    dequantized: Object.freeze(dequantized),
    residualNorm,
  });
}

export function quantizeAffineInt8(
  values: readonly number[],
  includeZero = true,
): QuantizedTensor {
  assertValues(values);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (includeZero) {
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  const scale = max === min ? 1 : (max - min) / 255;
  const zeroPoint = max === min
    ? 0
    : clamp(roundTiesToEven(-128 - min / scale), -128, 127);
  const rounded = values.map((value) => roundTiesToEven(value / scale) + zeroPoint);
  const saturation = rounded.map((value) => value < -128 || value > 127);
  const codes = rounded.map((value) => clamp(value, -128, 127));
  const dequantized = codes.map((code) => (code - zeroPoint) * scale);
  const residualNorm = Math.hypot(...dequantized.map((value, index) => value - values[index]!));
  return Object.freeze({
    style: "affine-signed",
    codes: Object.freeze(codes),
    scale,
    zeroPoint,
    minUsed: min,
    maxUsed: max,
    changedCodeCount: 0,
    saturationCount: saturation.filter(Boolean).length,
    dequantized: Object.freeze(dequantized),
    residualNorm,
  });
}

function metrics(weights: WeightVector) {
  return Object.freeze({
    target: coupledTargetLoss(weights),
    anchor: coupledAnchorLoss(weights),
    drift: Math.hypot(weights[0] - COUPLED_FIXTURE.base[0], weights[1] - COUPLED_FIXTURE.base[1]),
  });
}

function vector(values: readonly number[]): WeightVector {
  if (values.length !== 2 || !values.every(Number.isFinite)) {
    throw new TypeError("This research fixture requires two finite weights.");
  }
  return Object.freeze([values[0]!, values[1]!] as const);
}

function displacementRatio(
  base: WeightVector,
  f32Candidate: WeightVector,
  quantizedBase: WeightVector,
  quantizedCandidate: WeightVector,
): number | null {
  const f32Distance = Math.hypot(
    f32Candidate[0] - base[0],
    f32Candidate[1] - base[1],
  );
  if (f32Distance === 0) return null;
  const quantizedDistance = Math.hypot(
    quantizedCandidate[0] - quantizedBase[0],
    quantizedCandidate[1] - quantizedBase[1],
  );
  return quantizedDistance / f32Distance;
}

function makeCase(input: {
  readonly caseId: string;
  readonly description: string;
  readonly calibration: QuantizedPatchCase["calibration"];
  readonly base: WeightVector;
  readonly candidate: WeightVector;
  readonly scale: number;
  readonly referenceCodes: readonly number[];
  readonly allowSaturation: boolean;
  readonly mask: AuthorityMask;
  readonly evaluationAttempts?: number;
  readonly evaluationUnits?: number;
}): QuantizedPatchCase {
  const quantized = quantizeSymmetricInt8(
    input.candidate,
    input.scale,
    input.referenceCodes,
  );
  const dequantized = vector(quantized.dequantized);
  const quantizedBase = vector(quantizeSymmetricInt8(input.base, input.scale).dequantized);
  const f32Metrics = metrics(input.candidate);
  const qMetrics = metrics(dequantized);
  const maskedMove =
    input.mask.some((value, index) =>
      value === 0 && Math.abs(dequantized[index]! - input.base[index]!) > 1e-12,
    );
  const saturationBlocked = quantized.saturationCount > 0 && !input.allowSaturation;
  const pass =
    f32Metrics.target <= COUPLED_FIXTURE.targetThreshold &&
    f32Metrics.anchor <= COUPLED_FIXTURE.anchorThreshold &&
    qMetrics.target <= COUPLED_FIXTURE.targetThreshold &&
    qMetrics.anchor <= COUPLED_FIXTURE.anchorThreshold &&
    qMetrics.drift <= 1.6;
  const status: QuantizedPatchCase["status"] = maskedMove
    ? "REJECTED_MASK"
    : saturationBlocked
      ? "REJECTED_SCALE_PIN"
      : pass
        ? "ACCEPTED"
        : "REJECTED_PARITY";
  const reason = maskedMove
    ? "Quantized candidate changes a coordinate excluded by the authority mask."
    : saturationBlocked
      ? "Pinned scale would saturate; explicit clip-and-revalidate was not authorized."
      : pass
        ? "F32 and dequantized candidate both meet target, frozen-anchor, and drift criteria."
        : "Candidate failed target, frozen-anchor, or drift parity after dequantization.";
  return Object.freeze({
    caseId: input.caseId,
    description: input.description,
    calibration: input.calibration,
    status,
    reason,
    base: input.base,
    f32Candidate: input.candidate,
    quantized,
    baselineTargetLoss: coupledTargetLoss(input.base),
    baselineAnchorLoss: coupledAnchorLoss(input.base),
    f32TargetLoss: f32Metrics.target,
    f32AnchorLoss: f32Metrics.anchor,
    quantizedTargetLoss: qMetrics.target,
    quantizedAnchorLoss: qMetrics.anchor,
    survivalDisplacementRatio: displacementRatio(input.base, input.candidate, quantizedBase, dequantized),
    evaluationAttempts: input.evaluationAttempts ?? 1,
    evaluationUnits: input.evaluationUnits ?? 1,
  });
}

export function runStage06PatchCases(): Stage06Report {
  const base = COUPLED_FIXTURE.base;
  const pinnedScale = 2 / 127;
  const baseCodes = quantizeSymmetricInt8(base, pinnedScale).codes;
  const micro = vector([base[0] - 0.004, base[1] + 0.003]);
  const patchB = vector([29 / 13, 2 / 13]);
  const patchA = vector([1, 2]);

  const q61 = makeCase({
    caseId: "Q6.1",
    description: "Pinned base scale; micro patch (-0.004,+0.003).",
    calibration: "pinned-base",
    base,
    candidate: micro,
    scale: pinnedScale,
    referenceCodes: baseCodes,
    allowSaturation: false,
    mask: [1, 1],
  });

  const q62Pinned = makeCase({
    caseId: "Q6.2-pinned-reject",
    description: "Candidate B with immutable base scale; saturation rejected.",
    calibration: "pinned-base",
    base,
    candidate: patchB,
    scale: pinnedScale,
    referenceCodes: baseCodes,
    allowSaturation: false,
    mask: [1, 1],
  });
  const q62Clipped = makeCase({
    caseId: "Q6.2-pinned-clipped",
    description: "Candidate B clipped to the pinned scale, then revalidated.",
    calibration: "pinned-base",
    base,
    candidate: patchB,
    scale: pinnedScale,
    referenceCodes: baseCodes,
    allowSaturation: true,
    mask: [1, 1],
  });
  const recalibratedScale = Math.max(...patchB.map(Math.abs)) / 127;
  const recalibratedBaseCodes = quantizeSymmetricInt8(base, recalibratedScale).codes;
  const q62Recalibrated = makeCase({
    caseId: "Q6.2-recalibrated",
    description: "Candidate B recalibrated to its own maximum absolute weight.",
    calibration: "recalibrated-candidate",
    base,
    candidate: patchB,
    scale: recalibratedScale,
    referenceCodes: recalibratedBaseCodes,
    allowSaturation: false,
    mask: [1, 1],
  });
  const q63 = makeCase({
    caseId: "Q6.3",
    description: "Pinned base scale; exact intersection A=(1,2).",
    calibration: "pinned-base",
    base,
    candidate: patchA,
    scale: pinnedScale,
    referenceCodes: baseCodes,
    allowSaturation: false,
    mask: [1, 1],
  });

  const q64 = runNineNeighborSearch({
    base,
    center: patchB,
    scale: 0.02,
    mask: [1, 1],
    evaluationBudget: 9,
    caseId: "Q6.4",
  });
  const microChanged = q61.quantized?.changedCodeCount ?? 0;
  const baselineQuantized = quantizeSymmetricInt8(base, pinnedScale);
  const fusedSeparate = compareFusedAndSeparatePatchBuffers(
    base,
    [vector([-1, 1]), vector([3 / 13, -11 / 13])],
    pinnedScale,
  );
  return Object.freeze({
    schema: "archon-stage06-quantized-patch-toy-v0.1",
    computeLabel: "DEQUANTIZED_FLOAT32_TOY_ARITHMETIC",
    cases: Object.freeze([q61, q62Pinned, q62Clipped, q62Recalibrated, q63, q64]),
    baselineQuantizationError: baselineQuantized.residualNorm,
    fusedSeparateComparison: fusedSeparate,
    limitations: Object.freeze([
      `Q6.1 changed ${microChanged} pinned weight code(s); the micro-patch displacement ratio is ${q61.survivalDisplacementRatio === null ? "N/A" : q61.survivalDisplacementRatio.toPrecision(5)}.`,
      "Scale survival ratios compare quantized displacement with the F32 patch displacement; they can exceed 1, and zero F32 displacement is N/A.",
      "All shown arithmetic uses dequantized Float32 toy values; this is not native INT8 computation or a model checkpoint result.",
      "No energy, battery, thermal, or physical iPhone measurement is taken.",
    ]),
  });
}

export function runNineNeighborSearch(input: {
  readonly base: WeightVector;
  readonly center: WeightVector;
  readonly scale: number;
  readonly mask: AuthorityMask;
  readonly evaluationBudget: number;
  readonly caseId?: string;
}): QuantizedPatchCase {
  if (
    !Number.isFinite(input.scale) ||
    input.scale <= 0 ||
    !Number.isInteger(input.evaluationBudget) ||
    input.evaluationBudget < 0 ||
    !input.mask.every((value) => value === 0 || value === 1)
  ) throw new RangeError("Lattice scale, budget, or mask is invalid.");
  const baseCodes = quantizeSymmetricInt8(input.base, input.scale).codes;
  const rawCenterCodes = quantizeSymmetricInt8(input.center, input.scale).codes;
  const centerCodes = Object.freeze([
    input.mask[0] ? rawCenterCodes[0]! : baseCodes[0]!,
    input.mask[1] ? rawCenterCodes[1]! : baseCodes[1]!,
  ]);
  const searchCenter = vector(centerCodes.map((code) => code * input.scale));
  const offsets: readonly (readonly [number, number])[] = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1], [0, 0], [0, 1],
    [1, -1], [1, 0], [1, 1],
  ];
  const allowed = offsets.filter((offset) =>
    (input.mask[0] === 1 || offset[0] === 0) &&
    (input.mask[1] === 1 || offset[1] === 0),
  );
  const attempts = allowed.length;
  if (input.evaluationBudget < attempts) {
    return Object.freeze({
      caseId: input.caseId ?? "Q6.4",
      description: "Deterministic nine-neighbor INT8 lattice search.",
      calibration: "fixed-lattice",
      status: "REJECTED_BUDGET",
      reason: `Preflight requires ${attempts} candidate evaluation units; budget ${input.evaluationBudget} is insufficient.`,
      base: input.base,
      f32Candidate: searchCenter,
      quantized: null,
      baselineTargetLoss: coupledTargetLoss(input.base),
      baselineAnchorLoss: coupledAnchorLoss(input.base),
      f32TargetLoss: coupledTargetLoss(searchCenter),
      f32AnchorLoss: coupledAnchorLoss(searchCenter),
      quantizedTargetLoss: null,
      quantizedAnchorLoss: null,
      survivalDisplacementRatio: null,
      evaluationAttempts: attempts,
      evaluationUnits: 0,
      feasibleCandidates: 0,
      selectedCodes: null,
      trace: Object.freeze([`Budget preflight: need ${attempts} units; none evaluated.`]),
    });
  }
  const trace: string[] = [];
  const candidates: Array<{
    readonly codes: readonly number[];
    readonly values: WeightVector;
    readonly target: number;
    readonly anchor: number;
    readonly drift: number;
  }> = [];
  for (const [offsetIndex, offset] of allowed.entries()) {
    const codes = Object.freeze([
      clamp(centerCodes[0]! + offset[0], -127, 127),
      clamp(centerCodes[1]! + offset[1], -127, 127),
    ]);
    const values = vector(codes.map((code) => code * input.scale));
    const target = coupledTargetLoss(values);
    const anchor = coupledAnchorLoss(values);
    const drift = Math.hypot(values[0] - input.base[0], values[1] - input.base[1]);
    const maskPass =
      (input.mask[0] === 1 || values[0] === input.base[0]) &&
      (input.mask[1] === 1 || values[1] === input.base[1]);
    const feasible =
      maskPass &&
      target <= COUPLED_FIXTURE.targetThreshold &&
      anchor <= COUPLED_FIXTURE.anchorThreshold &&
      drift <= 1.6;
    trace.push(
      `${offsetIndex + 1}/${attempts} codes [${codes.join(",")}], target ${target}, anchor ${anchor}, drift ${drift}, mask ${maskPass ? "pass" : "fail"}, ${feasible ? "feasible" : "rejected"}.`,
    );
    if (feasible) candidates.push({ codes, values, target, anchor, drift });
  }
  candidates.sort((a, b) =>
    a.target - b.target ||
    a.anchor - b.anchor ||
    a.codes[0]! - b.codes[0]! ||
    a.codes[1]! - b.codes[1]!,
  );
  const selected = candidates[0];
  if (!selected) {
    return Object.freeze({
      caseId: input.caseId ?? "Q6.4",
      description: "Deterministic nine-neighbor INT8 lattice search.",
      calibration: "fixed-lattice",
      status: "NO_FEASIBLE_NEIGHBOR",
      reason: "Every allowed neighbor failed the declared target, anchor, drift, or authority-mask checks.",
      base: input.base,
      f32Candidate: searchCenter,
      quantized: null,
      baselineTargetLoss: coupledTargetLoss(input.base),
      baselineAnchorLoss: coupledAnchorLoss(input.base),
      f32TargetLoss: coupledTargetLoss(searchCenter),
      f32AnchorLoss: coupledAnchorLoss(searchCenter),
      quantizedTargetLoss: null,
      quantizedAnchorLoss: null,
      survivalDisplacementRatio: null,
      evaluationAttempts: attempts,
      evaluationUnits: attempts,
      feasibleCandidates: 0,
      selectedCodes: null,
      trace: Object.freeze(trace),
    });
  }
  const q = quantizeSymmetricInt8(selected.values, input.scale, baseCodes);
  const quantizedBase = vector(quantizeSymmetricInt8(input.base, input.scale).dequantized);
  const centerDisplacement = displacementRatio(input.base, searchCenter, quantizedBase, selected.values);
  return Object.freeze({
    caseId: input.caseId ?? "Q6.4",
    description: "Deterministic nine-neighbor INT8 lattice search; ties break by target loss, anchor loss, then ascending code pair.",
    calibration: "fixed-lattice",
    status: "ACCEPTED",
    reason: `Selected ${selected.codes.join(",")} after evaluating all ${attempts} allowed neighbors; ${candidates.length} met every gate.`,
    base: input.base,
    f32Candidate: searchCenter,
    quantized: q,
    baselineTargetLoss: coupledTargetLoss(input.base),
    baselineAnchorLoss: coupledAnchorLoss(input.base),
    f32TargetLoss: coupledTargetLoss(searchCenter),
    f32AnchorLoss: coupledAnchorLoss(searchCenter),
    quantizedTargetLoss: selected.target,
    quantizedAnchorLoss: selected.anchor,
    survivalDisplacementRatio: centerDisplacement,
    evaluationAttempts: attempts,
    evaluationUnits: attempts,
    feasibleCandidates: candidates.length,
    selectedCodes: Object.freeze([...selected.codes]),
    trace: Object.freeze(trace),
  });
}

export function compareFusedAndSeparatePatchBuffers(
  base: WeightVector,
  patchDeltas: readonly WeightVector[],
  scale: number,
): Stage06Report["fusedSeparateComparison"] {
  let fused = vector(base);
  for (const delta of patchDeltas) {
    fused = vector([
      Math.fround(fused[0] + delta[0]),
      Math.fround(fused[1] + delta[1]),
    ]);
  }
  const fusedQuantized = quantizeSymmetricInt8(fused, scale).dequantized;
  const baseQuantized = quantizeSymmetricInt8(base, scale).dequantized;
  const separate = patchDeltas.reduce<WeightVector>((current, delta) => {
    const deltaQuantized = quantizeSymmetricInt8(delta, scale).dequantized;
    return vector([
      Math.fround(current[0] + deltaQuantized[0]!),
      Math.fround(current[1] + deltaQuantized[1]!),
    ]);
  }, vector(baseQuantized));
  const fusedVector = vector(fusedQuantized);
  return Object.freeze({
    fused: fusedVector,
    separate,
    maxAbsDifference: Math.max(
      Math.abs(fusedVector[0] - separate[0]),
      Math.abs(fusedVector[1] - separate[1]),
    ),
    note: "Toy arithmetic only: fused base-plus-deltas then requantize, compared with separately quantized base and delta buffers. No model block was modified.",
  });
}

export function maskedQuantizedCandidate(
  base: WeightVector,
  candidate: WeightVector,
  mask: AuthorityMask,
): WeightVector {
  return vector([
    mask[0] ? candidate[0] : base[0],
    mask[1] ? candidate[1] : base[1],
  ]);
}

export function zeroDisplacementRatio(
  base: WeightVector,
  f32Candidate: WeightVector,
  quantizedBase: WeightVector,
  quantizedCandidate: WeightVector,
): number | null {
  return displacementRatio(base, f32Candidate, quantizedBase, quantizedCandidate);
}

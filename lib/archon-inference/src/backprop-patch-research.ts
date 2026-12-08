import { sha256Hex } from "./backprop-lab.js";
import {
  COUPLED_FIXTURE,
  coupledAnchorLoss,
  coupledTargetLoss,
  type WeightVector,
} from "./backprop-coupled-experiment.js";

export const PATCH_RESEARCH_SCOPE = "coupled-toy.weights";
export const PATCH_RESEARCH_F32_TOLERANCE = 1e-6;
export const PATCH_RESEARCH_MAX_DRIFT = 1.6;

export type PatchFixture = "antagonistic-exact" | "disjoint-two-task" | "compatible-overlap";
export type PatchAuthorizationStatus = "PROPOSED" | "APPROVED";

export interface PatchProvenance {
  readonly kind: "ANALYTIC_FIXTURE" | "TRAINED_EXPERIMENT";
  readonly source: string;
  readonly method: string;
  readonly metrics: Readonly<Record<string, number | string>>;
}

export interface PatchTensorManifest {
  readonly tensorId: string;
  readonly shape: readonly [2];
  readonly dtype: "float32";
  readonly endianness: "little";
  readonly mask: readonly [0 | 1, 0 | 1];
  readonly payloadHash: string;
}

export interface F32PatchManifestBody {
  readonly schema: "archon-f32-toy-patch-v0.1";
  readonly patchId: string;
  readonly targetComponent: "coupled-two-weight-toy";
  readonly baseSha256: string;
  readonly tensor: PatchTensorManifest;
  readonly provenance: PatchProvenance;
  readonly authorization: {
    readonly status: PatchAuthorizationStatus;
    readonly scope: string;
    readonly approvalId: string | null;
  };
}

export interface F32PatchManifest extends F32PatchManifestBody {
  readonly metadataHash: string;
}

export interface F32PatchArtifact {
  readonly manifest: F32PatchManifest;
  /** Returns a defensive copy; mutating it cannot change the retained bytes. */
  readPayloadCopy(): Uint8Array;
}

export interface PatchVectorMetrics {
  readonly weight: WeightVector;
  readonly taskLossA: number;
  readonly taskLossB: number;
  readonly targetGainA: number;
  readonly anchorOrRetentionGainB: number;
  readonly driftFromBase: number;
}

export interface PatchProofRow {
  readonly patchIds: readonly string[];
  readonly metrics: PatchVectorMetrics;
  readonly noTaskRegression: boolean;
}

export interface PatchCompositionProof {
  readonly schema: "archon-stage04-05-proof-v0.1";
  readonly fixture: PatchFixture;
  readonly baseSha256: string;
  readonly passed: boolean;
  readonly status: "PROOF_PASSED" | "PROOF_REJECTED" | "BUDGET_REJECTED" | "INPUT_REJECTED";
  readonly reason: string;
  readonly baseline: PatchVectorMetrics;
  readonly soloRows: readonly PatchProofRow[];
  readonly composedRow: PatchProofRow | null;
  readonly attemptedCalls: number;
  readonly evaluationUnits: number;
  readonly validationBundleCount: number;
  readonly evaluationBudget: number;
  readonly maxAbsF32Error: number | null;
  readonly overlapCosines: readonly {
    readonly pair: readonly [string, string];
    readonly value: number | null;
    readonly label: "DEFINED" | "N/A_ZERO_NORM" | "N/A_DISJOINT_SCOPE";
  }[];
  readonly events: readonly PatchLedgerEvent[];
}

export interface PatchLedgerEvent {
  readonly sequence: number;
  readonly kind:
    | "proposal"
    | "rejection"
    | "proof-passed"
    | "approval"
    | "activation-prepared"
    | "activation"
    | "rollback"
    | "recovery";
  readonly patchIds: readonly string[];
  readonly detail: string;
  readonly baseSha256: string;
}

export interface PatchCompositionLedger {
  readonly schema: "archon-patch-composition-ledger-v0.1";
  readonly baseWeights: WeightVector;
  readonly baseSha256: string;
  readonly activePatchIds: readonly string[];
  readonly previousActivePatchIds: readonly string[];
  readonly pendingActivation: {
    readonly patchIds: readonly string[];
    readonly previousActivePatchIds: readonly string[];
  } | null;
  readonly events: readonly PatchLedgerEvent[];
}

const encoder = new TextEncoder();
const encoderFatal = new TextDecoder("utf-8", { fatal: true });

function assertFinitePair(values: WeightVector, label: string): void {
  if (!values.every(Number.isFinite)) throw new TypeError(`${label} must contain finite values.`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  const keys = Object.keys(value).sort();
  return keys.length === expected.length && keys.every((key, index) => key === [...expected].sort()[index]);
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Canonical metadata cannot contain non-finite numbers.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (!isRecord(value)) throw new TypeError("Canonical metadata contains an unsupported value.");
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
}

export function encodeF32LittleEndian(values: readonly number[]): Uint8Array {
  const bytes = new Uint8Array(values.length * 4);
  const view = new DataView(bytes.buffer);
  values.forEach((value, index) => {
    if (!Number.isFinite(value)) throw new TypeError("Float32 payload values must be finite.");
    view.setFloat32(index * 4, value, true);
  });
  return bytes;
}

export function decodeF32LittleEndian(bytes: Uint8Array, count: number): readonly number[] {
  if (bytes.byteLength !== count * 4) throw new RangeError("Float32 payload length does not match its shape.");
  const owned = new Uint8Array(bytes);
  const view = new DataView(owned.buffer);
  const values = Array.from({ length: count }, (_, index) => view.getFloat32(index * 4, true));
  if (!values.every(Number.isFinite)) throw new TypeError("Float32 payload contains a non-finite value.");
  return Object.freeze(values);
}

async function baseHash(weights: WeightVector): Promise<string> {
  return sha256Hex(encodeF32LittleEndian(weights));
}

function frozenProvenance(provenance: PatchProvenance): PatchProvenance {
  if (
    (provenance.kind !== "ANALYTIC_FIXTURE" && provenance.kind !== "TRAINED_EXPERIMENT") ||
    !provenance.source.trim() ||
    !provenance.method.trim() ||
    !isRecord(provenance.metrics)
  ) {
    throw new TypeError("Patch provenance must state a kind, source, method, and metrics.");
  }
  const metrics: Record<string, number | string> = {};
  for (const [key, value] of Object.entries(provenance.metrics)) {
    if (!key.trim() || (typeof value !== "number" && typeof value !== "string")) {
      throw new TypeError("Provenance metrics must be named finite numbers or strings.");
    }
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new TypeError("Provenance metrics cannot contain non-finite numbers.");
    }
    metrics[key] = value;
  }
  return Object.freeze({
    kind: provenance.kind,
    source: provenance.source,
    method: provenance.method,
    metrics: Object.freeze(metrics),
  });
}

async function makeArtifact(
  body: Omit<F32PatchManifestBody, "tensor"> & {
    readonly tensor: Omit<PatchTensorManifest, "payloadHash">;
  },
  payloadInput: Uint8Array,
): Promise<F32PatchArtifact> {
  const payload = new Uint8Array(payloadInput);
  const payloadHash = await sha256Hex(payload);
  const tensor: PatchTensorManifest = Object.freeze({
    ...body.tensor,
    shape: Object.freeze([2] as const),
    mask: Object.freeze([...body.tensor.mask]) as readonly [0 | 1, 0 | 1],
    payloadHash,
  });
  const manifestBody: F32PatchManifestBody = Object.freeze({
    schema: body.schema,
    patchId: body.patchId,
    targetComponent: body.targetComponent,
    baseSha256: body.baseSha256,
    tensor,
    provenance: frozenProvenance(body.provenance),
    authorization: Object.freeze({ ...body.authorization }),
  });
  const metadataHash = await sha256Hex(encoder.encode(canonicalJson(manifestBody)));
  const manifest = Object.freeze({ ...manifestBody, metadataHash });
  return Object.freeze({
    manifest,
    readPayloadCopy: () => new Uint8Array(payload),
  });
}

export async function createF32Patch(input: {
  readonly patchId: string;
  readonly baseWeights: WeightVector;
  readonly tensorId?: string;
  readonly delta: WeightVector;
  readonly mask: readonly [0 | 1, 0 | 1];
  readonly scope?: string;
  readonly provenance: PatchProvenance;
}): Promise<F32PatchArtifact> {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/u.test(input.patchId)) {
    throw new TypeError("Patch ID must be a bounded stable identifier.");
  }
  assertFinitePair(input.baseWeights, "Base weights");
  assertFinitePair(input.delta, "Patch delta");
  if (!input.mask.every((value) => value === 0 || value === 1)) {
    throw new TypeError("Patch masks must contain only binary values.");
  }
  if (input.delta.some((value, index) => input.mask[index] === 0 && value !== 0)) {
    throw new TypeError("A patch cannot change a tensor coordinate outside its authority mask.");
  }
  const body = {
    schema: "archon-f32-toy-patch-v0.1" as const,
    patchId: input.patchId,
    targetComponent: "coupled-two-weight-toy" as const,
    baseSha256: await baseHash(input.baseWeights),
    tensor: {
      tensorId: input.tensorId ?? "toy.weights",
      shape: [2] as const,
      dtype: "float32" as const,
      endianness: "little" as const,
      mask: input.mask,
    },
    provenance: frozenProvenance(input.provenance),
    authorization: {
      status: "PROPOSED" as const,
      scope: input.scope ?? PATCH_RESEARCH_SCOPE,
      approvalId: null,
    },
  };
  return makeArtifact(body, encodeF32LittleEndian(input.delta));
}

async function artifactBody(
  artifact: F32PatchArtifact,
): Promise<{ readonly body: F32PatchManifestBody; readonly payload: Uint8Array }> {
  if (!artifact || !isRecord(artifact.manifest) || typeof artifact.readPayloadCopy !== "function") {
    throw new TypeError("Patch artifact is malformed.");
  }
  const raw = artifact.manifest as unknown as Record<string, unknown>;
  if (!exactKeys(raw, [
    "schema", "patchId", "targetComponent", "baseSha256", "tensor",
    "provenance", "authorization", "metadataHash",
  ])) throw new TypeError("Patch manifest contains missing or unknown fields.");
  if (
    raw.schema !== "archon-f32-toy-patch-v0.1" ||
    typeof raw.patchId !== "string" ||
    raw.targetComponent !== "coupled-two-weight-toy" ||
    typeof raw.baseSha256 !== "string" ||
    typeof raw.metadataHash !== "string"
  ) throw new TypeError("Patch manifest identity or schema is invalid.");
  if (!isRecord(raw.tensor) || !exactKeys(raw.tensor, [
    "tensorId", "shape", "dtype", "endianness", "mask", "payloadHash",
  ])) throw new TypeError("Patch tensor metadata contains missing or unknown fields.");
  const tensor = raw.tensor;
  if (
    typeof tensor.tensorId !== "string" ||
    !Array.isArray(tensor.shape) ||
    tensor.shape.length !== 1 ||
    tensor.shape[0] !== 2 ||
    tensor.dtype !== "float32" ||
    tensor.endianness !== "little" ||
    !Array.isArray(tensor.mask) ||
    tensor.mask.length !== 2 ||
    !tensor.mask.every((value) => value === 0 || value === 1) ||
    typeof tensor.payloadHash !== "string"
  ) throw new TypeError("Patch tensor shape, dtype, byte order, mask, or hash is invalid.");
  if (!isRecord(raw.provenance) || !exactKeys(raw.provenance, ["kind", "source", "method", "metrics"])) {
    throw new TypeError("Patch provenance is malformed.");
  }
  const provenance = raw.provenance as unknown as PatchProvenance;
  const safeProvenance = frozenProvenance(provenance);
  if (!isRecord(raw.authorization) || !exactKeys(raw.authorization, ["status", "scope", "approvalId"])) {
    throw new TypeError("Patch authorization metadata is malformed.");
  }
  const authorization = raw.authorization;
  if (
    (authorization.status !== "PROPOSED" && authorization.status !== "APPROVED") ||
    typeof authorization.scope !== "string" ||
    !(authorization.approvalId === null || typeof authorization.approvalId === "string")
  ) throw new TypeError("Patch authorization metadata is invalid.");
  const body: F32PatchManifestBody = Object.freeze({
    schema: raw.schema as F32PatchManifestBody["schema"],
    patchId: raw.patchId,
    targetComponent: raw.targetComponent as F32PatchManifestBody["targetComponent"],
    baseSha256: raw.baseSha256,
    tensor: Object.freeze({
      tensorId: tensor.tensorId,
      shape: Object.freeze([2] as const),
      dtype: "float32" as const,
      endianness: "little" as const,
      mask: Object.freeze([...tensor.mask]) as readonly [0 | 1, 0 | 1],
      payloadHash: tensor.payloadHash,
    }),
    provenance: safeProvenance,
    authorization: Object.freeze({
      status: authorization.status,
      scope: authorization.scope,
      approvalId: authorization.approvalId,
    }),
  });
  const payload = artifact.readPayloadCopy();
  if (!(payload instanceof Uint8Array)) throw new TypeError("Patch payload copy must be bytes.");
  decodeF32LittleEndian(payload, 2);
  if (await sha256Hex(payload) !== body.tensor.payloadHash) {
    throw new Error("Patch payload hash mismatch.");
  }
  const metadataHash = await sha256Hex(encoder.encode(canonicalJson(body)));
  if (metadataHash !== raw.metadataHash) throw new Error("Patch metadata hash mismatch.");
  const delta = decodeF32LittleEndian(payload, 2);
  if (delta.some((value, index) => body.tensor.mask[index] === 0 && value !== 0)) {
    throw new Error("Patch payload changes a masked-off coordinate.");
  }
  return { body, payload };
}

export async function validateF32Patch(artifact: F32PatchArtifact): Promise<{
  readonly valid: true;
  readonly manifest: F32PatchManifest;
  readonly delta: WeightVector;
}> {
  const { body, payload } = await artifactBody(artifact);
  return Object.freeze({
    valid: true,
    manifest: artifact.manifest,
    delta: decodeF32LittleEndian(payload, 2) as WeightVector,
  });
}

export async function approveF32Patch(
  artifact: F32PatchArtifact,
  input: {
    readonly explicitHumanApproval: boolean;
    readonly approvalId: string;
    readonly allowedScope: string;
  },
): Promise<F32PatchArtifact> {
  const { body, payload } = await artifactBody(artifact);
  if (!input.explicitHumanApproval || input.allowedScope !== body.authorization.scope) {
    throw new Error("Explicit human approval for the exact patch scope is required.");
  }
  if (!input.approvalId.trim()) throw new TypeError("A non-empty local approval reference is required.");
  return makeArtifact({
    ...body,
    authorization: {
      status: "APPROVED",
      scope: body.authorization.scope,
      approvalId: input.approvalId,
    },
  }, payload);
}

export async function composeF32Patches(input: {
  readonly baseWeights: WeightVector;
  readonly patches: readonly F32PatchArtifact[];
  readonly expectedBaseSha256?: string;
}): Promise<{
  readonly baseSha256: string;
  readonly patchIds: readonly string[];
  readonly weights: WeightVector;
  readonly deltas: readonly WeightVector[];
  readonly maxAbsChange: number;
  readonly driftFromBase: number;
  readonly maxAbsF32Error: number;
}> {
  assertFinitePair(input.baseWeights, "Base weights");
  if (input.patches.length === 0) throw new RangeError("At least one patch is required.");
  const f32Base = decodeF32LittleEndian(
    encodeF32LittleEndian(input.baseWeights),
    2,
  ) as WeightVector;
  const actualBaseSha = await baseHash(f32Base);
  if (input.expectedBaseSha256 && actualBaseSha !== input.expectedBaseSha256) {
    throw new Error("Current base hash does not match the requested immutable base.");
  }
  const validated = await Promise.all(input.patches.map(artifactBody));
  const ids = validated.map(({ body }) => body.patchId);
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate patch IDs are rejected.");
  for (const { body } of validated) {
    if (body.baseSha256 !== actualBaseSha) throw new Error(`Patch ${body.patchId} targets a different base hash.`);
    if (body.authorization.scope !== PATCH_RESEARCH_SCOPE) throw new Error(`Patch ${body.patchId} has an unauthorized scope.`);
  }
  const ordered = validated
    .map(({ body, payload }) => ({
      id: body.patchId,
      delta: decodeF32LittleEndian(payload, 2) as WeightVector,
    }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  let current = f32Base;
  let exact = [f32Base[0], f32Base[1]];
  for (const patch of ordered) {
    current = Object.freeze([
      Math.fround(current[0] + patch.delta[0]),
      Math.fround(current[1] + patch.delta[1]),
    ] as const);
    exact = [exact[0] + patch.delta[0], exact[1] + patch.delta[1]];
  }
  if (!current.every(Number.isFinite)) throw new TypeError("Composed F32 weights are non-finite.");
  const maxAbsChange = Math.max(
    Math.abs(current[0] - f32Base[0]),
    Math.abs(current[1] - f32Base[1]),
  );
  const driftFromBase = Math.hypot(
    current[0] - f32Base[0],
    current[1] - f32Base[1],
  );
  if (driftFromBase > PATCH_RESEARCH_MAX_DRIFT) {
    throw new Error("Composed patch exceeds the declared cumulative drift bound.");
  }
  return Object.freeze({
    baseSha256: actualBaseSha,
    patchIds: Object.freeze(ordered.map(({ id }) => id)),
    weights: current,
    deltas: Object.freeze(ordered.map(({ delta }) => Object.freeze([...delta]) as WeightVector)),
    maxAbsChange,
    driftFromBase,
    maxAbsF32Error: Math.max(
      Math.abs(current[0] - exact[0]),
      Math.abs(current[1] - exact[1]),
    ),
  });
}

function fixtureBase(fixture: PatchFixture): WeightVector {
  return fixture === "antagonistic-exact" ? COUPLED_FIXTURE.base : Object.freeze([0, 0] as const);
}

function fixtureLosses(fixture: PatchFixture, w: WeightVector): readonly [number, number] {
  if (fixture === "antagonistic-exact") return Object.freeze([coupledTargetLoss(w), coupledAnchorLoss(w)] as const);
  if (fixture === "disjoint-two-task") {
    return Object.freeze([(w[0] - 1) ** 2, (w[1] - 1) ** 2] as const);
  }
  return Object.freeze([(w[0] - 1) ** 2, (w[0] - 1) ** 2] as const);
}

function fixtureMetrics(fixture: PatchFixture, base: WeightVector, w: WeightVector): PatchVectorMetrics {
  const [taskLossA, taskLossB] = fixtureLosses(fixture, w);
  const [baseA, baseB] = fixtureLosses(fixture, base);
  return Object.freeze({
    weight: Object.freeze([...w]) as WeightVector,
    taskLossA,
    taskLossB,
    targetGainA: baseA - taskLossA,
    anchorOrRetentionGainB: baseB - taskLossB,
    driftFromBase: Math.hypot(w[0] - base[0], w[1] - base[1]),
  });
}

function noTaskRegression(candidate: PatchVectorMetrics, baseline: PatchVectorMetrics): boolean {
  return (
    candidate.taskLossA <= baseline.taskLossA + PATCH_RESEARCH_F32_TOLERANCE &&
    candidate.taskLossB <= baseline.taskLossB + PATCH_RESEARCH_F32_TOLERANCE
  );
}

function overlapCosine(
  patchA: { id: string; delta: WeightVector; mask: readonly [0 | 1, 0 | 1] },
  patchB: { id: string; delta: WeightVector; mask: readonly [0 | 1, 0 | 1] },
): PatchCompositionProof["overlapCosines"][number] {
  const indexes = [0, 1].filter((index) => patchA.mask[index] === 1 && patchB.mask[index] === 1);
  if (indexes.length === 0) return Object.freeze({
    pair: Object.freeze([patchA.id, patchB.id]) as readonly [string, string],
    value: null,
    label: "N/A_DISJOINT_SCOPE",
  });
  const a = indexes.map((index) => patchA.delta[index]!);
  const b = indexes.map((index) => patchB.delta[index]!);
  const normA = Math.hypot(...a);
  const normB = Math.hypot(...b);
  if (normA === 0 || normB === 0) return Object.freeze({
    pair: Object.freeze([patchA.id, patchB.id]) as readonly [string, string],
    value: null,
    label: "N/A_ZERO_NORM",
  });
  const value = a.reduce((sum, item, index) => sum + item * b[index]!, 0) / (normA * normB);
  return Object.freeze({
    pair: Object.freeze([patchA.id, patchB.id]) as readonly [string, string],
    value,
    label: "DEFINED",
  });
}

export async function proveF32PatchComposition(input: {
  readonly fixture: PatchFixture;
  readonly patches: readonly F32PatchArtifact[];
  readonly evaluationBudget: number;
  readonly taskLossTolerance?: number;
  readonly anchorTolerance?: number;
}): Promise<PatchCompositionProof> {
  const attemptedCalls = 1;
  const evaluationBudget = input.evaluationBudget;
  const base = fixtureBase(input.fixture);
  const baseSha = await baseHash(base);
  const emptyProof = (
    status: PatchCompositionProof["status"],
    reason: string,
    units = 0,
  ): PatchCompositionProof => Object.freeze({
    schema: "archon-stage04-05-proof-v0.1",
    fixture: input.fixture,
    baseSha256: baseSha,
    passed: false,
    status,
    reason,
    baseline: fixtureMetrics(input.fixture, base, base),
    soloRows: Object.freeze([]),
    composedRow: null,
    attemptedCalls,
    evaluationUnits: units,
    validationBundleCount: units,
    evaluationBudget,
    maxAbsF32Error: null,
    overlapCosines: Object.freeze([]),
    events: Object.freeze([
      Object.freeze({
        sequence: 1,
        kind: "proposal" as const,
        patchIds: Object.freeze(input.patches.map((patch) => patch.manifest.patchId)),
        detail: "Paired patch proof requested.",
        baseSha256: baseSha,
      }),
      Object.freeze({
        sequence: 2,
        kind: "rejection" as const,
        patchIds: Object.freeze(input.patches.map((patch) => patch.manifest.patchId)),
        detail: reason,
        baseSha256: baseSha,
      }),
    ]),
  });
  if (!Number.isInteger(evaluationBudget) || evaluationBudget < 1) {
    return emptyProof("INPUT_REJECTED", "Evaluation budget must be a positive integer.");
  }
  if (input.patches.length !== 2) {
    return emptyProof("INPUT_REJECTED", "Exactly two independent patch artifacts are required for this paired proof.");
  }
  let validated: Awaited<ReturnType<typeof artifactBody>>[];
  let composed: Awaited<ReturnType<typeof composeF32Patches>>;
  try {
    validated = await Promise.all(input.patches.map(artifactBody));
    composed = await composeF32Patches({
      baseWeights: base,
      patches: input.patches,
      expectedBaseSha256: baseSha,
    });
  } catch (error) {
    return emptyProof("INPUT_REJECTED", error instanceof Error ? error.message : "Patch validation failed.");
  }
  const requiredEvaluations = 1 + input.patches.length + 1;
  if (evaluationBudget < requiredEvaluations) {
    return emptyProof(
      "BUDGET_REJECTED",
      `Proof preflight needs ${requiredEvaluations} paired validation bundles; budget ${evaluationBudget} is insufficient, so no loss evaluation ran.`,
    );
  }
  const taskLossTolerance = input.taskLossTolerance ?? 0.01;
  const anchorTolerance = input.anchorTolerance ?? 0.05;
  if (
    !Number.isFinite(taskLossTolerance) ||
    taskLossTolerance < 0 ||
    !Number.isFinite(anchorTolerance) ||
    anchorTolerance < 0
  ) return emptyProof("INPUT_REJECTED", "Loss tolerances must be finite and non-negative.");

  // One bundle per baseline, each solo, and the composed artifact. Each bundle
  // evaluates all independent task losses and the frozen-anchor fixture.
  const baseline = fixtureMetrics(input.fixture, base, base);
  const soloRows: PatchProofRow[] = [];
  for (let index = 0; index < validated.length; index += 1) {
    const { body, payload } = validated[index]!;
    const delta = decodeF32LittleEndian(payload, 2);
    const mask = body.tensor.mask;
    const solo = Object.freeze([
      Math.fround(base[0] + (mask[0] ? delta[0]! : 0)),
      Math.fround(base[1] + (mask[1] ? delta[1]! : 0)),
    ] as const);
    const metrics = fixtureMetrics(input.fixture, base, solo);
    soloRows.push(Object.freeze({
      patchIds: Object.freeze([body.patchId]),
      metrics,
      noTaskRegression: noTaskRegression(metrics, baseline),
    }));
  }
  const composedRow: PatchProofRow = Object.freeze({
    patchIds: composed.patchIds,
    metrics: fixtureMetrics(input.fixture, base, composed.weights),
    noTaskRegression: noTaskRegression(
      fixtureMetrics(input.fixture, base, composed.weights),
      baseline,
    ),
  });
  const composedPass =
    composedRow.noTaskRegression &&
    composedRow.metrics.taskLossA <= taskLossTolerance &&
    (input.fixture !== "antagonistic-exact" ||
      composedRow.metrics.taskLossB <= anchorTolerance);
  const soloPass = soloRows.every((row) => row.noTaskRegression);
  const passed = composedPass && soloPass;
  const overlapCosines = Object.freeze([
    overlapCosine(
      {
        id: validated[0]!.body.patchId,
        delta: decodeF32LittleEndian(validated[0]!.payload, 2) as WeightVector,
        mask: validated[0]!.body.tensor.mask,
      },
      {
        id: validated[1]!.body.patchId,
        delta: decodeF32LittleEndian(validated[1]!.payload, 2) as WeightVector,
        mask: validated[1]!.body.tensor.mask,
      },
    ),
  ]);
  const proofEvent = Object.freeze({
    sequence: 1,
    kind: "proposal" as const,
    patchIds: Object.freeze([...composed.patchIds]),
    detail: "Paired solo-and-composition ProofGate evaluation requested.",
    baseSha256: baseSha,
  });
  return Object.freeze({
    schema: "archon-stage04-05-proof-v0.1",
    fixture: input.fixture,
    baseSha256: baseSha,
    passed,
    status: passed ? "PROOF_PASSED" : "PROOF_REJECTED",
    reason: passed
      ? "Solo and composed task-retention checks passed within the declared finite toy tolerances."
      : "Composition or a solo artifact violated the frozen task-loss criteria; no promotion is authorized.",
    baseline,
    soloRows: Object.freeze(soloRows),
    composedRow,
    attemptedCalls,
    evaluationUnits: requiredEvaluations,
    validationBundleCount: requiredEvaluations,
    evaluationBudget,
    maxAbsF32Error: composed.maxAbsF32Error,
    overlapCosines,
    events: Object.freeze([
      proofEvent,
      Object.freeze({
        sequence: 2,
        kind: passed ? "proof-passed" as const : "rejection" as const,
        patchIds: Object.freeze([...composed.patchIds]),
        detail: passed
          ? "Proof passed the declared toy checks; explicit human approval is still required."
          : "Proof failed one or more declared toy loss checks.",
        baseSha256: baseSha,
      }),
    ]),
  });
}

function appendLedgerEvent(
  ledger: PatchCompositionLedger,
  kind: PatchLedgerEvent["kind"],
  patchIds: readonly string[],
  detail: string,
): PatchCompositionLedger {
  const event = Object.freeze({
    sequence: ledger.events.length + 1,
    kind,
    patchIds: Object.freeze([...patchIds]),
    detail,
    baseSha256: ledger.baseSha256,
  });
  return Object.freeze({ ...ledger, events: Object.freeze([...ledger.events, event]) });
}

export async function createPatchCompositionLedger(
  baseWeights: WeightVector,
  activePatchIds: readonly string[] = [],
): Promise<PatchCompositionLedger> {
  assertFinitePair(baseWeights, "Immutable base weights");
  if (new Set(activePatchIds).size !== activePatchIds.length) {
    throw new Error("Active patch IDs must be unique.");
  }
  const normalizedBase = decodeF32LittleEndian(
    encodeF32LittleEndian(baseWeights),
    2,
  ) as WeightVector;
  const ledger: PatchCompositionLedger = Object.freeze({
    schema: "archon-patch-composition-ledger-v0.1",
    baseWeights: Object.freeze([...normalizedBase]) as WeightVector,
    baseSha256: await baseHash(normalizedBase),
    activePatchIds: Object.freeze([...activePatchIds]),
    previousActivePatchIds: Object.freeze([...activePatchIds]),
    pendingActivation: null,
    events: Object.freeze([]),
  });
  return appendLedgerEvent(ledger, "proposal", activePatchIds, "Local patch-composition ledger opened on immutable F32 base.");
}

export async function preparePatchPromotion(
  ledger: PatchCompositionLedger,
  patches: readonly F32PatchArtifact[],
  proof: PatchCompositionProof,
  explicitHumanApproval: boolean,
): Promise<PatchCompositionLedger> {
  const ids = patches.map((patch) => patch.manifest.patchId);
  const proofIds = proof.composedRow?.patchIds ?? [];
  if (
    !explicitHumanApproval ||
    !proof.passed ||
    proof.baseSha256 !== ledger.baseSha256 ||
    ids.length !== 2 ||
    new Set(ids).size !== ids.length ||
    [...ids].sort().join("\u0000") !== [...proofIds].sort().join("\u0000")
  ) return appendLedgerEvent(ledger, "rejection", ids, "Promotion rejected: human approval, passing proof, unique IDs, and matching base are all required.");
  try {
    const validated = await Promise.all(patches.map(artifactBody));
    if (validated.some(({ body }) =>
      body.authorization.status !== "APPROVED" ||
      body.authorization.scope !== PATCH_RESEARCH_SCOPE ||
      body.baseSha256 !== ledger.baseSha256
    )) return appendLedgerEvent(ledger, "rejection", ids, "Promotion rejected: each patch needs approved exact scope and the same base hash.");
  } catch {
    return appendLedgerEvent(ledger, "rejection", ids, "Promotion rejected because patch validation failed.");
  }
  const approved = appendLedgerEvent(ledger, "approval", ids, "Explicit local human approval recorded; this is not authenticated owner identity.");
  const prepared = Object.freeze({
    ...approved,
    pendingActivation: Object.freeze({
      patchIds: Object.freeze([...ids].sort()),
      previousActivePatchIds: Object.freeze([...ledger.activePatchIds]),
    }),
  });
  return appendLedgerEvent(prepared, "activation-prepared", ids, "Atomic candidate activation prepared at a toy-safe boundary.");
}

export async function commitPreparedPatchPromotion(
  ledger: PatchCompositionLedger,
): Promise<PatchCompositionLedger> {
  if (!ledger.pendingActivation) return appendLedgerEvent(ledger, "rejection", [], "No prepared activation exists.");
  const verified = await baseHash(ledger.baseWeights);
  if (verified !== ledger.baseSha256) return appendLedgerEvent(ledger, "rejection", ledger.pendingActivation.patchIds, "Immutable base hash mismatch; activation refused.");
  const committed = Object.freeze({
    ...ledger,
    previousActivePatchIds: Object.freeze([...ledger.activePatchIds]),
    activePatchIds: Object.freeze([...ledger.pendingActivation.patchIds]),
    pendingActivation: null,
  });
  return appendLedgerEvent(
    committed,
    "activation",
    ledger.pendingActivation.patchIds,
    "Prepared patch set activated atomically in the toy ledger.",
  );
}

export function recordPatchProof(
  ledger: PatchCompositionLedger,
  proof: PatchCompositionProof,
): PatchCompositionLedger {
  if (proof.baseSha256 !== ledger.baseSha256) {
    return appendLedgerEvent(ledger, "rejection", [], "Proof record rejected because its base hash does not match this ledger.");
  }
  return appendLedgerEvent(
    ledger,
    proof.passed ? "proof-passed" : "rejection",
    proof.composedRow?.patchIds ?? [],
    `Proof status ${proof.status}; ${proof.evaluationUnits}/${proof.evaluationBudget} validation bundles charged.`,
  );
}

export async function recoverInterruptedPatchPromotion(
  ledger: PatchCompositionLedger,
): Promise<{ readonly ledger: PatchCompositionLedger; readonly baseVerified: boolean }> {
  if (!ledger.pendingActivation) return Object.freeze({ ledger, baseVerified: await baseHash(ledger.baseWeights) === ledger.baseSha256 });
  const baseVerified = await baseHash(ledger.baseWeights) === ledger.baseSha256;
  const recovered = Object.freeze({
    ...ledger,
    activePatchIds: Object.freeze([...ledger.pendingActivation.previousActivePatchIds]),
    pendingActivation: null,
  });
  return Object.freeze({
    ledger: appendLedgerEvent(
      recovered,
      "recovery",
      ledger.pendingActivation.patchIds,
      baseVerified
        ? "Interrupted activation discarded; restored the previous active patch list and verified immutable base."
        : "Interrupted activation discarded; immutable base hash verification failed.",
    ),
    baseVerified,
  });
}

export async function rollbackPatchPromotion(
  ledger: PatchCompositionLedger,
): Promise<{ readonly ledger: PatchCompositionLedger; readonly baseVerified: boolean }> {
  const baseVerified = await baseHash(ledger.baseWeights) === ledger.baseSha256;
  const rolled = Object.freeze({
    ...ledger,
    activePatchIds: Object.freeze([...ledger.previousActivePatchIds]),
    pendingActivation: null,
  });
  return Object.freeze({
    ledger: appendLedgerEvent(
      rolled,
      "rollback",
      ledger.activePatchIds,
      baseVerified
        ? "Active set returned to the previous patch list; original base bytes/hash verified."
        : "Active set cleared to the previous list, but immutable base verification failed.",
    ),
    baseVerified,
  });
}

export async function immutableBaseSha256(weights: WeightVector): Promise<string> {
  return baseHash(weights);
}

export function assertStrictUtf8(bytes: Uint8Array): string {
  return encoderFatal.decode(new Uint8Array(bytes));
}

import { calculateG4loDisplacementFixture } from "@workspace/anchor-core/geometry";

export const DYNAMIC_PATCH_FORMAT = "archon-dynamic-patch-v1" as const;
export const DYNAMIC_PATCH_BASE = Object.freeze({
  version: "public-bpe-browser-v1",
  sha256: "34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593",
});
export const DYNAMIC_PATCH_LIMITS = Object.freeze({
  packageBytes: 8_192,
  payloadBytes: 4_096,
  additionalMemoryBytes: 16_384,
  baseGenerationTokens: 16,
});

export type DynamicPatchKind =
  | "knowledge-overlay-v1"
  | "math-correction-v1"
  | "runtime-config-v1";

export interface DynamicPatchManifest {
  readonly format: typeof DYNAMIC_PATCH_FORMAT;
  readonly patchId: string;
  readonly version: string;
  readonly kind: DynamicPatchKind;
  readonly targetComponent: "browser-local-public-bpe";
  readonly compatibleBase: {
    readonly version: string;
    readonly sha256: string;
  };
  readonly payloadSha256: string;
  readonly provenance: {
    readonly type: "project-authored-fixture";
    readonly source: string;
    readonly date: string;
  };
  readonly scope: "device-lab-experiment-only";
  readonly dependencies: readonly string[];
  readonly conflicts: readonly string[];
  readonly resourceBounds: {
    readonly maxPayloadBytes: number;
    readonly maxAdditionalMemoryBytes: number;
  };
  readonly rollback: {
    readonly method: "deactivate-to-immutable-bpe-baseline";
    readonly baselineId: string;
  };
}

export type DynamicPatchPayload =
  | {
      readonly kind: "knowledge-overlay-v1";
      readonly entries: readonly {
        readonly key: string;
        readonly value: string;
      }[];
    }
  | {
      readonly kind: "math-correction-v1";
      readonly fixtureId: "g4lo-3-4-5-displacement";
      readonly action: "replace-candidate-with-independent-result";
    }
  | {
      readonly kind: "runtime-config-v1";
      readonly maxGeneratedTokens: number;
    };

export interface ValidatedDynamicPatch {
  readonly manifest: DynamicPatchManifest;
  readonly payload: DynamicPatchPayload;
  readonly manifestSha256: string;
  readonly payloadSha256: string;
  readonly packageBytes: number;
}

export interface DynamicPatchCompatibilityContext {
  readonly base?: {
    readonly version: string;
    readonly sha256: string;
  };
  readonly availablePatchIds?: readonly string[];
  readonly activePatchIds?: readonly string[];
}

export interface DynamicPatchActivationState {
  readonly activePatchId: string | null;
  readonly pendingPatchId: string | null;
  readonly approvedPatchIds: readonly string[];
}

export type DynamicPatchActivationGate =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reasonCode:
        | "not-approved"
        | "inference-not-at-safe-boundary"
        | "rollback-required";
    };

export interface DynamicPatchRecoveryState {
  readonly patchId: string | null;
  readonly state: DynamicPatchActivationState;
}

export type DynamicPatchFixtureResult =
  | {
      readonly kind: "knowledge-overlay-v1";
      readonly before: string;
      readonly after: string;
    }
  | {
      readonly kind: "math-correction-v1";
      readonly before: string;
      readonly after: string;
      readonly candidate: number;
      readonly verifiedDenominator: number;
    }
  | {
      readonly kind: "runtime-config-v1";
      readonly beforeMaxGeneratedTokens: number;
      readonly afterMaxGeneratedTokens: number;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function exactKeys(
  value: Record<string, unknown>,
  expected: readonly string[],
  label: string,
): void {
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  if (
    actual.length !== wanted.length ||
    actual.some((key, index) => key !== wanted[index])
  ) {
    throw new TypeError(`${label} has unknown or missing fields.`);
  }
}

function boundedString(
  value: unknown,
  label: string,
  maxLength = 256,
): asserts value is string {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.length > maxLength ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(value)
  ) {
    throw new TypeError(`${label} is invalid.`);
  }
}

function isDigest(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/u.test(value);
}

function canonicalJson(value: unknown, ancestors = new Set<object>()): string {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TypeError("Patch JSON does not allow non-finite numbers.");
    }
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    if (ancestors.has(value)) throw new TypeError("Patch JSON is circular.");
    ancestors.add(value);
    const encoded = `[${value.map((item) => canonicalJson(item, ancestors)).join(",")}]`;
    ancestors.delete(value);
    return encoded;
  }
  if (!isRecord(value) || ancestors.has(value)) {
    throw new TypeError("Patch payload must be plain JSON data.");
  }
  ancestors.add(value);
  const encoded = `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key], ancestors)}`)
    .join(",")}}`;
  ancestors.delete(value);
  return encoded;
}

function freezeJson<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) {
      freezeJson(child);
    }
  }
  return value;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Web Crypto is unavailable; patch validation cannot continue.");
  }
  const stableBuffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(stableBuffer).set(bytes);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", stableBuffer);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function parseManifest(value: unknown): DynamicPatchManifest {
  if (!isRecord(value)) throw new TypeError("Patch manifest must be an object.");
  exactKeys(
    value,
    [
      "format",
      "patchId",
      "version",
      "kind",
      "targetComponent",
      "compatibleBase",
      "payloadSha256",
      "provenance",
      "scope",
      "dependencies",
      "conflicts",
      "resourceBounds",
      "rollback",
    ],
    "Patch manifest",
  );
  if (value.format !== DYNAMIC_PATCH_FORMAT) {
    throw new TypeError("Patch format is unsupported.");
  }
  boundedString(value.patchId, "Patch identity", 80);
  if (!/^[a-z0-9][a-z0-9.-]{2,79}$/u.test(value.patchId)) {
    throw new TypeError("Patch identity must use a stable lowercase identifier.");
  }
  boundedString(value.version, "Patch version", 32);
  if (!/^\d+\.\d+\.\d+$/u.test(value.version)) {
    throw new TypeError("Patch version must use semantic version form.");
  }
  if (
    value.kind !== "knowledge-overlay-v1" &&
    value.kind !== "math-correction-v1" &&
    value.kind !== "runtime-config-v1"
  ) {
    throw new TypeError("Patch kind is not allowed.");
  }
  if (value.targetComponent !== "browser-local-public-bpe") {
    throw new TypeError("Patch target component is not allowed.");
  }
  if (!isRecord(value.compatibleBase)) {
    throw new TypeError("Compatible base must be an object.");
  }
  exactKeys(value.compatibleBase, ["version", "sha256"], "Compatible base");
  boundedString(value.compatibleBase.version, "Compatible base version", 64);
  if (!isDigest(value.compatibleBase.sha256)) {
    throw new TypeError("Compatible base digest is invalid.");
  }
  if (!isDigest(value.payloadSha256)) {
    throw new TypeError("Payload digest is invalid.");
  }
  if (!isRecord(value.provenance)) {
    throw new TypeError("Patch provenance must be an object.");
  }
  exactKeys(value.provenance, ["type", "source", "date"], "Patch provenance");
  if (value.provenance.type !== "project-authored-fixture") {
    throw new TypeError("Patch provenance type is not allowed.");
  }
  boundedString(value.provenance.source, "Patch provenance source", 120);
  if (
    typeof value.provenance.date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/u.test(value.provenance.date)
  ) {
    throw new TypeError("Patch provenance date is invalid.");
  }
  if (value.scope !== "device-lab-experiment-only") {
    throw new TypeError("Patch scope is not allowed.");
  }
  for (const key of ["dependencies", "conflicts"] as const) {
    if (
      !Array.isArray(value[key]) ||
      value[key].length > 8 ||
      value[key].some(
        (id) => typeof id !== "string" || !/^[a-z0-9][a-z0-9.-]{2,79}$/u.test(id),
      )
    ) {
      throw new TypeError(`Patch ${key} list is invalid.`);
    }
  }
  if (!isRecord(value.resourceBounds)) {
    throw new TypeError("Patch resource bounds must be an object.");
  }
  exactKeys(
    value.resourceBounds,
    ["maxPayloadBytes", "maxAdditionalMemoryBytes"],
    "Patch resource bounds",
  );
  if (
    !Number.isInteger(value.resourceBounds.maxPayloadBytes) ||
    (value.resourceBounds.maxPayloadBytes as number) < 1 ||
    (value.resourceBounds.maxPayloadBytes as number) >
      DYNAMIC_PATCH_LIMITS.payloadBytes ||
    !Number.isInteger(value.resourceBounds.maxAdditionalMemoryBytes) ||
    (value.resourceBounds.maxAdditionalMemoryBytes as number) < 0 ||
    (value.resourceBounds.maxAdditionalMemoryBytes as number) >
      DYNAMIC_PATCH_LIMITS.additionalMemoryBytes
  ) {
    throw new TypeError("Patch resource bounds exceed the V0.1 limits.");
  }
  if (!isRecord(value.rollback)) {
    throw new TypeError("Patch rollback information must be an object.");
  }
  exactKeys(value.rollback, ["method", "baselineId"], "Patch rollback");
  if (value.rollback.method !== "deactivate-to-immutable-bpe-baseline") {
    throw new TypeError("Patch rollback method is not allowed.");
  }
  boundedString(value.rollback.baselineId, "Patch rollback baseline", 120);
  return value as unknown as DynamicPatchManifest;
}

function parsePayload(value: unknown): DynamicPatchPayload {
  if (!isRecord(value) || typeof value.kind !== "string") {
    throw new TypeError("Patch payload must be a typed JSON object.");
  }
  if (value.kind === "knowledge-overlay-v1") {
    exactKeys(value, ["kind", "entries"], "Knowledge overlay");
    if (!Array.isArray(value.entries) || value.entries.length < 1 || value.entries.length > 4) {
      throw new TypeError("Knowledge overlay must contain one to four entries.");
    }
    for (const entry of value.entries) {
      if (!isRecord(entry)) throw new TypeError("Knowledge entry is invalid.");
      exactKeys(entry, ["key", "value"], "Knowledge entry");
      boundedString(entry.key, "Knowledge key", 64);
      if (!/^[a-z0-9][a-z0-9.-]{1,63}$/u.test(entry.key)) {
        throw new TypeError("Knowledge key must be a lowercase data identifier.");
      }
      boundedString(entry.value, "Knowledge value", 256);
    }
    return value as unknown as DynamicPatchPayload;
  }
  if (value.kind === "math-correction-v1") {
    exactKeys(value, ["kind", "fixtureId", "action"], "Math correction");
    if (
      value.fixtureId !== "g4lo-3-4-5-displacement" ||
      value.action !== "replace-candidate-with-independent-result"
    ) {
      throw new TypeError("Math correction is not an approved deterministic operation.");
    }
    return value as unknown as DynamicPatchPayload;
  }
  if (value.kind === "runtime-config-v1") {
    exactKeys(value, ["kind", "maxGeneratedTokens"], "Runtime configuration patch");
    if (
      !Number.isInteger(value.maxGeneratedTokens) ||
      (value.maxGeneratedTokens as number) < 1 ||
      (value.maxGeneratedTokens as number) >=
        DYNAMIC_PATCH_LIMITS.baseGenerationTokens
    ) {
      throw new TypeError("Runtime patch may only lower the existing generation cap.");
    }
    return value as unknown as DynamicPatchPayload;
  }
  throw new TypeError("Patch payload kind is not allowed.");
}

export async function validateDynamicPatchPackage(
  bytes: Uint8Array,
  context: DynamicPatchCompatibilityContext = {},
): Promise<ValidatedDynamicPatch> {
  if (
    !(bytes instanceof Uint8Array) ||
    bytes.byteLength === 0 ||
    bytes.byteLength > DYNAMIC_PATCH_LIMITS.packageBytes
  ) {
    throw new TypeError("Patch package is empty or exceeds the 8 KiB cap.");
  }
  let decoded: string;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new TypeError("Patch package is not valid UTF-8.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded) as unknown;
  } catch {
    throw new TypeError("Patch package is not valid JSON.");
  }
  if (!isRecord(parsed)) throw new TypeError("Patch package must be an object.");
  exactKeys(parsed, ["manifest", "payload"], "Patch package");
  const manifest = parseManifest(parsed.manifest);
  const payload = parsePayload(parsed.payload);
  const base = context.base ?? DYNAMIC_PATCH_BASE;
  if (
    manifest.compatibleBase.version !== base.version ||
    manifest.compatibleBase.sha256 !== base.sha256
  ) {
    throw new TypeError("Patch is incompatible with the installed base version or hash.");
  }
  if (manifest.kind !== payload.kind) {
    throw new TypeError("Manifest kind does not match its data payload.");
  }
  const available = new Set(context.availablePatchIds ?? []);
  const active = new Set(context.activePatchIds ?? []);
  for (const dependency of manifest.dependencies) {
    if (!available.has(dependency) && !active.has(dependency)) {
      throw new TypeError(`Required patch dependency is unavailable: ${dependency}.`);
    }
  }
  for (const conflict of manifest.conflicts) {
    if (active.has(conflict)) {
      throw new TypeError(`Patch conflicts with active patch: ${conflict}.`);
    }
  }
  const canonicalPayload = new TextEncoder().encode(canonicalJson(payload));
  if (
    canonicalPayload.byteLength > manifest.resourceBounds.maxPayloadBytes ||
    canonicalPayload.byteLength > DYNAMIC_PATCH_LIMITS.payloadBytes
  ) {
    throw new TypeError("Patch payload exceeds its declared or V0.1 byte limit.");
  }
  if (
    manifest.resourceBounds.maxAdditionalMemoryBytes >
    DYNAMIC_PATCH_LIMITS.additionalMemoryBytes
  ) {
    throw new TypeError("Patch memory bound exceeds the V0.1 limit.");
  }
  const payloadSha256 = await sha256Hex(canonicalPayload);
  if (payloadSha256 !== manifest.payloadSha256) {
    throw new TypeError("Patch payload SHA-256 does not match its manifest.");
  }
  const manifestSha256 = await sha256Hex(
    new TextEncoder().encode(canonicalJson(manifest)),
  );
  return freezeJson({
    manifest,
    payload,
    manifestSha256,
    payloadSha256,
    packageBytes: bytes.byteLength,
  });
}

export function evaluateDynamicPatchActivationGate(
  state: DynamicPatchActivationState,
  patchId: string,
  safeBoundary: boolean,
): DynamicPatchActivationGate {
  if (!state.approvedPatchIds.includes(patchId)) {
    return Object.freeze({ ok: false, reasonCode: "not-approved" });
  }
  if (!safeBoundary) {
    return Object.freeze({
      ok: false,
      reasonCode: "inference-not-at-safe-boundary",
    });
  }
  if (state.activePatchId || state.pendingPatchId) {
    return Object.freeze({ ok: false, reasonCode: "rollback-required" });
  }
  return Object.freeze({ ok: true });
}

export function recoverDynamicPatchActivation(
  state: DynamicPatchActivationState,
): DynamicPatchRecoveryState {
  const patchId = state.pendingPatchId;
  if (!patchId) {
    return Object.freeze({
      patchId: null,
      state: Object.freeze({
        activePatchId: state.activePatchId,
        pendingPatchId: null,
        approvedPatchIds: Object.freeze([...state.approvedPatchIds]),
      }),
    });
  }
  return Object.freeze({
    patchId,
    state: Object.freeze({
      activePatchId: null,
      pendingPatchId: null,
      approvedPatchIds: Object.freeze(
        state.approvedPatchIds.filter((approved) => approved !== patchId),
      ),
    }),
  });
}

export function serializeDynamicPatchPackage(
  manifest: DynamicPatchManifest,
  payload: DynamicPatchPayload,
): Uint8Array {
  return new TextEncoder().encode(
    JSON.stringify({ manifest, payload }),
  );
}

export function getDynamicPatchRuntimeCap(
  patch: ValidatedDynamicPatch | null,
  baseMaximum = DYNAMIC_PATCH_LIMITS.baseGenerationTokens,
): number {
  if (
    !Number.isInteger(baseMaximum) ||
    baseMaximum < 1 ||
    baseMaximum > DYNAMIC_PATCH_LIMITS.baseGenerationTokens
  ) {
    throw new RangeError("Base generation cap is outside the pinned runtime limit.");
  }
  if (patch?.payload.kind !== "runtime-config-v1") return baseMaximum;
  if (patch.payload.maxGeneratedTokens > baseMaximum) {
    throw new RangeError("Active patch cannot raise the current generation cap.");
  }
  return patch.payload.maxGeneratedTokens;
}

export function evaluateDynamicPatchFixture(
  patch: ValidatedDynamicPatch,
): DynamicPatchFixtureResult {
  switch (patch.payload.kind) {
    case "knowledge-overlay-v1": {
      const fact = patch.payload.entries[0];
      return Object.freeze({
        kind: patch.payload.kind,
        before: "No local fact is available for this key.",
        after: `${fact.key}: ${fact.value}`,
      });
    }
    case "math-correction-v1": {
      const candidate = 12;
      const result = calculateG4loDisplacementFixture(3, 4);
      return Object.freeze({
        kind: patch.payload.kind,
        before: `Candidate denominator: ${candidate} (not checked).`,
        after: `Candidate rejected; existing 3–4–5 fixture result: ${result.denominator}. This fixture result does not define universal G4LO units or formula semantics.`,
        candidate,
        verifiedDenominator: result.denominator,
      });
    }
    case "runtime-config-v1":
      return Object.freeze({
        kind: patch.payload.kind,
        beforeMaxGeneratedTokens: DYNAMIC_PATCH_LIMITS.baseGenerationTokens,
        afterMaxGeneratedTokens: patch.payload.maxGeneratedTokens,
      });
  }
}

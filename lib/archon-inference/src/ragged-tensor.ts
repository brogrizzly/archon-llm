/**
 * Reconstructed and hardened CPU reference for dynamic-length byte patches.
 *
 * The original chat-supplied source was not present in the repository or any
 * fetched ref. This module is a new, spec-driven implementation, not an exact
 * reproduction of that missing source.
 */

export const RAGGED_TENSOR_FORMAT = "archon-ragged-tensor-v0-reconstruction" as const;
export const RAGGED_REFERENCE_VERSION = "0.2.0-hardened-reconstruction" as const;
export const U32_MAX = 0xffff_ffff;

export const DEFAULT_CONTRACT = Object.freeze({
  version: "archon-ragged-contract-v0",
  maxPatchLength: 65_536,
  maxPatchCount: 65_536,
  maxSequenceCount: 65_536,
  maxTotalRows: 1_048_576,
  maxFeatureWidth: 4_096,
  maxBufferBytes: 128 * 1024 * 1024,
  simdLaneBytes: 16,
  assumedStorageAlignmentBytes: 256,
  numericalTolerance: 1e-5,
});

const ALLOWED_CONTRACT_KEYS = new Set<string>(Object.keys(DEFAULT_CONTRACT));

export const RAGGED_ERRORS = Object.freeze({
  INVALID_INPUT: "INVALID_INPUT",
  INVALID_DTYPE: "INVALID_DTYPE",
  INVALID_OFFSETS: "INVALID_OFFSETS",
  EMPTY_PATCH: "EMPTY_PATCH",
  EMPTY_SEQUENCE: "EMPTY_SEQUENCE",
  U32_OVERFLOW: "U32_OVERFLOW",
  RESOURCE_LIMIT: "RESOURCE_LIMIT",
  INVALID_UTF8: "INVALID_UTF8",
  UNSUPPORTED_OPERATION: "UNSUPPORTED_OPERATION",
  ADAPTER_FAILURE: "ADAPTER_FAILURE",
});

export type RaggedDType = "u8" | "f32";
export type RaggedValues = Uint8Array | Float32Array;
export type RaggedReduction = "sum" | "mean" | "max";
export type Utf8BomPolicy = "preserve" | "reject";

export interface RaggedContract {
  readonly version: string;
  readonly maxPatchLength: number;
  readonly maxPatchCount: number;
  readonly maxSequenceCount: number;
  readonly maxTotalRows: number;
  readonly maxFeatureWidth: number;
  readonly maxBufferBytes: number;
  readonly simdLaneBytes: number;
  readonly assumedStorageAlignmentBytes: number;
  readonly numericalTolerance: number;
}

export type RaggedContractOverride = Partial<RaggedContract>;

export interface RaggedTensor {
  readonly format: typeof RAGGED_TENSOR_FORMAT;
  readonly dtype: RaggedDType;
  readonly featureWidth: number;
  readonly values: RaggedValues;
  /** Row offsets per patch: offsets.length === patchCount + 1. */
  readonly offsets: Uint32Array;
  /** Patch offsets per sequence: sequenceOffsets.length === sequenceCount + 1. */
  readonly sequenceOffsets: Uint32Array;
}

export interface PackRaggedOptions {
  readonly dtype?: RaggedDType;
  readonly featureWidth?: number;
  readonly allowEmptySequences?: boolean;
  readonly contract?: RaggedContractOverride;
}

export interface ValidateRaggedOptions {
  readonly allowEmptySequences?: boolean;
  readonly contract?: RaggedContractOverride;
}

export interface DecodeUtf8Options {
  readonly bomPolicy?: Utf8BomPolicy;
  readonly allowEmptySequences?: boolean;
  readonly contract?: RaggedContractOverride;
}

export interface RaggedStorageStats {
  readonly patchCount: number;
  readonly sequenceCount: number;
  readonly totalRows: number;
  readonly maxPatchLength: number;
  readonly featureWidth: number;
  readonly bytesPerValue: number;
  readonly packedValueBytes: number;
  readonly patchOffsetBytes: number;
  readonly sequenceOffsetBytes: number;
  readonly patchOnlyPackedBytes: number;
  readonly fullPackedBytes: number;
  readonly denseValueBytes: number;
  readonly denseValueSlots: number;
  readonly packedValueSlots: number;
  readonly paddingSlotsAvoided: number;
  readonly alignmentBytesAssumed: number;
  readonly note: string;
}

export interface DenseRagged {
  readonly dtype: RaggedDType;
  readonly patchCount: number;
  readonly maxPatchLength: number;
  readonly featureWidth: number;
  readonly values: RaggedValues;
  /** One byte per dense row, with 1 for data and 0 for padding. */
  readonly mask: Uint8Array;
}

export interface RaggedBucket {
  readonly bucketMaxLength: number;
  readonly patchIndices: Uint32Array;
  readonly dense: DenseRagged;
}

export interface BucketedRagged {
  readonly dtype: RaggedDType;
  readonly patchCount: number;
  readonly featureWidth: number;
  readonly buckets: readonly RaggedBucket[];
  readonly totalAllocatedBytes: number;
}

export interface CausalSegmentationDetail {
  /** All offsets including 0 and bytes.length. */
  readonly offsets: Uint32Array;
  /** Strictly interior boundaries committed during streaming before end-of-stream. */
  readonly committedBoundaries: Uint32Array;
  /** Trailing end-of-stream flush offset (null if bytes.length === 0). */
  readonly finalFlushOffset: number | null;
  /** Explicit label distinguishing byte novelty from Shannon or learned entropy. */
  readonly metricKind: "causal-byte-novelty-fraction";
}

export interface RaggedReduceAdapter {
  readonly available: boolean;
  readonly label: string;
  readonly isDeviceLost?: () => boolean;
  readonly reduce?: (
    tensor: RaggedTensor,
    operation: RaggedReduction,
  ) => unknown | Promise<unknown>;
}

export interface DispatchReduceOptions {
  readonly contract?: RaggedContractOverride;
  readonly verifyParity?: boolean;
}

export interface RaggedDispatchResult {
  readonly backend: "cpu" | "cpu-fallback" | "injected-adapter";
  readonly values: Float32Array;
  readonly reason?: string;
  readonly adapterLabel?: string;
  readonly validatedParityMaxDiff?: number;
}

export interface BackendCapability {
  readonly id:
    | "cpu-scalar-reference"
    | "cpu-unrolled-js"
    | "cpu-dense"
    | "cpu-bucketed"
    | "wasm-simd"
    | "webgpu";
  readonly status: "available" | "unsupported-skipped";
  readonly reason: string;
}

export interface RepresentationMeasurement {
  readonly representation:
    | "packed-cpu-scalar"
    | "packed-cpu-unrolled-js"
    | "dense-cpu-masked"
    | "bucketed-cpu";
  readonly backendLabel: string;
  readonly operation: RaggedReduction;
  readonly maxAbsDiffVsOracle: number;
  readonly withinTolerance: boolean;
  readonly coldLatencyMs: number;
  readonly warmLatencyMs: number;
  readonly inputBytes: number;
  readonly allocatedBytes: number;
  readonly warmThroughputBytesPerSec: number | null;
}

export interface RepresentationComparisonReport {
  readonly referenceVersion: typeof RAGGED_REFERENCE_VERSION;
  readonly runtime: string;
  readonly featureWidth: number;
  readonly patchCount: number;
  readonly totalRows: number;
  readonly tolerance: number;
  readonly backends: readonly BackendCapability[];
  readonly measurements: readonly RepresentationMeasurement[];
}

function fail(code: string, message: string): never {
  throw new RaggedTensorError(code, message);
}

export class RaggedTensorError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "RaggedTensorError";
    this.code = code;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function asNonNegativeBigInt(value: number | bigint, label: string): bigint {
  if (typeof value === "bigint") {
    if (value < 0n) fail(RAGGED_ERRORS.INVALID_INPUT, `${label} must be non-negative.`);
    return value;
  }
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    fail(RAGGED_ERRORS.INVALID_INPUT, `${label} must be a non-negative safe integer.`);
  }
  return BigInt(value);
}

function mergeContract(override: RaggedContractOverride = {}): RaggedContract {
  if (!isPlainObject(override)) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Contract override must be a plain object.");
  }
  for (const key of Object.keys(override)) {
    if (!ALLOWED_CONTRACT_KEYS.has(key)) {
      fail(RAGGED_ERRORS.INVALID_INPUT, `Unknown contract override key: ${key}.`);
    }
  }
  const contract = { ...DEFAULT_CONTRACT, ...override };
  if (typeof contract.version !== "string" || contract.version.length === 0) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Contract version must be a non-empty string.");
  }
  for (const key of [
    "maxPatchLength",
    "maxPatchCount",
    "maxSequenceCount",
    "maxTotalRows",
    "maxFeatureWidth",
    "maxBufferBytes",
    "simdLaneBytes",
    "assumedStorageAlignmentBytes",
  ] as const) {
    if (typeof contract[key] !== "number" || !Number.isSafeInteger(contract[key]) || contract[key] <= 0) {
      fail(RAGGED_ERRORS.INVALID_INPUT, `Contract ${key} must be a positive safe integer.`);
    }
  }
  if (
    typeof contract.numericalTolerance !== "number" ||
    !Number.isFinite(contract.numericalTolerance) ||
    contract.numericalTolerance < 0
  ) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Contract numericalTolerance must be finite and non-negative.");
  }
  return contract;
}

function byteLengthFor(elements: number | bigint, bytesPerElement: number | bigint): bigint {
  return asNonNegativeBigInt(elements, "Element count") *
    asNonNegativeBigInt(bytesPerElement, "Bytes per element");
}

function requireU32Bytes(bytes: bigint, label: string): number {
  if (bytes > BigInt(U32_MAX)) {
    fail(RAGGED_ERRORS.U32_OVERFLOW, `${label} exceeds the u32 byte-count limit.`);
  }
  return Number(bytes);
}

export function checkedAddU32(left: number | bigint, right: number | bigint): number {
  const sum = asNonNegativeBigInt(left, "Left operand") +
    asNonNegativeBigInt(right, "Right operand");
  if (sum > BigInt(U32_MAX)) {
    fail(RAGGED_ERRORS.U32_OVERFLOW, "u32 offset addition overflow.");
  }
  return Number(sum);
}

export function checkedStorageBytes(
  elements: number | bigint,
  bytesPerElement: number | bigint,
): number {
  return requireU32Bytes(byteLengthFor(elements, bytesPerElement), "Storage size");
}

function checkBufferBudget(bytes: bigint, contract: RaggedContract, label: string): number {
  const numeric = requireU32Bytes(bytes, label);
  if (numeric > contract.maxBufferBytes) {
    fail(
      RAGGED_ERRORS.RESOURCE_LIMIT,
      `${label} is ${numeric} bytes; contract cap is ${contract.maxBufferBytes}.`,
    );
  }
  return numeric;
}

function isU8(values: unknown): values is Uint8Array {
  return values instanceof Uint8Array && Object.prototype.toString.call(values) === "[object Uint8Array]";
}

function isF32(values: unknown): values is Float32Array {
  return values instanceof Float32Array && Object.prototype.toString.call(values) === "[object Float32Array]";
}

function isU32(values: unknown): values is Uint32Array {
  return values instanceof Uint32Array && Object.prototype.toString.call(values) === "[object Uint32Array]";
}

function bytesPerValue(dtype: RaggedDType): number {
  return dtype === "u8" ? 1 : 4;
}

function valuesFor(dtype: RaggedDType, length: number): RaggedValues {
  return dtype === "u8" ? new Uint8Array(length) : new Float32Array(length);
}

function assertTypedPatch(patch: unknown, index: number): asserts patch is RaggedValues {
  if (!isU8(patch) && !isF32(patch)) {
    fail(
      RAGGED_ERRORS.INVALID_DTYPE,
      `Patch ${index} must be a strict Uint8Array or Float32Array (array-like impostors rejected).`,
    );
  }
}

function normalizeValidateOptions(
  options?: RaggedContractOverride | ValidateRaggedOptions,
): { contract: RaggedContract; allowEmptySequences: boolean } {
  if (options === undefined) {
    return { contract: mergeContract(), allowEmptySequences: true };
  }
  if (!isPlainObject(options)) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Validation options must be a plain object.");
  }
  if ("contract" in options || "allowEmptySequences" in options) {
    for (const key of Object.keys(options)) {
      if (key !== "contract" && key !== "allowEmptySequences") {
        fail(RAGGED_ERRORS.INVALID_INPUT, `Unknown validation option key: ${key}.`);
      }
    }
    const opts = options as ValidateRaggedOptions;
    if (opts.allowEmptySequences !== undefined && typeof opts.allowEmptySequences !== "boolean") {
      fail(RAGGED_ERRORS.INVALID_INPUT, "allowEmptySequences must be a boolean.");
    }
    return {
      contract: mergeContract(opts.contract),
      allowEmptySequences: opts.allowEmptySequences ?? true,
    };
  }
  return {
    contract: mergeContract(options as RaggedContractOverride),
    allowEmptySequences: true,
  };
}

export function validateRagged(
  input: unknown,
  options?: RaggedContractOverride | ValidateRaggedOptions,
): RaggedTensor {
  const { contract, allowEmptySequences } = normalizeValidateOptions(options);
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Ragged tensor must be an object.");
  }
  const candidate = input as Record<string, unknown>;
  if (candidate.format !== RAGGED_TENSOR_FORMAT) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Unexpected ragged tensor format.");
  }
  if (candidate.dtype !== "u8" && candidate.dtype !== "f32") {
    fail(RAGGED_ERRORS.INVALID_DTYPE, "dtype must be exactly 'u8' or 'f32'.");
  }
  const dtype = candidate.dtype;
  if (
    (dtype === "u8" && !isU8(candidate.values)) ||
    (dtype === "f32" && !isF32(candidate.values))
  ) {
    fail(RAGGED_ERRORS.INVALID_DTYPE, "values typed array does not match dtype.");
  }
  if (!isU32(candidate.offsets)) {
    fail(RAGGED_ERRORS.INVALID_OFFSETS, "offsets must be a strict Uint32Array.");
  }
  if (!isU32(candidate.sequenceOffsets)) {
    fail(RAGGED_ERRORS.INVALID_OFFSETS, "sequenceOffsets must be a strict Uint32Array.");
  }
  const featureWidth = candidate.featureWidth;
  if (
    typeof featureWidth !== "number" ||
    !Number.isSafeInteger(featureWidth) ||
    featureWidth < 1 ||
    featureWidth > contract.maxFeatureWidth
  ) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "featureWidth is outside the contract.");
  }

  const values = candidate.values as RaggedValues;
  const offsets = candidate.offsets;
  const sequenceOffsets = candidate.sequenceOffsets;
  if (values.length % featureWidth !== 0) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "values length must be divisible by featureWidth.");
  }
  const totalRows = values.length / featureWidth;
  if (totalRows > contract.maxTotalRows) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "total rows exceed the contract.");
  }
  if (offsets.length === 0 || offsets[0] !== 0 || offsets[offsets.length - 1] !== totalRows) {
    fail(RAGGED_ERRORS.INVALID_OFFSETS, "offsets must start at zero and end at totalRows.");
  }
  const patchCount = offsets.length - 1;
  if (patchCount > contract.maxPatchCount) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "patch count exceeds the contract.");
  }
  for (let patch = 0; patch < patchCount; patch += 1) {
    const start = offsets[patch]!;
    const end = offsets[patch + 1]!;
    if (end < start) {
      fail(RAGGED_ERRORS.INVALID_OFFSETS, `Offsets decrease at patch ${patch}.`);
    }
    const length = end - start;
    if (length === 0) {
      fail(RAGGED_ERRORS.EMPTY_PATCH, `Patch ${patch} is empty.`);
    }
    if (length > contract.maxPatchLength) {
      fail(RAGGED_ERRORS.RESOURCE_LIMIT, `Patch ${patch} exceeds maxPatchLength.`);
    }
  }
  if (patchCount === 0 && totalRows !== 0) {
    fail(RAGGED_ERRORS.INVALID_OFFSETS, "An empty patch list cannot contain rows.");
  }
  if (
    sequenceOffsets.length === 0 ||
    sequenceOffsets[0] !== 0 ||
    sequenceOffsets[sequenceOffsets.length - 1] !== patchCount
  ) {
    fail(
      RAGGED_ERRORS.INVALID_OFFSETS,
      "sequenceOffsets must start at zero and end at the patch count.",
    );
  }
  const sequenceCount = sequenceOffsets.length - 1;
  if (sequenceCount > contract.maxSequenceCount) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "sequence count exceeds the contract.");
  }
  for (let sequence = 0; sequence < sequenceCount; sequence += 1) {
    const seqStart = sequenceOffsets[sequence]!;
    const seqEnd = sequenceOffsets[sequence + 1]!;
    if (seqEnd < seqStart) {
      fail(RAGGED_ERRORS.INVALID_OFFSETS, `Sequence offsets decrease at sequence ${sequence}.`);
    }
    if (!allowEmptySequences && seqEnd === seqStart) {
      fail(RAGGED_ERRORS.EMPTY_SEQUENCE, `Sequence ${sequence} is empty.`);
    }
  }
  if (dtype === "f32") {
    for (let i = 0; i < values.length; i += 1) {
      if (!Number.isFinite(values[i]!)) {
        fail(RAGGED_ERRORS.INVALID_INPUT, "f32 values must be finite.");
      }
    }
  }
  const metadataBytes =
    BigInt(offsets.byteLength) + BigInt(sequenceOffsets.byteLength);
  checkBufferBudget(
    BigInt(values.byteLength) + metadataBytes,
    contract,
    "Ragged tensor buffers",
  );

  return candidate as unknown as RaggedTensor;
}

export function packRagged(
  sequences: readonly (readonly RaggedValues[])[],
  options: PackRaggedOptions = {},
): RaggedTensor {
  if (!Array.isArray(sequences)) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "sequences must be an array.");
  }
  if (!isPlainObject(options)) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "packRagged options must be a plain object.");
  }
  const typedOptions = options as PackRaggedOptions;
  const contract = mergeContract(typedOptions.contract);
  const featureWidth = typedOptions.featureWidth ?? 1;
  const allowEmptySequences = typedOptions.allowEmptySequences ?? true;
  if (typeof allowEmptySequences !== "boolean") {
    fail(RAGGED_ERRORS.INVALID_INPUT, "allowEmptySequences must be a boolean.");
  }
  if (
    typeof featureWidth !== "number" ||
    !Number.isSafeInteger(featureWidth) ||
    featureWidth < 1 ||
    featureWidth > contract.maxFeatureWidth
  ) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "featureWidth is outside the contract.");
  }

  let dtype: RaggedDType | undefined = typedOptions.dtype;
  if (dtype !== undefined && dtype !== "u8" && dtype !== "f32") {
    fail(RAGGED_ERRORS.INVALID_DTYPE, "dtype must be exactly 'u8' or 'f32'.");
  }
  if (sequences.length > contract.maxSequenceCount) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "sequence count exceeds the contract.");
  }

  // Preflight sequence metadata budget before scanning patches.
  const sequenceBytes = (BigInt(sequences.length) + 1n) * 4n;
  checkBufferBudget(sequenceBytes, contract, "Sequence offset metadata");

  let patchCount = 0;
  let totalRows = 0;
  const rowLengths: number[] = [];
  for (const [sequenceIndex, sequence] of sequences.entries()) {
    if (!Array.isArray(sequence)) {
      fail(RAGGED_ERRORS.INVALID_INPUT, `Sequence ${sequenceIndex} must be an array.`);
    }
    if (!allowEmptySequences && sequence.length === 0) {
      fail(RAGGED_ERRORS.EMPTY_SEQUENCE, `Sequence ${sequenceIndex} is empty.`);
    }
    for (const patch of sequence) {
      assertTypedPatch(patch, patchCount);
      const patchDtype: RaggedDType = isU8(patch) ? "u8" : "f32";
      if (dtype !== undefined && dtype !== patchDtype) {
        fail(RAGGED_ERRORS.INVALID_DTYPE, "All patches must match the declared dtype.");
      }
      dtype ??= patchDtype;
      if (patch.length === 0) {
        fail(RAGGED_ERRORS.EMPTY_PATCH, `Patch ${patchCount} is empty.`);
      }
      if (patch.length % featureWidth !== 0) {
        fail(
          RAGGED_ERRORS.INVALID_INPUT,
          `Patch ${patchCount} length must be divisible by featureWidth.`,
        );
      }
      const rows = patch.length / featureWidth;
      if (rows > contract.maxPatchLength) {
        fail(RAGGED_ERRORS.RESOURCE_LIMIT, `Patch ${patchCount} exceeds maxPatchLength.`);
      }
      patchCount += 1;
      if (patchCount > contract.maxPatchCount) {
        fail(RAGGED_ERRORS.RESOURCE_LIMIT, "patch count exceeds the contract.");
      }
      totalRows = checkedAddU32(totalRows, rows);
      if (totalRows > contract.maxTotalRows) {
        fail(RAGGED_ERRORS.RESOURCE_LIMIT, "total rows exceed the contract.");
      }
      if (patchDtype === "f32") {
        for (let i = 0; i < patch.length; i += 1) {
          if (!Number.isFinite(patch[i]!)) {
            fail(RAGGED_ERRORS.INVALID_INPUT, "f32 patches must contain only finite values.");
          }
        }
      }
      rowLengths.push(rows);
    }
  }

  const resolvedDtype = dtype ?? "u8";
  const valueCount = checkedStorageBytes(totalRows, featureWidth);
  const valueBytes = byteLengthFor(valueCount, bytesPerValue(resolvedDtype));
  const offsetBytes = (BigInt(patchCount) + 1n) * 4n;
  checkBufferBudget(
    valueBytes + offsetBytes + sequenceBytes,
    contract,
    "Packed tensor and metadata",
  );
  const valueLength = requireU32Bytes(BigInt(valueCount), "Packed value count");
  const values = valuesFor(resolvedDtype, valueLength);
  const offsets = new Uint32Array(patchCount + 1);
  const sequenceOffsets = new Uint32Array(sequences.length + 1);

  let patchIndex = 0;
  let rowOffset = 0;
  let valueOffset = 0;
  for (let sequenceIndex = 0; sequenceIndex < sequences.length; sequenceIndex += 1) {
    sequenceOffsets[sequenceIndex] = patchIndex;
    for (const patch of sequences[sequenceIndex]!) {
      const rows = rowLengths[patchIndex]!;
      const nextRows = checkedAddU32(rowOffset, rows);
      offsets[patchIndex] = rowOffset;
      offsets[patchIndex + 1] = nextRows;
      if (values instanceof Uint8Array && patch instanceof Uint8Array) {
        values.set(patch, valueOffset);
      } else if (values instanceof Float32Array && patch instanceof Float32Array) {
        values.set(patch, valueOffset);
      } else {
        fail(RAGGED_ERRORS.INVALID_DTYPE, "Patch dtype changed during packing.");
      }
      rowOffset = nextRows;
      valueOffset += patch.length;
      patchIndex += 1;
    }
  }
  sequenceOffsets[sequences.length] = patchCount;

  return validateRagged(
    {
      format: RAGGED_TENSOR_FORMAT,
      dtype: resolvedDtype,
      featureWidth,
      values,
      offsets,
      sequenceOffsets,
    },
    { contract: typedOptions.contract, allowEmptySequences },
  );
}

function copyValues(values: RaggedValues, start: number, end: number): RaggedValues {
  return values instanceof Uint8Array
    ? values.slice(start, end)
    : values.slice(start, end);
}

export function unpackRagged(
  input: RaggedTensor,
  contractOverride: RaggedContractOverride = {},
): readonly (readonly RaggedValues[])[] {
  const contract = mergeContract(contractOverride);
  const tensor = validateRagged(input, contractOverride);
  // Preflight aggregate copy budget (existing tensor + newly allocated unpacked copies).
  const copyBytes = BigInt(tensor.values.byteLength);
  const existingBytes =
    BigInt(tensor.values.byteLength) +
    BigInt(tensor.offsets.byteLength) +
    BigInt(tensor.sequenceOffsets.byteLength);
  checkBufferBudget(existingBytes + copyBytes, contract, "Unpack aggregate memory");

  const sequences: RaggedValues[][] = [];
  for (let sequence = 0; sequence < tensor.sequenceOffsets.length - 1; sequence += 1) {
    const patches: RaggedValues[] = [];
    const patchStart = tensor.sequenceOffsets[sequence]!;
    const patchEnd = tensor.sequenceOffsets[sequence + 1]!;
    for (let patch = patchStart; patch < patchEnd; patch += 1) {
      const start = tensor.offsets[patch]! * tensor.featureWidth;
      const end = tensor.offsets[patch + 1]! * tensor.featureWidth;
      patches.push(copyValues(tensor.values, start, end));
    }
    sequences.push(patches);
  }
  return sequences;
}

export function computeStorageStats(
  lengths: readonly number[],
  options: {
    readonly featureWidth?: number;
    readonly bytesPerValue?: number;
    readonly sequenceCount?: number;
    readonly contract?: RaggedContractOverride;
  } = {},
): RaggedStorageStats {
  if (!Array.isArray(lengths)) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "lengths must be an array.");
  }
  const contract = mergeContract(options.contract);
  const featureWidth = options.featureWidth ?? 1;
  const bytesPerValueValue = options.bytesPerValue ?? 1;
  const sequenceCount = options.sequenceCount ?? 0;
  if (
    typeof featureWidth !== "number" ||
    !Number.isSafeInteger(featureWidth) ||
    featureWidth < 1 ||
    featureWidth > contract.maxFeatureWidth
  ) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "featureWidth is outside the contract.");
  }
  if (
    typeof bytesPerValueValue !== "number" ||
    !Number.isSafeInteger(bytesPerValueValue) ||
    bytesPerValueValue < 1
  ) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "bytesPerValue must be a positive safe integer.");
  }
  if (
    typeof sequenceCount !== "number" ||
    !Number.isSafeInteger(sequenceCount) ||
    sequenceCount < 0 ||
    sequenceCount > contract.maxSequenceCount
  ) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "sequenceCount is outside the contract.");
  }
  if (lengths.length > contract.maxPatchCount) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "patch count exceeds the contract.");
  }

  let totalRows = 0;
  let maxPatchLength = 0;
  for (const length of lengths) {
    if (typeof length !== "number" || !Number.isSafeInteger(length) || length <= 0) {
      fail(RAGGED_ERRORS.EMPTY_PATCH, "Patch lengths must be positive safe integers.");
    }
    if (length > contract.maxPatchLength) {
      fail(RAGGED_ERRORS.RESOURCE_LIMIT, "Patch length exceeds the contract.");
    }
    totalRows = checkedAddU32(totalRows, length);
    if (totalRows > contract.maxTotalRows) {
      fail(RAGGED_ERRORS.RESOURCE_LIMIT, "Total rows exceed the contract.");
    }
    maxPatchLength = Math.max(maxPatchLength, length);
  }

  const patchCount = lengths.length;
  const packedValueBytes = byteLengthFor(totalRows, featureWidth) *
    BigInt(bytesPerValueValue);
  const patchOffsetBytes = (BigInt(patchCount) + 1n) * 4n;
  const sequenceOffsetBytes = sequenceCount === 0 ? 0n : (BigInt(sequenceCount) + 1n) * 4n;
  const patchOnlyPackedBytes = packedValueBytes + patchOffsetBytes;
  const fullPackedBytes = patchOnlyPackedBytes + sequenceOffsetBytes;
  const denseValueSlots = BigInt(patchCount) * BigInt(maxPatchLength) * BigInt(featureWidth);
  const packedValueSlots = BigInt(totalRows) * BigInt(featureWidth);
  const denseValueBytes = denseValueSlots * BigInt(bytesPerValueValue);

  const patchOnlyBytes = checkBufferBudget(
    patchOnlyPackedBytes,
    contract,
    "Patch-only packed storage",
  );
  const fullBytes = checkBufferBudget(fullPackedBytes, contract, "Full packed storage");
  const denseBytes = checkBufferBudget(denseValueBytes, contract, "Dense value storage");
  return Object.freeze({
    patchCount,
    sequenceCount,
    totalRows,
    maxPatchLength,
    featureWidth,
    bytesPerValue: bytesPerValueValue,
    packedValueBytes: requireU32Bytes(packedValueBytes, "Packed values"),
    patchOffsetBytes: requireU32Bytes(patchOffsetBytes, "Patch offsets"),
    sequenceOffsetBytes: requireU32Bytes(sequenceOffsetBytes, "Sequence offsets"),
    patchOnlyPackedBytes: patchOnlyBytes,
    fullPackedBytes: fullBytes,
    denseValueBytes: denseBytes,
    denseValueSlots: Number(denseValueSlots),
    packedValueSlots: Number(packedValueSlots),
    paddingSlotsAvoided: Number(denseValueSlots - packedValueSlots),
    alignmentBytesAssumed: contract.assumedStorageAlignmentBytes,
    note: "Byte totals exclude allocator/object overhead and do not include alignment padding.",
  });
}

export function densePadFromRagged(
  input: RaggedTensor,
  contractOverride: RaggedContractOverride = {},
): DenseRagged {
  const tensor = validateRagged(input, contractOverride);
  const contract = mergeContract(contractOverride);
  const patchCount = tensor.offsets.length - 1;
  let maxPatchLength = 0;
  for (let patch = 0; patch < patchCount; patch += 1) {
    maxPatchLength = Math.max(
      maxPatchLength,
      tensor.offsets[patch + 1]! - tensor.offsets[patch]!,
    );
  }
  const denseRows = BigInt(patchCount) * BigInt(maxPatchLength);
  const denseElements = denseRows * BigInt(tensor.featureWidth);
  const denseBytes = denseElements * BigInt(bytesPerValue(tensor.dtype));
  const maskBytes = denseRows;
  checkBufferBudget(denseBytes + maskBytes, contract, "Dense expansion");

  const elementCount = requireU32Bytes(denseElements, "Dense element count");
  const maskCount = requireU32Bytes(maskBytes, "Dense mask count");
  const values = valuesFor(tensor.dtype, elementCount);
  const mask = new Uint8Array(maskCount);
  let denseRow = 0;
  for (let patch = 0; patch < patchCount; patch += 1) {
    const startRow = tensor.offsets[patch]!;
    const endRow = tensor.offsets[patch + 1]!;
    const patchRows = endRow - startRow;
    const sourceStart = startRow * tensor.featureWidth;
    const sourceEnd = endRow * tensor.featureWidth;
    const destinationStart = patch * maxPatchLength * tensor.featureWidth;
    if (values instanceof Uint8Array && tensor.values instanceof Uint8Array) {
      values.set(tensor.values.subarray(sourceStart, sourceEnd), destinationStart);
    } else if (values instanceof Float32Array && tensor.values instanceof Float32Array) {
      values.set(tensor.values.subarray(sourceStart, sourceEnd), destinationStart);
    } else {
      fail(RAGGED_ERRORS.INVALID_DTYPE, "Dense expansion encountered a dtype mismatch.");
    }
    for (let row = 0; row < patchRows; row += 1) {
      mask[denseRow + row] = 1;
    }
    denseRow += maxPatchLength;
  }
  return Object.freeze({
    dtype: tensor.dtype,
    patchCount,
    maxPatchLength,
    featureWidth: tensor.featureWidth,
    values,
    mask,
  });
}

export function bucketRaggedByLength(
  input: RaggedTensor,
  bucketEdges: readonly number[] = [2, 4, 8, 16, 32, 64, 128, 256, 1024, 4096, 65536],
  contractOverride: RaggedContractOverride = {},
): BucketedRagged {
  const tensor = validateRagged(input, contractOverride);
  const contract = mergeContract(contractOverride);
  if (!Array.isArray(bucketEdges) || bucketEdges.length === 0) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "bucketEdges must be a non-empty array of positive integers.");
  }
  for (let i = 0; i < bucketEdges.length; i += 1) {
    const edge = bucketEdges[i]!;
    if (typeof edge !== "number" || !Number.isSafeInteger(edge) || edge <= 0) {
      fail(RAGGED_ERRORS.INVALID_INPUT, "bucketEdges entries must be positive safe integers.");
    }
    if (i > 0 && edge <= bucketEdges[i - 1]!) {
      fail(RAGGED_ERRORS.INVALID_INPUT, "bucketEdges must be strictly increasing.");
    }
  }

  const patchCount = tensor.offsets.length - 1;
  const groups = new Map<number, number[]>();
  for (let patch = 0; patch < patchCount; patch += 1) {
    const len = tensor.offsets[patch + 1]! - tensor.offsets[patch]!;
    const bucketEdge = bucketEdges.find((edge) => len <= edge) ?? len;
    const list = groups.get(bucketEdge);
    if (list) list.push(patch);
    else groups.set(bucketEdge, [patch]);
  }

  // Preflight aggregate bucket buffer allocation before allocating.
  const bpe = BigInt(bytesPerValue(tensor.dtype));
  let totalBudgetBytes = 0n;
  const sortedEdges = Array.from(groups.keys()).sort((a, b) => a - b);
  for (const edge of sortedEdges) {
    const indices = groups.get(edge)!;
    let bucketMaxLen = 0;
    for (const p of indices) {
      bucketMaxLen = Math.max(bucketMaxLen, tensor.offsets[p + 1]! - tensor.offsets[p]!);
    }
    const rows = BigInt(indices.length) * BigInt(bucketMaxLen);
    const valuesBytes = rows * BigInt(tensor.featureWidth) * bpe;
    const maskBytes = rows;
    const indexBytes = BigInt(indices.length) * 4n;
    totalBudgetBytes += valuesBytes + maskBytes + indexBytes;
  }
  const totalAllocatedBytes = checkBufferBudget(
    totalBudgetBytes,
    contract,
    "Bucketed representation",
  );

  const buckets: RaggedBucket[] = [];
  for (const edge of sortedEdges) {
    const indices = groups.get(edge)!;
    let bucketMaxLen = 0;
    for (const p of indices) {
      bucketMaxLen = Math.max(bucketMaxLen, tensor.offsets[p + 1]! - tensor.offsets[p]!);
    }
    const denseRows = indices.length * bucketMaxLen;
    const values = valuesFor(tensor.dtype, denseRows * tensor.featureWidth);
    const mask = new Uint8Array(denseRows);
    for (let i = 0; i < indices.length; i += 1) {
      const patch = indices[i]!;
      const startRow = tensor.offsets[patch]!;
      const endRow = tensor.offsets[patch + 1]!;
      const patchRows = endRow - startRow;
      const srcStart = startRow * tensor.featureWidth;
      const srcEnd = endRow * tensor.featureWidth;
      const dstStart = i * bucketMaxLen * tensor.featureWidth;
      if (values instanceof Uint8Array && tensor.values instanceof Uint8Array) {
        values.set(tensor.values.subarray(srcStart, srcEnd), dstStart);
      } else if (values instanceof Float32Array && tensor.values instanceof Float32Array) {
        values.set(tensor.values.subarray(srcStart, srcEnd), dstStart);
      }
      for (let r = 0; r < patchRows; r += 1) {
        mask[i * bucketMaxLen + r] = 1;
      }
    }
    buckets.push(
      Object.freeze({
        bucketMaxLength: bucketMaxLen,
        patchIndices: Uint32Array.from(indices),
        dense: Object.freeze({
          dtype: tensor.dtype,
          patchCount: indices.length,
          maxPatchLength: bucketMaxLen,
          featureWidth: tensor.featureWidth,
          values,
          mask,
        }),
      }),
    );
  }

  return Object.freeze({
    dtype: tensor.dtype,
    patchCount,
    featureWidth: tensor.featureWidth,
    buckets: Object.freeze(buckets),
    totalAllocatedBytes,
  });
}

export function segmentReduceBucketed(
  bucketed: BucketedRagged,
  operation: RaggedReduction,
  contractOverride: RaggedContractOverride = {},
): Float32Array {
  assertReduction(operation);
  const contract = mergeContract(contractOverride);
  if (
    bucketed === null ||
    typeof bucketed !== "object" ||
    !Number.isSafeInteger(bucketed.patchCount) ||
    bucketed.patchCount < 0 ||
    !Number.isSafeInteger(bucketed.featureWidth) ||
    bucketed.featureWidth < 1 ||
    bucketed.featureWidth > contract.maxFeatureWidth ||
    !Array.isArray(bucketed.buckets)
  ) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Bucketed ragged input is malformed.");
  }
  const outElements = BigInt(bucketed.patchCount) * BigInt(bucketed.featureWidth);
  checkBufferBudget(outElements * 4n, contract, "Bucketed reduction output");
  const output = new Float32Array(requireU32Bytes(outElements, "Bucketed reduction output length"));

  for (const bucket of bucketed.buckets) {
    const reduced = segmentReduceDense(bucket.dense, operation, contractOverride);
    for (let i = 0; i < bucket.patchIndices.length; i += 1) {
      const originalPatch = bucket.patchIndices[i]!;
      const srcOffset = i * bucketed.featureWidth;
      const dstOffset = originalPatch * bucketed.featureWidth;
      output.set(reduced.subarray(srcOffset, srcOffset + bucketed.featureWidth), dstOffset);
    }
  }
  return output;
}

/**
 * Independent scalar oracle over raw nested sequences.
 * Does not use packRagged, offsets, densePadFromRagged, or bucketing.
 */
export function scalarOracleSegmentReduce(
  sequences: readonly (readonly RaggedValues[])[],
  featureWidth: number,
  operation: RaggedReduction,
): Float32Array {
  assertReduction(operation);
  if (!Array.isArray(sequences)) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "sequences must be an array.");
  }
  if (!Number.isSafeInteger(featureWidth) || featureWidth < 1) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "featureWidth must be a positive safe integer.");
  }
  const results: number[] = [];
  for (const sequence of sequences) {
    for (const patch of sequence) {
      if (patch.length === 0 || patch.length % featureWidth !== 0) {
        fail(RAGGED_ERRORS.INVALID_INPUT, "Oracle patch length is invalid.");
      }
      const rows = patch.length / featureWidth;
      for (let f = 0; f < featureWidth; f += 1) {
        let acc = operation === "max" ? Number.NEGATIVE_INFINITY : 0;
        for (let r = 0; r < rows; r += 1) {
          const v = patch[r * featureWidth + f]!;
          if (!Number.isFinite(v)) {
            fail(RAGGED_ERRORS.INVALID_INPUT, "Oracle received non-finite value.");
          }
          if (operation === "max") acc = Math.max(acc, v);
          else acc += v;
        }
        if (operation === "mean") acc /= rows;
        results.push(Math.fround(acc));
      }
    }
  }
  return Float32Array.from(results);
}

function assertReduction(operation: unknown): asserts operation is RaggedReduction {
  if (operation !== "sum" && operation !== "mean" && operation !== "max") {
    fail(RAGGED_ERRORS.UNSUPPORTED_OPERATION, "Reduction must be sum, mean, or max.");
  }
}

function outputLength(tensor: RaggedTensor, contract: RaggedContract): number {
  const length = BigInt(tensor.offsets.length - 1) * BigInt(tensor.featureWidth);
  checkBufferBudget(length * 4n, contract, "Reduction output");
  return requireU32Bytes(length, "Reduction output length");
}

function reducePatch(
  values: RaggedValues,
  startRow: number,
  rowCount: number,
  featureWidth: number,
  operation: RaggedReduction,
  output: Float32Array,
  outputOffset: number,
  featureStart = 0,
  featureEnd = featureWidth,
): void {
  for (let feature = featureStart; feature < featureEnd; feature += 1) {
    let aggregate = operation === "max" ? Number.NEGATIVE_INFINITY : 0;
    for (let row = 0; row < rowCount; row += 1) {
      const value = values[(startRow + row) * featureWidth + feature]!;
      if (operation === "max") aggregate = Math.max(aggregate, value);
      else aggregate += value;
    }
    if (operation === "mean") aggregate /= rowCount;
    output[outputOffset + feature] = aggregate;
  }
}

export function segmentReduceRagged(
  input: RaggedTensor,
  operation: RaggedReduction,
  contractOverride: RaggedContractOverride = {},
): Float32Array {
  const tensor = validateRagged(input, contractOverride);
  assertReduction(operation);
  const output = new Float32Array(outputLength(tensor, mergeContract(contractOverride)));
  const patchCount = tensor.offsets.length - 1;
  for (let patch = 0; patch < patchCount; patch += 1) {
    const start = tensor.offsets[patch]!;
    const rows = tensor.offsets[patch + 1]! - start;
    reducePatch(
      tensor.values,
      start,
      rows,
      tensor.featureWidth,
      operation,
      output,
      patch * tensor.featureWidth,
    );
  }
  return output;
}

/**
 * JavaScript 16-byte-chunked loop unrolling over the feature dimension.
 * Explicitly NOT hardware WASM SIMD.
 */
export function segmentReduceUnrolledCpu(
  input: RaggedTensor,
  operation: RaggedReduction,
  contractOverride: RaggedContractOverride = {},
): Float32Array {
  const tensor = validateRagged(input, contractOverride);
  assertReduction(operation);
  const contract = mergeContract(contractOverride);
  const output = new Float32Array(outputLength(tensor, contract));
  const laneValues = Math.max(1, Math.floor(contract.simdLaneBytes / bytesPerValue(tensor.dtype)));
  const patchCount = tensor.offsets.length - 1;
  for (let patch = 0; patch < patchCount; patch += 1) {
    const start = tensor.offsets[patch]!;
    const rows = tensor.offsets[patch + 1]! - start;
    const outStart = patch * tensor.featureWidth;
    for (let featureStart = 0; featureStart < tensor.featureWidth; featureStart += laneValues) {
      const featureEnd = Math.min(tensor.featureWidth, featureStart + laneValues);
      reducePatch(
        tensor.values,
        start,
        rows,
        tensor.featureWidth,
        operation,
        output,
        outStart,
        featureStart,
        featureEnd,
      );
    }
  }
  return output;
}

export function segmentReduceDense(
  dense: DenseRagged,
  operation: RaggedReduction,
  contractOverride: RaggedContractOverride = {},
): Float32Array {
  assertReduction(operation);
  const contract = mergeContract(contractOverride);
  if (
    dense === null ||
    typeof dense !== "object" ||
    !Number.isSafeInteger(dense.patchCount) ||
    dense.patchCount < 0 ||
    !Number.isSafeInteger(dense.maxPatchLength) ||
    dense.maxPatchLength < 0 ||
    !Number.isSafeInteger(dense.featureWidth) ||
    dense.featureWidth < 1 ||
    dense.featureWidth > contract.maxFeatureWidth ||
    (dense.dtype !== "u8" && dense.dtype !== "f32") ||
    (dense.dtype === "u8" && !isU8(dense.values)) ||
    (dense.dtype === "f32" && !isF32(dense.values)) ||
    !isU8(dense.mask)
  ) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Dense ragged input is malformed.");
  }
  const denseRows = BigInt(dense.patchCount) * BigInt(dense.maxPatchLength);
  const denseElements = denseRows * BigInt(dense.featureWidth);
  if (
    BigInt(dense.values.length) !== denseElements ||
    BigInt(dense.mask.length) !== denseRows
  ) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Dense values and mask lengths do not match shape.");
  }
  const outElements = BigInt(dense.patchCount) * BigInt(dense.featureWidth);
  checkBufferBudget(outElements * 4n, contract, "Dense reduction output");
  const output = new Float32Array(requireU32Bytes(outElements, "Dense reduction output length"));
  for (let patch = 0; patch < dense.patchCount; patch += 1) {
    let rows = 0;
    const rowBase = patch * dense.maxPatchLength;
    for (let row = 0; row < dense.maxPatchLength; row += 1) {
      const mask = dense.mask[rowBase + row]!;
      if (mask !== 0 && mask !== 1) {
        fail(RAGGED_ERRORS.INVALID_INPUT, "Dense mask entries must be zero or one.");
      }
      rows += mask;
    }
    if (rows === 0) {
      fail(RAGGED_ERRORS.EMPTY_PATCH, `Dense patch ${patch} contains no data rows.`);
    }
    for (let feature = 0; feature < dense.featureWidth; feature += 1) {
      let aggregate = operation === "max" ? Number.NEGATIVE_INFINITY : 0;
      for (let row = 0; row < dense.maxPatchLength; row += 1) {
        if (dense.mask[rowBase + row] === 0) continue;
        const value = dense.values[(rowBase + row) * dense.featureWidth + feature]!;
        if (dense.dtype === "f32" && !Number.isFinite(value)) {
          fail(RAGGED_ERRORS.INVALID_INPUT, "Dense f32 values must be finite.");
        }
        if (operation === "max") aggregate = Math.max(aggregate, value);
        else aggregate += value;
      }
      if (operation === "mean") aggregate /= rows;
      output[patch * dense.featureWidth + feature] = aggregate;
    }
  }
  return output;
}

export function fixedSegmentBytes(
  bytes: Uint8Array,
  patchLength: number,
  contractOverride: RaggedContractOverride = {},
): Uint32Array {
  const contract = mergeContract(contractOverride);
  if (!isU8(bytes)) fail(RAGGED_ERRORS.INVALID_DTYPE, "Byte segmentation requires strict Uint8Array.");
  if (
    typeof patchLength !== "number" ||
    !Number.isSafeInteger(patchLength) ||
    patchLength < 1 ||
    patchLength > contract.maxPatchLength
  ) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "patchLength is outside the contract.");
  }
  if (bytes.length > contract.maxTotalRows) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "Byte sequence exceeds maxTotalRows.");
  }
  const patchCount = bytes.length === 0 ? 0 : Math.ceil(bytes.length / patchLength);
  if (patchCount > contract.maxPatchCount) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "Fixed segmentation exceeds maxPatchCount.");
  }
  checkBufferBudget((BigInt(patchCount) + 1n) * 4n, contract, "Fixed segment offsets");
  const boundaries: number[] = [0];
  for (let offset = patchLength; offset < bytes.length; offset += patchLength) {
    boundaries.push(offset);
  }
  if (bytes.length > 0) boundaries.push(bytes.length);
  return new Uint32Array(boundaries);
}

/**
 * Causal byte novelty fraction: distinct bytes in `prefix` not seen in `priorBytes`,
 * divided by `prefix.length`. Explicitly NOT Shannon entropy or learned predictive entropy.
 */
export function causalByteNovelty(
  prefix: Uint8Array,
  priorBytes: Uint8Array = new Uint8Array(),
): number {
  if (!isU8(prefix) || !isU8(priorBytes)) {
    fail(RAGGED_ERRORS.INVALID_DTYPE, "Byte novelty requires strict Uint8Array inputs.");
  }
  if (prefix.length === 0) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Byte novelty is undefined for an empty prefix.");
  }
  const priorSet = new Set<number>(priorBytes);
  const novelSet = new Set<number>();
  for (const byte of prefix) {
    if (!priorSet.has(byte)) novelSet.add(byte);
  }
  return novelSet.size / prefix.length;
}

export function causalSegmentBytesDetailed(
  bytes: Uint8Array,
  options: {
    readonly noveltyThreshold: number;
    readonly maxPatchLength: number;
    readonly minPatchLength?: number;
    readonly contract?: RaggedContractOverride;
  },
): CausalSegmentationDetail {
  const contract = mergeContract(options.contract);
  if (!isU8(bytes)) {
    fail(RAGGED_ERRORS.INVALID_DTYPE, "Causal segmentation requires strict Uint8Array.");
  }
  if (bytes.length > contract.maxTotalRows) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "Byte sequence exceeds maxTotalRows.");
  }
  const { noveltyThreshold, maxPatchLength } = options;
  const minPatchLength = options.minPatchLength ?? 1;
  if (
    typeof noveltyThreshold !== "number" ||
    !Number.isFinite(noveltyThreshold) ||
    noveltyThreshold < 0 ||
    noveltyThreshold > 1
  ) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "noveltyThreshold must be within [0,1].");
  }
  if (
    typeof maxPatchLength !== "number" ||
    !Number.isSafeInteger(maxPatchLength) ||
    maxPatchLength < 1 ||
    maxPatchLength > contract.maxPatchLength
  ) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "maxPatchLength is outside the contract.");
  }
  if (
    typeof minPatchLength !== "number" ||
    !Number.isSafeInteger(minPatchLength) ||
    minPatchLength < 1 ||
    minPatchLength > maxPatchLength
  ) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "minPatchLength must be within [1,maxPatchLength].");
  }
  if (bytes.length === 0) {
    return Object.freeze({
      offsets: new Uint32Array([0]),
      committedBoundaries: new Uint32Array(0),
      finalFlushOffset: null,
      metricKind: "causal-byte-novelty-fraction",
    });
  }

  const boundaries: number[] = [0];
  const committed: number[] = [];
  let start = 0;
  for (let index = 0; index < bytes.length; index += 1) {
    const patchLength = index - start;
    const reachedMaximum = patchLength >= maxPatchLength;
    const belowNovelty = patchLength >= minPatchLength &&
      causalByteNovelty(bytes.subarray(start, index), bytes.subarray(0, start)) < noveltyThreshold;
    if (index > start && (reachedMaximum || belowNovelty)) {
      boundaries.push(index);
      committed.push(index);
      if (boundaries.length - 1 >= contract.maxPatchCount) {
        fail(RAGGED_ERRORS.RESOURCE_LIMIT, "Causal segmentation exceeds maxPatchCount.");
      }
      start = index;
    }
  }
  let finalFlushOffset: number | null = null;
  if (bytes.length > start) {
    boundaries.push(bytes.length);
    finalFlushOffset = bytes.length;
  }
  if (boundaries.length - 1 > contract.maxPatchCount) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "Causal segmentation exceeds maxPatchCount.");
  }
  checkBufferBudget(BigInt(boundaries.length) * 4n, contract, "Causal segment offsets");
  return Object.freeze({
    offsets: new Uint32Array(boundaries),
    committedBoundaries: new Uint32Array(committed),
    finalFlushOffset,
    metricKind: "causal-byte-novelty-fraction",
  });
}

export function causalSegmentBytes(
  bytes: Uint8Array,
  options: {
    readonly noveltyThreshold: number;
    readonly maxPatchLength: number;
    readonly minPatchLength?: number;
    readonly contract?: RaggedContractOverride;
  },
): Uint32Array {
  return causalSegmentBytesDetailed(bytes, options).offsets;
}

/**
 * Per-sequence causal prefix sum across rows, supporting featureWidth >= 1
 * and resetting cleanly at every sequence boundary.
 */
export function causalSequencePrefixReduce(
  input: RaggedTensor,
  contractOverride: RaggedContractOverride = {},
): Float64Array {
  const tensor = validateRagged(input, contractOverride);
  const contract = mergeContract(contractOverride);
  const outputBytes = BigInt(tensor.values.length) * 8n;
  checkBufferBudget(outputBytes, contract, "Causal prefix output");
  const output = new Float64Array(tensor.values.length);
  const width = tensor.featureWidth;
  for (let sequence = 0; sequence < tensor.sequenceOffsets.length - 1; sequence += 1) {
    const firstPatch = tensor.sequenceOffsets[sequence]!;
    const afterLastPatch = tensor.sequenceOffsets[sequence + 1]!;
    const startRow = tensor.offsets[firstPatch]!;
    const endRow = tensor.offsets[afterLastPatch]!;
    const running = new Float64Array(width);
    for (let row = startRow; row < endRow; row += 1) {
      const base = row * width;
      for (let f = 0; f < width; f += 1) {
        running[f] = running[f]! + tensor.values[base + f]!;
        output[base + f] = running[f]!;
      }
    }
  }
  return output;
}

/**
 * Strict per-sequence UTF-8 decoding with isolated TextDecoder per sequence
 * and explicit BOM policy ("preserve" default, or "reject").
 */
export function decodeRaggedUtf8Stream(
  input: RaggedTensor,
  options?: RaggedContractOverride | DecodeUtf8Options,
): readonly string[] {
  let contractOverride: RaggedContractOverride = {};
  let bomPolicy: Utf8BomPolicy = "preserve";
  let allowEmptySequences = true;
  if (options !== undefined) {
    if (!isPlainObject(options)) {
      fail(RAGGED_ERRORS.INVALID_INPUT, "decodeRaggedUtf8Stream options must be a plain object.");
    }
    if ("bomPolicy" in options || "contract" in options || "allowEmptySequences" in options) {
      const opts = options as DecodeUtf8Options;
      contractOverride = opts.contract ?? {};
      bomPolicy = opts.bomPolicy ?? "preserve";
      allowEmptySequences = opts.allowEmptySequences ?? true;
    } else {
      contractOverride = options as RaggedContractOverride;
    }
  }
  if (bomPolicy !== "preserve" && bomPolicy !== "reject") {
    fail(RAGGED_ERRORS.INVALID_INPUT, "bomPolicy must be 'preserve' or 'reject'.");
  }
  const tensor = validateRagged(input, { contract: contractOverride, allowEmptySequences });
  if (tensor.dtype !== "u8" || tensor.featureWidth !== 1) {
    fail(
      RAGGED_ERRORS.INVALID_DTYPE,
      "UTF-8 decoding requires dtype u8 and featureWidth 1.",
    );
  }
  const decoded: string[] = [];
  for (let sequence = 0; sequence < tensor.sequenceOffsets.length - 1; sequence += 1) {
    const firstPatch = tensor.sequenceOffsets[sequence]!;
    const afterLastPatch = tensor.sequenceOffsets[sequence + 1]!;
    const start = tensor.offsets[firstPatch] ?? 0;
    const end = tensor.offsets[afterLastPatch] ?? start;
    const slice = tensor.values.subarray(start, end);
    if (
      bomPolicy === "reject" &&
      slice.length >= 3 &&
      slice[0] === 0xef &&
      slice[1] === 0xbb &&
      slice[2] === 0xbf
    ) {
      fail(RAGGED_ERRORS.INVALID_UTF8, `Sequence ${sequence} starts with a disallowed UTF-8 BOM.`);
    }
    try {
      // Fresh decoder per sequence guarantees zero cross-sequence state bleed.
      const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
      decoded.push(decoder.decode(slice));
    } catch (error) {
      fail(
        RAGGED_ERRORS.INVALID_UTF8,
        `Sequence ${sequence} is not complete strict UTF-8: ${String(error)}`,
      );
    }
  }
  return Object.freeze(decoded);
}

export async function dispatchRaggedReduce(
  input: RaggedTensor,
  operation: RaggedReduction,
  adapter?: RaggedReduceAdapter,
  options?: RaggedContractOverride | DispatchReduceOptions,
): Promise<RaggedDispatchResult> {
  let contractOverride: RaggedContractOverride = {};
  let verifyParity = true;
  if (options !== undefined) {
    if (!isPlainObject(options)) {
      fail(RAGGED_ERRORS.INVALID_INPUT, "dispatchRaggedReduce options must be a plain object.");
    }
    if ("contract" in options || "verifyParity" in options) {
      const opts = options as DispatchReduceOptions;
      contractOverride = opts.contract ?? {};
      verifyParity = opts.verifyParity ?? true;
    } else {
      contractOverride = options as RaggedContractOverride;
    }
  }
  const contract = mergeContract(contractOverride);
  const tensor = validateRagged(input, contractOverride);
  assertReduction(operation);
  const patchCount = tensor.offsets.length - 1;
  if (patchCount === 0) {
    return Object.freeze({
      backend: "cpu",
      values: new Float32Array(0),
      reason: "Empty batch short-circuited on CPU before adapter dispatch.",
    });
  }
  if (!adapter || !adapter.available || typeof adapter.reduce !== "function") {
    return Object.freeze({
      backend: adapter ? "cpu-fallback" : "cpu",
      values: segmentReduceRagged(tensor, operation, contractOverride),
      ...(adapter ? { reason: "No available adapter implementation; used CPU reference." } : {}),
    });
  }
  const expectedLength = patchCount * tensor.featureWidth;
  try {
    if (adapter.isDeviceLost?.()) {
      throw new Error("Adapter reported device lost.");
    }
    const raw = await adapter.reduce(tensor, operation);
    if (!isF32(raw)) {
      throw new Error("Adapter output must be a strict Float32Array.");
    }
    if (raw.length !== expectedLength) {
      throw new Error(
        `Adapter output length ${raw.length} does not match expected ${expectedLength}.`,
      );
    }
    for (let i = 0; i < raw.length; i += 1) {
      if (!Number.isFinite(raw[i]!)) {
        throw new Error(`Adapter output contains non-finite value at index ${i}.`);
      }
    }
    let parityDiff: number | undefined;
    if (verifyParity) {
      const cpuReference = segmentReduceRagged(tensor, operation, contractOverride);
      parityDiff = maxAbsDifference(raw, cpuReference);
      if (parityDiff > contract.numericalTolerance) {
        throw new Error(
          `Adapter output exceeded tolerance ${contract.numericalTolerance} (maxAbsDiff=${parityDiff}).`,
        );
      }
    }
    return Object.freeze({
      backend: "injected-adapter",
      values: raw.slice(),
      adapterLabel: adapter.label,
      ...(parityDiff !== undefined ? { validatedParityMaxDiff: parityDiff } : {}),
    });
  } catch (error) {
    return Object.freeze({
      backend: "cpu-fallback",
      values: segmentReduceRagged(tensor, operation, contractOverride),
      reason: `${RAGGED_ERRORS.ADAPTER_FAILURE}: ${String(error)}`,
      adapterLabel: adapter.label,
    });
  }
}

export function probeRuntimeBackends(): readonly BackendCapability[] {
  const hasWebGpu =
    typeof globalThis !== "undefined" &&
    "navigator" in globalThis &&
    typeof (globalThis as { navigator?: { gpu?: unknown } }).navigator?.gpu === "object";
  return Object.freeze([
    Object.freeze({
      id: "cpu-scalar-reference",
      status: "available",
      reason: "JavaScript scalar CPU reference active.",
    }),
    Object.freeze({
      id: "cpu-unrolled-js",
      status: "available",
      reason: "JavaScript 16-byte-chunked loop unrolling active (not hardware WASM SIMD).",
    }),
    Object.freeze({
      id: "cpu-dense",
      status: "available",
      reason: "Dense masked CPU reference active.",
    }),
    Object.freeze({
      id: "cpu-bucketed",
      status: "available",
      reason: "Length-bucketed CPU representation active.",
    }),
    Object.freeze({
      id: "wasm-simd",
      status: "unsupported-skipped",
      reason: "No compiled WASM SIMD ragged kernel exists in this CPU-only checkpoint.",
    }),
    Object.freeze({
      id: "webgpu",
      status: "unsupported-skipped",
      reason: hasWebGpu
        ? "WebGPU kernel is not implemented in this CPU-only checkpoint."
        : "No WebGPU adapter exposed in this runtime environment.",
    }),
  ]);
}

export function compareRaggedRepresentations(
  sequences: readonly (readonly RaggedValues[])[],
  options: {
    readonly dtype: RaggedDType;
    readonly featureWidth: number;
    readonly operations?: readonly RaggedReduction[];
    readonly warmIterations?: number;
    readonly contract?: RaggedContractOverride;
  },
): RepresentationComparisonReport {
  const contract = mergeContract(options.contract);
  const operations = options.operations ?? (["sum", "mean", "max"] as const);
  const warmIterations = options.warmIterations ?? 10;
  const packed = packRagged(sequences, {
    dtype: options.dtype,
    featureWidth: options.featureWidth,
    contract: options.contract,
  });
  const dense = densePadFromRagged(packed, options.contract);
  const bucketed = bucketRaggedByLength(packed, undefined, options.contract);
  const inputBytes = packed.values.byteLength;
  const packedAllocatedBytes =
    packed.values.byteLength + packed.offsets.byteLength + packed.sequenceOffsets.byteLength;
  const denseAllocatedBytes = dense.values.byteLength + dense.mask.byteLength;

  const measurements: RepresentationMeasurement[] = [];
  for (const op of operations) {
    const oracle = scalarOracleSegmentReduce(sequences, options.featureWidth, op);
    const runners: Array<{
      representation: RepresentationMeasurement["representation"];
      backendLabel: string;
      allocatedBytes: number;
      run: () => Float32Array;
    }> = [
      {
        representation: "packed-cpu-scalar",
        backendLabel: "cpu-scalar-reference",
        allocatedBytes: packedAllocatedBytes,
        run: () => segmentReduceRagged(packed, op, options.contract),
      },
      {
        representation: "packed-cpu-unrolled-js",
        backendLabel: "cpu-unrolled-js",
        allocatedBytes: packedAllocatedBytes,
        run: () => segmentReduceUnrolledCpu(packed, op, options.contract),
      },
      {
        representation: "dense-cpu-masked",
        backendLabel: "cpu-dense",
        allocatedBytes: denseAllocatedBytes,
        run: () => segmentReduceDense(dense, op, options.contract),
      },
      {
        representation: "bucketed-cpu",
        backendLabel: "cpu-bucketed",
        allocatedBytes: bucketed.totalAllocatedBytes,
        run: () => segmentReduceBucketed(bucketed, op, options.contract),
      },
    ];

    for (const runner of runners) {
      const coldStart = performance.now();
      const coldResult = runner.run();
      const coldLatencyMs = performance.now() - coldStart;

      const warmStart = performance.now();
      let lastResult = coldResult;
      for (let i = 0; i < warmIterations; i += 1) {
        lastResult = runner.run();
      }
      const warmTotalMs = performance.now() - warmStart;
      const warmLatencyMs = warmTotalMs / warmIterations;
      const diff = maxAbsDifference(lastResult, oracle);
      const throughput =
        warmLatencyMs > 0 && inputBytes > 0 ? inputBytes / (warmLatencyMs / 1000) : null;

      measurements.push(
        Object.freeze({
          representation: runner.representation,
          backendLabel: runner.backendLabel,
          operation: op,
          maxAbsDiffVsOracle: diff,
          withinTolerance: diff <= contract.numericalTolerance,
          coldLatencyMs,
          warmLatencyMs,
          inputBytes,
          allocatedBytes: runner.allocatedBytes,
          warmThroughputBytesPerSec: throughput,
        }),
      );
    }
  }

  const runtime =
    typeof process !== "undefined" && process.versions?.node
      ? `node ${process.versions.node} (${process.platform}/${process.arch})`
      : "js-runtime";

  return Object.freeze({
    referenceVersion: RAGGED_REFERENCE_VERSION,
    runtime,
    featureWidth: options.featureWidth,
    patchCount: packed.offsets.length - 1,
    totalRows: packed.values.length / options.featureWidth,
    tolerance: contract.numericalTolerance,
    backends: probeRuntimeBackends(),
    measurements: Object.freeze(measurements),
  });
}

export function maxAbsDifference(left: ArrayLike<number>, right: ArrayLike<number>): number {
  if (left.length !== right.length) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Cannot compare vectors with different lengths.");
  }
  let maximum = 0;
  for (let index = 0; index < left.length; index += 1) {
    maximum = Math.max(maximum, Math.abs(left[index]! - right[index]!));
  }
  return maximum;
}

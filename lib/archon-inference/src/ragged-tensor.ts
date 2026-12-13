/**
 * Reconstructed CPU reference for dynamic-length byte patches.
 *
 * The original chat-supplied source was not present in the repository or any
 * fetched ref. This module is a new, spec-driven implementation, not an exact
 * reproduction of that missing source.
 */

export const RAGGED_TENSOR_FORMAT = "archon-ragged-tensor-v0-reconstruction" as const;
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

export const RAGGED_ERRORS = Object.freeze({
  INVALID_INPUT: "INVALID_INPUT",
  INVALID_DTYPE: "INVALID_DTYPE",
  INVALID_OFFSETS: "INVALID_OFFSETS",
  EMPTY_PATCH: "EMPTY_PATCH",
  U32_OVERFLOW: "U32_OVERFLOW",
  RESOURCE_LIMIT: "RESOURCE_LIMIT",
  INVALID_UTF8: "INVALID_UTF8",
  UNSUPPORTED_OPERATION: "UNSUPPORTED_OPERATION",
  ADAPTER_FAILURE: "ADAPTER_FAILURE",
});

export type RaggedDType = "u8" | "f32";
export type RaggedValues = Uint8Array | Float32Array;
export type RaggedReduction = "sum" | "mean" | "max";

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

export interface RaggedReduceAdapter {
  readonly available: boolean;
  readonly label: string;
  readonly isDeviceLost?: () => boolean;
  readonly reduce?: (
    tensor: RaggedTensor,
    operation: RaggedReduction,
  ) => Float32Array | Promise<Float32Array>;
}

export interface RaggedDispatchResult {
  readonly backend: "cpu" | "cpu-fallback" | "injected-adapter";
  readonly values: Float32Array;
  readonly reason?: string;
  readonly adapterLabel?: string;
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

function asNonNegativeBigInt(value: number | bigint, label: string): bigint {
  if (typeof value === "bigint") {
    if (value < 0n) fail(RAGGED_ERRORS.INVALID_INPUT, `${label} must be non-negative.`);
    return value;
  }
  if (!Number.isSafeInteger(value) || value < 0) {
    fail(RAGGED_ERRORS.INVALID_INPUT, `${label} must be a non-negative safe integer.`);
  }
  return BigInt(value);
}

function mergeContract(override: RaggedContractOverride = {}): RaggedContract {
  const contract = { ...DEFAULT_CONTRACT, ...override };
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
    if (!Number.isSafeInteger(contract[key]) || contract[key] <= 0) {
      fail(RAGGED_ERRORS.INVALID_INPUT, `Contract ${key} must be a positive safe integer.`);
    }
  }
  if (!Number.isFinite(contract.numericalTolerance) || contract.numericalTolerance < 0) {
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
  return values instanceof Uint8Array;
}

function isF32(values: unknown): values is Float32Array {
  return values instanceof Float32Array;
}

function bytesPerValue(dtype: RaggedDType): number {
  return dtype === "u8" ? 1 : 4;
}

function valuesFor(dtype: RaggedDType, length: number): RaggedValues {
  return dtype === "u8" ? new Uint8Array(length) : new Float32Array(length);
}

function assertArrayLikePatch(patch: unknown, index: number): asserts patch is RaggedValues {
  if (!isU8(patch) && !isF32(patch)) {
    fail(
      RAGGED_ERRORS.INVALID_DTYPE,
      `Patch ${index} must be a Uint8Array or Float32Array.`,
    );
  }
}

export function validateRagged(
  input: unknown,
  contractOverride: RaggedContractOverride = {},
): RaggedTensor {
  const contract = mergeContract(contractOverride);
  if (input === null || typeof input !== "object") {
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
  if (!(candidate.offsets instanceof Uint32Array)) {
    fail(RAGGED_ERRORS.INVALID_OFFSETS, "offsets must be a Uint32Array.");
  }
  if (!(candidate.sequenceOffsets instanceof Uint32Array)) {
    fail(RAGGED_ERRORS.INVALID_OFFSETS, "sequenceOffsets must be a Uint32Array.");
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
    if (sequenceOffsets[sequence + 1]! < sequenceOffsets[sequence]!) {
      fail(RAGGED_ERRORS.INVALID_OFFSETS, `Sequence offsets decrease at sequence ${sequence}.`);
    }
  }
  if (dtype === "f32") {
    for (const value of values) {
      if (!Number.isFinite(value)) {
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
  const contract = mergeContract(options.contract);
  const featureWidth = options.featureWidth ?? 1;
  if (
    !Number.isSafeInteger(featureWidth) ||
    featureWidth < 1 ||
    featureWidth > contract.maxFeatureWidth
  ) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "featureWidth is outside the contract.");
  }

  let dtype = options.dtype;
  if (dtype !== undefined && dtype !== "u8" && dtype !== "f32") {
    fail(RAGGED_ERRORS.INVALID_DTYPE, "dtype must be exactly 'u8' or 'f32'.");
  }
  if (sequences.length > contract.maxSequenceCount) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "sequence count exceeds the contract.");
  }

  let patchCount = 0;
  let totalRows = 0;
  const rowLengths: number[] = [];
  for (const [sequenceIndex, sequence] of sequences.entries()) {
    if (!Array.isArray(sequence)) {
      fail(RAGGED_ERRORS.INVALID_INPUT, `Sequence ${sequenceIndex} must be an array.`);
    }
    for (const patch of sequence) {
      assertArrayLikePatch(patch, patchCount);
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
        for (const value of patch) {
          if (!Number.isFinite(value)) {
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
  const patchOffsetCount = BigInt(patchCount) + 1n;
  const sequenceOffsetCount = BigInt(sequences.length) + 1n;
  const offsetBytes = patchOffsetCount * 4n;
  const sequenceBytes = sequenceOffsetCount * 4n;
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

  return validateRagged({
    format: RAGGED_TENSOR_FORMAT,
    dtype: resolvedDtype,
    featureWidth,
    values,
    offsets,
    sequenceOffsets,
  }, options.contract);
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
  const tensor = validateRagged(input, contractOverride);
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
    !Number.isSafeInteger(featureWidth) ||
    featureWidth < 1 ||
    featureWidth > contract.maxFeatureWidth
  ) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "featureWidth is outside the contract.");
  }
  if (!Number.isSafeInteger(bytesPerValueValue) || bytesPerValueValue < 1) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "bytesPerValue must be a positive safe integer.");
  }
  if (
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
    if (!Number.isSafeInteger(length) || length <= 0) {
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
    !(dense.mask instanceof Uint8Array)
  ) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Dense ragged input is malformed.");
  }
  const denseRows = BigInt(dense.patchCount) * BigInt(dense.maxPatchLength);
  const denseElements = denseRows * BigInt(dense.featureWidth);
  if (
    dense.values.length !== Number(denseElements) ||
    dense.mask.length !== Number(denseRows)
  ) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "Dense values and mask lengths do not match shape.");
  }
  if (dense.patchCount * dense.featureWidth > contract.maxBufferBytes / 4) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "Dense reduction output exceeds the buffer cap.");
  }
  const output = new Float32Array(dense.patchCount * dense.featureWidth);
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
  if (!isU8(bytes)) fail(RAGGED_ERRORS.INVALID_DTYPE, "Byte segmentation requires Uint8Array.");
  if (!Number.isSafeInteger(patchLength) || patchLength < 1 || patchLength > contract.maxPatchLength) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "patchLength is outside the contract.");
  }
  if (bytes.length > contract.maxTotalRows) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "Byte sequence exceeds maxTotalRows.");
  }
  const boundaries: number[] = [0];
  for (let offset = patchLength; offset < bytes.length; offset += patchLength) {
    boundaries.push(offset);
  }
  if (bytes.length > 0) boundaries.push(bytes.length);
  return new Uint32Array(boundaries);
}

export function causalByteNovelty(
  prefix: Uint8Array,
  priorBytes: Uint8Array = new Uint8Array(),
): number {
  if (!isU8(prefix) || !isU8(priorBytes)) {
    fail(RAGGED_ERRORS.INVALID_DTYPE, "Byte novelty requires Uint8Array inputs.");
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

export function causalSegmentBytes(
  bytes: Uint8Array,
  options: {
    readonly noveltyThreshold: number;
    readonly maxPatchLength: number;
    readonly minPatchLength?: number;
    readonly contract?: RaggedContractOverride;
  },
): Uint32Array {
  const contract = mergeContract(options.contract);
  if (!isU8(bytes)) fail(RAGGED_ERRORS.INVALID_DTYPE, "Causal segmentation requires Uint8Array.");
  if (bytes.length > contract.maxTotalRows) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "Byte sequence exceeds maxTotalRows.");
  }
  const { noveltyThreshold, maxPatchLength } = options;
  const minPatchLength = options.minPatchLength ?? 1;
  if (!Number.isFinite(noveltyThreshold) || noveltyThreshold < 0 || noveltyThreshold > 1) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "noveltyThreshold must be within [0,1].");
  }
  if (
    !Number.isSafeInteger(maxPatchLength) ||
    maxPatchLength < 1 ||
    maxPatchLength > contract.maxPatchLength
  ) {
    fail(RAGGED_ERRORS.RESOURCE_LIMIT, "maxPatchLength is outside the contract.");
  }
  if (!Number.isSafeInteger(minPatchLength) || minPatchLength < 1 || minPatchLength > maxPatchLength) {
    fail(RAGGED_ERRORS.INVALID_INPUT, "minPatchLength must be within [1,maxPatchLength].");
  }
  if (bytes.length === 0) return new Uint32Array([0]);

  const boundaries: number[] = [0];
  let start = 0;
  for (let index = 0; index < bytes.length; index += 1) {
    const patchLength = index - start;
    const reachedMaximum = patchLength >= maxPatchLength;
    const belowNovelty = patchLength >= minPatchLength &&
      causalByteNovelty(bytes.subarray(start, index), bytes.subarray(0, start)) < noveltyThreshold;
    if (index > start && (reachedMaximum || belowNovelty)) {
      boundaries.push(index);
      start = index;
    }
  }
  if (bytes.length > start) boundaries.push(bytes.length);
  return new Uint32Array(boundaries);
}

export function causalSequencePrefixReduce(
  input: RaggedTensor,
  contractOverride: RaggedContractOverride = {},
): Float64Array {
  const tensor = validateRagged(input, contractOverride);
  if (tensor.dtype !== "u8" || tensor.featureWidth !== 1) {
    fail(
      RAGGED_ERRORS.INVALID_DTYPE,
      "Causal byte-prefix reference requires dtype u8 and featureWidth 1.",
    );
  }
  const outputBytes = BigInt(tensor.values.length) * 8n;
  checkBufferBudget(outputBytes, mergeContract(contractOverride), "Causal prefix output");
  const output = new Float64Array(tensor.values.length);
  for (let sequence = 0; sequence < tensor.sequenceOffsets.length - 1; sequence += 1) {
    const firstPatch = tensor.sequenceOffsets[sequence]!;
    const afterLastPatch = tensor.sequenceOffsets[sequence + 1]!;
    const startRow = tensor.offsets[firstPatch]!;
    const endRow = tensor.offsets[afterLastPatch]!;
    let sum = 0;
    for (let row = startRow; row < endRow; row += 1) {
      sum += tensor.values[row]!;
      output[row] = sum;
    }
  }
  return output;
}

export function decodeRaggedUtf8Stream(
  input: RaggedTensor,
  contractOverride: RaggedContractOverride = {},
): readonly string[] {
  const tensor = validateRagged(input, contractOverride);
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
    try {
      const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
      decoded.push(decoder.decode(tensor.values.subarray(start, end)));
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
  contractOverride: RaggedContractOverride = {},
): Promise<RaggedDispatchResult> {
  const tensor = validateRagged(input, contractOverride);
  assertReduction(operation);
  if (tensor.offsets.length - 1 === 0) {
    return Object.freeze({
      backend: "cpu",
      values: new Float32Array(0),
      reason: "Empty batch short-circuited on CPU before adapter dispatch.",
    });
  }
  if (!adapter || !adapter.available || !adapter.reduce) {
    return Object.freeze({
      backend: adapter ? "cpu-fallback" : "cpu",
      values: segmentReduceRagged(tensor, operation, contractOverride),
      ...(adapter ? { reason: "No available adapter implementation; used CPU reference." } : {}),
    });
  }
  try {
    if (adapter.isDeviceLost?.()) {
      throw new Error("Adapter reported device lost.");
    }
    const values = await adapter.reduce(tensor, operation);
    return Object.freeze({
      backend: "injected-adapter",
      values,
      adapterLabel: adapter.label,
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

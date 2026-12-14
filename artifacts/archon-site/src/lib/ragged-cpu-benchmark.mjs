export const RAGGED_BENCH_SEED = 20261212;
export const RAGGED_BENCH_TOLERANCE = 1e-5;
export const RAGGED_BENCH_MAX_BUFFER_BYTES = 16 * 1024 * 1024;
export const RAGGED_BENCH_WIDTHS = Object.freeze([1, 16, 32, 64, 128]);
export const RAGGED_BENCH_WARM_RUNS = Object.freeze([1, 10, 50]);
export const RAGGED_BENCH_OPERATIONS = Object.freeze(["sum", "mean", "max"]);

const OFFSET_BYTES = Uint32Array.BYTES_PER_ELEMENT;
const CUSTOM_LIMITS = Object.freeze({
  sequences: 8,
  patchesPerSequence: 8,
  maxPatchLength: 64,
  maxTotalRows: 4096,
});

function requireInteger(value, label, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError(`${label} must be an integer from ${min} to ${max}.`);
  }
}

function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function adjustLengthsToTotal(lengths, totalRows, maximum, startIndex = 0, fixedIndex = -1) {
  let total = lengths.reduce((sum, length) => sum + length, 0);
  let cursor = startIndex % lengths.length;
  while (total !== totalRows) {
    const length = lengths[cursor] ?? 0;
    if (cursor !== fixedIndex && total < totalRows && length < maximum) {
      lengths[cursor] = length + 1;
      total += 1;
    } else if (cursor !== fixedIndex && total > totalRows && length > 1) {
      lengths[cursor] = length - 1;
      total -= 1;
    }
    cursor = (cursor + 1) % lengths.length;
  }
}

function makeDecemberLengths() {
  const random = createRandom(RAGGED_BENCH_SEED);
  const flat = Array.from({ length: 64 }, () => 8 + Math.floor(random() * 25));
  flat[0] = 32;
  adjustLengthsToTotal(flat, 1000, 32, Math.floor(random() * flat.length), 0);
  return Array.from({ length: 8 }, (_, sequence) =>
    flat.slice(sequence * 8, sequence * 8 + 8),
  );
}

function makeCustomLengths(custom) {
  const random = createRandom(RAGGED_BENCH_SEED);
  return Array.from({ length: custom.sequences }, () =>
    Array.from(
      { length: custom.patchesPerSequence },
      () => 1 + Math.floor(random() * custom.maxPatchLength),
    ),
  );
}

export function createRaggedBenchSpec(preset, custom = {}) {
  let sequenceLengths;
  let featureWidth;
  let dtype;
  let maxPatchLength;

  if (preset === "canonical") {
    sequenceLengths = [[3, 5], [2, 7]];
    featureWidth = 1;
    dtype = "int8";
    maxPatchLength = 7;
  } else if (preset === "december-13") {
    sequenceLengths = makeDecemberLengths();
    featureWidth = 64;
    dtype = "fp32";
    maxPatchLength = 32;
  } else if (preset === "custom") {
    requireInteger(custom.sequences, "Sequence count", 1, CUSTOM_LIMITS.sequences);
    requireInteger(
      custom.patchesPerSequence,
      "Patches per sequence",
      1,
      CUSTOM_LIMITS.patchesPerSequence,
    );
    requireInteger(
      custom.maxPatchLength,
      "Maximum patch length",
      1,
      CUSTOM_LIMITS.maxPatchLength,
    );
    if (!RAGGED_BENCH_WIDTHS.includes(custom.featureWidth)) {
      throw new RangeError("Feature width must be one of 1, 16, 32, 64, or 128.");
    }
    if (custom.dtype !== "int8" && custom.dtype !== "fp32") {
      throw new RangeError("Data type must be INT8 or FP32.");
    }
    sequenceLengths = makeCustomLengths(custom);
    featureWidth = custom.featureWidth;
    dtype = custom.dtype;
    maxPatchLength = custom.maxPatchLength;
  } else {
    throw new RangeError("Choose a supported ragged benchmark preset.");
  }

  return validateRaggedBenchSpec({
    preset,
    sequenceLengths,
    featureWidth,
    dtype,
    maxPatchLength,
    seed: RAGGED_BENCH_SEED,
  });
}

export function validateRaggedOffsets(offsets, sequenceOffsets, totalRows, patchCount) {
  if (!Array.isArray(offsets) && !(offsets instanceof Uint32Array)) {
    throw new TypeError("Patch offsets must be a plain number array or Uint32Array.");
  }
  if (!Array.isArray(sequenceOffsets) && !(sequenceOffsets instanceof Uint32Array)) {
    throw new TypeError("Sequence offsets must be a plain number array or Uint32Array.");
  }
  if (offsets.length !== patchCount + 1 || offsets[0] !== 0 || offsets.at(-1) !== totalRows) {
    throw new RangeError("Patch offsets must span exactly zero through total rows.");
  }
  for (let index = 1; index < offsets.length; index += 1) {
    if (!Number.isSafeInteger(offsets[index]) || offsets[index] <= offsets[index - 1]) {
      throw new RangeError(`Patch offsets must increase strictly (index ${index}).`);
    }
  }
  if (
    sequenceOffsets.length < 2 ||
    sequenceOffsets[0] !== 0 ||
    sequenceOffsets.at(-1) !== patchCount
  ) {
    throw new RangeError("Sequence offsets must span exactly zero through patch count.");
  }
  for (let index = 1; index < sequenceOffsets.length; index += 1) {
    if (
      !Number.isSafeInteger(sequenceOffsets[index]) ||
      sequenceOffsets[index] <= sequenceOffsets[index - 1]
    ) {
      throw new RangeError(`Sequence offsets must increase strictly (index ${index}).`);
    }
  }
  return true;
}

export function validateRaggedBenchSpec(spec) {
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) {
    throw new TypeError("Benchmark specification must be an object.");
  }
  if (!Array.isArray(spec.sequenceLengths) || spec.sequenceLengths.length < 1) {
    throw new RangeError("At least one non-empty sequence is required.");
  }
  requireInteger(spec.featureWidth, "Feature width", 1, 128);
  if (!RAGGED_BENCH_WIDTHS.includes(spec.featureWidth)) {
    throw new RangeError("Unsupported feature width.");
  }
  if (spec.dtype !== "int8" && spec.dtype !== "fp32") {
    throw new RangeError("Unsupported data type.");
  }
  requireInteger(spec.seed, "Random seed", 0, 0xffff_ffff);
  requireInteger(spec.maxPatchLength, "Maximum patch length", 1, 64);

  let patchCount = 0;
  let totalRows = 0;
  let observedMaxPatchLength = 0;
  const offsets = [0];
  const sequenceOffsets = [0];
  for (const [sequenceIndex, sequence] of spec.sequenceLengths.entries()) {
    if (!Array.isArray(sequence) || sequence.length < 1 || sequence.length > 8) {
      throw new RangeError(`Sequence ${sequenceIndex + 1} must contain 1 to 8 patches.`);
    }
    for (const [patchIndex, length] of sequence.entries()) {
      requireInteger(length, `Sequence ${sequenceIndex + 1}, patch ${patchIndex + 1} length`, 1, 64);
      if (length > spec.maxPatchLength) {
        throw new RangeError("A patch exceeds the selected maximum patch length.");
      }
      totalRows += length;
      patchCount += 1;
      observedMaxPatchLength = Math.max(observedMaxPatchLength, length);
      offsets.push(totalRows);
    }
    sequenceOffsets.push(patchCount);
  }
  requireInteger(totalRows, "Total row count", 1, CUSTOM_LIMITS.maxTotalRows);
  requireInteger(patchCount, "Patch count", 1, 64);
  if (spec.preset === "december-13") {
    if (
      spec.sequenceLengths.length !== 8 ||
      patchCount !== 64 ||
      totalRows !== 1000 ||
      observedMaxPatchLength !== 32 ||
      spec.featureWidth !== 64 ||
      spec.dtype !== "fp32" ||
      spec.seed !== RAGGED_BENCH_SEED
    ) {
      throw new RangeError("The December 13 workload dimensions or fixed seed changed.");
    }
  }

  validateRaggedOffsets(offsets, sequenceOffsets, totalRows, patchCount);
  const bytesPerValue = spec.dtype === "int8" ? 1 : 4;
  const packedValueBytes = BigInt(totalRows) * BigInt(spec.featureWidth) * BigInt(bytesPerValue);
  const patchOffsetBytes = BigInt(patchCount + 1) * BigInt(OFFSET_BYTES);
  const sequenceOffsetBytes = BigInt(sequenceOffsets.length) * BigInt(OFFSET_BYTES);
  const denseRows = BigInt(patchCount) * BigInt(spec.maxPatchLength);
  const denseValueBytes =
    denseRows * BigInt(spec.featureWidth) * BigInt(bytesPerValue);
  const denseMaskBytes = denseRows;
  const outputBytes = BigInt(patchCount) * BigInt(spec.featureWidth) * 4n;
  const maxU32Bytes = 0xffff_ffffn;
  const allBuffersBytes =
    packedValueBytes +
    patchOffsetBytes +
    sequenceOffsetBytes +
    denseValueBytes +
    denseMaskBytes +
    outputBytes * 3n;
  for (const [label, bytes] of [
    ["Packed values", packedValueBytes],
    ["Dense values", denseValueBytes],
    ["Combined benchmark buffers", allBuffersBytes],
  ]) {
    if (bytes > maxU32Bytes || bytes > BigInt(RAGGED_BENCH_MAX_BUFFER_BYTES)) {
      throw new RangeError(`${label} exceed the 16 MiB pre-allocation budget.`);
    }
  }

  return Object.freeze({
    ...spec,
    sequenceLengths: Object.freeze(spec.sequenceLengths.map((sequence) => Object.freeze([...sequence]))),
    patchCount,
    totalRows,
    maxObservedPatchLength: observedMaxPatchLength,
    bytesPerValue,
    offsets: Object.freeze(offsets),
    sequenceOffsets: Object.freeze(sequenceOffsets),
    storage: Object.freeze({
      packedValueBytes: Number(packedValueBytes),
      patchOffsetBytes: Number(patchOffsetBytes),
      sequenceOffsetBytes: Number(sequenceOffsetBytes),
      denseValueBytes: Number(denseValueBytes),
      denseMaskBytes: Number(denseMaskBytes),
      packedFormulaBytes: Number(packedValueBytes + patchOffsetBytes),
      denseFormulaBytes: Number(denseValueBytes),
      packedRepresentationBytes: Number(packedValueBytes + patchOffsetBytes + sequenceOffsetBytes),
      denseRepresentationBytes: Number(denseValueBytes + denseMaskBytes),
      paddingRows: Number(denseRows - BigInt(totalRows)),
    }),
  });
}

function canonicalPatchValues() {
  return [
    [Int8Array.from([10, 11, 12]), Int8Array.from([20, 21, 22, 23, 24])],
    [Int8Array.from([30, 31]), Int8Array.from([40, 41, 42, 43, 44, 45, 46])],
  ];
}

export function prepareRaggedBenchInput(specInput) {
  const spec = validateRaggedBenchSpec(specInput);
  // The complete offsets and aggregate allocation budget are checked above,
  // before allocating the large typed-array representations.
  const offsets = Uint32Array.from(spec.offsets);
  const sequenceOffsets = Uint32Array.from(spec.sequenceOffsets);
  const Values = spec.dtype === "int8" ? Int8Array : Float32Array;
  const values = new Values(spec.totalRows * spec.featureWidth);
  const segments = [];

  if (spec.preset === "canonical") {
    const fixed = canonicalPatchValues();
    for (const sequence of fixed) {
      for (const patch of sequence) {
        const startRow = segments.length === 0
          ? 0
          : segments.at(-1).startRow + segments.at(-1).rowCount;
        values.set(patch, startRow * spec.featureWidth);
        segments.push({ startRow, rowCount: patch.length });
      }
    }
  } else {
    const random = createRandom(spec.seed);
    for (const sequence of spec.sequenceLengths) {
      for (const rowCount of sequence) {
        const startRow = segments.length === 0
          ? 0
          : segments.at(-1).startRow + segments.at(-1).rowCount;
        const start = startRow * spec.featureWidth;
        const end = (startRow + rowCount) * spec.featureWidth;
        for (let index = start; index < end; index += 1) {
          values[index] = spec.dtype === "int8"
            ? Math.floor(random() * 256) - 128
            : Math.fround((random() - 0.5) * 2);
        }
        segments.push({ startRow, rowCount });
      }
    }
  }

  const denseRows = spec.patchCount * spec.maxPatchLength;
  const denseValues = new Values(denseRows * spec.featureWidth);
  const mask = new Uint8Array(denseRows);
  for (let patch = 0; patch < segments.length; patch += 1) {
    const { startRow, rowCount } = segments[patch];
    const sourceStart = startRow * spec.featureWidth;
    const sourceEnd = (startRow + rowCount) * spec.featureWidth;
    const targetStart = patch * spec.maxPatchLength * spec.featureWidth;
    denseValues.set(values.subarray(sourceStart, sourceEnd), targetStart);
    mask.fill(1, patch * spec.maxPatchLength, patch * spec.maxPatchLength + rowCount);
  }

  return Object.freeze({
    spec,
    values,
    offsets,
    sequenceOffsets,
    segments: Object.freeze(segments.map((segment) => Object.freeze(segment))),
    denseValues,
    mask,
    packedRepresentationBytes:
      values.byteLength + offsets.byteLength + sequenceOffsets.byteLength,
    denseRepresentationBytes: denseValues.byteLength + mask.byteLength,
    excludedReductionOutputBytes: spec.patchCount * spec.featureWidth * Float32Array.BYTES_PER_ELEMENT,
  });
}

function assertOperation(operation) {
  if (!RAGGED_BENCH_OPERATIONS.includes(operation)) {
    throw new RangeError("Choose sum, mean, or max.");
  }
}

export function reducePacked(input, operation) {
  assertOperation(operation);
  const { spec, values, offsets } = input;
  const output = new Float32Array(spec.patchCount * spec.featureWidth);
  for (let patch = 0; patch < spec.patchCount; patch += 1) {
    const start = offsets[patch];
    const end = offsets[patch + 1];
    const rows = end - start;
    const outputStart = patch * spec.featureWidth;
    for (let feature = 0; feature < spec.featureWidth; feature += 1) {
      let aggregate = operation === "max" ? Number.NEGATIVE_INFINITY : 0;
      for (let row = start; row < end; row += 1) {
        const value = values[row * spec.featureWidth + feature];
        aggregate = operation === "max" ? Math.max(aggregate, value) : aggregate + value;
      }
      if (operation === "mean") aggregate /= rows;
      output[outputStart + feature] = aggregate;
    }
  }
  return output;
}

export function reduceDense(input, operation) {
  assertOperation(operation);
  const { spec, denseValues, mask } = input;
  const output = new Float32Array(spec.patchCount * spec.featureWidth);
  for (let patch = 0; patch < spec.patchCount; patch += 1) {
    const rowBase = patch * spec.maxPatchLength;
    let actualRows = 0;
    for (let row = 0; row < spec.maxPatchLength; row += 1) {
      const valid = mask[rowBase + row];
      if (valid !== 0 && valid !== 1) throw new RangeError("Dense validity mask must contain only 0 or 1.");
      actualRows += valid;
    }
    if (actualRows === 0) throw new RangeError(`Dense patch ${patch + 1} contains no valid rows.`);
    const outputStart = patch * spec.featureWidth;
    for (let feature = 0; feature < spec.featureWidth; feature += 1) {
      let aggregate = operation === "max" ? Number.NEGATIVE_INFINITY : 0;
      for (let row = 0; row < spec.maxPatchLength; row += 1) {
        if (mask[rowBase + row] === 0) continue;
        const value = denseValues[(rowBase + row) * spec.featureWidth + feature];
        aggregate = operation === "max" ? Math.max(aggregate, value) : aggregate + value;
      }
      if (operation === "mean") aggregate /= actualRows;
      output[outputStart + feature] = aggregate;
    }
  }
  return output;
}

export function reduceScalarOracle(input, operation) {
  assertOperation(operation);
  const { spec, values, segments } = input;
  const output = new Float32Array(spec.patchCount * spec.featureWidth);
  for (let patch = 0; patch < segments.length; patch += 1) {
    const { startRow, rowCount } = segments[patch];
    for (let feature = 0; feature < spec.featureWidth; feature += 1) {
      let aggregate = operation === "max" ? Number.NEGATIVE_INFINITY : 0;
      for (let row = 0; row < rowCount; row += 1) {
        aggregate = operation === "max"
          ? Math.max(aggregate, values[(startRow + row) * spec.featureWidth + feature])
          : aggregate + values[(startRow + row) * spec.featureWidth + feature];
      }
      if (operation === "mean") aggregate /= rowCount;
      output[patch * spec.featureWidth + feature] = aggregate;
    }
  }
  return output;
}

export function maxAbsDifference(left, right) {
  if (left.length !== right.length) throw new RangeError("Parity vectors have different lengths.");
  let maximum = 0;
  for (let index = 0; index < left.length; index += 1) {
    maximum = Math.max(maximum, Math.abs(left[index] - right[index]));
  }
  return maximum;
}

function median(values) {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

function elapsedMilliseconds(run, now) {
  const startedAt = now();
  const value = run();
  return { value, elapsed: now() - startedAt };
}

function breakEvenFor(input) {
  const { spec } = input;
  const rowPadding = spec.storage.paddingRows;
  const packedMetadataBytes = input.offsets.byteLength + input.sequenceOffsets.byteLength;
  const denseMaskBytes = input.mask.byteLength;
  const paddingValueBytesPerFeature = rowPadding * spec.bytesPerValue;
  if (paddingValueBytesPerFeature === 0) {
    if (packedMetadataBytes < denseMaskBytes) {
      return { thresholdD: null, interpretation: "Packed is strictly smaller at every positive d because its fixed metadata is smaller." };
    }
    if (packedMetadataBytes === denseMaskBytes) {
      return { thresholdD: null, interpretation: "Representations are equal at every positive d; equality is not a packed-memory saving." };
    }
    return { thresholdD: null, interpretation: "Packed has no padded-value advantage and its fixed metadata is larger; no positive d saves bytes." };
  }
  const thresholdD = (packedMetadataBytes - denseMaskBytes) / paddingValueBytesPerFeature;
  return {
    thresholdD,
    interpretation: thresholdD < 0
      ? `Equality is below zero; packed is strictly smaller for every supported positive d.`
      : `Packed is strictly smaller only when d is greater than ${thresholdD.toFixed(2)}; equality at the threshold is not a saving.`,
  };
}

export function runRaggedCpuBenchmark(input, operation, warmRuns, now = () => performance.now()) {
  assertOperation(operation);
  if (!RAGGED_BENCH_WARM_RUNS.includes(warmRuns)) {
    throw new RangeError("Warm runs must be 1, 10, or 50.");
  }
  if (typeof now !== "function") throw new TypeError("A wall-clock timer is required.");

  const scalar = reduceScalarOracle(input, operation);
  const implementations = [
    { id: "ragged", label: "Ragged · values + Uint32 offsets", run: () => reducePacked(input, operation) },
    { id: "dense", label: "Dense · padded + validity mask", run: () => reduceDense(input, operation) },
  ];
  const measurements = implementations.map((implementation) => {
    const cold = elapsedMilliseconds(implementation.run, now);
    let result = cold.value;
    const warmTimes = [];
    for (let iteration = 0; iteration < warmRuns; iteration += 1) {
      const warm = elapsedMilliseconds(implementation.run, now);
      warmTimes.push(warm.elapsed);
      result = warm.value;
    }
    const oracleDifference = maxAbsDifference(result, scalar);
    return Object.freeze({
      id: implementation.id,
      label: implementation.label,
      coldMilliseconds: cold.elapsed,
      warmMedianMilliseconds: median(warmTimes),
      warmRunCount: warmRuns,
      oracleDifference,
      withinFp32Tolerance: input.spec.dtype !== "fp32" || oracleDifference <= RAGGED_BENCH_TOLERANCE,
      exactScalarParity: oracleDifference === 0,
    });
  });

  const packedBytes = input.packedRepresentationBytes;
  const denseBytes = input.denseRepresentationBytes;
  const byteDelta = denseBytes - packedBytes;
  const breakEven = breakEvenFor(input);
  return Object.freeze({
    seed: input.spec.seed,
    operation,
    coldRunCount: 1,
    warmRuns,
    measurements: Object.freeze(measurements),
    storage: Object.freeze({
      packedBytes,
      denseBytes,
      denseMinusPackedBytes: byteDelta,
      packedReductionPercent: denseBytes > 0 ? (byteDelta / denseBytes) * 100 : null,
      formulaPackedBytes: input.spec.storage.packedFormulaBytes,
      formulaDenseBytes: input.spec.storage.denseFormulaBytes,
      packedValueBytes: input.spec.storage.packedValueBytes,
      patchOffsetBytes: input.spec.storage.patchOffsetBytes,
      sequenceOffsetBytes: input.spec.storage.sequenceOffsetBytes,
      denseValueBytes: input.spec.storage.denseValueBytes,
      denseMaskBytes: input.spec.storage.denseMaskBytes,
      excludedOutputBytesPerRun: input.excludedReductionOutputBytes,
      breakEvenD: breakEven.thresholdD,
      breakEvenInterpretation: breakEven.interpretation,
    }),
  });
}

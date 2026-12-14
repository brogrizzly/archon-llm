import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  createRaggedBenchSpec,
  maxAbsDifference,
  prepareRaggedBenchInput,
  RAGGED_BENCH_OPERATIONS,
  RAGGED_BENCH_SEED,
  reduceDense,
  reducePacked,
  reduceScalarOracle,
  runRaggedCpuBenchmark,
  validateRaggedOffsets,
} from "../src/lib/ragged-cpu-benchmark.mjs";

const canonicalSpec = createRaggedBenchSpec("canonical");
assert.deepEqual(canonicalSpec.sequenceLengths, [[3, 5], [2, 7]]);
assert.deepEqual(canonicalSpec.offsets, [0, 3, 8, 10, 17]);
assert.deepEqual(canonicalSpec.sequenceOffsets, [0, 2, 4]);
assert.equal(canonicalSpec.storage.packedFormulaBytes, 37);
assert.equal(canonicalSpec.storage.denseFormulaBytes, 28);

const canonical = prepareRaggedBenchInput(canonicalSpec);
assert.ok(canonical.offsets instanceof Uint32Array);
assert.equal(canonical.packedRepresentationBytes, 49);
assert.equal(canonical.denseRepresentationBytes, 56);
for (const operation of RAGGED_BENCH_OPERATIONS) {
  const result = runRaggedCpuBenchmark(canonical, operation, 1);
  assert.equal(result.coldRunCount, 1);
  assert.equal(result.warmRuns, 1);
  assert.equal(result.storage.formulaPackedBytes, 37);
  assert.equal(result.storage.formulaDenseBytes, 28);
  assert.equal(result.measurements.length, 2);
  for (const measurement of result.measurements) {
    assert.equal(measurement.oracleDifference, 0, `${operation} canonical parity`);
    assert.equal(measurement.exactScalarParity, true);
    assert.equal(Number.isFinite(measurement.coldMilliseconds), true);
    assert.equal(Number.isFinite(measurement.warmMedianMilliseconds), true);
  }
}

const decemberSpec = createRaggedBenchSpec("december-13");
assert.equal(decemberSpec.sequenceLengths.length, 8);
assert.equal(decemberSpec.patchCount, 64);
assert.equal(decemberSpec.totalRows, 1000);
assert.equal(decemberSpec.maxPatchLength, 32);
assert.equal(decemberSpec.featureWidth, 64);
assert.equal(decemberSpec.dtype, "fp32");
assert.equal(decemberSpec.seed, RAGGED_BENCH_SEED);
const december = prepareRaggedBenchInput(decemberSpec);
assert.equal(december.packedRepresentationBytes, 256296);
assert.equal(december.denseRepresentationBytes, 526336);
for (const operation of RAGGED_BENCH_OPERATIONS) {
  const result = runRaggedCpuBenchmark(december, operation, 10);
  assert.equal(result.measurements[0].warmRunCount, 10);
  assert.equal(result.storage.denseMinusPackedBytes, 270040);
  assert.ok(Math.abs(result.storage.packedReductionPercent - 51.3) < 0.1);
  for (const measurement of result.measurements) {
    assert.ok(measurement.oracleDifference <= 1e-5, `${operation} FP32 tolerance`);
    assert.equal(measurement.withinFp32Tolerance, true);
    assert.equal(measurement.exactScalarParity, true);
  }
}

const customConfig = {
  sequences: 3,
  patchesPerSequence: 5,
  maxPatchLength: 20,
  featureWidth: 16,
  dtype: "fp32",
};
const customA = prepareRaggedBenchInput(createRaggedBenchSpec("custom", customConfig));
const customB = prepareRaggedBenchInput(createRaggedBenchSpec("custom", customConfig));
assert.deepEqual([...customA.offsets], [...customB.offsets]);
assert.deepEqual([...customA.values], [...customB.values]);
assert.deepEqual([...customA.denseValues], [...customB.denseValues]);
for (const operation of RAGGED_BENCH_OPERATIONS) {
  const scalar = reduceScalarOracle(customA, operation);
  assert.equal(maxAbsDifference(reducePacked(customA, operation), scalar), 0);
  assert.equal(maxAbsDifference(reduceDense(customA, operation), scalar), 0);
}

assert.throws(
  () => createRaggedBenchSpec("custom", { ...customConfig, sequences: 9 }),
  /Sequence count must be an integer from 1 to 8/,
);
assert.throws(
  () => createRaggedBenchSpec("custom", { ...customConfig, maxPatchLength: 65 }),
  /Maximum patch length must be an integer from 1 to 64/,
);
assert.throws(
  () => createRaggedBenchSpec("custom", { ...customConfig, featureWidth: 3 }),
  /Feature width must be one of/,
);
assert.throws(
  () => createRaggedBenchSpec("custom", { ...customConfig, dtype: "fp16" }),
  /Data type must be INT8 or FP32/,
);
assert.throws(
  () => validateRaggedOffsets([0, 3, 2], [0, 2], 2, 2),
  /increase strictly/,
);
assert.throws(
  () => validateRaggedOffsets([1, 3], [0, 1], 3, 1),
  /span exactly zero/,
);
assert.throws(
  () => runRaggedCpuBenchmark(canonical, "sum", 2),
  /Warm runs must be 1, 10, or 50/,
);
assert.throws(
  () => runRaggedCpuBenchmark(canonical, "median", 1),
  /Choose sum, mean, or max/,
);

const source = await readFile(
  new URL("../src/lib/ragged-cpu-benchmark.mjs", import.meta.url),
  "utf8",
);
assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|WebSocket/);
console.log("Ragged CPU benchmark checks passed: formulas, allocations, deterministic inputs, three reductions, parity, bounds, and no network APIs.");

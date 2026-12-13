import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DEFAULT_CONTRACT,
  RAGGED_ERRORS,
  RAGGED_REFERENCE_VERSION,
  RAGGED_TENSOR_FORMAT,
  RaggedTensorError,
  bucketRaggedByLength,
  causalSegmentBytesDetailed,
  causalSequencePrefixReduce,
  compareRaggedRepresentations,
  decodeRaggedUtf8Stream,
  densePadFromRagged,
  dispatchRaggedReduce,
  fixedSegmentBytes,
  maxAbsDifference,
  packRagged,
  probeRuntimeBackends,
  scalarOracleSegmentReduce,
  segmentReduceBucketed,
  segmentReduceDense,
  segmentReduceRagged,
  unpackRagged,
  validateRagged,
  type RaggedReduceAdapter,
  type RaggedReduction,
} from "../src/ragged-tensor.js";

function expectRaggedError(fn: () => unknown, code: string): void {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof RaggedTensorError);
    assert.equal(error.code, code);
    return true;
  });
}

describe("Ragged tensor V0 hardening and independent representation comparison", () => {
  it("rejects unknown contract overrides, bad dtype/op, array-like impostors, and non-finite f32 values", () => {
    expectRaggedError(
      () => packRagged([], { contract: { bogusKey: 123 } as never }),
      RAGGED_ERRORS.INVALID_INPUT,
    );
    expectRaggedError(
      () => packRagged([[Uint8Array.from([1])]], { dtype: "i16" as never }),
      RAGGED_ERRORS.INVALID_DTYPE,
    );
    expectRaggedError(
      () => packRagged([[[1, 2, 3] as unknown as Uint8Array]]),
      RAGGED_ERRORS.INVALID_DTYPE,
    );
    expectRaggedError(
      () => packRagged([[new Uint16Array([1, 2]) as unknown as Uint8Array]]),
      RAGGED_ERRORS.INVALID_DTYPE,
    );
    expectRaggedError(
      () => packRagged([[Float32Array.from([1, Number.NaN])]], { dtype: "f32" }),
      RAGGED_ERRORS.INVALID_INPUT,
    );
    expectRaggedError(
      () => packRagged([[Float32Array.from([Number.POSITIVE_INFINITY])]], { dtype: "f32" }),
      RAGGED_ERRORS.INVALID_INPUT,
    );

    const valid = packRagged([[Float32Array.from([1, 2])]], { dtype: "f32" });
    expectRaggedError(
      () => segmentReduceRagged(valid, "min" as never),
      RAGGED_ERRORS.UNSUPPORTED_OPERATION,
    );
    expectRaggedError(
      () =>
        validateRagged({
          format: RAGGED_TENSOR_FORMAT,
          dtype: "u8",
          featureWidth: 1,
          values: new Float32Array([1]),
          offsets: Uint32Array.from([0, 1]),
          sequenceOffsets: Uint32Array.from([0, 1]),
        }),
      RAGGED_ERRORS.INVALID_DTYPE,
    );
  });

  it("enforces maxTotalRows independently of maxPatchLength, maxPatchCount, and maxBufferBytes", () => {
    // 4 patches of length 3 = 12 total rows; cap maxTotalRows at 10 while keeping
    // maxPatchLength=10, maxPatchCount=10, and maxBufferBytes generous.
    const patches = [
      new Uint8Array(3),
      new Uint8Array(3),
      new Uint8Array(3),
      new Uint8Array(3),
    ];
    expectRaggedError(
      () =>
        packRagged([patches], {
          dtype: "u8",
          featureWidth: 1,
          contract: {
            maxPatchLength: 10,
            maxPatchCount: 10,
            maxTotalRows: 10,
            maxBufferBytes: 1024 * 1024,
          },
        }),
      RAGGED_ERRORS.RESOURCE_LIMIT,
    );
  });

  it("enforces pre-allocation caps on dense expansion, unpack copies, and metadata", () => {
    // One tiny patch (length 1) + one long patch (length 40) -> packed is small,
    // dense expansion is 2 * 40 * 4 = 320 bytes + 80 mask = 400 bytes.
    const tensor = packRagged(
      [[new Float32Array(1), new Float32Array(40)]],
      { dtype: "f32", featureWidth: 1 },
    );
    expectRaggedError(
      () => densePadFromRagged(tensor, { maxBufferBytes: 250 }),
      RAGGED_ERRORS.RESOURCE_LIMIT,
    );
    // Unpack aggregate budget includes existing tensor + unpacked copy.
    expectRaggedError(
      () => unpackRagged(tensor, { maxBufferBytes: 250 }),
      RAGGED_ERRORS.RESOURCE_LIMIT,
    );
    // Sequence metadata cap rejects before scanning patches.
    const manyEmptySequences = Array.from({ length: 20 }, () => []);
    expectRaggedError(
      () => packRagged(manyEmptySequences, { contract: { maxBufferBytes: 32 } }),
      RAGGED_ERRORS.RESOURCE_LIMIT,
    );
  });

  it("isolates strict UTF-8 decoding per sequence and enforces explicit BOM & empty-sequence policy", () => {
    const rocket = new TextEncoder().encode("🚀");
    // Splitting a 4-byte emoji ACROSS TWO SEQUENCES must fail closed (no cross-document completion).
    const crossSeq = packRagged([[rocket.slice(0, 2)], [rocket.slice(2)]], {
      dtype: "u8",
      featureWidth: 1,
    });
    expectRaggedError(() => decodeRaggedUtf8Stream(crossSeq), RAGGED_ERRORS.INVALID_UTF8);

    // Overlong UTF-8 encoding of '/' (C0 AF) must fail strict decoding.
    const overlong = packRagged([[Uint8Array.from([0xc0, 0xaf])]], {
      dtype: "u8",
      featureWidth: 1,
    });
    expectRaggedError(() => decodeRaggedUtf8Stream(overlong), RAGGED_ERRORS.INVALID_UTF8);

    // Explicit BOM policy: preserve by default, reject when bomPolicy === "reject".
    const withBom = packRagged(
      [[Uint8Array.from([0xef, 0xbb, 0xbf, 0x41, 0x42])]],
      { dtype: "u8", featureWidth: 1 },
    );
    const preserved = decodeRaggedUtf8Stream(withBom, { bomPolicy: "preserve" });
    assert.equal(preserved[0], "\uFEFFAB");
    expectRaggedError(
      () => decodeRaggedUtf8Stream(withBom, { bomPolicy: "reject" }),
      RAGGED_ERRORS.INVALID_UTF8,
    );

    // Empty sequence policy: allowed by default (decodes to ""), rejected when allowEmptySequences: false.
    const withEmptySeq = packRagged([[], [new TextEncoder().encode("ok")]], {
      dtype: "u8",
      featureWidth: 1,
    });
    assert.deepEqual(decodeRaggedUtf8Stream(withEmptySeq), ["", "ok"]);
    expectRaggedError(
      () => packRagged([[], [Uint8Array.from([65])]], { allowEmptySequences: false }),
      RAGGED_ERRORS.EMPTY_SEQUENCE,
    );
  });

  it("verifies nonvacuous causal boundary stability across suffix mutations and multi-feature sequence isolation", () => {
    const prefix = Uint8Array.from([65, 66, 65, 65, 65, 67, 68, 69, 65, 65, 70, 71]);
    const opts = { noveltyThreshold: 0.5, maxPatchLength: 4, minPatchLength: 2 };
    const baseDetail = causalSegmentBytesDetailed(prefix, opts);
    assert.equal(baseDetail.metricKind, "causal-byte-novelty-fraction");
    assert.ok(
      baseDetail.committedBoundaries.length >= 2,
      "Expected at least two committed interior boundaries for nonvacuous causality test.",
    );
    assert.equal(baseDetail.finalFlushOffset, prefix.length);

    const suffixes = [
      Uint8Array.from([1, 2, 3, 4]),
      Uint8Array.from([65, 65, 65, 65, 65]),
      Uint8Array.from([255, 254, 253, 252, 251, 250]),
      Uint8Array.from([72]),
    ];
    let comparisons = 0;
    for (const suffix of suffixes) {
      const extended = new Uint8Array(prefix.length + suffix.length);
      extended.set(prefix, 0);
      extended.set(suffix, prefix.length);
      const extDetail = causalSegmentBytesDetailed(extended, opts);
      const interiorInPrefix = Array.from(extDetail.committedBoundaries).filter(
        (b) => b < prefix.length,
      );
      assert.deepEqual(interiorInPrefix, Array.from(baseDetail.committedBoundaries));
      comparisons += interiorInPrefix.length;
    }
    assert.ok(comparisons >= 8, "Expected nonzero multi-suffix causal boundary comparisons.");

    // Fixed segmentation vs dynamic byte-novelty segmentation produce distinct boundaries.
    const fixed = fixedSegmentBytes(prefix, 4);
    assert.deepEqual(Array.from(fixed), [0, 4, 8, 12]);

    // Multi-feature (featureWidth = 4) sequence isolation in causalSequencePrefixReduce.
    const seq0Patch = Float32Array.from([1, 2, 3, 4, 5, 6, 7, 8]); // 2 rows x 4 features
    const seq1PatchA = Float32Array.from([10, 20, 30, 40]);
    const seq1PatchB = Float32Array.from([99, -50, 77, 12]);
    const tA = packRagged([[seq0Patch], [seq1PatchA]], { dtype: "f32", featureWidth: 4 });
    const tB = packRagged([[seq0Patch], [seq1PatchB]], { dtype: "f32", featureWidth: 4 });
    const pA = causalSequencePrefixReduce(tA);
    const pB = causalSequencePrefixReduce(tB);
    assert.deepEqual(Array.from(pA.slice(0, 8)), [1, 2, 3, 4, 6, 8, 10, 12]);
    assert.deepEqual(Array.from(pA.slice(0, 8)), Array.from(pB.slice(0, 8)));
    assert.deepEqual(Array.from(pA.slice(8, 12)), [10, 20, 30, 40]);
    assert.deepEqual(Array.from(pB.slice(8, 12)), [99, -50, 77, 12]);
  });

  it("validates injected GPU adapter output type, shape, finiteness, and parity before trusting it", async () => {
    const tensor = packRagged(
      [[Float32Array.from([1, 2, 3, 4]), Float32Array.from([5, 6])]],
      { dtype: "f32", featureWidth: 2 },
    );
    const reference = segmentReduceRagged(tensor, "sum");

    const badAdapters: RaggedReduceAdapter[] = [
      { available: true, label: "wrong-type", reduce: () => [4, 6, 5, 6] },
      { available: true, label: "wrong-shape", reduce: () => new Float32Array([4, 6]) },
      { available: true, label: "non-finite", reduce: () => new Float32Array([4, Number.NaN, 5, 6]) },
      { available: true, label: "parity-drift", reduce: () => new Float32Array([4, 6, 5, 99]) },
    ];
    for (const adapter of badAdapters) {
      const res = await dispatchRaggedReduce(tensor, "sum", adapter);
      assert.equal(res.backend, "cpu-fallback", `Expected fallback for ${adapter.label}`);
      assert.match(res.reason ?? "", /ADAPTER_FAILURE/);
      assert.equal(maxAbsDifference(res.values, reference), 0);
    }

    const goodAdapter: RaggedReduceAdapter = {
      available: true,
      label: "validated-mock-adapter",
      reduce: () => reference.slice(),
    };
    const ok = await dispatchRaggedReduce(tensor, "sum", goodAdapter);
    assert.equal(ok.backend, "injected-adapter");
    assert.equal(ok.validatedParityMaxDiff, 0);
    assert.equal(maxAbsDifference(ok.values, reference), 0);
  });

  it("compares dense, packed, unrolled JS, and bucketed CPU representations against independent scalar oracle", () => {
    const featureWidth = 5; // non-multiple of 4 floats (16-byte SIMD lane) to test tail
    const sequences = [
      [
        Float32Array.from([1, -2, 3, 0.5, 4, 2, 1, -1, 0.5, 0, -3, 4, 2, 1, -2]), // 3 rows
        Float32Array.from([0.25, 0.5, 0.75, 1, 1.25]), // 1 row
      ],
      [
        Float32Array.from(Array.from({ length: 7 * featureWidth }, (_, i) => Math.fround(((i % 11) - 5) * 0.3))),
        Float32Array.from(Array.from({ length: 2 * featureWidth }, (_, i) => Math.fround((i - 4) * 0.7))),
      ],
    ];

    const report = compareRaggedRepresentations(sequences, {
      dtype: "f32",
      featureWidth,
      warmIterations: 5,
    });
    assert.equal(report.referenceVersion, RAGGED_REFERENCE_VERSION);
    assert.equal(report.patchCount, 4);
    assert.equal(report.totalRows, 13);
    assert.equal(report.measurements.length, 12); // 4 representations x 3 ops

    for (const m of report.measurements) {
      assert.equal(
        m.withinTolerance,
        true,
        `${m.representation} ${m.operation} exceeded tolerance (${m.maxAbsDiffVsOracle})`,
      );
      assert.ok(m.maxAbsDiffVsOracle <= DEFAULT_CONTRACT.numericalTolerance);
      assert.ok(m.coldLatencyMs >= 0 && Number.isFinite(m.coldLatencyMs));
      assert.ok(m.warmLatencyMs >= 0 && Number.isFinite(m.warmLatencyMs));
    }

    // Verify independent oracle directly against bucketed & dense paths.
    const packed = packRagged(sequences, { dtype: "f32", featureWidth });
    const bucketed = bucketRaggedByLength(packed);
    const dense = densePadFromRagged(packed);
    for (const op of ["sum", "mean", "max"] as RaggedReduction[]) {
      const oracle = scalarOracleSegmentReduce(sequences, featureWidth, op);
      assert.ok(maxAbsDifference(segmentReduceBucketed(bucketed, op), oracle) <= 1e-5);
      assert.ok(maxAbsDifference(segmentReduceDense(dense, op), oracle) <= 1e-5);
    }

    // Verify runtime backend capability honesty: WASM SIMD and WebGPU explicitly skipped.
    const backends = probeRuntimeBackends();
    const wasm = backends.find((b) => b.id === "wasm-simd");
    const gpu = backends.find((b) => b.id === "webgpu");
    assert.equal(wasm?.status, "unsupported-skipped");
    assert.equal(gpu?.status, "unsupported-skipped");
  });
});

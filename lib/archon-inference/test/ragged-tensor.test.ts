import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  DEFAULT_CONTRACT,
  RAGGED_ERRORS,
  RAGGED_TENSOR_FORMAT,
  RaggedTensorError,
  U32_MAX,
  causalSegmentBytes,
  causalSequencePrefixReduce,
  checkedAddU32,
  checkedStorageBytes,
  computeStorageStats,
  decodeRaggedUtf8Stream,
  densePadFromRagged,
  dispatchRaggedReduce,
  maxAbsDifference,
  packRagged,
  segmentReduceDense,
  segmentReduceRagged,
  segmentReduceUnrolledCpu,
  unpackRagged,
  validateRagged,
  type RaggedReduceAdapter,
  type RaggedReduction,
} from "../src/ragged-tensor.js";

const fixtureDoc = JSON.parse(
  readFileSync(new URL("./fixtures/ragged-tensor-v0.json", import.meta.url), "utf8"),
) as {
  schema: string;
  contract: typeof DEFAULT_CONTRACT;
  fixtures: Array<Record<string, unknown>>;
};

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function expectRaggedError(fn: () => unknown, code: string): void {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof RaggedTensorError);
    assert.equal(error.code, code);
    return true;
  });
}

describe("Ragged tensor V0 reconstructed CPU baseline (14 deterministic fixtures)", () => {
  it("loads the exact 14 unique fixture IDs matching the contract", () => {
    assert.equal(fixtureDoc.fixtures.length, 14);
    const ids = fixtureDoc.fixtures.map((f) => String(f.id));
    assert.equal(new Set(ids).size, 14);
    assert.equal(DEFAULT_CONTRACT.maxPatchLength, fixtureDoc.contract.maxPatchLength);
    assert.equal(DEFAULT_CONTRACT.maxPatchCount, fixtureDoc.contract.maxPatchCount);
    assert.equal(DEFAULT_CONTRACT.maxTotalRows, fixtureDoc.contract.maxTotalRows);
    assert.equal(DEFAULT_CONTRACT.maxFeatureWidth, fixtureDoc.contract.maxFeatureWidth);
    assert.equal(DEFAULT_CONTRACT.maxBufferBytes, fixtureDoc.contract.maxBufferBytes);
    assert.equal(DEFAULT_CONTRACT.simdLaneBytes, fixtureDoc.contract.simdLaneBytes);
    assert.equal(
      DEFAULT_CONTRACT.assumedStorageAlignmentBytes,
      fixtureDoc.contract.assumedStorageAlignmentBytes,
    );
    assert.equal(DEFAULT_CONTRACT.numericalTolerance, fixtureDoc.contract.numericalTolerance);
  });

  it("01: canonical lengths [3,5,2,7], offsets [0,3,8,10,17], sequence offsets [0,2,4], and storage stats", () => {
    const f = fixtureDoc.fixtures[0]!;
    const rawSequences = f.sequences as number[][][];
    const sequences = rawSequences.map((seq) => seq.map((patch) => Uint8Array.from(patch)));
    const tensor = packRagged(sequences, { dtype: "u8", featureWidth: 1 });
    assert.deepEqual(Array.from(tensor.offsets), f.expectedOffsets);
    assert.deepEqual(Array.from(tensor.sequenceOffsets), f.expectedSequenceOffsets);
    assert.equal(tensor.values.length, 17);

    const unpacked = unpackRagged(tensor);
    assert.deepEqual(
      unpacked.map((seq) => seq.map((patch) => Array.from(patch))),
      rawSequences,
    );

    const lengths = f.lengths as number[];
    const u8PatchOnly = computeStorageStats(lengths, { featureWidth: 1, bytesPerValue: 1, sequenceCount: 0 });
    assert.equal(u8PatchOnly.patchOnlyPackedBytes, 37);
    assert.equal(u8PatchOnly.denseValueBytes, 28);
    assert.equal(u8PatchOnly.paddingSlotsAvoided, 11);

    const u8Full = computeStorageStats(lengths, { featureWidth: 1, bytesPerValue: 1, sequenceCount: 2 });
    assert.equal(u8Full.fullPackedBytes, 49);
    assert.equal(u8Full.denseValueBytes, 28);

    const f32PatchOnly = computeStorageStats(lengths, { featureWidth: 64, bytesPerValue: 4, sequenceCount: 0 });
    assert.equal(f32PatchOnly.patchOnlyPackedBytes, 4372);
    assert.equal(f32PatchOnly.denseValueBytes, 7168);

    const f32Full = computeStorageStats(lengths, { featureWidth: 64, bytesPerValue: 4, sequenceCount: 2 });
    assert.equal(f32Full.fullPackedBytes, 4384);
    assert.equal(f32Full.denseValueBytes, 7168);
  });

  it("02: singleton sequence with single 1-byte patch", () => {
    const tensor = packRagged([[Uint8Array.from([65])]], { dtype: "u8", featureWidth: 1 });
    assert.deepEqual(Array.from(tensor.offsets), [0, 1]);
    assert.deepEqual(Array.from(tensor.sequenceOffsets), [0, 1]);
    assert.deepEqual(decodeRaggedUtf8Stream(tensor), ["A"]);
  });

  it("03: empty batch allowed and short-circuits before adapter dispatch", async () => {
    const tensor = packRagged([], { dtype: "f32", featureWidth: 4 });
    assert.deepEqual(Array.from(tensor.offsets), [0]);
    assert.deepEqual(Array.from(tensor.sequenceOffsets), [0]);
    assert.equal(tensor.values.length, 0);

    let called = false;
    const adapter: RaggedReduceAdapter = {
      available: true,
      label: "should-not-be-called",
      reduce: () => {
        called = true;
        return new Float32Array(0);
      },
    };
    const result = await dispatchRaggedReduce(tensor, "sum", adapter);
    assert.equal(called, false);
    assert.equal(result.backend, "cpu");
    assert.equal(result.values.length, 0);
  });

  it("04: max patch length (65536) passes and 65537 rejects", () => {
    const maxPatch = new Uint8Array(DEFAULT_CONTRACT.maxPatchLength);
    maxPatch.fill(7);
    const tensor = packRagged([[maxPatch]], { dtype: "u8", featureWidth: 1 });
    assert.deepEqual(Array.from(tensor.offsets), [0, 65536]);

    const overPatch = new Uint8Array(DEFAULT_CONTRACT.maxPatchLength + 1);
    expectRaggedError(
      () => packRagged([[overPatch]], { dtype: "u8", featureWidth: 1 }),
      RAGGED_ERRORS.RESOURCE_LIMIT,
    );
  });

  it("05: invalid offsets rejected (non-zero start, decreasing, wrong end, empty patch)", () => {
    const baseValues = new Uint8Array([1, 2, 3, 4, 5]);
    const cases: Array<{ offsets: number[]; seqOffsets: number[]; code: string }> = [
      { offsets: [1, 5], seqOffsets: [0, 1], code: RAGGED_ERRORS.INVALID_OFFSETS },
      { offsets: [0, 4, 2, 5], seqOffsets: [0, 3], code: RAGGED_ERRORS.INVALID_OFFSETS },
      { offsets: [0, 3, 6], seqOffsets: [0, 2], code: RAGGED_ERRORS.INVALID_OFFSETS },
      { offsets: [0, 3, 3, 5], seqOffsets: [0, 3], code: RAGGED_ERRORS.EMPTY_PATCH },
    ];
    for (const testCase of cases) {
      expectRaggedError(
        () =>
          validateRagged({
            format: RAGGED_TENSOR_FORMAT,
            dtype: "u8",
            featureWidth: 1,
            values: baseValues,
            offsets: Uint32Array.from(testCase.offsets),
            sequenceOffsets: Uint32Array.from(testCase.seqOffsets),
          }),
        testCase.code,
      );
    }
    expectRaggedError(
      () => packRagged([[new Uint8Array(0)]], { dtype: "u8", featureWidth: 1 }),
      RAGGED_ERRORS.EMPTY_PATCH,
    );
  });

  it("06: checked u32 addition and storage byte multiplication reject above 0xFFFFFFFF", () => {
    assert.equal(checkedAddU32(U32_MAX, 0), U32_MAX);
    expectRaggedError(() => checkedAddU32(U32_MAX, 1), RAGGED_ERRORS.U32_OVERFLOW);
    assert.equal(checkedStorageBytes(1024, 4), 4096);
    expectRaggedError(
      () => checkedStorageBytes(1_073_741_824, 4),
      RAGGED_ERRORS.U32_OVERFLOW,
    );
  });

  it("07: mixed ASCII, Latin, CJK, and emoji UTF-8 roundtrip", () => {
    const f = fixtureDoc.fixtures[6]!;
    const texts = f.texts as string[];
    const encoder = new TextEncoder();
    const sequences = texts.map((text) => {
      const encoded = encoder.encode(text);
      const mid = Math.max(1, Math.floor(encoded.length / 2));
      return [encoded.slice(0, mid), encoded.slice(mid)];
    });
    const tensor = packRagged(sequences, { dtype: "u8", featureWidth: 1 });
    assert.deepEqual(decodeRaggedUtf8Stream(tensor), texts);
  });

  it("08: split multibyte UTF-8 emoji decodes across patches within one sequence", () => {
    const encoder = new TextEncoder();
    const rocket = encoder.encode("🚀");
    assert.equal(rocket.length, 4);
    const tensor = packRagged([[rocket.slice(0, 2), rocket.slice(2)]], {
      dtype: "u8",
      featureWidth: 1,
    });
    assert.deepEqual(Array.from(tensor.offsets), [0, 2, 4]);
    assert.deepEqual(decodeRaggedUtf8Stream(tensor), ["🚀"]);

    // Decoding a single half as its own sequence must fail strict UTF-8.
    const halfTensor = packRagged([[rocket.slice(0, 2)]], { dtype: "u8", featureWidth: 1 });
    expectRaggedError(() => decodeRaggedUtf8Stream(halfTensor), RAGGED_ERRORS.INVALID_UTF8);
  });

  it("09: 64 deterministic Mulberry32 randomized pack/unpack roundtrips", () => {
    const f = fixtureDoc.fixtures[8]!;
    const rng = mulberry32(Number(f.seed));
    const trials = Number(f.trials);
    assert.equal(trials, 64);

    for (let trial = 0; trial < trials; trial += 1) {
      const dtype = trial % 2 === 0 ? "u8" : "f32";
      const featureWidth = 1 + Math.floor(rng() * 5);
      const seqCount = Math.floor(rng() * 4);
      const sequences: (Uint8Array | Float32Array)[][] = [];
      for (let s = 0; s < seqCount; s += 1) {
        const patchCount = 1 + Math.floor(rng() * 4);
        const patches: (Uint8Array | Float32Array)[] = [];
        for (let p = 0; p < patchCount; p += 1) {
          const rows = 1 + Math.floor(rng() * 7);
          const count = rows * featureWidth;
          if (dtype === "u8") {
            const arr = new Uint8Array(count);
            for (let i = 0; i < count; i += 1) arr[i] = Math.floor(rng() * 256);
            patches.push(arr);
          } else {
            const arr = new Float32Array(count);
            for (let i = 0; i < count; i += 1) arr[i] = Math.fround((rng() - 0.5) * 20);
            patches.push(arr);
          }
        }
        sequences.push(patches);
      }
      const packed = packRagged(sequences, { dtype, featureWidth });
      const unpacked = unpackRagged(packed);
      assert.equal(unpacked.length, sequences.length);
      for (let s = 0; s < sequences.length; s += 1) {
        assert.equal(unpacked[s]!.length, sequences[s]!.length);
        for (let p = 0; p < sequences[s]!.length; p += 1) {
          assert.deepEqual(Array.from(unpacked[s]![p]!), Array.from(sequences[s]![p]!));
        }
      }
    }
  });

  it("10: causal byte-novelty segmentation and per-sequence prefix isolation", () => {
    const f = fixtureDoc.fixtures[9]!;
    const prefix = fromHex(String(f.prefixHex));
    const suffixA = fromHex(String(f.suffixA));
    const suffixB = fromHex(String(f.suffixB));
    const combinedA = new Uint8Array(prefix.length + suffixA.length);
    combinedA.set(prefix, 0);
    combinedA.set(suffixA, prefix.length);
    const combinedB = new Uint8Array(prefix.length + suffixB.length);
    combinedB.set(prefix, 0);
    combinedB.set(suffixB, prefix.length);

    const opts = {
      noveltyThreshold: Number(f.noveltyThreshold),
      maxPatchLength: Number(f.maxPatchLength),
      minPatchLength: Number(f.minPatchLength),
    };
    const boundsA = Array.from(causalSegmentBytes(combinedA, opts)).filter(
      (b) => b > 0 && b <= prefix.length,
    );
    const boundsB = Array.from(causalSegmentBytes(combinedB, opts)).filter(
      (b) => b > 0 && b <= prefix.length,
    );
    assert.ok(boundsA.length > 0, "Expected at least one committed boundary inside prefix.");
    assert.deepEqual(boundsA, boundsB);

    // Sequence prefix isolation: mutating sequence 1 does not alter sequence 0 prefix sums.
    const t1 = packRagged(
      [
        [Uint8Array.from([1, 2, 3]), Uint8Array.from([4, 5])],
        [Uint8Array.from([10, 20])],
      ],
      { dtype: "u8", featureWidth: 1 },
    );
    const t2 = packRagged(
      [
        [Uint8Array.from([1, 2, 3]), Uint8Array.from([4, 5])],
        [Uint8Array.from([99, 88, 77])],
      ],
      { dtype: "u8", featureWidth: 1 },
    );
    const p1 = causalSequencePrefixReduce(t1);
    const p2 = causalSequencePrefixReduce(t2);
    assert.deepEqual(Array.from(p1.slice(0, 5)), [1, 3, 6, 10, 15]);
    assert.deepEqual(Array.from(p1.slice(0, 5)), Array.from(p2.slice(0, 5)));
    assert.deepEqual(Array.from(p1.slice(5)), [10, 30]);
    assert.deepEqual(Array.from(p2.slice(5)), [99, 187, 264]);
  });

  it("11: dense vs packed segment reductions (sum, mean, max) match within 1e-5", () => {
    const rng = mulberry32(11);
    const featureWidth = 4;
    const lengths = [3, 5, 2, 7];
    const patches = lengths.map((rows) => {
      const arr = new Float32Array(rows * featureWidth);
      for (let i = 0; i < arr.length; i += 1) arr[i] = Math.fround((rng() - 0.5) * 10);
      return arr;
    });
    const tensor = packRagged([patches.slice(0, 2), patches.slice(2)], {
      dtype: "f32",
      featureWidth,
    });
    const dense = densePadFromRagged(tensor);
    for (const op of ["sum", "mean", "max"] as RaggedReduction[]) {
      const packedOut = segmentReduceRagged(tensor, op);
      const denseOut = segmentReduceDense(dense, op);
      assert.ok(
        maxAbsDifference(packedOut, denseOut) <= DEFAULT_CONTRACT.numericalTolerance,
        `Dense/packed mismatch for ${op}`,
      );
    }
  });

  it("12: scalar and 16-byte-chunked CPU unrolled reductions match across tail widths", () => {
    const f = fixtureDoc.fixtures[11]!;
    const widths = f.featureWidths as number[];
    const rng = mulberry32(12);
    for (const featureWidth of widths) {
      const patches = [3, 1, 5].map((rows) => {
        const arr = new Float32Array(rows * featureWidth);
        for (let i = 0; i < arr.length; i += 1) arr[i] = Math.fround((rng() - 0.5) * 12);
        return arr;
      });
      const tensor = packRagged([patches], { dtype: "f32", featureWidth });
      for (const op of ["sum", "mean", "max"] as RaggedReduction[]) {
        const scalarOut = segmentReduceRagged(tensor, op);
        const unrolledOut = segmentReduceUnrolledCpu(tensor, op);
        assert.ok(
          maxAbsDifference(scalarOut, unrolledOut) <= DEFAULT_CONTRACT.numericalTolerance,
          `Width ${featureWidth} op ${op} mismatch`,
        );
      }
    }
  });

  it("13: mocked no-adapter and device-loss adapters fall back cleanly to CPU reference", async () => {
    const tensor = packRagged(
      [[Float32Array.from([1, 2, 3, 4]), Float32Array.from([5, 6])]],
      { dtype: "f32", featureWidth: 2 },
    );
    const reference = segmentReduceRagged(tensor, "mean");

    const noAdapter: RaggedReduceAdapter = { available: false, label: "mock-no-gpu" };
    const r1 = await dispatchRaggedReduce(tensor, "mean", noAdapter);
    assert.equal(r1.backend, "cpu-fallback");
    assert.equal(maxAbsDifference(r1.values, reference), 0);

    const lostAdapter: RaggedReduceAdapter = {
      available: true,
      label: "mock-device-lost",
      isDeviceLost: () => true,
      reduce: () => new Float32Array(reference.length),
    };
    const r2 = await dispatchRaggedReduce(tensor, "mean", lostAdapter);
    assert.equal(r2.backend, "cpu-fallback");
    assert.equal(maxAbsDifference(r2.values, reference), 0);
  });

  it("14: resource caps reject excessive patch count, feature width, and buffer bytes", () => {
    expectRaggedError(
      () => packRagged([[new Uint8Array(4097)]], { dtype: "u8", featureWidth: 4097 }),
      RAGGED_ERRORS.RESOURCE_LIMIT,
    );
    expectRaggedError(
      () =>
        computeStorageStats(new Array<number>(65_537).fill(1), {
          featureWidth: 1,
          bytesPerValue: 1,
        }),
      RAGGED_ERRORS.RESOURCE_LIMIT,
    );
    expectRaggedError(
      () =>
        packRagged([[new Uint8Array(100)]], {
          dtype: "u8",
          featureWidth: 1,
          contract: { maxBufferBytes: 64 },
        }),
      RAGGED_ERRORS.RESOURCE_LIMIT,
    );
  });
});

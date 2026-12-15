import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeLinearCpu,
  generateLocalOutput,
  generateLocalOutputWithWebGpu,
  validateLinearRequest,
  WEBGPU_LINEAR_LIMITS,
  WEBGPU_LINEAR_TOLERANCE,
  validateFiniteLinearValues,
  type ArchonBrowserModel,
  type WebGpuLinearWeight,
} from "../src/browser/index.js";

const generousLimits = {
  maxStorageBufferBindingSize: 64 * 1024 * 1024,
  maxComputeWorkgroupsPerDimension: 65_535,
};

function fixtureModel(): ArchonBrowserModel {
  const hiddenSize = 48;
  const vocabularySize = 258;
  const tensors = new Map<string, Float32Array>();
  for (const name of [
    "blocks.0.attention_norm.weight",
    "blocks.0.feed_forward_norm.weight",
    "blocks.1.attention_norm.weight",
    "blocks.1.feed_forward_norm.weight",
    "final_norm.weight",
  ]) {
    tensors.set(name, new Float32Array(hiddenSize).fill(1));
  }
  for (const [name, count] of [
    ["blocks.0.attention.query_projection.weight", 48 * 48],
    ["blocks.0.attention.key_projection.weight", 24 * 48],
    ["blocks.0.attention.value_projection.weight", 24 * 48],
    ["blocks.0.attention.output_projection.weight", 48 * 48],
    ["blocks.0.feed_forward.gate_projection.weight", 96 * 48],
    ["blocks.0.feed_forward.up_projection.weight", 96 * 48],
    ["blocks.0.feed_forward.down_projection.weight", 48 * 96],
    ["blocks.1.attention.query_projection.weight", 48 * 48],
    ["blocks.1.attention.key_projection.weight", 24 * 48],
    ["blocks.1.attention.value_projection.weight", 24 * 48],
    ["blocks.1.attention.output_projection.weight", 48 * 48],
    ["blocks.1.feed_forward.gate_projection.weight", 96 * 48],
    ["blocks.1.feed_forward.up_projection.weight", 96 * 48],
    ["blocks.1.feed_forward.down_projection.weight", 48 * 96],
    ["token_embedding.weight", vocabularySize * hiddenSize],
  ] as const) {
    tensors.set(name, new Float32Array(count));
  }
  const embedding = tensors.get("token_embedding.weight")!;
  embedding[257 * hiddenSize] = 2;
  return {
    tensors,
    bundleSha256: "synthetic-webgpu-test-only",
    sourceCheckpointSha256: "synthetic-webgpu-test-only",
    seed: 11,
    config: {
      layers: 2,
      hiddenSize,
      intermediateSize: 96,
      attentionHeads: 4,
      keyValueHeads: 2,
      headDimension: 12,
      vocabularySize,
      contextLength: 96,
      ropeBase: 10_000,
      rmsNormEpsilon: 1e-6,
    },
    tokenizer: { kind: "utf8-byte", bosId: 256, eosId: 257 },
    maxGeneratedTokens: 8,
    quantization: "float32",
  };
}

describe("optional WebGPU linear backend contracts", () => {
  it("keeps the CPU projection as the independent FP32 reference for scalar tails", () => {
    for (const width of [1, 3, 4, 5]) {
      const input = Float32Array.from({ length: width }, (_, index) => index - 2);
      const weights = Float32Array.from(
        { length: width * 2 },
        (_, index) => (index % 3) - 1,
      );
      const actual = computeLinearCpu(input, 1, width, 2, weights);
      const expected = new Float32Array(2);
      for (let output = 0; output < 2; output += 1) {
        let sum = 0;
        for (let index = 0; index < width; index += 1) {
          sum = Math.fround(
            sum + input[index] * weights[output * width + index],
          );
        }
        expected[output] = sum;
      }
      assert.deepEqual(actual, expected);
    }
  });

  it("decodes signed rowwise INT8 with its scale in the CPU reference formula", () => {
    const input = new Float32Array([1, 2]);
    const weight: WebGpuLinearWeight = {
      kind: "rowwise-int8",
      values: new Int8Array([-128, 127, -1, 1]),
      scales: new Float32Array([0.5, 0.25]),
    };
    assert.deepEqual(
      computeLinearCpu(input, 1, 2, 2, weight),
      new Float32Array([63, 0.25]),
    );
  });

  it("rejects non-finite reference or WGSL projection values", () => {
    assert.doesNotThrow(() =>
      validateFiniteLinearValues(new Float32Array([0, -1.5]), "projection"),
    );
    assert.throws(
      () =>
        validateFiniteLinearValues(
          new Float32Array([Number.NaN]),
          "CPU reference projection",
        ),
      /non-finite/,
    );
    assert.throws(
      () =>
        validateFiniteLinearValues(
          new Float32Array([Number.POSITIVE_INFINITY]),
          "WebGPU matrix output",
        ),
      /non-finite/,
    );
  });

  it("rejects inconsistent dimensions, non-finite inputs, bad scales, and adapter-cap violations", () => {
    const weight = new Float32Array([1, 2, 3, 4]);
    assert.throws(
      () => validateLinearRequest(new Float32Array([1]), 1, 2, 2, weight, generousLimits),
      /Input values do not match/,
    );
    assert.throws(
      () =>
        validateLinearRequest(
          new Float32Array([Number.NaN, 1]),
          1,
          2,
          2,
          weight,
          generousLimits,
        ),
      /non-finite/,
    );
    assert.throws(
      () =>
        validateLinearRequest(
          new Float32Array([1, 2]),
          1,
          2,
          2,
          {
            kind: "rowwise-int8",
            values: new Int8Array([1, 2, 3, 4]),
            scales: new Float32Array([0, 1]),
          },
          generousLimits,
        ),
      /positive/,
    );
    assert.throws(
      () =>
        validateLinearRequest(
          new Float32Array([1, 2]),
          1,
          2,
          2,
          weight,
          { ...generousLimits, maxStorageBufferBindingSize: 4 },
        ),
      /storage binding limit/,
    );
    assert.equal(WEBGPU_LINEAR_LIMITS.maxWeightElements, 16_777_216);
    assert.throws(
      () =>
        validateLinearRequest(
          new Float32Array(1_001),
          1_001,
          1,
          1_000,
          new Float32Array(1_000),
          generousLimits,
        ),
      /bounded WebGPU experiment size/,
    );
  });

  it("allows validated weights larger than one storage binding for output-row tiling", () => {
    assert.doesNotThrow(() =>
      validateLinearRequest(
        new Float32Array([1, 2]),
        1,
        2,
        2,
        new Float32Array([1, 2, 3, 4]),
        {
          maxStorageBufferBindingSize: 8,
          maxComputeWorkgroupsPerDimension: 8,
        },
      ),
    );
  });

  it("keeps Node-side inference on the CPU when no real WebGPU adapter exists", async () => {
    const model = fixtureModel();
    const cpu = generateLocalOutput(model, "offline test", {
      maxGeneratedTokens: 2,
    });
    const candidate = await generateLocalOutputWithWebGpu(model, "offline test", {
      maxGeneratedTokens: 2,
    });
    assert.deepEqual(candidate.result, cpu);
    assert.equal(candidate.report.backendStatus, "unavailable");
    assert.equal(candidate.report.dispatchCount, 0);
    assert.match(candidate.report.fallbackReason ?? "", /WebGPU|adapter/i);
    assert.equal(WEBGPU_LINEAR_TOLERANCE.absolute, 1e-4);
    assert.equal(WEBGPU_LINEAR_TOLERANCE.relative, 1e-4);
  });
});

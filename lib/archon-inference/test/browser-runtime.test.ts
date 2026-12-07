import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { digestJson } from "@workspace/anchor-core";

import {
  generateG4loGeometryFixture,
  generateLocalOutput,
  OFFLINE_TENSOR_SHAPES,
  verifyAndLoadArchonBundle,
  type ArchonBrowserModel,
} from "../src/browser/index.js";

function makeSyntheticModel(
  behavior: "eos" | "cap" | "invalid",
): ArchonBrowserModel {
  const tensors = new Map<string, Float32Array>();
  for (const [name, shape] of Object.entries(OFFLINE_TENSOR_SHAPES)) {
    const count = shape.reduce((product, size) => product * size, 1);
    const tensor = new Float32Array(count);
    if (name.endsWith("_norm.weight")) tensor.fill(1);
    tensors.set(name, tensor);
  }

  const embedding = tensors.get("token_embedding.weight");
  assert.ok(embedding);
  if (behavior !== "cap") {
    for (let tokenId = 0; tokenId < 257; tokenId += 1) {
      embedding[tokenId * 48] = 1;
    }
    embedding[256 * 48] = behavior === "invalid" ? 2 : 1;
    embedding[257 * 48] = behavior === "eos" ? 2 : 1;
  }

  return {
    tensors,
    bundleSha256: "test-only",
    sourceCheckpointSha256: "test-only",
    seed: 11,
    config: {
      layers: 2,
      hiddenSize: 48,
      intermediateSize: 96,
      attentionHeads: 4,
      keyValueHeads: 2,
      headDimension: 12,
      vocabularySize: 258,
      contextLength: 96,
      ropeBase: 10_000,
      rmsNormEpsilon: 1e-6,
    },
    tokenizer: { kind: "utf8-byte", bosId: 256, eosId: 257 },
    maxGeneratedTokens: 8,
    quantization: "float32",
  };
}

describe("browser-local Archon runtime", () => {
  it("uses an exact approved bundle length and rejects a mismatched file", async () => {
    await assert.rejects(
      verifyAndLoadArchonBundle(new ArrayBuffer(32)),
      /length does not match the approved seed-11 bundle/,
    );
  });

  it("matches EOS stop behavior and leaves EOS out of the byte count", () => {
    const first = generateLocalOutput(makeSyntheticModel("eos"), "short note");
    const repeated = generateLocalOutput(makeSyntheticModel("eos"), "short note");

    assert.deepEqual(first, repeated);
    assert.deepEqual(first.tokenIds, []);
    assert.equal(first.text, "");
    assert.equal(first.finishReason, "eos");
    assert.equal(first.tokenCount, 0);
  });

  it("reports first-token latency only when the caller requests it", () => {
    const measurements: number[] = [];
    const result = generateLocalOutput(makeSyntheticModel("eos"), "short note", {
      onFirstToken: (durationMs) => measurements.push(durationMs),
    });
    assert.equal(measurements.length, 1);
    assert.ok(Number.isFinite(measurements[0]) && measurements[0] >= 0);
    assert.equal(result.finishReason, "eos");
  });

  it("stops at the eight-byte cap without appending an EOS token", () => {
    const result = generateLocalOutput(makeSyntheticModel("cap"), "short note");

    assert.equal(result.tokenIds.length, 8);
    assert.equal(result.tokenCount, 8);
    assert.equal(result.text, "\u0000".repeat(8));
    assert.equal(result.finishReason, "cap");
  });

  it("accepts a per-run runtime cap only when it lowers the verified model cap", () => {
    const model = makeSyntheticModel("cap");
    const reduced = generateLocalOutput(model, "short note", {
      maxGeneratedTokens: 3,
    });
    assert.equal(reduced.tokenCount, 3);
    assert.throws(
      () =>
        generateLocalOutput(model, "short note", {
          maxGeneratedTokens: 9,
        }),
      /between one and the verified model cap/,
    );
    assert.throws(
      () =>
        generateLocalOutput(model, "short note", {
          maxGeneratedTokens: 0,
        }),
      /between one and the verified model cap/,
    );
  });

  it("keeps the Python byte codec's strict invalid-special-token behavior", () => {
    const result = generateLocalOutput(
      makeSyntheticModel("invalid"),
      "short note",
    );

    assert.deepEqual(result.tokenIds, Array(8).fill(256));
    assert.equal(result.text, null);
    assert.equal(result.finishReason, "invalid_output");
  });

  it("enforces the exact UTF-8 prompt budget and rejects malformed UTF-16", () => {
    assert.throws(
      () => generateLocalOutput(makeSyntheticModel("eos"), "é".repeat(43)),
      /84-byte input limit/,
    );
    assert.throws(
      () => generateLocalOutput(makeSyntheticModel("eos"), "\ud800"),
      /unpaired UTF-16 surrogate/,
    );
    assert.throws(
      () => generateLocalOutput(makeSyntheticModel("eos"), "   "),
      /non-empty prompt/,
    );
  });

  it("replays the separately labeled G4LO 3-4-5 geometry fixture", async () => {
    const fixture = await generateG4loGeometryFixture();
    const replayRecord = {
      fixture: "G4LO geometry fixture only — 3-4-5 displacement and replay",
      baseRevision: 4,
      proposalId: "fixture-displacement-345",
      normalizedDeltas: { x: 3, y: 4, t: 0, d: 0, a: 0, e: 0 },
      denominator: 5,
    };

    assert.equal(fixture.denominator, 5);
    assert.equal(fixture.replayDigest, digestJson(replayRecord));
  });
});

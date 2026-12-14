import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  generateLocalOutput,
  PUBLIC_BPE_BUNDLE_PINS,
  verifyAndLoadPublicBpeBundle,
  type LocalGenerationProfile,
  type PublicBpeBundleLoadProfile,
} from "../src/browser/runtime.js";

const workspaceRoot = fileURLToPath(new URL("../../../", import.meta.url));
const modelDirectory = `${workspaceRoot}/artifacts/archon-site/public/models`;
const evaluation = JSON.parse(
  readFileSync(`${workspaceRoot}/docs/public-bpe-quantization-eval.json`, "utf8"),
);
const prompt = evaluation.comparison_cases[0].prompt as string;
const promptSha256 = createHash("sha256").update(prompt, "utf8").digest("hex");
const warmRuns = 5;

function asArrayBuffer(bytes: Buffer): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
}

function median(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function stageMedians(
  profiles: LocalGenerationProfile[],
): Record<string, number> {
  const stages = Object.keys(profiles[0]) as Array<keyof LocalGenerationProfile>;
  return Object.fromEntries(
    stages.map((stage) => [
      stage,
      median(profiles.map((profile) => profile[stage])),
    ]),
  );
}

async function profileBundle(
  expectation: (typeof PUBLIC_BPE_BUNDLE_PINS)["reference" | "quantized"],
) {
  const fileBytes = readFileSync(`${modelDirectory}/${expectation.file}`);
  let loadProfile: PublicBpeBundleLoadProfile | undefined;
  const model = await verifyAndLoadPublicBpeBundle(
    asArrayBuffer(fileBytes),
    expectation,
    (profile) => {
      loadProfile = profile;
    },
  );
  assert.ok(loadProfile, "bundle load profiling callback should run");

  const run = () => {
    let generationProfile: LocalGenerationProfile | undefined;
    let firstTokenMs: number | null = null;
    const output = generateLocalOutput(model, prompt, {
      maxGeneratedTokens: 16,
      onFirstToken: (durationMs) => {
        firstTokenMs = durationMs;
      },
      onProfile: (profile) => {
        generationProfile = profile;
      },
    });
    assert.ok(generationProfile, "generation profiling callback should run");
    return { output, generationProfile, firstTokenMs };
  };

  const cold = run();
  const warm = Array.from({ length: warmRuns }, run);
  const outputHash = createHash("sha256")
    .update(cold.output.text ?? "", "utf8")
    .digest("hex");
  assert.ok(
    warm.every(
      ({ output }) =>
        output.text === cold.output.text &&
        output.finishReason === cold.output.finishReason,
    ),
    "the fixed local prompt should produce the same greedy output each run",
  );
  return {
    quantization: expectation.quantization,
    bundleBytes: fileBytes.byteLength,
    bundleSha256: expectation.sha256,
    loadProfile,
    cold: {
      profile: cold.generationProfile,
      firstTokenMs: cold.firstTokenMs,
    },
    warm: {
      runs: warmRuns,
      stageMedianMs: stageMedians(warm.map((item) => item.generationProfile)),
      firstTokenMedianMs: median(
        warm.map((item) => item.firstTokenMs ?? Number.NaN),
      ),
    },
    generatedTokenCount: cold.output.tokenCount,
    finishReason: cold.output.finishReason,
    outputSha256: outputHash,
  };
}

const reference = await profileBundle(PUBLIC_BPE_BUNDLE_PINS.reference);
const quantized = await profileBundle(PUBLIC_BPE_BUNDLE_PINS.quantized);
console.log(
  JSON.stringify(
    {
      scope:
        "One host-side Node V8 run of the shared browser runtime; one cold generation then five warm generations per verified public bundle.",
      host: {
        node: process.version,
        platform: process.platform,
        architecture: process.arch,
      },
      promptCaseId: evaluation.comparison_cases[0].id,
      promptSha256,
      outputAgreement: reference.outputSha256 === quantized.outputSha256,
      models: { reference, quantized },
      limits: [
        "This is not a browser-engine, iPhone, energy, or peak-process-memory measurement.",
        "Bundle verification and load timings are separate from source-file read time.",
        "Tensor array byte totals count retained model arrays, not temporary peak allocations.",
        "The INT8-stored model is dequantized for floating-point inference, not native INT8 arithmetic.",
      ],
    },
    null,
    2,
  ),
);

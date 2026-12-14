import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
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
const manifestPath = `${modelDirectory}/archon-bpe-manifest.json`;
const reportPath = `${workspaceRoot}/docs/public-bpe-quantization-eval.json`;

function toArrayBuffer(data: Buffer): ArrayBuffer {
  return data.buffer.slice(
    data.byteOffset,
    data.byteOffset + data.byteLength,
  ) as ArrayBuffer;
}

describe("downloaded public BPE bundles in the browser runtime", () => {
  if (
    !existsSync(manifestPath) ||
    !existsSync(reportPath) ||
    !existsSync(`${modelDirectory}/${PUBLIC_BPE_BUNDLE_PINS.reference.file}`) ||
    !existsSync(`${modelDirectory}/${PUBLIC_BPE_BUNDLE_PINS.quantized.file}`)
  ) {
    it.skip("requires the manually exported public BPE files", () => {});
    return;
  }

  it("matches the host PyTorch reference and INT8 outputs for fixed G4LO prompts", async () => {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const report = JSON.parse(readFileSync(reportPath, "utf8"));
    const referenceRecord = manifest.files.reference;
    const quantizedRecord = manifest.files.quantized;
    const reference = await verifyAndLoadPublicBpeBundle(
      toArrayBuffer(
        readFileSync(`${modelDirectory}/${referenceRecord.file}`),
      ),
      referenceRecord,
    );
    const quantized = await verifyAndLoadPublicBpeBundle(
      toArrayBuffer(
        readFileSync(`${modelDirectory}/${quantizedRecord.file}`),
      ),
      quantizedRecord,
    );

    for (const caseIndex of [0, 19]) {
      const expected = report.comparison_cases[caseIndex];
      const floatResult = generateLocalOutput(reference, expected.prompt);
      const int8Result = generateLocalOutput(quantized, expected.prompt);
      assert.equal(floatResult.text, expected.float32_raw, expected.id);
      assert.equal(floatResult.finishReason, expected.float32_finish, expected.id);
      assert.equal(int8Result.text, expected.int8_raw, expected.id);
      assert.equal(int8Result.finishReason, expected.int8_finish, expected.id);
    }
  });

  it("reports opt-in stage profiles without changing either bundle's output", async () => {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const report = JSON.parse(readFileSync(reportPath, "utf8"));
    const prompt = report.comparison_cases[0].prompt as string;
    for (const record of [
      manifest.files.reference,
      manifest.files.quantized,
    ]) {
      const input = toArrayBuffer(
        readFileSync(`${modelDirectory}/${record.file}`),
      );
      let loadProfile: PublicBpeBundleLoadProfile | undefined;
      const model = await verifyAndLoadPublicBpeBundle(
        input,
        record,
        (profile) => {
          loadProfile = profile;
        },
      );
      const unprofiled = generateLocalOutput(model, prompt);
      let generationProfile: LocalGenerationProfile | undefined;
      const profiled = generateLocalOutput(model, prompt, {
        onProfile: (profile) => {
          generationProfile = profile;
        },
      });

      assert.deepEqual(profiled, unprofiled);
      assert.ok(loadProfile);
      assert.ok(generationProfile);
      for (const value of Object.values(loadProfile)) {
        assert.ok(typeof value === "number" && Number.isFinite(value) && value >= 0);
      }
      for (const value of Object.values(generationProfile)) {
        assert.ok(typeof value === "number" && Number.isFinite(value) && value >= 0);
      }
      assert.equal(loadProfile.inputBytes, record.bytes);
      assert.equal(
        generationProfile.generatedTokenCount,
        unprofiled.tokenCount,
      );
    }
  });

  it("rejects a modified copy of the exported download before inference", async () => {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const record = manifest.files.reference;
    const original = readFileSync(`${modelDirectory}/${record.file}`);
    const corrupted = Uint8Array.from(original);
    corrupted[corrupted.length - 1] ^= 1;
    await assert.rejects(
      verifyAndLoadPublicBpeBundle(corrupted.buffer, record),
      /SHA-256 does not match/,
    );
  });
});

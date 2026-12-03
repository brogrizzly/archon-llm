import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  generateLocalOutput,
  verifyAndLoadArchonBundle,
} from "../src/browser/index.js";

interface ReferenceCase {
  id: string;
  token_ids: number[];
  finish_reason: "eos" | "cap" | "invalid_output";
}

interface ReferenceReport {
  torch_version: string;
  seed: number;
  source_checkpoint_sha256: string;
  cases: ReferenceCase[];
}

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(testDirectory, "../../..");
const python = path.join(workspace, ".pythonlibs/bin/python");
const bundlePath = path.join(
  workspace,
  "archon/private-install/archon-seed11.safetensors",
);

function runReference(): ReferenceReport {
  const result = spawnSync(
    python,
    ["-m", "evals.evidence.offline_reference"],
    {
      cwd: workspace,
      encoding: "utf8",
      maxBuffer: 2 * 1024 * 1024,
    },
  );
  if (result.status !== 0) {
    throw new Error(
      result.stderr.trim() || "The PyTorch reference run did not complete.",
    );
  }
  return JSON.parse(result.stdout) as ReferenceReport;
}

const reference = runReference();
assert.equal(reference.seed, 11);
assert.equal(reference.cases.length, 20);
const promptCases = JSON.parse(
  await readFile(
    path.join(workspace, "evals/evidence/offline-parity-prompts.json"),
    "utf8",
  ),
) as Array<{ id: string; prompt: string }>;
assert.equal(promptCases.length, 20);
const bundle = await readFile(bundlePath);
const bytes = bundle.buffer.slice(
  bundle.byteOffset,
  bundle.byteOffset + bundle.byteLength,
);
const corrupted = bytes.slice(0);
new Uint8Array(corrupted)[corrupted.byteLength - 1] ^= 1;
await assert.rejects(
  verifyAndLoadArchonBundle(corrupted),
  /SHA-256 does not match/,
);
const model = await verifyAndLoadArchonBundle(bytes);
assert.equal(model.sourceCheckpointSha256, reference.source_checkpoint_sha256);

let tokenMatches = 0;
let finishMatches = 0;
const mismatches: Array<{
  id: string;
  expectedTokens: number[];
  actualTokens: readonly number[];
  expectedFinish: string;
  actualFinish: string;
}> = [];

for (let index = 0; index < reference.cases.length; index += 1) {
  const referenceCase = reference.cases[index];
  const promptCase = promptCases[index];
  assert.equal(promptCase.id, referenceCase.id);
  const actual = generateLocalOutput(model, promptCase.prompt);
  const tokenMatchesThisCase =
    JSON.stringify(actual.tokenIds) === JSON.stringify(referenceCase.token_ids);
  const finishMatchesThisCase =
    actual.finishReason === referenceCase.finish_reason;
  if (tokenMatchesThisCase) tokenMatches += 1;
  if (finishMatchesThisCase) finishMatches += 1;
  if (!tokenMatchesThisCase || !finishMatchesThisCase) {
    mismatches.push({
      id: referenceCase.id,
      expectedTokens: referenceCase.token_ids,
      actualTokens: actual.tokenIds,
      expectedFinish: referenceCase.finish_reason,
      actualFinish: actual.finishReason,
    });
  }
}

console.log(
  JSON.stringify(
    {
      torch_version: reference.torch_version,
      seed: reference.seed,
      source_checkpoint_sha256: reference.source_checkpoint_sha256,
      bundle_sha256: model.bundleSha256,
      cases: reference.cases.length,
      token_matches: tokenMatches,
      finish_reason_matches: finishMatches,
      mismatches,
    },
    null,
    2,
  ),
);
if (mismatches.length > 0) process.exitCode = 1;

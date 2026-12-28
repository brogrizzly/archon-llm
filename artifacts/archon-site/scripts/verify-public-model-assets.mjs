import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(siteRoot, "../..");
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const frozen = {
  manifest: "b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1",
  sourceCheckpoint: "34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593",
  tokenizer: "46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137",
  reference: {
    file: "archon-bpe-reference-f32.safetensors",
    bytes: 384120,
    sha256: "755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69",
  },
  quantized: {
    file: "archon-bpe-experimental-int8-rowwise.safetensors",
    bytes: 108472,
    sha256: "675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd",
  },
};

const manifestBytes = await readFile(path.join(siteRoot, "public/models/archon-bpe-manifest.json"));
const manifest = JSON.parse(manifestBytes.toString("utf8"));
assert.equal(sha256(manifestBytes), frozen.manifest, "Public model manifest must remain pinned.");
assert.equal(manifest.source_checkpoint_sha256, frozen.sourceCheckpoint);
assert.equal(manifest.tokenizer_sha256, frozen.tokenizer);

for (const [kind, expected] of [["reference", frozen.reference], ["quantized", frozen.quantized]]) {
  const record = manifest.files?.[kind];
  assert.equal(record?.file, expected.file, `${kind} model filename`);
  assert.equal(record?.bytes, expected.bytes, `${kind} manifest byte count`);
  assert.equal(record?.sha256, expected.sha256, `${kind} manifest digest`);
  const bytes = await readFile(path.join(siteRoot, "public/models", expected.file));
  assert.equal(bytes.byteLength, expected.bytes, `${kind} source file byte count`);
  assert.equal(sha256(bytes), expected.sha256, `${kind} source file SHA-256`);
}

const tokenizerPaths = [
  "archon/checkpoints/extended-cpu-pilot/tokenizer.json",
  "archon/checkpoints/pilot-smoke-test/tokenizer.json",
];
for (const tokenizerPath of tokenizerPaths) {
  const bytes = await readFile(path.join(workspaceRoot, tokenizerPath));
  assert.equal(sha256(bytes), frozen.tokenizer, `${tokenizerPath} SHA-256`);
}

console.log(JSON.stringify({
  result: "existing public model inputs verified without exporting or writing model files",
  manifestSha256: frozen.manifest,
  sourceCheckpointSha256: frozen.sourceCheckpoint,
  tokenizerSha256: frozen.tokenizer,
  reference: { bytes: frozen.reference.bytes, sha256: frozen.reference.sha256 },
  quantized: { bytes: frozen.quantized.bytes, sha256: frozen.quantized.sha256 },
}, null, 2));

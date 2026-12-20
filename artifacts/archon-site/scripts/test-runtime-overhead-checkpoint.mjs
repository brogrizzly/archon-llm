import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [
  app,
  component,
  evidence,
  overheadText,
  mathText,
  sourceManifestText,
  publicSourceManifestText,
  sourceOverheadText,
  sourceMathText,
] = await Promise.all([
  readFile(path.join(siteDir, "src/App.tsx"), "utf8"),
  readFile(path.join(siteDir, "src/components/runtime-overhead-checkpoint.tsx"), "utf8"),
  readFile(path.join(siteDir, "public/evidence/index.html"), "utf8"),
  readFile(path.join(siteDir, "public/evidence/data/2026-12-20-framework-overhead.json"), "utf8"),
  readFile(path.join(siteDir, "public/evidence/data/2026-12-20-synthetic-math-equivalence.json"), "utf8"),
  readFile(path.resolve(siteDir, "../../docs/research/artifacts/2026-12-20-amc-001/current-source-manifest.v1.json"), "utf8"),
  readFile(path.join(siteDir, "public/evidence/data/2026-12-20-amc-current-source-manifest.v1.json"), "utf8"),
  readFile(path.resolve(siteDir, "../../docs/research/artifacts/2026-12-20-runtime-overhead/framework-overhead.json"), "utf8"),
  readFile(path.resolve(siteDir, "../../docs/research/artifacts/2026-12-20-runtime-overhead/synthetic-math-equivalence.json"), "utf8"),
]);
const overhead = JSON.parse(overheadText);
const math = JSON.parse(mathText);
const sourceManifest = JSON.parse(sourceManifestText);
assert.equal(
  createHash("sha256").update(overheadText).digest("hex"),
  createHash("sha256").update(sourceOverheadText).digest("hex"),
  "Public overhead data must be byte-identical to the dated source artifact.",
);
assert.equal(
  createHash("sha256").update(mathText).digest("hex"),
  createHash("sha256").update(sourceMathText).digest("hex"),
  "Public arithmetic data must be byte-identical to the dated source artifact.",
);
assert.equal(
  createHash("sha256").update(publicSourceManifestText).digest("hex"),
  createHash("sha256").update(sourceManifestText).digest("hex"),
  "Public source provenance must match the versioned source manifest.",
);

assert.match(app, /<RuntimeOverheadCheckpoint \/>/);
assert.match(app, /href="#december-20-runtime-overhead"/);
assert.match(component, /id="december-20-runtime-overhead"/);
assert.match(evidence, /id="december-20-runtime-overhead"/);
assert.match(evidence, /20 December 2026 · synthetic runtime overhead/);
assert.match(evidence, /37\/37 synthetic checks/);
assert.match(component, /37\/37 synthetic tests/);
assert.match(evidence, /201 Python unit tests/);
assert.match(component, /201 Python unit tests/);
assert.match(evidence, /four generic fixture updates total/);
assert.match(evidence, /two inference paths capped at three generated tokens/);
assert.match(evidence, /not AMC-001/);
assert.match(component, /four calls\s+total/);
assert.match(evidence, /four calls total/);
assert.match(evidence, /candidate generation and scoring remained zero/);
assert.match(component, /supplied synthetic-reference report records 16\/16 local tests/);
assert.match(evidence, /supplied synthetic-reference report records 16\/16 local tests/);
assert.match(component, /separate result\s+from the environment-specific 9\/16 run/);
assert.match(evidence, /separate from the environment-specific 9\/16 run/);
assert.equal(sourceManifest.schema, "archon.amc-001.current-source-manifest.v1");
assert.equal(sourceManifest.source_revision, "dc03cfdd0361c6cddee38fa99e1168bf637fa4de");
assert.equal(sourceManifest.historical_source.sha256, "ba4bf5748271db162a1a3b849389455cd8cc73aac5ee4c928a469b22e905c51f");
assert.equal(sourceManifest.files[0].sha256, "efd056609fffc84609b94bb5cdd33792bfaa8962ed261ca0ef1f2cb98ee892e9");

assert.equal(overhead.schema, "archon.synthetic-framework-overhead.v1");
assert.equal(overhead.cpu_only, true);
assert.equal(overhead.samples_per_available_backend, 5);
assert.equal(overhead.percentile_convention, "nearest rank: sorted[ceil(p*n)-1]");
assert.match(overhead.timing_definitions.synthetic_matmul_ms, /tensor creation plus CPU matrix multiplication/);
assert.match(overhead.memory_definition, /per-process VmRSS\/VmHWM/);
assert.equal(overhead.numpy_installed, false);
assert.equal(overhead.backends.numpy.status, "unavailable");
assert.equal(overhead.backends.python.sample_count, 5);
assert.equal(overhead.backends.torch.sample_count, 5);
assert.equal(overhead.memory_enforcement_verified, false);
assert.equal(overhead.oom_inferred, false);
assert.equal(overhead.training_steps, 0);
assert.equal(overhead.model_inference_calls, 0);
assert.equal(overhead.physical_energy_joules, null);
assert.equal(overhead.physical_thermal_celsius, null);
assert.deepEqual(overhead.backends.python.sample_records[0].result, [[58, 64], [139, 154]]);
assert.deepEqual(overhead.backends.torch.sample_records[0].result, [[58, 64], [139, 154]]);
assert.equal(overhead.lightweight_supervisor_fixture.status, "completed");
assert.equal(overhead.lightweight_supervisor_fixture.memory_enforcement, "not_tested");
assert.equal(overhead.lightweight_supervisor_fixture.oom_inferred, false);
assert.equal(overhead.lightweight_supervisor_fixture.fixture.optimizer_steps, 0);
assert.equal(overhead.lightweight_supervisor_fixture.fixture.model_inference_calls, 0);

const python = overhead.backends.python;
const torch = overhead.backends.torch;
for (const [label, text] of [
  ["Python wall", `${python.process_wall_ms.median.toFixed(3)} / ${python.process_wall_ms.p95_nearest_rank.toFixed(3)}`],
  ["Python matrix", `${python.synthetic_matmul_ms.median.toFixed(3)} / ${python.synthetic_matmul_ms.p95_nearest_rank.toFixed(3)}`],
  ["Python RSS", Math.round(python.observed_peak_rss_bytes_samples.slice().sort((a, b) => a - b)[2]).toLocaleString("en-US")],
  ["PyTorch wall", `${torch.process_wall_ms.median.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} / ${torch.process_wall_ms.p95_nearest_rank.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}`],
  ["PyTorch import", `${torch.framework_import_ms.median.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} / ${torch.framework_import_ms.p95_nearest_rank.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}`],
]) {
  assert.ok(component.includes(text), `${label} measurement must match its source artifact`);
  assert.ok(sectionTextMatches(evidence, text), `${label} no-JavaScript table must match its source artifact`);
}

assert.equal(math.schema, "archon.synthetic-math-equivalence.v1");
assert.equal(math.result, "passed");
assert.deepEqual(math.linear.input_shape, [2, 3]);
assert.deepEqual(math.linear.output_shape, [2, 2]);
assert.equal(math.linear.max_absolute_error, 0);
assert.deepEqual(math.masked_cross_entropy.logits_shape, [2, 3, 4]);
assert.equal(math.masked_cross_entropy.supervised_positions, 4);
assert.equal(math.masked_cross_entropy.reference_loss, 1.1975118239308558);
assert.equal(math.optimizer_updates, 0);
assert.equal(math.model_training, false);
assert.equal(math.model_inference, false);
assert.match(component, /No model or optimizer was used/);

const section = evidence.match(/<section id="december-20-runtime-overhead"[\s\S]*?<\/section>/)?.[0];
assert.ok(section, "Static no-JavaScript Evidence must contain the new checkpoint.");
assert.match(section, /<caption>/);
assert.match(section, /<th scope="col">Backend<\/th>/);
assert.match(section, /<th scope="row">Python 3\.13\.11/);
assert.match(section, /NumPy/);
assert.match(section, /not evidence of OOM/);
assert.match(section, /current process cgroup is not a delegated writable 2 GiB aggregate limit/);
assert.match(section, /remains proposed and unapproved/);
assert.match(section, /zero candidate setup, optimizer steps, generation, scoring, and holdout access/);
assert.match(section, /href="\.\/data\/2026-12-20-framework-overhead\.json"/);
assert.match(section, /href="\.\/data\/2026-12-20-synthetic-math-equivalence\.json"/);
assert.match(section, /href="\.\/data\/2026-12-20-amc-current-source-manifest\.v1\.json"/);
assert.match(section, /href="\.\.\/build-info\.json"/);

const ids = [...evidence.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length, "Static Evidence IDs must remain unique.");
const allEvidenceLinks = [...evidence.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
for (const fragment of allEvidenceLinks) {
  assert.ok(ids.includes(fragment), `Static Evidence fragment #${fragment} must resolve.`);
}

console.log("Runtime overhead checkpoint passed: measured values match raw JSON, tables are accessible and present without JavaScript, and limits remain explicit.");

function sectionTextMatches(html, value) {
  const staticSection = html.match(/<section id="december-20-runtime-overhead"[\s\S]*?<\/section>/)?.[0] ?? "";
  return staticSection.includes(value);
}

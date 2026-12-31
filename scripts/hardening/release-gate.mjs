// Reproducible release gate. Runs serially from a clean commit and fails on any
// mandatory failure. It never trains, publishes, pushes or reads held-out data.
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const runId = new Date().toISOString().replace(/[:.]/g, "");
const out = path.join(root, "generated-artifacts/release-gate", runId);
mkdirSync(out, { recursive: true });
const artifacts = "docs/research/artifacts";
const modules = [
  "resource_accounting", "tokenizer_boundaries", "tokenizer_contract",
  "tokenizer_stream_protocol", "utf8_byte_codec", "micro_correctness",
  "micro_training_batch", "seed_gate", "workflow_gate", "hybrid_patch_reference",
  "governance_document", "ablation_engine", "ablation_canaries",
  "r3_seed55_trial", "hardening_december",
].map((name) => `archon.tests.test_${name}`);
const site = ["--filter", "@workspace/archon-site", "run"];

// Phase, name, command. Every gate here is mandatory.
const gates = [
  ["01-02,06", "portal build", "pnpm", [...site, "build:portal"], { PORT: "22435", BASE_PATH: "/" }],
  ["01-02,06", "website acceptance", "pnpm", [...site, "test:acceptance"]],
  ["03,05", "model-free Python tests", "python3", ["scripts/hardening/run_model_free.py", ...modules]],
  ["03", "v0.2 causal-mask predicates", "python3", [`${artifacts}/2026-12-30-amc-001-foundational-learning/validate_causal_mask.py`]],
  ["03,05", "v0.3 acceptance canaries", "python3", [`${artifacts}/2026-12-30-amc-001-pre-training-acceptance/test_acceptance_reference.py`]],
  ["03,05", "R2 synthetic schedule", "python3", [`${artifacts}/2026-12-30-amc-001-r2-readiness/test_synthetic_schedule.py`]],
  ["03,05", "anchor-core tests", "pnpm", ["--filter", "@workspace/anchor-core", "run", "test"]],
  ["03-05", "inference library tests", "pnpm", ["--filter", "@workspace/archon-inference", "run", "test"]],
  ["04", "mutation check", "python3", ["scripts/hardening/mutation_check.py", "--report", path.join(out, "mutation.json"), "--check-floor"]],
  ["05", "frozen pins and manifests", "python3", ["scripts/hardening/verify_pins.py"]],
];
const notVerified = [
  "Independently enforced 2 GiB aggregate memory cap: unavailable on this host.",
  "Physical iPhone, Safari, VoiceOver, battery, energy and thermal behaviour.",
  "Real WebGPU dispatch: headless browser reports no adapter.",
  "R2 readiness and other PyTorch-dependent tests: excluded to keep this gate model-free.",
  "AMCA harness tests: that code is on a separate research branch, not in this release.",
  "Model generalization and abstention: not tested; no held-out access.",
];

const git = (...args) => spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout.trim();
const start = { commit: git("rev-parse", "HEAD"), dirty: git("status", "--porcelain") };
const results = [];
if (start.dirty) {
  results.push({ name: "clean working tree", status: "FAIL", detail: start.dirty });
} else {
  for (const [phase, name, command, args, env = {}] of gates) {
    process.stdout.write(`${name} ... `);
    const began = Date.now();
    const run = spawnSync(command, args, {
      cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 45 * 60_000,
      env: { ...process.env, ...env, PYTHONPATH: root, PYTHONDONTWRITEBYTECODE: "1" },
    });
    const log = `${String(results.length + 1).padStart(2, "0")}.log`;
    writeFileSync(path.join(out, log), `${run.stdout ?? ""}${run.stderr ?? ""}`);
    const status = run.status === 0 ? "PASS" : "FAIL";
    results.push({ phase, name, status, exitCode: run.status, seconds: Math.round((Date.now() - began) / 1000), log });
    console.log(status);
  }
}
const end = { commit: git("rev-parse", "HEAD"), dirty: git("status", "--porcelain") };
const stable = end.commit === start.commit && !end.dirty;
const verdict = results.every((item) => item.status === "PASS") && stable ? "PASS" : "FAIL";
const report = { runId, verdict, start, end, stableTree: stable, gates: results, notVerified };
writeFileSync(path.join(out, "release-gate.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(`Release gate ${verdict} at ${start.commit.slice(0, 12)}; report: ${path.relative(root, out)}`);
process.exit(verdict === "PASS" ? 0 : 1);

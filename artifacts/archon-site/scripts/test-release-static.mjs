import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [landing, research, evidence, labs, math, server, worker, manifestWriter] =
  await Promise.all([
    readFile(path.join(siteDir, "scripts/landing-page-template.html"), "utf8"),
    readFile(path.join(siteDir, "public/research/index.html"), "utf8"),
    readFile(path.join(siteDir, "public/evidence/index.html"), "utf8"),
    readFile(path.join(siteDir, "public/labs/index.html"), "utf8"),
    readFile(path.join(siteDir, "public/math/index.html"), "utf8"),
    readFile(path.join(siteDir, "server.mjs"), "utf8"),
    readFile(path.join(siteDir, "public/service-worker.js"), "utf8"),
    readFile(path.join(siteDir, "scripts/write-offline-manifest.mjs"), "utf8"),
  ]);

assert.doesNotMatch(landing, /<script\b/i, "the static homepage reader must not need JavaScript");
assert.match(landing, /01 · Run Archon/);
assert.match(landing, /02 · Research &amp; testing/);
assert.match(landing, /04 · Device Lab/);
assert.match(landing, /Current evidence/);
assert.match(landing, /href="\/evidence\/"/);
assert.match(landing, /href="\/labs\/"/);
assert.match(landing, /Intelligence under constraint/);
assert.match(landing, /√\(3² \+ 4²\) = 5 m/);
assert.match(landing, /94,528-parameter text generator/);
assert.match(landing, /54,096-parameter count pilot/);
assert.match(landing, /19\/20\* host output agreement/);
assert.match(research, /id="round-01"/);
assert.match(research, /<div id="root">/);
assert.match(research, /rel="icon"[^>]+favicon\.svg/);
assert.match(research, /id="round-07"/);
assert.match(research, /direct-byte baselines, BLT dynamic byte patches/);
assert.match(research, /id="industry-applications"/);
assert.match(research, /Distributed AI networks/);
assert.doesNotMatch(evidence, /<script\b/i, "Static evidence must read without JavaScript.");
assert.match(evidence, /id="backpropagation-roadmap"/);
assert.match(evidence, /d<var>L<\/var>\/d<var>w<\/var> = 18<var>w<\/var> − 72/);
assert.match(evidence, /η = 1\/18 and η = 1\/9/);
assert.match(evidence, /±1e−7/);
assert.match(evidence, /±1e−10/);
for (const stage of [
  "01 · Scalar baseline",
  "02 · Small-network chain rule",
  "03 · G4LO-constrained updates",
  "04 · Independent weight deltas",
  "05 · ProofGate regressions and Ledger rollback",
  "06 · Quantized compatibility",
  "07 · Physical iPhone resources",
]) {
  assert.ok(evidence.includes(stage), `Static Evidence must include ${stage}.`);
}
assert.match(evidence, /Battery percentage is not direct energy/);
assert.match(evidence, /thermal delta requires instrumentation/);
assert.match(labs, /Offline model bench/);
assert.doesNotMatch(labs, /bench \/ beach/i);
assert.match(labs, /Dynamic Patching · experimental V0\.1/);
assert.match(labs, /proposal, rejection, approval, activation, rollback and interrupted-write recovery/i);
assert.match(labs, /This browser control is not an owner identity system, ProofGate, or Anchor’s state Ledger/);
assert.match(labs, /does not train the model, alter weights, execute code, bypass safety controls, or install patches automatically/);
assert.match(labs, /one shared file selector sits above the runners/);
assert.match(labs, /BPE files are reused by its comparison and benchmark controls/);
assert.match(labs, /id="benchmark-lab"/);
assert.match(labs, /F32 reference and experimental INT8 file/);
assert.match(labs, /Runtime: Dequantized F32 compute · Not native INT8/);
assert.match(labs, /54,096-parameter count pilot/);
assert.match(labs, /id="iphone-install-guide"/);
assert.doesNotMatch(labs, /<script\b/i, "Static Lab explanation must read without JavaScript.");
assert.match(labs, /id="backpropagation-lab"/);
assert.match(labs, /y<\/var> = 3<var>w<\/var>/);
assert.match(labs, /w<\/var><sub>new<\/sub> = <var>w<\/var> − η/);
assert.match(labs, /separate scalar candidate/);
assert.match(labs, /does not subtract a floating-point delta/);
assert.match(labs, /not native INT8 computation/);
assert.match(labs, /Safari may evict website storage/);
assert.match(labs, /href="\.\.\/manifest\.webmanifest"/);
assert.match(labs, /href="\.\.\/favicon\.svg"/);
assert.match(math, /Battery is Truth — Resource Budget/);
assert.match(math, /class="brand-square" aria-hidden="true">A/);
assert.match(math, /id="state-vector"/);
assert.match(server, /urlPathname === "\/math" \|\| urlPathname === "\/math\/"/);
assert.match(server, /urlPathname === "\/labs" \|\| urlPathname === "\/labs\/"/);
assert.match(server, /\["\.webmanifest", "application\/manifest\+json; charset=utf-8"\]/);
assert.match(server, /if \(acceptsHtml && !path\.extname\(requestUrl\.pathname\)\)/);
assert.match(worker, /directoryPage/);
assert.match(manifestWriter, /research\/index\.html/);
assert.match(manifestWriter, /evidence\/index\.html/);
assert.match(manifestWriter, /labs\/index\.html/);
assert.match(manifestWriter, /optional lab chunks cache only when fetched/);

console.log("Static release contract: no-JS homepage, four routes, roadmap, Device Lab, math guide, BLT correction, strategy hypotheses, MIME/routing rules, and offline reader shell passed.");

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
const stageProtocol = await readFile(
  path.resolve(siteDir, "../../docs/research/archon-backpropagation-stages-01-07-v0.1.md"),
  "utf8",
);
const traceability = await readFile(
  path.resolve(siteDir, "../../docs/research/december-7-master-traceability.md"),
  "utf8",
);
const readme = await readFile(path.resolve(siteDir, "../../README.md"), "utf8");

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
assert.match(evidence, /id="december-7-completeness"/);
assert.match(evidence, /Requested<\/th><th scope="col">Implemented<\/th><th scope="col">Tested<\/th><th scope="col">Deployed/);
assert.match(evidence, /d<var>L<\/var>\/d<var>w<\/var>=18<var>w<\/var>−72/);
assert.match(evidence, /exact boundaries 1\/18 and 1\/9/);
assert.match(evidence, /∇Lx=2r\(3,2\), ∇Ly=4q\(w1,w2\)/);
assert.match(evidence, /target-compatible w1=\[1\.6333,1\.7000\]/);
assert.match(evidence, /±1e−7/);
assert.match(evidence, /±1e−10/);
for (const stage of [
  "01 · Scalar calculus — implemented and tested",
  "02 · Coupled two-weight methods — implemented and executed",
  "03 · Six-coordinate update governance — proposed mapping, tested toy",
  "04 · Modular F32 patch artifacts — implemented analytical fixture",
  "05 · Proof, approval, activation and rollback — tested toy ledger",
  "06 · Quantization-aware patches — implemented two-weight toy",
  "07 · Resource-constrained learning — implemented finite comparison",
  "Physical iPhone acceptance — pending, not run",
]) {
  assert.ok(evidence.includes(stage), `Static Evidence must include ${stage}.`);
}
assert.match(evidence, /Battery percent is not energy/);
assert.match(evidence, /temperature delta is not heat energy/);
assert.match(evidence, /archon-backpropagation-stages-01-07-v0\.1\.md/);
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
assert.match(labs, /id="backpropagation-research-experiments"/);
assert.match(labs, /aria-label="Backpropagation experiment stages"/);
assert.match(evidence, /aria-label="Open each implemented Backpropagation experiment"/);
for (const stageId of [
  "backpropagation-lab",
  "backprop-stage-02-lab",
  "backprop-stage-03-lab",
  "backprop-stage-04-lab",
  "backprop-stage-05-lab",
  "backprop-stage-06-lab",
  "backprop-stage-07-lab",
]) {
  assert.ok(labs.includes(`id="${stageId}"`), `Static Device Lab must expose ${stageId}.`);
  if (stageId !== "backpropagation-lab") {
    assert.ok(evidence.includes(`/labs/#${stageId}`), `Static Evidence must link to ${stageId}.`);
  }
}
assert.match(labs, /3<var>w<\/var><sub>1<\/sub>\+2<var>w<\/var><sub>2<\/sub>−7/);
assert.match(labs, /132496\/28561/);
assert.match(labs, /w=6\.55, and loss 58\.5225/);
assert.match(labs, /maximum absolute difference \.015748071858263435/);
assert.match(labs, /Q6\.4 nine neighbors/);
assert.match(labs, /B=\(E,M,T,S,H\)/);
assert.match(labs, /Gain per second is emitted only for explicitly measured positive elapsed time/);
assert.match(evidence, /Stages 01–07 are implemented deterministic software experiments/);
assert.match(evidence, /Physical iPhone acceptance is a separate pending gate/);
assert.match(labs, /Safari may evict website storage/);
assert.match(labs, /href="\.\.\/manifest\.webmanifest"/);
assert.match(labs, /href="\.\.\/favicon\.svg"/);
assert.match(math, /Battery is Truth — Resource Budget/);
assert.match(math, /class="brand-square" aria-hidden="true">A/);
assert.match(math, /id="state-vector"/);
assert.match(math, /id="backprop-research"/);
assert.match(math, /q<sub>s<\/sub>=clip\(roundEven\(v\/s\),−127,127\)/);
assert.match(math, /december-7-master-traceability\.md/);
assert.match(readme, /docs\/research\/december-7-master-traceability\.md/);
assert.match(server, /urlPathname === "\/math" \|\| urlPathname === "\/math\/"/);
assert.match(server, /urlPathname === "\/labs" \|\| urlPathname === "\/labs\/"/);
assert.match(server, /\["\.webmanifest", "application\/manifest\+json; charset=utf-8"\]/);
assert.match(server, /if \(acceptsHtml && !path\.extname\(requestUrl\.pathname\)\)/);
assert.match(worker, /directoryPage/);
assert.match(manifestWriter, /research\/index\.html/);
assert.match(manifestWriter, /evidence\/index\.html/);
assert.match(manifestWriter, /labs\/index\.html/);
assert.match(manifestWriter, /optional lab chunks cache only when fetched/);
assert.match(stageProtocol, /Feasibility of a target line and anchor circle/);
assert.match(stageProtocol, /132496\/28561/);
assert.match(stageProtocol, /0\.015748071858263435/);
assert.match(stageProtocol, /Stage 07 — resource-constrained learning math/);
assert.match(stageProtocol, /Physical iPhone testing — pending/);
assert.match(traceability, /Exact remaining gaps/);
assert.match(traceability, /native INT8 matrix compute and quantized-patch activation\s+are not implemented/i);
assert.match(traceability, /Target gain \| Anchor regression \| Gradient\/training ops/);
assert.match(traceability, /0\.9918422535/);

console.log("Static release contract: no-JS reading now includes Backpropagation Stages 01–07 equations/results and a pending physical-phone gate.");

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(siteDir, "../..");
const builtMode = process.argv.includes("--built");
const imageRelativePath = "public/images/archon-2027-01-01-boundaries-governance.png";
const imagePath = path.join(siteDir, imageRelativePath);
const proposalPath = path.join(
  workspaceRoot,
  "docs/research/2027-01-01-amu-001-euclidean-selective-unlearning-v0.1.md",
);
const publicProposalPath = path.join(
  siteDir,
  "public/evidence/data/2027-01-01-amu-001-euclidean-selective-unlearning-v0.1.md",
);
const assimilationManifestPath = path.join(
  workspaceRoot,
  "docs/research/artifacts/2027-01-01-research-assimilation/sha256-manifest.json",
);
const imageBytes = await readFile(imagePath);
const imageHash = createHash("sha256").update(imageBytes).digest("hex");
const imageStats = await stat(imagePath);
assert.equal(imageHash, "fa99e4e678e2af682646aba684ce20b8b34c45ea5d551ee2568288fb845c3638");
assert.equal(imageStats.size, 2_889_023);
assert.equal(imageBytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
assert.equal(imageBytes.readUInt32BE(16), 1536);
assert.equal(imageBytes.readUInt32BE(20), 1024);

const proposalBytes = await readFile(proposalPath);
const publicProposalBytes = await readFile(publicProposalPath);
assert.equal(proposalBytes.length, 8356);
assert.equal(
  createHash("sha256").update(proposalBytes).digest("hex"),
  "deaefe9d3882409492beabab9d5e9cabe57f32f042f989e84632e7fe51718fea",
);
assert.deepEqual(publicProposalBytes, proposalBytes);

const proposalText = proposalBytes.toString("utf8");
const registrationMatch = proposalText.match(/```json\n([\s\S]*?)\n```/);
assert.ok(registrationMatch, "the committed AMU-001 proposal must retain its JSON block");
const committedRegistration = JSON.parse(registrationMatch[1]);
const siteRegistration = JSON.parse(
  await readFile(path.join(siteDir, "src/content/amu-001-registration.json"), "utf8"),
);
assert.deepEqual(siteRegistration, committedRegistration);
assert.equal(siteRegistration.executionAuthorized, false);
assert.equal(siteRegistration.decision, "BLOCKED_PENDING_RESEARCH");

const assimilationManifest = JSON.parse(
  await readFile(assimilationManifestPath, "utf8"),
);
assert.equal(assimilationManifest.base_commit, "e52b144f245ca53dc76a436f96b61ba662b395bd");
assert.equal(assimilationManifest.payload_files.length, 9);
for (const entry of assimilationManifest.payload_files) {
  const source = await readFile(path.join(workspaceRoot, entry.path));
  assert.equal(source.length, entry.bytes, `${entry.path} byte count`);
  assert.equal(
    createHash("sha256").update(source).digest("hex"),
    entry.sha256,
    `${entry.path} SHA-256`,
  );
}

const homeComponent = await readFile(
  path.join(siteDir, "src/components/january-01-governance.ts"),
  "utf8",
);
for (const required of [
  "width=\"1536\"",
  "height=\"1024\"",
  "loading=\"lazy\"",
  "decoding=\"async\"",
  "lang: \"en\"",
  "24/24 pinned artifacts verified",
  "95/95",
  "18/18 and is not part of 95/95",
  "Fresh Replit reproduction",
  "20270101T185039Z-3711",
  "64 MiB synthetic kernel cap enforced",
  "supervisor-controlled worker isolation",
  "0/32 actual model calls",
  "0/16 strict",
  "16/16 on the separator-inclusive diagnostic only",
  "R3 already used",
  "48 labels per batch",
  "32 labels under direct UTF-8",
  "existing public portal build is tracked separately",
  "Battery is truth.",
  "Assimilate before you accumulate.",
  "/research/#january-01-governance-record",
  "/evidence/#january-01-governance-record",
  "ef986ba93cf7e97b4e79ec3c160eca4613b414e6",
]) {
  assert.ok(homeComponent.includes(required), `Home component is missing ${required}`);
}

const app = await readFile(path.join(siteDir, "src/App.tsx"), "utf8");
const homeStart = app.indexOf('<nav className="portal-home-actions"');
const newHomeUpdate = app.indexOf("<January01Governance />", homeStart);
const december31Card = app.indexOf("<NewYearsValidation />", homeStart);
assert.ok(homeStart >= 0 && newHomeUpdate > homeStart && december31Card > newHomeUpdate);
assert.ok(app.includes("<January01GovernanceRecord />"));
assert.ok(app.includes("<January01AmuProposal />"));
assert.ok(app.includes("<January01MaskedSupervision />"));
const researchComponent = await readFile(
  path.join(siteDir, "src/components/january-01-research.ts"),
  "utf8",
);
for (const required of [
  "ignore_index=-100",
  "48 - 16 = 32",
  "derived prediction, not a measured batch or model result",
  "ef986ba93cf7e97b4e79ec3c160eca4613b414e6",
  "overflow-wrap:anywhere",
  '<code style="overflow-wrap:anywhere">s=[BOS,prompt,separator,answer,EOS,PAD…]</code>',
  "2027-01-01-amc-001-post-r4-masked-supervision-v0.1.md",
  "2027-01-01-amc-001-r3-supervision-verified-addendum.md",
]) {
  assert.ok(researchComponent.includes(required), `Research source is missing ${required}`);
}

const publicEvidence = JSON.parse(
  await readFile(
    path.join(siteDir, "public/evidence/data/2027-01-01-amca-r4-verification.json"),
    "utf8",
  ),
);
assert.equal(publicEvidence.modelFreeTotal.passed, 95);
assert.equal(publicEvidence.modelFreeTotal.total, 95);
assert.equal(publicEvidence.separateTransportReference.passed, 18);
assert.equal(publicEvidence.separateTransportReference.includedInModelFreeTotal, false);
assert.equal(publicEvidence.reproductionRun.runId, "20270101T185039Z-3711");
assert.equal(publicEvidence.reproductionRun.modelFreeTotal.passed, 95);
assert.equal(publicEvidence.reproductionRun.modelFreeTotal.total, 95);
assert.equal(publicEvidence.reproductionRun.separateTransportReference.passed, 18);
assert.equal(publicEvidence.reproductionRun.separateTransportReference.includedInModelFreeTotal, false);
assert.equal(publicEvidence.reproductionRun.modelImported, false);
assert.equal(publicEvidence.reproductionRun.actualModelCalls, 0);
assert.equal(publicEvidence.reproductionRun.canaryAssertions.freshExactMemoryPeakBytes, null);
assert.equal(publicEvidence.reproductionRun.normalGate.disposition, "BLOCKED");
assert.equal(publicEvidence.syntheticContainmentCanary.memoryPeakBytes, null);
assert.equal(publicEvidence.syntheticContainmentCanary.memoryPeakMeasurementSerialized, false);
assert.equal(publicEvidence.syntheticContainmentCanary.escapeResistantProductionBoundaryDemonstrated, false);
assert.equal(publicEvidence.websiteAcceptance.totalUniqueScriptFiles, 37);
assert.equal(publicEvidence.websiteAcceptance.passedUniqueScriptFiles, 34);
assert.equal(publicEvidence.websiteAcceptance.notRunCount, 3);
assert.equal(publicEvidence.websiteAcceptance.inventoryPlan.inventoryProblems, 0);
assert.equal(publicEvidence.websiteAcceptance.januaryBrowserCleanupRetry.exitCode, 0);
assert.equal(publicEvidence.amc001R4.actualModelCalls, 0);
assert.equal(publicEvidence.activity.inference, false);
assert.equal(publicEvidence.activity.scope, "January 1 model-research activity; these flags do not describe the current public portal deployment");
assert.equal(publicEvidence.researchAssimilation.sourceCommit, "ef986ba93cf7e97b4e79ec3c160eca4613b414e6");
assert.equal(publicEvidence.researchAssimilation.addedFiles, 11);
assert.equal(publicEvidence.researchAssimilation.manifestPayloadFiles, 9);
assert.equal(publicEvidence.researchAssimilation.manifestPayloadHashesAndSizesVerified, true);
assert.equal(publicEvidence.researchAssimilation.r3Supervision.supervisedLabelsPerBatch, 48);
assert.equal(publicEvidence.researchAssimilation.proposedBoundaryAlignedSupervision.expectedLabelsPerBatch, 32);
assert.equal(publicEvidence.researchAssimilation.proposedBoundaryAlignedSupervision.measured, false);
assert.equal(publicEvidence.researchAssimilation.proposedBoundaryAlignedSupervision.trainingAuthorized, false);

if (builtMode) {
  const distRoot = path.join(siteDir, "dist/public");
  const [homeHtml, researchHtml, evidenceHtml, mathHtml, precacheManifest] = await Promise.all([
    readFile(path.join(distRoot, "index.html"), "utf8"),
    readFile(path.join(distRoot, "research/index.html"), "utf8"),
    readFile(path.join(distRoot, "evidence/index.html"), "utf8"),
    readFile(path.join(distRoot, "math/index.html"), "utf8"),
    readFile(path.join(distRoot, "precache-manifest.json"), "utf8"),
  ]);
  for (const [file, html] of [
    ["Home", homeHtml],
    ["Research", researchHtml],
    ["Evidence", evidenceHtml],
    ["Math", mathHtml],
  ]) {
    assert.ok(
      html.includes("january-01") || html.includes("January 1"),
      `${file} static fallback is missing the January 1 content`,
    );
  }
  assert.ok(homeHtml.includes("id=\"january-01-governance\""));
  assert.ok(homeHtml.indexOf("id=\"january-01-governance\"") < homeHtml.indexOf("id=\"december-31-portal-validation\""));
  assert.ok(homeHtml.includes("Read the full text equivalent and research limits"));
  assert.ok(homeHtml.includes("20270101T185039Z-3711"));
  assert.ok(researchHtml.includes("id=\"amu-001-euclidean-unlearning\""));
  assert.ok(researchHtml.includes("id=\"january-01-masked-supervision\""));
  assert.ok(researchHtml.includes("ignore_index=-100"));
  assert.ok(researchHtml.includes("48 - 16 = 32"));
  assert.ok(researchHtml.includes("overflow-wrap:anywhere"));
  assert.ok(
    researchHtml.includes(
      '<code style="overflow-wrap:anywhere">s=[BOS,prompt,separator,answer,EOS,PAD…]</code>',
    ),
  );
  assert.ok(evidenceHtml.includes("id=\"january-01-governance-record\""));
  assert.ok(
    evidenceHtml.includes(
      "https://github.com/brogrizzly/archon-llm/blob/ef986ba93cf7e97b4e79ec3c160eca4613b414e6/docs/research/2027-01-01-boundaries-and-governance-index.md",
    ),
  );
  assert.ok(evidenceHtml.includes("existing public portal build is tracked separately"));
  assert.ok(evidenceHtml.includes("20270101T185039Z-3711"));
  assert.ok(evidenceHtml.includes("59/59"));
  assert.ok(mathHtml.includes("id=\"amu-001-euclidean-unlearning\""));
  assert.ok(mathHtml.includes("id=\"january-01-masked-supervision\""));
  assert.ok(mathHtml.includes("Cumulative displacement and uncertainty"));
  assert.ok(!precacheManifest.includes("archon-2027-01-01-boundaries-governance.png"));
}

console.log(
  `January 1 portal contract passed: exact infographic ${imageHash}, AMU-001 ${proposalBytes.length}-byte parity, 9 assimilation payloads verified, 95/95 plus separate 18/18, and closed-gate boundaries${builtMode ? " with generated static fallbacks and offline-shell exclusion" : ""}.`,
);

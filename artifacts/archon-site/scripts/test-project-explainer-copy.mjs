import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(
  path.join(packageRoot, "src/components/project-explainer-copy.ts"),
  "utf8",
);
const componentSource = await readFile(
  path.join(packageRoot, "src/components/learn-journey.tsx"),
  "utf8",
);
const journeyCopySource = await readFile(
  path.join(packageRoot, "src/content/learn-journey-copy.json"),
  "utf8",
);
const appSource = await readFile(path.join(packageRoot, "src/App.tsx"), "utf8");
const researchRoundsSource = await readFile(
  path.join(packageRoot, "src/components/research-rounds.tsx"),
  "utf8",
);
const industrySource = await readFile(
  path.join(packageRoot, "src/components/industry-applications.tsx"),
  "utf8",
);
const staticHomeSource = await readFile(
  path.join(packageRoot, "scripts/landing-page-template.html"),
  "utf8",
);
const staticRootHomeSource = await readFile(
  path.join(packageRoot, "index.html"),
  "utf8",
);
const staticLearnSource = await readFile(
  path.join(packageRoot, "public/learn/index.html"),
  "utf8",
);
const manifestWriterSource = await readFile(
  path.join(packageRoot, "scripts/write-offline-manifest.mjs"),
  "utf8",
);
const staticResearchSource = await readFile(
  path.join(packageRoot, "public/research/index.html"),
  "utf8",
);
const releaseServerSource = await readFile(path.join(packageRoot, "server.mjs"), "utf8");
const readmeSource = await readFile(path.resolve(packageRoot, "../../README.md"), "utf8");
const replitInstructions = await readFile(path.resolve(packageRoot, "../../replit.md"), "utf8");
const artifactConfig = await readFile(
  path.join(packageRoot, ".replit-artifact/artifact.toml"),
  "utf8",
);
const publicDemoSource = await readFile(
  path.join(packageRoot, "src/components/public-demo.tsx"),
  "utf8",
);
const offlinePanelSource = await readFile(
  path.join(packageRoot, "src/components/offline-pilot-panel.tsx"),
  "utf8",
);
const accessibilitySource = await readFile(
  path.join(packageRoot, "src/components/accessibility-settings.tsx"),
  "utf8",
);
const pwaSource = await readFile(
  path.join(packageRoot, "src/components/pwa-install-copy.ts"),
  "utf8",
);
const g4loSource = await readFile(
  path.join(packageRoot, "src/components/g4lo-copy.ts"),
  "utf8",
);
const equationSource = await readFile(
  path.join(packageRoot, "src/components/fixture-equation.tsx"),
  "utf8",
);
function loadCopy(sourceText) {
  const compiledSource = ts.transpile(sourceText, {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  });
  const loaded = { exports: {} };
  new Function("exports", "require", "module", compiledSource)(
    loaded.exports,
    () => {
      throw new Error("Translation copy must not load runtime dependencies.");
    },
    loaded,
  );
  return loaded.exports;
}

const copy = loadCopy(source).projectExplainerCopy;
const installCopy = loadCopy(pwaSource).pwaInstallCopy;
const g4loCopy = loadCopy(g4loSource).g4loCopy;
const locales = ["en-US", "en-GB", "es", "fr", "ja", "ko", "uk"];
const englishTerms = [
  "Model",
  "Training",
  "Prompt",
  "Inference",
  "Checkpoint",
  "Seed",
  "Held-out test pair",
  "Validation set",
  "Token",
  "UTF-8 byte",
  "EOS",
  "Archon",
  "Archon LLM",
  "Anchor",
  "MathCore",
  "ProofGate",
  "Ledger",
  "G4LO",
  "Morgan",
  "Independent quantized model",
  "BLT",
];

assert.deepEqual(Object.keys(copy).sort(), [...locales].sort());
for (const locale of locales) {
  const strings = copy[locale];
  assert.equal(strings.glossary.length, englishTerms.length, `${locale}: glossary size`);
  assert.equal(strings.steps.length, 3, `${locale}: walkthrough steps`);
  assert.ok(strings.title && strings.example.includes("3") && strings.example.includes("8"));
  assert.ok(strings.previewText && strings.goalText && strings.tryButton);
  assert.equal(installCopy[locale].steps.length, 5, `${locale}: iPhone setup steps`);
  assert.equal(Object.keys(installCopy[locale].appStates).length, 6);
  assert.ok(installCopy[locale].title && installCopy[locale].modelFilesNote);
  assert.ok(
    !/(?:\bvalues\b|\bvalores\b|\bvaleurs\b|個の値|개 값|значень)/i.test(
      `${strings.textModel} ${strings.countModel}`,
    ),
    `${locale}: parameter counts must not be called raw values`,
  );
  for (const key of [
    "intro",
    "coordinateHelp",
    "scalesDetails",
    "equationAria",
    "equationWords",
    "workedExample",
    "fixtureEvidence",
    "unresolved",
    "unresolvedSummary",
    "unresolvedDetailsTitle",
  ]) {
    assert.ok(g4loCopy[locale][key], `${locale}: missing G4LO explanation ${key}`);
  }

  for (const entry of strings.glossary) {
    assert.ok(entry.term && entry.definition, `${locale}: empty glossary entry`);
    const sentenceStops = entry.definition.match(/[.!?。！？]/g) ?? [];
    assert.equal(
      sentenceStops.length,
      1,
      `${locale}: ${entry.term} must have one plain-language sentence`,
    );
  }
}

assert.deepEqual(
  copy["en-US"].glossary.map((entry) => entry.term),
  englishTerms,
  "English glossary must retain all required AI terms",
);
assert.ok(
  installCopy["en-US"].steps.join(" ").includes("Compare model outputs"),
  "Offline instructions must retain the real compare button label",
);
assert.match(copy["en-US"].glossary[6].definition, /training and validation/);
assert.match(copy["en-US"].glossary[6].definition, /exactly match/);
assert.match(copy["en-US"].glossary[8].definition, /model-specific/);
assert.match(copy["en-US"].glossary[8].definition, /fixed number of characters/);
assert.match(copy["en-US"].glossary[11].definition, /local-first, human-governed agentic software/);
assert.match(copy["en-US"].glossary[12].definition, /probabilistic language and reasoning engine/);
assert.match(copy["en-US"].glossary[20].definition, /research candidate/);
assert.match(copy["en-US"].pairRule, /exactly matches/);
assert.match(copy["en-GB"].pairRule, /exactly matches/);
assert.match(copy["en-US"].runsSummary, /5 of its 10 held-out pairs/);
assert.match(copy["en-US"].columns[2], /Validation answer loss/);
assert.match(g4loCopy["en-US"].equationTitle, /Proposed normalized/);
assert.match(g4loCopy["en-US"].title, /3–4–5/);
assert.doesNotMatch(g4loCopy["en-US"].intro, /normalized|fixture|denominator/i);
assert.match(accessibilitySource, /mathDisplay: "words" as MathDisplay/);
assert.match(accessibilitySource, /saved\.mathDisplay === "equation" \? "equation" : "words"/);
assert.match(g4loCopy["en-US"].scalesDetails, /dimensionless/);
assert.match(g4loCopy["en-US"].workedExample, /3–4–5/);
assert.match(g4loCopy["en-US"].fixtureEvidence, /Five host tests/);
assert.match(g4loCopy["en-US"].unresolved, /not the full G4LO formula/);
assert.match(g4loCopy["en-US"].unresolved, /Π, the numerator/);
assert.doesNotMatch(g4loCopy["en-US"].unresolvedSummary, /Π|numerator|n →/);
assert.match(equationSource, /deltaCoordinate/);
assert.match(equationSource, /squareRatio\("t", "t"\)/);
assert.match(equationSource, /fontSize: "1\.25em"/);
for (const anchor of [
  'id="plain-language"',
  'data-testid="button-journey-glossary"',
  'data-testid="button-journey-next"',
  'data-testid="button-read-aloud"',
  'data-testid="button-journey-launch-demo"',
]) {
  assert.ok(componentSource.includes(anchor), `Learning journey control missing: ${anchor}`);
}
assert.ok(appSource.includes('data-testid="conversation-starter"'));
assert.ok(appSource.includes("A conversation starter · not a product pitch"));
assert.ok(
  appSource.includes(
    "I’m building Archon to make on-device AI inspectable. This small demo puts the model’s answer beside an expected result or a separate calculation. Would seeing where they agree—and where they don’t—help your team debug anything?",
  ),
  "The homepage must preserve the owner’s conversation-first invitation",
);
assert.match(appSource, /A language model you can inspect\./);
assert.match(appSource, /An open-source edge AI prototype exploring quantized local inference\./);
assert.match(appSource, /Small enough to run\. Open enough to verify\. Rigorous enough to test\./);
assert.match(appSource, /Research & testing/);
assert.match(appSource, /link-header-research-testing/);
assert.match(researchRoundsSource, /id="research-testing"/);
assert.match(researchRoundsSource, /Language representation and architecture/);
assert.match(researchRoundsSource, /Byte Latent Transformer \(BLT\) dynamic byte patches as a research candidate/);
assert.match(researchRoundsSource, /possible original G4LO-informed hybrid approaches/);
assert.match(researchRoundsSource, /Architecture is a hypothesis, not doctrine/);
assert.match(researchRoundsSource, /neither is implemented or proven/);
assert.match(artifactConfig, /\[services\.production\.run\]\s+args = \[ "node", "artifacts\/archon-site\/server\.mjs" \]/);
assert.match(releaseServerSource, /urlPathname === "\/math" \|\| urlPathname === "\/math\/"/);
const applicationDefinitions = industrySource
  .split("const applications = [")[1]
  ?.split("] as const;")[0] ?? "";
const staticApplications = staticResearchSource
  .split('id="industry-applications"')[1]
  ?.split("<ol>")[1]
  ?.split("</ol>")[0] ?? "";
assert.equal((applicationDefinitions.match(/title:/g) ?? []).length, 10);
assert.equal((staticApplications.match(/<li>/g) ?? []).length, 10);
assert.match(industrySource, /id="industry-applications"/);
assert.match(industrySource, /lang="en"/);
assert.match(industrySource, /not established capabilities, measured/);
assert.match(industrySource, /complement large cloud models rather than compete/);
assert.match(industrySource, /The goal isn’t to make money though, the goal is to do something/);
assert.match(industrySource, /curiosity-driven open-source research, not a/);
assert.match(industrySource, /Three optional future directions/);
assert.match(industrySource, /not a business case or promised benefits/);
assert.match(industrySource, /where, when, and under what constraints/);
assert.match(industrySource, /G4LO trust boundary/);
assert.match(industrySource, /Archon Research Lab/);
assert.match(industrySource, /Operating cost/);
assert.match(industrySource, /Auditability/);
assert.match(industrySource, /Watch would observe|Watch\\s+would observe/);
assert.match(industrySource, /Battery is Truth — Resource Budget/);
assert.match(industrySource, /B = \(E, M, T, S, H\)/);
assert.match(industrySource, /How much useful intelligence can we deliver within the computational/);
assert.match(industrySource, /not a proven environmental or privacy benefit/);
assert.match(industrySource, /math\/#resource-budget/);
assert.match(industrySource, /Morgan is a prospective bounded creativity demonstration/);
assert.match(industrySource, /G4LO is a prospective human-authorized workflow demonstration/);
assert.match(industrySource, /Morgan · future bounded creativity goal/);
assert.match(industrySource, /morgan-and-g4lo-future-demonstrations/);
assert.match(industrySource, /#g4lo-math/);
assert.match(industrySource, /id="future-demonstrations"/);
assert.match(staticResearchSource, /Claims are not truth; outputs are not proof; logs are not reality; state is not authority/);
assert.match(staticResearchSource, /Morgan is a future bounded-creativity demonstration/);
assert.match(staticResearchSource, /not to prove superiority/);
assert.match(staticResearchSource, /G4LO trust boundary/);
assert.match(industrySource, /iPhone is the first constrained hardware reference/);
assert.match(
  readmeSource,
  /archon-industry-applications-2026-12-06\.md/,
);
assert.match(
  readmeSource,
  /The project is curiosity-driven open-source research, not a commercial venture/,
);
assert.match(readmeSource, /not sales targets or product commitments/);
assert.match(
  replitInstructions,
  /archon-industry-applications-2026-12-06\.md/,
);
assert.match(replitInstructions, /Treat industry applications and proposed benefits as hypotheses/);
assert.match(replitInstructions, /curiosity-driven open-source research, not a commercial venture/);
assert.match(
  await readFile(
    path.resolve(packageRoot, "../../docs/archon-industry-applications-2026-12-06.md"),
    "utf8",
  ),
  /The goal isn’t to make money though, the goal is to do something cool/,
);
assert.match(staticResearchSource, /Archon is curiosity-driven open-source research, not a commercial venture/);
assert.match(staticResearchSource, /not to prove superiority/);
assert.match(staticResearchSource, /Archon LLM, Anchor, and Archon Research Lab are conceptual areas/);
assert.match(staticResearchSource, /How little intelligence is sufficient to accomplish a useful task reliably\?/);
assert.doesNotMatch(staticHomeSource, /<script\b/i, "the generated homepage reader must remain static-readable");
assert.match(appSource, /<IndustryApplications \/>/);
assert.match(appSource, /href=\{evidencePageUrl\}/);
assert.match(appSource, /href=\{labsPageUrl\}/);
assert.doesNotMatch(appSource, /Open Research &amp; testing[\s\S]{0,300}href=\{evidencePageUrl\}[\s\S]{0,300}Open evidence and labs/);
assert.match(staticResearchSource, /id="industry-applications"/);
assert.match(
  journeyCopySource,
  /Can a bunch of little AIs working together do the job of one big AI without burning as much electricity\?/,
);
assert.match(appSource, /learnContent\.copy\.researchQuestion/);
assert.match(appSource, /learnContent\.copy\.researchHypothesis/);
assert.match(staticLearnSource, /ARCHON_LEARN_JOURNEY_STATIC_START/);
assert.match(staticLearnSource, /ARCHON_LEARN_JOURNEY_STATIC_END/);
assert.match(staticRootHomeSource, /id="why-be-excited-about-archon"/);
assert.match(staticRootHomeSource, /Try the 3–4–5 example/);
assert.match(staticRootHomeSource, /id="two-tests-two-jobs"/);
assert.match(staticRootHomeSource, /id="use-archon"/);
assert.doesNotMatch(manifestWriterSource, /staticResearchCopy\.researchQuestion/);
assert.match(appSource, /agentic software|you can inspect\./i);
assert.match(appSource, /language model is one component/);
assert.match(journeyCopySource, /deterministic checks and human authority are separate design goals/);
assert.match(appSource, /archon-positioning-2026-12-05\.md/);
assert.match(appSource, /Battery is truth/);
assert.match(journeyCopySource, /"tagline": "A language model you can inspect\."/);
assert.match(appSource, /learnContent\.copy\.tagline/);
assert.match(appSource, /<LearnJourney/);
assert.match(appSource, /runway-msc-bigfoot-decal-144\.webp/);
assert.doesNotMatch(appSource, /images\/brand\/morgan-company-logo\.webp/);
assert.match(publicDemoSource, /id="public-demo"/);
assert.match(publicDemoSource, /Generate text with Archon/);
assert.match(publicDemoSource, /browser-local inference/);
assert.match(publicDemoSource, /generateLocalOutput|public-bpe-comparison-worker/);
assert.match(publicDemoSource, /dequantized for floating-point compute/);
assert.match(publicDemoSource, /512 UTF-8 bytes/);
assert.match(publicDemoSource, /15-second limit/);
assert.match(publicDemoSource, /saveVerifiedPublicBpeBundles/);
assert.match(publicDemoSource, /Generate text/);
assert.doesNotMatch(appSource, /Go to the count-reading demo|Try a model demo/);
assert.doesNotMatch(appSource, /link-try-demos/);
assert.match(appSource, /Technical deep dives/);
assert.doesNotMatch(appSource, /what the math actually proves/i);
assert.doesNotMatch(appSource, /id="status-title"/);
assert.match(
  offlinePanelSource,
  /It got 5 of 10 examples right in one small synthetic test/,
);
assert.match(offlinePanelSource, /data-testid="offline-pilot-evidence"/);
assert.match(offlinePanelSource, /Model and test details/);
assert.ok(
  appSource.indexOf('id="use-archon"') < appSource.indexOf('id="research"'),
  "Visitors should reach the demos before the developer documents.",
);

console.log(
  `Passed: ${locales.length} locales, ${locales.length * englishTerms.length} glossary entries, and guided learning journey integration.`,
);

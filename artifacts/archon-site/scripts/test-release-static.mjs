import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [landing, research, evidence, labs, math, support, learn, server, worker, manifestWriter] =
  await Promise.all([
    readFile(path.join(siteDir, "scripts/landing-page-template.html"), "utf8"),
    readFile(path.join(siteDir, "public/research/index.html"), "utf8"),
    readFile(path.join(siteDir, "public/evidence/index.html"), "utf8"),
    readFile(path.join(siteDir, "public/labs/index.html"), "utf8"),
    readFile(path.join(siteDir, "public/math/index.html"), "utf8"),
    readFile(path.join(siteDir, "public/support/index.html"), "utf8"),
    readFile(path.join(siteDir, "public/learn/index.html"), "utf8"),
    readFile(path.join(siteDir, "server.mjs"), "utf8"),
    readFile(path.join(siteDir, "public/service-worker.js"), "utf8"),
    readFile(path.join(siteDir, "scripts/write-offline-manifest.mjs"), "utf8"),
  ]);
const portalCss = await readFile(path.join(siteDir, "public/site-portal.css"), "utf8");
const seedValidationResults = JSON.parse(
  await readFile(
    path.join(siteDir, "public/evidence/data/2026-12-13-eleven-seed-validation-results.json"),
    "utf8",
  ),
);
const seed55Reproduction = JSON.parse(
  await readFile(
    path.join(siteDir, "public/evidence/data/2026-12-13-seed55-reproduction-comparison.json"),
    "utf8",
  ),
);
const stageProtocol = await readFile(
  path.resolve(siteDir, "../../docs/research/archon-backpropagation-stages-01-07-v0.1.md"),
  "utf8",
);
const traceability = await readFile(
  path.resolve(siteDir, "../../docs/research/december-7-master-traceability.md"),
  "utf8",
);
const portfolioAuditMarkdown = await readFile(
  path.resolve(siteDir, "../../docs/research/2026-12-17-portfolio-test-count-audit.md"),
  "utf8",
);
const portfolioAuditSourceJsonText = await readFile(
  path.resolve(siteDir, "../../docs/research/artifacts/2026-12-17-portfolio-test-count-audit.json"),
  "utf8",
);
const portfolioAuditSourceManifestText = await readFile(
  path.resolve(siteDir, "../../docs/research/artifacts/2026-12-17-portfolio-test-count-audit-manifest.json"),
  "utf8",
);
const portfolioAuditPublicJsonText = await readFile(
  path.join(siteDir, "public/evidence/data/2026-12-17-portfolio-test-audit-summary.json"),
  "utf8",
);
const portfolioAuditSource = JSON.parse(portfolioAuditSourceJsonText);
const portfolioAuditSourceManifest = JSON.parse(portfolioAuditSourceManifestText);
const portfolioAuditPublic = JSON.parse(portfolioAuditPublicJsonText);
const readme = await readFile(path.resolve(siteDir, "../../README.md"), "utf8");
const computeResearch = await readFile(
  path.resolve(siteDir, "../../docs/archon-webgpu-wasm-research-direction-2026-12-08.md"),
  "utf8",
);
const int4Research = await readFile(
  path.resolve(siteDir, "../../docs/research/archon-int4-research-directions-2026-12-08.md"),
  "utf8",
);
const normalizedInt4Research = int4Research.replace(/^>\s?/gm, "").replace(/\s+/g, " ");
const roadmap = await readFile(path.resolve(siteDir, "../../ROADMAP.md"), "utf8");
const int4Copy = JSON.parse(
  await readFile(path.join(siteDir, "src/content/int4-research-copy.json"), "utf8"),
);
const int4Component = await readFile(
  path.join(siteDir, "src/components/int4-research-explainer.tsx"),
  "utf8",
);
const utf8PilotPostmortem = await readFile(
  path.resolve(siteDir, "../../docs/research/direct-utf8-pilot-postmortem-2026-12-08.md"),
  "utf8",
);
const triangleSliceCheckpoint = await readFile(
  path.resolve(siteDir, "../../docs/research/archon-g4lo-offline-phone-slice-01-2026-12-08.md"),
  "utf8",
);
const triangleSliceCopy = JSON.parse(
  await readFile(path.join(siteDir, "src/content/offline-phone-slice-01-copy.json"), "utf8"),
);
const triangleSliceComponent = await readFile(
  path.join(siteDir, "src/components/offline-phone-slice-01.tsx"),
  "utf8",
);
const triangleModelWorker = await readFile(
  path.join(siteDir, "src/workers/public-bpe-comparison-worker.ts"),
  "utf8",
);
const normalizedUtf8PilotPostmortem = utf8PilotPostmortem.replace(/\s+/g, " ");
const routeCopy = JSON.parse(
  await readFile(path.join(siteDir, "src/content/release-route-copy.json"), "utf8"),
);
const homepageHtml = await readFile(path.join(siteDir, "index.html"), "utf8");
const homeResearchArt = await readFile(
  path.join(siteDir, "public/assets/archon-december-research-snapshot.webp"),
);
const holidayBigfootGif = await readFile(
  path.join(siteDir, "public/assets/christmas-bigfoot-holiday.gif"),
);
const holidayBigfootStill = await readFile(
  path.join(siteDir, "public/assets/christmas-bigfoot-holiday-still.webp"),
);
const infographicBytes = await readFile(
  path.join(siteDir, "public/assets/archon-llm-research-infographic.png"),
);
const hybridInfographicBytes = await readFile(
  path.join(siteDir, "public/assets/archon-hybrid-blt-g4lo-seed-research.png"),
);
assert.equal(
  createHash("sha256").update(infographicBytes).digest("hex"),
  "0894661f75d06ee302a9a915394fea1e813c1cef52d78e7df6222aee72a502d4",
  "the homepage must use the exact infographic supplied by the user",
);
assert.equal(
  infographicBytes.subarray(0, 8).toString("hex"),
  "89504e470d0a1a0a",
  "the supplied infographic must remain a valid PNG",
);
assert.equal(
  createHash("sha256").update(hybridInfographicBytes).digest("hex"),
  "d509ecd804b62927e9bfc28f6a0cda41171aa2ee97da8703110ba6caa1196fea",
  "the hybrid research page must use the exact infographic supplied by the user",
);
assert.equal(
  hybridInfographicBytes.subarray(0, 8).toString("hex"),
  "89504e470d0a1a0a",
  "the supplied hybrid infographic must remain a valid PNG",
);
assert.match(homepageHtml, /property="og:image" content="https:\/\/archon-llm\.replit\.app\/assets\/runway-msc-bigfoot-social\.webp"/);
assert.match(homepageHtml, /property="og:image:width" content="1200"/);
assert.match(homepageHtml, /property="og:image:height" content="680"/);
assert.match(homepageHtml, /name="twitter:image" content="https:\/\/archon-llm\.replit\.app\/assets\/runway-msc-bigfoot-social\.webp"/);
assert.match(homepageHtml, /<link rel="canonical" href="https:\/\/archon-llm\.replit\.app\/"/);
const routeCopyRenderer = await readFile(path.join(siteDir, "scripts/render-static-route-copy.mjs"), "utf8");
const appSource = await readFile(path.join(siteDir, "src/App.tsx"), "utf8");
const supportPageStart = appSource.indexOf("function SupportPage()");
const supportPageEnd = appSource.indexOf("\nfunction HomeG4loCalculatorGate()", supportPageStart);
const reactSupportPage = appSource.slice(supportPageStart, supportPageEnd);
const showWorkStandard = await readFile(
  path.resolve(siteDir, "../../docs/research/2026-12-16-show-your-work-standard.md"),
  "utf8",
);
const showWorkRecord = JSON.parse(
  await readFile(
    path.resolve(siteDir, "../../docs/research/artifacts/2026-12-16-show-your-work-record.json"),
    "utf8",
  ),
);
const deviceStudyRecorder = await readFile(
  path.join(siteDir, "src/components/device-study-recorder.tsx"),
  "utf8",
);
const consolidationCheckpoint = await readFile(
  path.resolve(siteDir, "../../docs/research/2026-12-15-consolidation-and-measurement-checkpoint.md"),
  "utf8",
);
const accessibilitySettings = await readFile(path.join(siteDir, "src/components/accessibility-settings.tsx"), "utf8");
const escapeHtml = (value) => value
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

assert.match(homepageHtml, /<h1 id="hero-title" class="hero-title">A language model you can inspect\.<\/h1>/);
assert.match(homepageHtml, /id="why-be-excited-about-archon"/);
assert.match(homepageHtml, /id="learn-journey"/);
assert.match(homepageHtml, /id="two-tests-two-jobs"/);
assert.match(homepageHtml, /id="use-archon"/);
assert.match(homepageHtml, /href="support\/#support-the-project"/);
assert.match(homepageHtml, /Learning without forgetting/);
assert.match(homepageHtml, /accepted fewer updates \(7\/12, not 12\/12\)/);
assert.match(homepageHtml, /14\/14 Pareto selector tests and 19\/19 rollback tests passed/);
assert.match(homepageHtml, /href="evidence\/#december-29-evidence"/);
assert.match(research, /id="december-29-research-status"/);
assert.match(research, /AMC-001-OF-001/);
assert.match(appSource, /<LatestResearchCheckpoint \/>/);
assert.match(math, /Joules per correct answer = \(total joules − baseline joules\) ÷ correctly solved tasks\./);
assert.match(math, /href="#efficiency-standard"/);
assert.doesNotMatch(homepageHtml, /home-research-art|December 19 research snapshot|archon-december-research-snapshot/);
assert.doesNotMatch(appSource, /home-research-art|December 19 research snapshot|archon-december-research-snapshot/);
assert.match(appSource, /ResearchReviewArchive/);
assert.match(evidence, /href="#december-19-research-and-testing"/);
assert.match(appSource, /#december-19-research-and-testing/);
assert.equal(
  createHash("sha256").update(homeResearchArt).digest("hex"),
  "fe8af7968e87ade85fe959e678efb96c7be6221e9ef070dd68ed2226e23b9b1a",
  "the archived December 19 research asset must remain byte-identical",
);
assert.equal(homeResearchArt.subarray(0, 4).toString("ascii"), "RIFF");
assert.equal(homeResearchArt.subarray(8, 12).toString("ascii"), "WEBP");
assert.match(homepageHtml, /id="home-holiday-stamp" class="home-holiday-stamp"/);
assert.match(homepageHtml, /assets\/christmas-bigfoot-holiday\.gif/);
assert.match(homepageHtml, /assets\/christmas-bigfoot-holiday-still\.webp/);
assert.match(appSource, /id="home-holiday-stamp" className="home-holiday-stamp"/);
assert.match(appSource, /assets\/christmas-bigfoot-holiday\.gif/);
assert.match(appSource, /assets\/christmas-bigfoot-holiday-still\.webp/);
assert.equal(
  createHash("sha256").update(holidayBigfootGif).digest("hex"),
  "d54dc68c19475c75be621fc36c167ebb96422bda663615ce6c481ac516468024",
  "the holiday Bigfoot stamp must preserve the exact supplied GIF",
);
assert.equal(holidayBigfootGif.subarray(0, 6).toString("ascii"), "GIF89a");
assert.equal(
  createHash("sha256").update(holidayBigfootStill).digest("hex"),
  "4ab032d06ffba6edebdce65b25ecb7f50b3b9e517134d552d0a1a8dfc1adda2b",
  "the holiday Bigfoot reduced-motion fallback must remain a pinned WebP still",
);
assert.equal(holidayBigfootStill.subarray(0, 4).toString("ascii"), "RIFF");
assert.equal(holidayBigfootStill.subarray(8, 12).toString("ascii"), "WEBP");
assert.match(homepageHtml, /<noscript>[\s\S]*local generator requires JavaScript/);
assert.match(appSource, /id="december-20-public-portal-consolidation-v0-2"/);
assert.match(appSource, /href="#december-20-public-portal-consolidation-v0-2"/);
assert.match(evidence, /id="december-20-public-portal-consolidation-v0-2"/);
assert.match(evidence, /2026-12-20-public-portal-consolidation-v0\.2\.sha256/);
for (const [label, html] of [
  ["static Evidence route", evidence],
  ["static Research route", research],
]) {
  assert.match(html, /id=["']consolidation-checkpoint-2026-12-15["']/);
  assert.match(html, /15 December consolidation/);
  assert.match(html, /The 55-checkpoint.{0,50}queue stays locked|55-checkpoint.{0,50}queue stays locked|55-checkpoint continuation queue remains locked/);
}
for (const [label, html] of [
  ["static Evidence route", evidence],
]) {
  const normalizedHtml = html.replace(/\s+/g, " ");
  assert.match(html, /src=["'](?:\.\.\/)?assets\/archon-llm-research-infographic\.png["']/i, `${label} must render the supplied infographic.`);
  assert.match(html, /width=(?:["']1536["']|\{1536\})[\s\S]{0,100}height=(?:["']1024["']|\{1024\})/i, `${label} must preserve the source aspect ratio.`);
  assert.match(html, /alt=["']Archon LLM research infographic showing research priorities/);
  assert.match(html, /Open the original-size image/);
  assert.match(html, /Accessible text equivalent/);
  assert.match(html, /Training methodology/);
  assert.match(html, /Direct UTF-8 versus a BPE control/);
  assert.match(html, /Research directions · proposed/);
  assert.match(html, /Core doctrine · principle, not a complete implementation/);
  assert.match(html, /395\/528 exact raw answers/);
  assert.match(html, /132\/264 complete pairs/);
  assert.match(html, /384,120 bytes/);
  assert.match(html, /108,472 bytes/);
  assert.match(html, /19\/20\s+raw\s+completions/);
  assert.match(html, /Historical status at the time of this infographic/);
  assert.match(html, /physical iPhone validation pending/i);
  assert.match(html, /future 2B target proposed and untrained/);
  assert.doesNotMatch(
    html,
    /Approved artwork placement · awaiting exact file|The approved infographic is not displayed yet|No substitute artwork was generated/i,
    `${label} must not leave the old missing-image placeholder in place.`,
  );
  assert.match(
    normalizedHtml,
    /src=["'](?:\.\.\/)?assets\/archon-hybrid-blt-g4lo-seed-research\.png["']/i,
    `${label} must render the supplied hybrid research infographic.`,
  );
  assert.match(normalizedHtml, /hybrid BLT and G4LO seed research infographic/i);
  assert.match(normalizedHtml, /Proposed hybrid experiment · results pending/);
  assert.match(normalizedHtml, /Seeds 77, 88, 99, 101, and 111 are proposed/);
  assert.match(normalizedHtml, /No hybrid training has run/);
  assert.match(normalizedHtml, /Shannon-entropy patching is not implemented/);
  assert.match(normalizedHtml, /neither a fresh held-out test nor a hybrid result/);
  assert.match(normalizedHtml, /No hybrid performance claims yet/);
  assert.match(normalizedHtml, /The 55-checkpoint continuation queue remains locked/);
}
for (const [label, html] of [
  ["static Evidence route", evidence],
  ["static Research route", research],
]) {
  assert.match(html, /15 December 2026 · historical research-plan snapshot/);
  assert.match(html, /does not call a ragged segment reducer/);
  assert.match(html, /Five warm runs on one host gave medians of 21\.18 ms \(F32\) and 20\.44 ms \(INT8-stored\)/);
  assert.match(html, /five repeats provide no uncertainty estimate/);
  assert.match(html, /not evidence of a meaningful speedup/);
}
assert.match(labs, /id="device-baseline-protocol"/);
assert.match(labs, /at least three cold relaunches and three warm runs per format/);
assert.match(labs, /raw output agreement separately from expected-answer accuracy/);
assert.match(deviceStudyRecorder, /name="trialPhase"/);
assert.match(deviceStudyRecorder, /name="outputAgreementMatches"/);
assert.match(deviceStudyRecorder, /name="offlineVerification"/);
assert.match(consolidationCheckpoint, /21\.18 ms.*20\.44 ms/s);
assert.match(consolidationCheckpoint, /2,013,399,040-parameter candidate.*untrained/s);
assert.match(consolidationCheckpoint, /No model training,[\s\S]*?was\s+performed/);
assert.match(evidence, /id="three-seed-gate"/);
assert.match(evidence, /id="ablation-engine-2026-12-14"/);
assert.match(research, /id="ablation-engine-2026-12-14"/);
assert.match(appSource, /id="ablation-engine-2026-12-14"/);
const checkpointIndex = evidence.match(/<nav aria-label="Dated checkpoints, newest first">([\s\S]*?)<\/nav>/)?.[1] ?? "";
assert.ok(checkpointIndex, "Evidence must expose the dated checkpoint index.");
const checkpointDays = [...checkpointIndex.matchAll(/>(\d{1,2}) December ·/g)].map((match) => Number(match[1]));
assert.ok(checkpointDays.length >= 10, "The checkpoint index must include the dated history.");
assert.deepEqual(checkpointDays, [...checkpointDays].sort((left, right) => right - left), "Dated checkpoint links must be newest-first.");
assert.match(landing, /href="\/evidence\/#ablation-engine-2026-12-14"/);
assert.match(homepageHtml, /href="evidence\/#december-29-evidence"/);
assert.match(evidence, /id="december-20-public-portal-consolidation"/, "The original December 20 checkpoint anchor must remain available.");
assert.match(evidence, /id="december-20-public-portal-consolidation-v0-2"/, "The newer mobile-first checkpoint must have a stable anchor.");
assert.match(landing, /H001–H005 remain untested/);
assert.doesNotMatch(homepageHtml, /H001–H005 remain untested/);
assert.ok(
  appSource.includes("evidencePageUrl}#ablation-engine-2026-12-14"),
  "Homepage must link to the dated ablation checkpoint.",
);
assert.match(appSource, /H001–H005 remain\s+untested/);
for (const [label, html] of [
  ["static Evidence route", evidence],
  ["static Research route", research],
  ["React research route", appSource],
]) {
  for (const required of [
    "Archon / G4LO Ablation Engine v0.1",
    "H001",
    "Decoupled Triangle",
    "H002",
    "Battery is Truth",
    "H003",
    "Rule of 11",
    "H004",
    "Intelligent Abstention",
    "H005",
    "Direct UTF-8",
    "ABL-0001",
    "unregistered",
    "unauthorized",
    "not run",
  ]) {
    assert.ok(html.includes(required), `${label}: missing current ablation checkpoint content ${required}`);
  }
}
for (const required of [
  "configuration hash",
  "STOP",
  "UNLOCK",
  "ITERATE",
  "eligible for human review",
  "Missing values remain null, never zero",
  "not tamper-proof",
  "55-checkpoint queue remains locked",
  "learned model abstention",
]) {
  assert.ok(evidence.includes(required), `static Evidence route: missing ablation governance boundary ${required}`);
}
assert.doesNotMatch(evidence, /<script\b/i, "The static ablation checkpoint must read without JavaScript.");
assert.match(research, /Read the full checkpoint, hypothesis details, decision gates, and evidence limits/);
for (const required of [
  "Proposed three-seed gate · not approved",
  "Seed 55 is fixed",
  "middle rank is Seed 44",
  "low rank is Seed 33",
  "selection bias and regression to the mean",
  "same-seed controls at the same training horizon",
  "do not open, score, or tune against held-out records",
  "fewer than 112/144 exact answers",
  "fewer than 42/72 complete pairs",
  "at least 122/144 exact answers",
  "at least 54/72 complete pairs",
  "does not unlock training",
  "rejection/abstention, and corrected outputs are distinct",
  "not a trained model’s ability to reject fake premises",
]) {
  assert.ok(evidence.includes(required), `static Evidence route: missing three-seed gate content ${required}`);
}
assert.match(research, /evidence\/#three-seed-gate/);
assert.match(appSource, /id="three-seed-gate"/);
assert.match(landing, /src="\/assets\/december-update-bigfoot\.webp"/);
assert.match(landing, /alt="Bigfoot carries the Morgan Company sign in a Santa hat, with holiday lights and a pink moth\."/);
assert.equal(
  [...landing.matchAll(/<h2 id="efficiency-title">Efficiency of Intelligence<\/h2>/g)].length,
  1,
  "The original Efficiency of Intelligence section should remain singular and intact.",
);
assert.ok(
  landing.indexOf('id="current-home-research"') < landing.indexOf('id="static-evidence"'),
  "The current research summary must precede the historical baseline on the no-JS homepage.",
);
assert.match(landing, /href="\/evidence\/"/);
assert.match(landing, /href="\/labs\/"/);
assert.match(landing, /A language model you can inspect\./);
assert.match(landing, /browser-local 94,528-parameter text pilot/);
assert.ok(
  landing.indexOf('id="why-be-excited-about-archon"') < landing.indexOf('id="current-home-research"'),
  "The research aims section must follow the introductory explanation and precede detailed research evidence.",
);
for (const [label, html] of [
  ["index static reader", homepageHtml],
  ["static landing template", landing],
]) {
  for (const copy of [
    "Why Be Excited About Archon?",
    "What if AI belonged to you, worked offline, respected your battery, and could explain why its decisions were accepted or refused?",
    "AI With a Flight Recorder",
    "Intelligence You Can Own",
    "Intelligence Without a Tokenizer Tax",
    "Small by Design. Ambitious by Purpose.",
    "Probability proposes. MathCore validates. Ledger remembers. Human authorizes. Battery is truth.",
    "These are research objectives under active investigation, not established production capabilities.",
    "Bit-exact replay across hardware is unproven.",
    "Local compute still consumes energy.",
    "UTF-8 byte lengths differ by script.",
    "Critical applications require independent validation.",
    "No claim is made that cloud systems structurally cannot implement similar features.",
  ]) {
    assert.ok(html.includes(copy), `${label}: missing research section copy: ${copy}`);
  }
  assert.match(html, /href="\/?evidence\/#(?:current-research-plan|december-20-runtime-overhead)"/);
  assert.match(html, /href="\/?labs\/#benchmark-lab"/);
  assert.match(html, /href="\/?math\/"/);
}
const normalizeSupportCopy = (value) => value
  .replace(/<\/?(?:strong|em|span)\b[^>]*>/g, "")
  .replace(/\s+/g, " ")
  .replaceAll("&apos;", "'")
  .replaceAll("&#39;", "'")
  .replaceAll("&amp;", "&");
const supportProjectCopy = [
  "Support the Project",
  "Complementing Intelligence, Not Competing With It",
  "Archon's thesis does not depend on outperforming established open-weight models like Qwen or Llama. Instead, it treats those models as interchangeable proposal layers—shifting the proposition from competing with foundation-model labs to building complementary infrastructure that makes their outputs usable and accountable.",
  "A quantized language model paired with a JSON schema validator can enforce syntax, but structural validity alone does not establish mathematical correctness, execution authority, resource efficiency, or reproducibility. Archon investigates the deterministic infrastructure around probabilistic models:",
  "Deterministic validation (MathCore): Mathematical verification of proposed outputs before execution.",
  "Explicit human authority (ProofGate): Clear boundaries separating model proposals from authorized actions.",
  "Replayable evidence (Ledger): Append-only, independently auditable execution records.",
  "Resource-aware execution: Bounded compute and energy budgets for consumer hardware.",
  "Modular skill cartridges: Specialized capabilities that swap in without retraining the base model.",
  "Offline-first deployment: Local inference without cloud dependence.",
  "Within this architecture, existing open-weight models are potential participants rather than competitors. Archon's experimental model provides a controlled testbed for studying these principles at the architecture and learning levels, while G4LO and Anchor explore their application at the runtime and governance levels.",
  "The opportunity is not necessarily owning the largest model—it is building the verification and execution infrastructure that makes intelligence from multiple providers more reliable, auditable, and deployable. We welcome research sponsorship and strategic partnerships to investigate, validate, and develop these possibilities.",
  "We also welcome technical partnerships for focused research and validation.",
  "Proposed Model-Agnostic Architecture",
  "Proposed research architecture, not a claim of completed third-party integrations.",
  "Probabilistic proposal generation",
  "Open-weight models (Qwen, Llama), Archon experimental models",
  "Validation, authority, and accounting",
  "G4LO, Anchor, MathCore, ProofGate, Ledger, resource budgets",
  "Local execution environments",
  "Edge apps, agentic systems, interactive simulations, offline workflows",
  "Schema validation checks structure; it does not establish that a claim is true.",
  "MathCore checks specified contracts, not arbitrary truth.",
  "Ledger audit and replay depend on the implemented storage and verification.",
  "Resource and energy budgets require defined hardware inputs and actual measurements.",
  "Cartridges and external integrations remain research targets unless verified.",
  "Where the Wedge Exists",
  "If external models can integrate cleanly into this governance layer, every improvement in upstream open-weight intelligence strengthens the ecosystem rather than obsoleting it.",
  "Any durable moat would come from validated mathematical contracts, reusable runtime integrations, accumulated experimental evidence, and developer adoption—not from owning a standalone schema validator or a single open-source model. Those advantages remain research hypotheses until benchmarked against existing agentic harnesses and validation frameworks.",
  "Don't compete with the intelligence layer. Build the infrastructure that makes intelligence accountable, deployable, and more valuable.",
  "Research sponsorship supports research and validation, not an equity solicitation. This is a technical-partnership invitation, not an investment opportunity. This site does not process or accept payments.",
];
for (const [label, html] of [
  ["React Support route", reactSupportPage],
  ["no-JavaScript Support route", support],
]) {
  const normalizedHtml = normalizeSupportCopy(html);
  const supportStart = html.indexOf('id="support-the-project"');
  assert.ok(supportStart >= 0, `${label}: missing Support the Project section`);
  for (const copy of supportProjectCopy) {
    assert.ok(normalizedHtml.includes(copy), `${label}: missing support copy: ${copy}`);
  }
  const section = html.slice(supportStart);
  assert.match(section, /<table class(?:Name)?=["']support-architecture-table["']|<table>/);
  assert.match(section, /<th scope=["']col["']>Layer<\/th>/);
  assert.match(section, /<th scope=["']col["']>Role<\/th>/);
  assert.match(section, /<th scope=["']col["']>Components \/ Targets<\/th>/);
  assert.match(section, /aria-label=["'][^"']*architecture table[^"']*["']/i);
  assert.match(normalizedHtml, /Scroll horizontally to view all three architecture columns\./);
  assert.match(section, /href=.*#portfolio-test-count-audit/);
  assert.match(section, /mathReferenceUrl|href=["'][^"']*math\//);
  assert.doesNotMatch(section, /href=["'][^"']*(?:mailto:|stripe|paypal|checkout)/i);
  assert.match(section, /id=["']support-portfolio-audit-card["']/);
  const supportCopyWithoutAuditCard = section.replace(
    /<(?:aside|section)\b[^>]*id=["']support-portfolio-audit-card["'][\s\S]*?<\/(?:aside|section)>/,
    "",
  );
  assert.doesNotMatch(supportCopyWithoutAuditCard, /1,923|1,929|portfolio test count/i);
}
assert.match(homepageHtml, /href="support\/#support-the-project"/);
assert.doesNotMatch(homepageHtml, /Archon's thesis does not depend on outperforming/);
const sha256Text = (text) => createHash("sha256").update(text).digest("hex");
for (const sourceArtifact of portfolioAuditSourceManifest.artifacts) {
  const sourceText = sourceArtifact.path.endsWith(".md")
    ? portfolioAuditMarkdown
    : portfolioAuditSourceJsonText;
  assert.equal(Buffer.byteLength(sourceText), sourceArtifact.bytes, `${sourceArtifact.path} byte count`);
  assert.equal(sha256Text(sourceText), sourceArtifact.sha256, `${sourceArtifact.path} SHA-256`);
}
assert.equal(portfolioAuditSourceManifest.manifest_self_hash, null);
assert.equal(portfolioAuditPublic.schema, "archon.portfolio-test-audit-public.v1");
assert.equal(portfolioAuditPublic.audit_date_utc, "2026-12-17");
assert.equal(portfolioAuditPublic.source_integrity.source_hashes_verified_against_manifest, true);
assert.equal(
  portfolioAuditPublic.source_integrity.saved_audit_markdown_sha256,
  sha256Text(portfolioAuditMarkdown),
);
assert.equal(
  portfolioAuditPublic.source_integrity.saved_audit_json_sha256,
  sha256Text(portfolioAuditSourceJsonText),
);
assert.equal(
  portfolioAuditPublic.source_integrity.saved_manifest_sha256,
  sha256Text(portfolioAuditSourceManifestText),
);
assert.equal(portfolioAuditPublic.audit_run_times_utc.g4lo, null);
assert.equal(portfolioAuditPublic.audit_run_times_utc.morgan_wizard_life, null);
assert.deepEqual(
  portfolioAuditPublic.audit_run_times_utc.archon,
  portfolioAuditSource.archon_isolated_run_utc,
);
assert.deepEqual(
  portfolioAuditPublic.portfolio,
  {
    status: "mixed_results",
    discovered: portfolioAuditSource.portfolio_total_selected_runs.discovered,
    executed: portfolioAuditSource.portfolio_total_selected_runs.executed,
    passed: portfolioAuditSource.portfolio_total_selected_runs.passed,
    failed: portfolioAuditSource.portfolio_total_selected_runs.failed,
    skipped: portfolioAuditSource.portfolio_total_selected_runs.skipped,
    todo: portfolioAuditSource.portfolio_total_selected_runs.todo,
    executed_pass_rate: {
      label: "Executed pass rate",
      numerator: 1923,
      denominator: 1925,
      percent: 99.9,
      formula: "1923 / 1925 * 100 = 99.8961...%, rounded to 99.90%.",
    },
  },
);
assert.equal((1923 / 1925 * 100).toFixed(2), "99.90");
assert.deepEqual(
  portfolioAuditPublic.selected_runs.map(({ project, counts }) => ({ project, counts })),
  portfolioAuditSource.repositories.map(({ name, portfolio_counts }) => ({
    project: name,
    counts: portfolio_counts,
  })),
);
assert.equal(portfolioAuditPublic.selected_runs[0].snapshot.commit, "5cea67734f940779f40ed17fc298962d3c7210b7");
assert.equal(portfolioAuditPublic.selected_runs[1].snapshot.commit, "6fc97e52e682e434fbab475da0b8b89156a38e2e");
assert.equal(portfolioAuditPublic.selected_runs[2].workspace_snapshot.commit, "e6a55ef1559cc11f154dec30aaa811f5046958d3");
assert.equal(
  portfolioAuditPublic.selected_runs[2].github_main_at_audit_time.commit,
  "32a6939f550fa3fd534b783ce7c9dc12a63f3601",
);
assert.equal(portfolioAuditPublic.selected_runs[2].github_main_at_audit_time.workspace_ahead_by_commits, 12);
assert.equal(portfolioAuditPublic.selected_runs[0].status, "passed_with_failures");
assert.equal(portfolioAuditPublic.selected_runs[1].status, "passed_with_todo");
assert.equal(portfolioAuditPublic.selected_runs[2].status, "passed_with_skips");
assert.doesNotMatch(
  portfolioAuditPublicJsonText,
  /https?:\/\/github\.com\/brogrizzly\/(?:4lo|morgan-wizard-life)\b|runner_files|tested_working_tree_files/i,
);
const publicAuditSection = evidence.match(
  /<section id="portfolio-test-count-audit"[\s\S]*?<\/section>/,
)?.[0] ?? "";
assert.ok(publicAuditSection, "The static Evidence route must show the portfolio audit.");
assert.ok(
  evidence.indexOf('id="portfolio-test-count-audit"') < evidence.indexOf('id="december-16-benchmark-canary"'),
  "17 December audit must precede the 16 December evidence.",
);
for (const text of [
  "17 December 2026 UTC",
  "1,929 discovered",
  "1,925 executed",
  "1,923 / 1,925 executed cases passed",
  "not an Archon-only count",
  "99.90%",
  "2 failed",
  "3 skipped",
  "1 todo",
  "G4LO",
  "Morgan Wizard Life",
  "Archon",
  "not unique coverage",
  "do not measure model accuracy",
  "or establish commercial readiness",
  "5cea67734f940779f40ed17fc298962d3c7210b7",
  "6fc97e52e682e434fbab475da0b8b89156a38e2e",
  "e6a55ef1559cc11f154dec30aaa811f5046958d3",
  "32a6939f550fa3fd534b783ce7c9dc12a63f3601",
  "npx vitest run -c vitest.web.config.ts --passWithNoTests",
  "pnpm run verify",
  "pnpm run test",
  "Private repository links and source files are omitted",
]) {
  assert.ok(publicAuditSection.includes(text), `Static Evidence audit missing ${text}`);
}
assert.match(publicAuditSection, /<details\b[^>]*id="portfolio-test-count-details"/);
assert.match(publicAuditSection, /href="\.\/data\/2026-12-17-portfolio-test-audit-summary\.json"/);
assert.doesNotMatch(
  publicAuditSection,
  /https?:\/\/github\.com\/brogrizzly\/(?:4lo|morgan-wizard-life)\b|runner_files|tested_working_tree_files/i,
);
const reactAuditStart = appSource.indexOf('id="portfolio-test-count-audit"');
const reactAuditEnd = appSource.indexOf('id="show-your-work-standard"', reactAuditStart);
const reactAuditSection = appSource.slice(reactAuditStart, reactAuditEnd);
assert.ok(reactAuditStart >= 0 && reactAuditEnd > reactAuditStart);
for (const text of ["1,923 / 1,925 executed cases passed", "Review the sanitized aggregate JSON", "portfolio-test-count-details"]) {
  assert.ok(reactAuditSection.includes(text), `React Evidence audit missing ${text}`);
}
assert.ok(
  appSource.indexOf('id="portfolio-test-count-audit"') < appSource.indexOf('id="show-your-work-standard"'),
  "React Evidence route must lead with the newest portfolio audit.",
);
assert.match(evidence, /id="december-16-benchmark-canary"/);
assert.match(evidence, /0\/100 for F32/);
assert.match(evidence, /0\/100 for INT8-stored/);
assert.match(evidence, /H001–H005 remain untested/);
assert.match(evidence, /2026-12-16-int8-drift-audit\.json/);
assert.match(evidence, /2026-12-16-abl-0001-canary\.json/);
assert.match(evidence, /2026-12-16-artifact-hashes\.json/);
for (const [label, html] of [
  ["React Evidence route", appSource],
  ["static Evidence route", evidence],
]) {
  for (const summary of [
    "Show your work",
    "77/100 raw agreement is not 0/100 answer accuracy",
    "Offline rollback: the test driver missed an inactive tab",
    "Synthetic gate canaries test decisions, not science",
    "WebGPU source exists; this browser did not dispatch",
    "How this Evidence section was implemented and checked",
    "Verify source and artifact hashes",
  ]) {
    assert.ok(html.includes(summary), `${label}: missing show-your-work content ${summary}`);
  }
}
assert.match(evidence, /href="\.\/data\/2026-12-16-ten-case-correctness-trace\.json"/);
assert.match(evidence, /href="\.\/data\/2026-12-16-abl-0001-canary\.json"/);
assert.match(evidence, /href="\.\/data\/2026-12-16-show-your-work-manifest\.json"/);
assert.match(evidence, /href="\.\.\/labs\/#webgpu-forward-lab"/);
assert.match(evidence, /76\.9 ms \(F32\) and 45\.6 ms \(INT8-stored\)/);
assert.match(appSource, /76\.9 ms \(F32\) and 45\.6 ms \(INT8-stored\)/);
const showWorkStaticSection = evidence.match(
  /<section id="show-your-work-standard"[\s\S]*?<\/section>/,
)?.[0] ?? "";
assert.ok(showWorkStaticSection, "Static Evidence must expose the show-your-work section.");
assert.equal((showWorkStaticSection.match(/<details\b/g) ?? []).length, 5);
const showWorkReactStart = appSource.indexOf('id="show-your-work-standard"');
const showWorkReactEnd = appSource.indexOf('id="december-16-correctness-audit"', showWorkReactStart);
const showWorkReactSection = appSource.slice(showWorkReactStart, showWorkReactEnd);
assert.ok(showWorkReactStart >= 0 && showWorkReactEnd > showWorkReactStart);
assert.equal((showWorkReactSection.match(/<details\b/g) ?? []).length, 5);
assert.match(showWorkStandard, /Requirement for every Archon change/);
assert.equal(showWorkRecord.schema, "archon.show-your-work-record.v1");
assert.equal(
  showWorkRecord.source_checkpoint.requested_checkpoint_commit,
  "ffedccf091ec92e7a18ca2a38eed36d740ee4201",
);
assert.equal(
  showWorkRecord.source_checkpoint.workspace_start_commit,
  "1f0a176a2656a52f7e325f358b316d22f93715f6",
);
assert.equal(showWorkRecord.heldout_test_used, false);
assert.equal(showWorkRecord.training_performed, false);
assert.equal(showWorkRecord.queue_status.checkpoints_55_through_2400_steps, "locked");
assert.deepEqual(
  showWorkRecord.records.map((record) => record.id),
  [
    "dec16-bpe-answer-correctness",
    "dec16-offline-rollback-driver",
    "dec16-ablation-gate-canaries",
    "dec16-webgpu-adapter-availability",
    "dec16-show-your-work-standard",
  ],
);
assert.equal(
  showWorkRecord.records.find((record) => record.id === "dec16-webgpu-adapter-availability")
    .expected_vs_measured.gpu_parity_result,
  null,
);
assert.match(landing, /HOST OUTPUT AGREEMENT · 19\/20\*/);
assert.match(landing, /PHYSICAL IPHONE/);
assert.ok(
  landing.includes(`data-route-copy="home.pilotEvidenceNote">${escapeHtml(routeCopy.home.pilotEvidenceNote)}</p>`),
  "Static and rendered homepage evidence must share the direct UTF-8 pilot result.",
);
assert.match(appSource, /routeCopy\.home\.pilotEvidenceNote/);
for (const required of [
    "Track A · Learning",
    "Track B · Computation",
    "395/528 exact answers",
    "132/264 complete pairs",
    "55 proposed checkpoints",
    "7/10 complete pairs",
    "a5d9871aac556ab37415780fcda6a6f027d6fc474b7aa06075a187fc517fa93a",
    "71b5e0fa9ec2033fec2bd4b0688b6ebeeac243c0d69767b0fbe592573b0d50c4",
    "256,296 bytes",
    "526,336 bytes",
    "no compiled ragged SIMD kernel",
    "trusted human must authorize",
    "no silent cloud fallback",
    "Read the proposed three-seed decision gate",
]) {
  assert.ok(evidence.includes(required), `Static Evidence route: missing moved research evidence ${required}`);
}
for (const required of [
    "Correct answers per measured joule",
    "missing or zero denominator is N/A",
    "Amdahl’s law explorer",
    "No Archon runtime fraction or kernel speedup has been measured",
    "not a measured Archon result",
    'href="#efficiency-standard"',
    'id="efficiency-standard"',
    "Archon Efficiency Standard v0.1 · Proposed test",
    "Energy gain (%) = 100 × (1 − Archon joules per correct answer ÷ reference joules per correct answer).",
    "Synthetic example—not a device measurement.",
    "Electricity cost per correct answer = wall joules per correct answer ÷ 3,600,000 × price per kWh.",
    "Illustrative synthetic example:",
    "US$0.15 per kWh",
    "This example is not a measured Archon cost.",
    "experimental INT8 file was 71.8% smaller by stored file size",
]) {
  assert.ok(math.includes(required), `Static Math route: missing moved calculator reference ${required}`);
}
assert.equal(
  [...math.matchAll(/\bid="efficiency-standard"/g)].length,
  1,
  "The proposed efficiency-standard anchor must be unique.",
);
for (const [label, html] of [
  ["static Evidence route", evidence],
]) {
  assert.match(html, /16 December 2026 · correctness and consolidation/);
  assert.match(html, /77\/100 raw completion agreement/);
  assert.match(html, /0\/100 exact fixture answers for both F32 and INT8-stored outputs/);
  assert.match(html, /395\/528 exact answers/);
  assert.match(html, /256,296 bytes versus 526,336 bytes/);
  assert.match(html, /no compiled ragged SIMD kernel or ragged WebGPU kernel was measured/);
}
assert.match(homepageHtml, /Learning without forgetting/);
assert.match(homepageHtml, /Try local demo/);
assert.match(homepageHtml, /Read the cited evidence/);
assert.match(homepageHtml, /Five-step learning journey/);
assert.doesNotMatch(homepageHtml, /395\/528|77\/100|heldout_test_used=false|55 proposed checkpoints/);
assert.equal(seedValidationResults.status, "completed");
assert.equal(seedValidationResults.split, "validation");
assert.equal(seedValidationResults.heldout_test_used, false);
assert.equal(Object.keys(seedValidationResults.per_seed).length, 11);
assert.equal(seedValidationResults.descriptive_validation_aggregate.exact_answers_correct, 395);
assert.equal(seedValidationResults.descriptive_validation_aggregate.complete_pairs_correct, 132);
assert.equal(seedValidationResults.descriptive_validation_aggregate.missing_value_numeric_errors, 2);
assert.equal(seed55Reproduction.status, "exact_model_artifact_match");
assert.ok(Object.values(seed55Reproduction.artifacts).every((artifact) => artifact.match));
assert.equal(seed55Reproduction.heldout_test_used, false);
const homeSummaryGrid = landing.match(/<div class="static-grid">([\s\S]*?)<\/div>/)?.[1] ?? "";
assert.doesNotMatch(homeSummaryGrid, /54,096/, "The detailed pilot belongs in the shared evidence note, not an extra homepage-only card.");
assert.match(landing, /54,096-parameter direct UTF-8 count pilot/);
assert.match(landing, /href="\/evidence\/#direct-utf8-postmortem"/);
assert.ok(
  landing.includes(`data-route-copy="home.pilotEvidenceLink">${escapeHtml(routeCopy.home.pilotEvidenceLink)}</a>`),
  "Static homepage must link its direct UTF-8 pilot result to the explainer.",
);
assert.ok(
  landing.indexOf("ARCHON_LEARN_JOURNEY_STATIC") < landing.indexOf('id="static-evidence"'),
  "No-JS homepage must keep the learning journey before the later historical evidence card.",
);
assert.match(landing, /static-skip-link/);
assert.match(landing, /static-mascot/);
assert.match(research, /id="round-01"/);
assert.match(research, /id="current-research-plan"/);
assert.match(research, /src="\.\.\/assets\/december-update-bigfoot\.webp"/);
assert.ok(
  research.indexOf('id="current-research-plan"') < research.indexOf('id="current-evidence"'),
  "The no-JS research route must lead with the current checkpoint.",
);
assert.match(research, /<div id="root">/);
assert.match(research, /rel="icon"[^>]+favicon\.svg/);
assert.match(research, /id="round-07"/);
assert.match(research, /id="compute-backends"/);
assert.match(evidence, /id="compute-backends"/);
assert.match(research, /id="direct-utf8-postmortem"/);
assert.match(evidence, /id="direct-utf8-postmortem"/);
assert.match(research, /Can a bunch of little AIs working together do the job of one big AI without burning as much electricity\?/);
assert.match(evidence, /Can a bunch of little AIs working together do the job of one big AI without burning as much electricity\?/);
assert.match(research, /direct-byte baselines, BLT dynamic byte patches/);
assert.match(research, /id="industry-applications"/);
assert.match(research, /Distributed AI networks/);
assert.match(research, /class="skip-link"/);
assert.match(research, /href="\.\.\/labs\/"/);
assert.match(research, /brand-mascot/);
assert.doesNotMatch(evidence, /<script\b/i, "Static evidence must read without JavaScript.");
assert.match(evidence, /id="current-research-plan"/);
assert.match(evidence, /src="\.\.\/assets\/december-update-bigfoot\.webp"/);
assert.ok(
  evidence.indexOf('id="current-research-plan"') < evidence.indexOf('id="current-evidence-summary"'),
  "The no-JS evidence route must lead with the current checkpoint.",
);
assert.match(evidence, /data\/2026-12-13-eleven-seed-validation-results\.json/);
assert.match(evidence, /data\/2026-12-13-seed55-reproduction-comparison\.json/);
assert.equal((evidence.match(/id="round-0[1-7]"/g) ?? []).length, 7, "Static Evidence must retain all seven research rounds.");
assert.match(evidence, /class="skip-link"/);
assert.match(evidence, /href="\.\.\/labs\/"/);
assert.match(evidence, /brand-mascot/);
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
assert.match(readme, /docs\/archon-webgpu-wasm-research-direction-2026-12-08\.md/);
assert.match(computeResearch, /WASM is not required for WebGPU/);
assert.match(computeResearch, /not native INT4 compute/);
assert.match(computeResearch, /Math\.fround/);
assert.match(normalizedInt4Research, /Can a bunch of little AIs working together do the job of one big AI without burning as much electricity\?/);
assert.match(normalizedInt4Research, /How little memory, computation and electricity does one Archon need to make a useful contribution\?/);
assert.match(normalizedInt4Research, /The cause is unknown/);
assert.match(normalizedInt4Research, /Q4_K_M/);
assert.match(normalizedInt4Research, /q4f16_1/);
assert.match(normalizedInt4Research, /NF4/);
assert.match(normalizedInt4Research, /W4A16/);
assert.match(normalizedInt4Research, /dequantized_value = \(q − zero_point\) × scale/);
assert.match(normalizedInt4Research, /large-model download/i);
assert.match(readme, /docs\/research\/archon-int4-research-directions-2026-12-08\.md/);
assert.match(roadmap, /INT4 research checkpoint — 8 December 2026/);
assert.match(roadmap, /No\s+INT4 Archon model weights, inference backend, large model/i);
assert.match(evidence, /id="int4-research-checkpoint"/);
assert.match(evidence, /id="int4-packing"/);
assert.match(evidence, /0xA5/);
assert.match(evidence, /10100101/);
assert.match(evidence, /1,000,000,000 B/);
assert.match(evidence, /47,264 B/);
assert.match(evidence, /Qwen2\.5-0\.5B-Instruct/);
assert.match(evidence, /Qwen2\.5-3B-Instruct/);
assert.match(evidence, /theoretical raw weight bytes/i);
assert.match(int4Component, /type="number"/);
assert.match(int4Component, /min="0"/);
assert.match(int4Component, /max="15"/);
assert.match(int4Component, /aria-live="polite"/);
assert.match(int4Component, /aria-label="Theoretical raw weight bytes by parameter count and format"/);
assert.match(int4Copy.centralQuestion, /^Can a bunch of little AIs working together do the job of one big AI without burning as much electricity\?$/);
assert.match(int4Copy.secondaryQuestion, /^How little memory, computation and electricity does one Archon need to make a useful contribution\?$/);
assert.equal((int4Copy.packingDefaultHigh << 4) | int4Copy.packingDefaultLow, 0xa5);
for (const row of int4Copy.storageCounts) {
  for (const format of int4Copy.storageFormats) {
    const bytes = Math.ceil((row.parameters * format.bits) / 8);
    assert.ok(
      evidence.includes(`${new Intl.NumberFormat("en-US").format(bytes)} B`),
      `Static INT4 table must include ${row.label} at ${format.label}.`,
    );
  }
}
assert.doesNotMatch(evidence, /<script\b/i, "Static INT4 research must remain readable without JavaScript.");
for (const backend of routeCopy.research.computeDirection.backends) {
  assert.ok(research.includes(backend.title), `Static research route must include ${backend.title}.`);
  assert.ok(evidence.includes(backend.title), `Static evidence route must include ${backend.title}.`);
}
assert.ok(routeCopy.research.computeDirection.backends[0].details.includes("Math.fround"));
assert.match(computeResearch, /total energy per\s+correctly completed task/i);
assert.match(utf8PilotPostmortem, /The cause of the missed target is unknown/);
assert.match(utf8PilotPostmortem, /15\/20 \| 5\/10 \| 9\/10/);
assert.match(utf8PilotPostmortem, /equal accuracy `p` and their errors were independent/);
assert.match(utf8PilotPostmortem, /Don't spend electricity predicting what you can calculate/);
for (const hypothesis of routeCopy.research.utf8Pilot.hypotheses) {
  assert.ok(research.includes(escapeHtml(hypothesis)), `Static research route must include hypothesis: ${hypothesis}`);
  assert.ok(evidence.includes(escapeHtml(hypothesis)), `Static evidence route must include hypothesis: ${hypothesis}`);
}
for (const ablation of routeCopy.research.utf8Pilot.ablations) {
  assert.ok(research.includes(escapeHtml(ablation)), `Static research route must include proposed ablation: ${ablation}`);
  assert.ok(evidence.includes(escapeHtml(ablation)), `Static evidence route must include proposed ablation: ${ablation}`);
}
for (const source of routeCopy.research.utf8Pilot.sources) {
  assert.ok(research.includes(`href="${source.href}"`), `Static research route must link ${source.label}.`);
  assert.ok(evidence.includes(`href="${source.href}"`), `Static evidence route must link ${source.label}.`);
  assert.ok(research.includes(escapeHtml(source.label)));
  assert.ok(evidence.includes(escapeHtml(source.label)));
}
for (const phrase of [
  "Byte segmentation",
  "residual-stream or attention-head capacity",
  "Producing an exact count",
  "Strict paired grading",
  "Length extrapolation",
  "Training data, optimization settings",
  "per-question exact correctness",
  "ASCII and multibyte UTF-8",
  "explicit record, item, and answer boundaries",
  "input and output length buckets",
  "more independent seeds",
  "compact BPE model",
  "deterministic count extraction through MathCore",
]) {
  assert.ok(normalizedUtf8PilotPostmortem.includes(phrase), `Checkpoint must retain ${phrase}.`);
}
assert.ok(routeCopy.research.utf8Pilot.ablations[6].includes("not an existing integration"));
assert.match(labs, /Offline model bench/);
assert.doesNotMatch(labs, /bench \/ beach/i);
assert.match(labs, /Dynamic Patching · experimental V0\.1/);
assert.match(labs, /proposal, rejection, approval, activation, rollback and interrupted-write recovery/i);
assert.match(labs, /This browser control is not an owner identity system, ProofGate, or Anchor’s state Ledger/);
assert.match(labs, /does not train the model, alter weights, execute code, bypass safety controls, or install patches automatically/);
assert.match(labs, /one shared file selector sits above the runners/);
assert.match(labs, /BPE files are reused by its comparison and benchmark controls/);
assert.match(labs, /id="benchmark-lab"/);
assert.match(labs, /id="device-study"/);
assert.match(labs, /id="training-history"/);
assert.match(labs, /id="webgpu-forward-lab"/);
assert.match(labs, /packed signed INT8 bytes and applies row scales on demand before FP32 accumulation/);
assert.match(labs, /CPU mirrors every projection for this correctness test, so mixed-run timings are not a speedup measure/);
assert.match(labs, /strict 128-byte application buffer cap to exercise output-row chunking/);
assert.match(labs, /No physical iPhone, battery, energy, thermal, or 2B-model result is claimed/);
assert.match(labs, /D001 iPhone evidence notebook/);
assert.match(labs, /USB input energy is not internal battery consumption/);
assert.match(labs, /[Ss]urface temperature is not processor temperature/);
assert.match(labs, /F32 reference and experimental INT8 file/);
assert.match(labs, /Runtime: Dequantized F32 compute · Not native INT8/);
assert.match(labs, /54,096-parameter count pilot/);
assert.match(labs, /id="iphone-install-guide"/);
assert.doesNotMatch(labs, /<script\b/i, "Static Lab explanation must read without JavaScript.");
assert.match(labs, /id="december-24-efficiency-lab-result"/);
assert.match(labs, /Actual output from one automated offline preview run/);
assert.match(labs, /0 \/ 15/);
assert.match(labs, /run build c93e9551090d/);
assert.match(labs, /17\.80 ms; 7\.00–23\.60 ms/);
assert.match(labs, /24\.30 ms; 9\.60–30\.50 ms/);
assert.match(labs, /0d34d1273152/);
assert.match(labs, /1dfd67e9363a/);
assert.match(labs, /Two earlier completed preview runs \(kept separate\)/);
assert.match(labs, /no inference network requests/);
const labsSectionNav = labs.match(/<nav class="portal-quick-jumps" aria-label="Device Lab sections">([\s\S]*?)<\/nav>/)?.[1] ?? "";
const labsSectionOrder = [...labsSectionNav.matchAll(/href="#([^"]+)"/g)].map(([, id]) => id);
assert.deepEqual(labsSectionOrder, [
  "device-study",
  "training-history",
  "offline-model-lab",
  "ragged-bench",
  "webgpu-forward-lab",
  "benchmark-lab",
  "dynamic-patching",
  "backpropagation-lab",
  "offline-phone-slice-01",
  "iphone-install-guide",
], "Static Lab navigation must match the requested section sequence.");
assert.equal(labsSectionOrder.length, 10, "Static Lab navigation must have exactly ten quick-jump chips.");
assert.ok(labsSectionNav.includes("WebGPU forward test"), "Static Lab quick-jumps must retain WebGPU.");
assert.match(labs, /Related records: <a href="#efficiency-lab-method">/);
assert.match(labs, /<a href="#count-pilot">54,096-parameter pilot<\/a>/);
for (const sectionId of labsSectionOrder) {
  assert.match(labs, new RegExp(`id="${sectionId}"`), `Static Device Lab link target #${sectionId} exists.`);
}
const labsDomOrder = [
  "efficiency-lab-method",
  "device-study",
  "training-history",
  "offline-model-lab",
  "ragged-bench",
  "webgpu-forward-lab",
  "benchmark-lab",
  "dynamic-patching",
  "backpropagation-lab",
  "offline-phone-slice-01",
  "iphone-install-guide",
  "count-pilot",
].map((id) => labs.indexOf(`id="${id}"`));
assert.ok(
  labsDomOrder.every((position, index) => position >= 0 && (index === 0 || position > labsDomOrder[index - 1])),
  "Static Lab sections must follow their navigation order.",
);
assert.ok(
  landing.indexOf('id="current-home-research"') < landing.indexOf('id="static-evidence"'),
  "The static landing template must lead with current research before December 4 history.",
);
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
     assert.ok(evidence.includes(`../labs/#${stageId}`), `Static Evidence must link to ${stageId}.`);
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
assert.match(labs, /data-route-copy="labs\.pageTitle"/);
assert.match(labs, /href="\.\/#archon-chat" aria-label="Open Archon chat using the local model"/);
assert.match(labs, /<section id="archon-chat"/);
assert.match(labs, /the chat does not run/);
assert.match(labs, /brand-mascot/);
assert.match(evidence, /href="\.\.\/labs\/#archon-chat" aria-label="Open Archon chat using the local model"/);
assert.match(research, /href="\.\.\/labs\/#archon-chat" aria-label="Open Archon chat using the local model"/);
assert.match(math, /Battery is Truth — Resource Budget/);
assert.match(math, /class="brand-square" aria-hidden="true">A/);
assert.match(math, /href="\.\.\/labs\/#archon-chat" aria-label="Open Archon chat using the local model"/);
assert.match(math, /rel="icon" type="image\/svg\+xml" href="\.\.\/favicon\.svg"/);
assert.match(math, /<details class="static-accessibility-settings">[\s\S]*?<summary class="access-link" aria-label="Aa Access/);
assert.match(math, /id="accessibility-controls"/, "The existing accessibility-controls deep link must remain available.");
const mathHeaderNavigation = math.match(/<nav class="site-nav portal-static-nav" aria-label="Main navigation">([\s\S]*?)<\/nav>/)?.[1] ?? "";
assert.equal([...mathHeaderNavigation.matchAll(/<a\b/g)].length, 7, "Math must keep all seven shared route links beside the brand.");
assert.match(mathHeaderNavigation, /<a href="\.\.\/legal\/">Legal<\/a>/, "Math must expose the shared Legal link.");
assert.match(math, /class="site-nav portal-static-nav"[\s\S]*?<a href="\.\/" aria-current="page">Math guide<\/a>/);
assert.match(math, /<summary class="access-link" aria-label="Aa Access[^"]*"[^>]*>Aa Access<\/summary>/);
assert.match(math, /<fieldset class="site-theme-toggle" data-static-theme-toggle hidden>/);
assert.match(math, /\.site-nav a\[aria-current="page"\]\s*\{[^}]*border-color:\s*var\(--lime\)/);
assert.match(math, /\.wrap \{ width: min\(calc\(100% - 2rem\), 74rem\);/);
assert.match(math, /main#main\.wrap \{ width: min\(calc\(100% - 2rem\), 74rem\); max-width: 74rem; padding-inline: 7\.4%; \}/);
assert.match(math, /main#main\.wrap \{ width: min\(calc\(100% - 1\.25rem\), 74rem\); \}/);
assert.match(math, /main#main\.wrap \{ padding-inline: 0\.625rem; \}/);
assert.match(math, /main#main\.wrap \{ padding-inline: calc\(7\.4% - 0\.4rem\); \}/);
assert.match(math, /main#main\.wrap \{ padding-inline: calc\(3rem - 0\.3rem\); \}/);
assert.match(math, /class="plain-note portal-callout"/);
assert.match(math, /class="contents portal-quick-jumps"/);
assert.match(math, /font-size: clamp\(2\.25rem, 5vw, 3\.8rem\); font-weight: 750; letter-spacing: -0\.035em; line-height: 1\.08;/);
assert.doesNotMatch(math, /min\(100% - 2rem/);
assert.doesNotMatch(math, /min\(100% - 1\.25rem/);
assert.match(portalCss, /\.home-research-graphic\s*\{\s*width: 100%;\s*max-width: 34rem;\s*margin: 0\.5rem auto;\s*\}/);
assert.match(math, /id="dynamic-ragged-tensors"/);
assert.match(math, /Dynamic-length ragged tensors \(proposed reference\)/);
assert.match(math, /packed bytes = total_rows \* d \* b \+ \(num_patches \+ 1\) \* offset_bytes/);
assert.match(math, /dense bytes = num_patches \* max_patch_len \* d \* b/);
assert.match(math, /\[3, 5, 2, 7\]/);
assert.match(math, /37<\/code>; dense bytes are <code>4×7×1×1 = 28/);
assert.match(math, /256,296 bytes/);
assert.match(math, /526,336 bytes/);
assert.match(math, /51\.3% reduction/);
assert.match(math, /Maximum absolute difference from the scalar oracle was <strong>0<\/strong>/);
assert.match(math, /15\/15 CPU-reference fixtures and 7\/7 hardening suites/);
assert.match(math, /Shannon-entropy idea remains proposed, not implemented or validated/);
assert.match(math, /href="\.\.\/labs\/#ragged-bench"/);
assert.match(math, /href="\.\.\/evidence\/#current-research-plan"/);
assert.match(math, /href="\.\.\/evidence\/"/);
assert.match(math, /href="\.\.\/labs\/"/);
assert.match(math, /src="\.\.\/assets\/runway-msc-bigfoot-decal-144\.webp"/);
assert.match(manifestWriter, /assets\/runway-msc-bigfoot-decal-144\.webp/);
assert.doesNotMatch(manifestWriter, /evidenceRouteHtml/, "The offline build must preserve separate static Research and Evidence pages.");
assert.doesNotMatch(manifestWriter, /researchSource/, "The offline build must not overwrite static Evidence with the Research route.");
assert.match(manifestWriter, /for \(const route of \["research", "evidence", "labs"\]\)/);
assert.match(routeCopyRenderer, /release-route-copy\.json/);
assert.match(appSource, /'\/evidence':\s*\{\s*title: 'Archon Research & testing'/);
assert.match(appSource, /'\/labs':\s*\{\s*title: 'Archon Device Lab'/);
assert.match(appSource, /'\/learn':\s*\{\s*title: 'Learn Archon'/);
assert.match(appSource, /'\/math':\s*\{\s*title: 'Archon math and evidence guide'/);
assert.match(appSource, /'\/support':\s*\{\s*title: 'Support Archon research'/);
assert.match(accessibilitySettings, /id="accessibility-settings"/);
assert.match(accessibilitySettings, /openFromHash/);
for (const [key, value] of [
  ["research.pageTitle", routeCopy.research.pageTitle],
  ["research.subtitle", routeCopy.research.subtitle],
  ["research.languageScope", routeCopy.research.languageScope],
  ["research.evidenceHeading", routeCopy.research.evidenceHeading],
  ["research.evidenceCards.0.body", routeCopy.research.evidenceCards[0].body],
  ["research.evidenceCards.1.body", routeCopy.research.evidenceCards[1].body],
  ["research.releaseChecklistHeading", routeCopy.research.releaseChecklistHeading],
  ["labs.pageTitle", routeCopy.labs.pageTitle],
  ["labs.lead", routeCopy.labs.lead],
  ["labs.runtimePublicBpe", routeCopy.labs.runtimePublicBpe],
]) {
  const expectedText = escapeHtml(value);
  const targets = key.startsWith("research.") ? [research, evidence] : [labs];
  assert.ok(targets.every((page) => page.includes(expectedText)), `Static route should render shared copy ${key}.`);
}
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
assert.match(evidence, /id="offline-phone-slice-evidence"/);
assert.match(evidence, /Archon × G4LO Offline Phone Slice 01 — One Triangle/);
assert.match(evidence, /HYPOTHESIZED/);
assert.match(evidence, /href="\.\.\/labs\/#offline-phone-slice-01"/);
assert.match(labs, /id="offline-phone-slice-01"/);
assert.match(labs, /id="ragged-bench"/);
assert.match(labs, /Ragged vs\. Dense CPU Reference Bench/);
assert.match(labs, /JS CPU reference only · not WASM SIMD, not WebGPU, not physical iPhone telemetry\./);
assert.match(labs, /256,296 packed vs 526,336 dense allocated representation bytes/);
assert.match(labs, /Original chat-supplied row values were not recovered/);
assert.match(labs, /href="\.\.\/math\/#dynamic-ragged-tensors"/);
assert.match(labs, /href="\.\.\/evidence\/#current-research-plan"/);
assert.match(labs, /data-testid="offline-phone-slice-static"/);
assert.match(labs, /archon\.triangle\.v1/);
assert.match(labs, /A=\(0,0\); B=\(4,0\); C=\(0,3\)/);
assert.match(labs, /area = \|det\(B − A, C − A\)\| \/ 2 = 6/);
assert.match(labs, /perimeter = AB \+ BC \+ CA = 12/);
assert.match(labs, /actual local BPE comparison/i);
assert.match(labs, /retrieves public model weights only after the visitor starts it/i);
assert.match(evidence, /A staged route from deterministic foundations to larger experiments/);
assert.match(evidence, /Independent 2B training/);
assert.match(labs, /Physical iPhone protocol remains pending/);
assert.match(labs, /SHA-256 checks integrity but does not encrypt/);
assert.match(readme, /docs\/research\/archon-g4lo-offline-phone-slice-01-2026-12-08\.md/);
assert.match(triangleSliceCheckpoint, /Eighteen acceptance tests/);
assert.match(triangleSliceCheckpoint, /Stage A — deterministic software/);
assert.match(triangleSliceCheckpoint, /Stage B — adversarial software mock/);
assert.match(triangleSliceCheckpoint, /Stage C — physical local inference/);
assert.match(triangleSliceCheckpoint, /Stage D — resource evidence/);
assert.equal(triangleSliceCopy.maturity, "HYPOTHESIZED");
assert.deepEqual(triangleSliceCopy.fixture.jsonExample, {
  schema: "archon.triangle.v1",
  operation: "triangle.measure",
  unit: "unitless",
  points: {
    A: { x: 0, y: 0 },
    B: { x: 4, y: 0 },
    C: { x: 0, y: 3 },
  },
});
assert.match(triangleSliceComponent, /Inspect the complete receipt, including nullable fields/);
assert.match(triangleSliceComponent, /Actual local BPE F32 \/ INT8-stored comparison/);
assert.match(triangleSliceComponent, /prepareTriangleModelRequest/);
assert.match(triangleSliceComponent, /evaluateTriangleModelCandidate/);
assert.match(triangleSliceComponent, /Export evidence JSON/);
assert.match(triangleSliceComponent, /navigator\.onLine is only a browser connectivity hint/);
assert.match(triangleSliceComponent, /cancel\(\)/);
assert.match(triangleSliceComponent, /independentThirdPartyReplication: "pending"/);
assert.match(triangleSliceComponent, /modelManifest: comparison\.modelManifest/);
assert.match(triangleSliceComponent, /cleanEnvironmentCommands/);
assert.match(triangleSliceComponent, /candidateOutputs/);
assert.match(triangleSliceComponent, /runtimeIdentity: runIdentity/);
assert.match(triangleSliceComponent, /TRIANGLE_MATH_TOLERANCE/);
assert.ok(triangleSliceCopy.reproductionSteps.length >= 4);
assert.match(triangleSliceCopy.reproductionAcceptance, /1e−12/);
assert.match(labs, /Independent reproduction is mandatory/);
assert.match(evidence, /Independent reproduction is mandatory/);
assert.match(triangleSliceComponent, /raw prompts and model text are not exported/i);
assert.match(appSource, /triangleModelRuntimeRef=\{triangleModelRuntimeRef\}/);
assert.match(appSource, /modelReady=\{sharedModelStatus\?\.startsWith/);
assert.match(triangleModelWorker, /type: "triangle-compare"/);
assert.match(triangleModelWorker, /runtimeBackend:/);
assert.match(appSource, /offline-phone-slice-01/);

console.log("Static release contract: no-JS reading now includes Backpropagation Stages 01–07 equations/results and a pending physical-phone gate.");

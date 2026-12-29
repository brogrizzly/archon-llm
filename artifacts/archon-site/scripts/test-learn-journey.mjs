import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { renderLearnJourneyStatic } from "./render-learn-journey-static.mjs";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.resolve(siteDir, "../..");
const [journeySource, explainerSource, learnPage, homePage, css] = await Promise.all([
  readFile(path.join(siteDir, "src/content/learn-journey-copy.json"), "utf8"),
  readFile(path.join(siteDir, "src/components/project-explainer-copy.ts"), "utf8"),
  readFile(path.join(siteDir, "public/learn/index.html"), "utf8"),
  readFile(path.join(siteDir, "index.html"), "utf8"),
  readFile(path.join(siteDir, "src/components/learn-journey.css"), "utf8"),
]);
const content = JSON.parse(journeySource);
const compiledExplainer = ts.transpile(explainerSource, {
  module: ts.ModuleKind.CommonJS,
  target: ts.ScriptTarget.ES2022,
});
const explainerModule = { exports: {} };
new Function("exports", "require", "module", compiledExplainer)(
  explainerModule.exports,
  () => {
    throw new Error("Glossary source must not load runtime dependencies.");
  },
  explainerModule,
);
const glossaryIds = [
  "model", "training", "prompt", "inference", "checkpoint", "seed",
  "held-out-test-pair", "validation-set", "token", "utf-8-byte", "eos",
  "archon", "archon-llm", "anchor", "mathcore", "proofgate", "ledger",
  "g4lo", "morgan", "independent-quantized-model", "blt",
];
const expectedStages = ["discover", "understand", "experiment", "inspect", "launch"];
const sharedResearchGlossaryIds = [
  "ewc",
  "deterministic-rollback",
  "stability-plasticity",
  "pareto-frontier",
  "uncertainty",
  "fail-closed",
  "abstention",
  "measured-joules",
];
const locales = ["en-US", "en-GB", "es", "fr", "ja", "ko", "uk"];

for (const locale of locales) {
  const data = content[locale];
  assert.ok(data, `Missing locale ${locale}.`);
  assert.deepEqual(data.stages.map((stage) => stage.id), expectedStages, `${locale} stage order`);
  assert.equal(data.lessons && Object.keys(data.lessons).length, expectedStages.length);

  const baseGlossary = explainerModule.exports.getProjectExplainerCopy(locale).glossary;
  assert.equal(baseGlossary.length, glossaryIds.length, `${locale} base glossary source changed`);
  const allGlossaryIds = new Set([...glossaryIds, ...data.extraGlossary.map((term) => term.id)]);
  assert.equal(data.extraGlossary.length, 15, `${locale} extra glossary count`);
  for (const id of sharedResearchGlossaryIds) {
    const entry = data.extraGlossary.find((term) => term.id === id);
    assert.ok(entry?.term.trim() && entry.definition.trim(), `${locale} glossary entry ${id}`);
  }
  for (const stage of data.stages) {
    const lesson = data.lessons[stage.id];
    assert.ok(lesson.heading.trim(), `${locale}/${stage.id} lesson heading`);
    for (const level of ["beginner", "intermediate", "technical"]) {
      assert.ok(lesson.explanations[level]?.trim(), `${locale}/${stage.id}/${level} explanation`);
    }
    for (const key of ["example", "exercise", "archonConnection", "takeaway"]) {
      assert.ok(lesson[key]?.trim(), `${locale}/${stage.id}/${key}`);
    }
    for (const glossaryId of lesson.glossaryTerms) {
      assert.ok(allGlossaryIds.has(glossaryId), `${locale}/${stage.id}: unknown glossary ${glossaryId}`);
    }
  }

  assert.deepEqual(data.nextWord.choices.map(({ probability }) => probability), [55, 25, 15, 5]);
  assert.equal(data.nextWord.choices.reduce((sum, choice) => sum + choice.probability, 0), 100);
  assert.deepEqual(data.weightCalculator.formats.map(({ id }) => id), ["FP32", "FP16", "INT8", "INT4"]);
  const rawGb = data.weightCalculator.formats.map(
    (format) => data.weightCalculator.parameterCount * format.bitsPerWeight / 8 / 1_000_000_000,
  );
  assert.deepEqual(rawGb, [8, 4, 2, 1]);
  assert.deepEqual(data.triangleDoctrine.roles.map((role) => role.id), [
    "probability", "mathcore", "ledger", "human",
  ]);
  assert.ok(data.copy.nextWordDisclaimer.trim());
  assert.ok(data.copy.weightOverheadNote.trim());
  assert.ok(data.copy.doctrineDisclaimer.trim());
  assert.ok(data.copy.launchDemoDescription.trim());
  assert.ok(data.copy.researchQuestion.trim(), `${locale} research question`);
  assert.ok(data.copy.researchHypothesisLabel.trim(), `${locale} research hypothesis label`);
  assert.ok(data.copy.researchHypothesis.trim(), `${locale} research hypothesis`);
  assert.ok(data.copy.readingLevels.beginner && data.copy.readingLevels.intermediate && data.copy.readingLevels.technical);
}

const english = content["en-US"];
assert.equal(english.copy.tagline, "A language model you can inspect.");
assert.equal(
  english.copy.researchQuestion,
  "Can a bunch of little AIs working together do the job of one big AI without burning as much electricity?",
);
assert.match(english.copy.researchHypothesis, /personal devices may share intelligence/);
assert.match(english.copy.researchHypothesis, /not proved/i);
assert.deepEqual(
  english.nextWord.choices.map(({ text, probability }) => [text, probability]),
  [["mat", 55], ["floor", 25], ["chair", 15], ["moon", 5]],
);
assert.equal(english.weightCalculator.parameterCount, 2_000_000_000);
assert.match(english.lessons.understand.explanations.beginner, /UTF-8.*different job/);
assert.match(english.lessons.understand.archonConnection, /BLT.*research candidates, not implementations/);
assert.match(english.lessons.experiment.explanations.technical, /[Aa]rea.*6.*[Pp]erimeter.*12/);
assert.match(english.lessons.experiment.archonConnection, /No language model runs here/);
assert.match(english.lessons.inspect.explanations.technical, /not a universal verifier/);
assert.match(english.lessons.launch.explanations.technical, /not trained/);
assert.match(english.lessons.launch.exercise, /until a real phone test is performed/);

const baseGlossary = explainerModule.exports.getProjectExplainerCopy("en-GB").glossary;
const staticGlossary = [
  ...baseGlossary.map((entry, index) => ({ id: glossaryIds[index], ...entry })),
  ...content["en-GB"].extraGlossary,
];
const rendered = renderLearnJourneyStatic(content["en-GB"], staticGlossary);
assert.doesNotMatch(rendered, /<script\b/i, "static learning journey must not require JavaScript");
assert.match(rendered, /<section[^>]+aria-labelledby="static-learn-title"/);
assert.match(rendered, /<nav[^>]+aria-label=/);
assert.match(rendered, /<h2 id="static-learn-title">Discover, Understand, One Triangle, Inspect, Experiment<\/h2>/);
assert.match(rendered, /Can a bunch of little AIs working together do the job of one big AI without burning as much electricity\?/);
assert.match(rendered, /Small models running on personal devices may share intelligence/);
assert.match(rendered, /id="learn-discover"/);
assert.match(rendered, /id="learn-understand"/);
assert.match(rendered, /id="learn-experiment"/);
assert.match(rendered, /id="learn-inspect"/);
assert.match(rendered, /id="learn-launch"/);
assert.match(rendered, /One fixed unitless triangle/);
assert.match(rendered, /A=\(0,0\); B=\(4,0\); C=\(0,3\)/);
assert.match(rendered, /area = \|det\(B−A,C−A\)\| \/ 2 = 6/);
assert.match(rendered, /perimeter = \|AB\| \+ \|BC\| \+ \|CA\| = 4 \+ 5 \+ 3 = 12/);
assert.match(rendered, /offline-phone-slice-01/);
assert.match(rendered, /id="g4lo-math"/);
assert.match(rendered, /√\(3² \+ 4²\) = 5 mm/);
assert.match(rendered, /55%/);
assert.match(rendered, /2,000,000,000 parameters: FP32 8 GB, FP16 4 GB, INT8 2 GB, INT4 1 GB/);
assert.match(rendered, /not a universal verifier/);
assert.match(rendered, /static-term-triangle-doctrine/);
for (const entry of content["en-GB"].extraGlossary.slice(-8)) {
  assert.ok(rendered.includes(entry.term), `Static learning journey renders glossary term ${entry.id}`);
  assert.ok(rendered.includes(entry.definition), `Static learning journey renders glossary definition ${entry.id}`);
}
assert.match(rendered, /<details class="static-level">/);
assert.match(learnPage, /id="learn-journey"/);
assert.match(learnPage, /id="journey-discover"/);
assert.match(learnPage, /id="journey-understand"/);
assert.match(learnPage, /id="journey-experiment"/);
assert.match(learnPage, /id="journey-inspect"/);
assert.match(learnPage, /id="journey-launch"/);
assert.match(learnPage, /Can a bunch of little AIs working together do the job of one big AI/);
assert.match(learnPage, /id="learn-glossary" class="static-panel">/);
assert.doesNotMatch(learnPage, /id="learn-glossary"[^>]*\sopen(?:\s|>)/);
assert.match(learnPage, /<summary id="static-glossary-title">Glossary<\/summary>/);
assert.match(learnPage, /href="\.\.\/math\/#g4lo-math"/);
assert.match(homePage, /Five-step learning journey/);
assert.match(homePage, /Try the 3–4–5 example/);
assert.match(homePage, /Two tests, two different jobs/);
assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
assert.match(css, /min-height: 48px/);

console.log(`Learn journey content and static rendering passed: ${locales.length} locales, ${expectedStages.length} stages each, 1 no-JavaScript rendering check.`);

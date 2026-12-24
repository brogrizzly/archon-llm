import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const compileModule = async (relativePath, injectedRequire = () => {
  throw new Error("Unexpected runtime dependency.");
}) => {
  const source = await readFile(path.join(packageRoot, relativePath), "utf8");
  const compiled = ts.transpile(source, {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  });
  const loaded = { exports: {} };
  new Function("exports", "require", "module", compiled)(
    loaded.exports,
    injectedRequire,
    loaded,
  );
  return loaded.exports;
};

const contract = await compileModule("src/lib/efficiency-lab-contract.ts");
const fixtureModule = await compileModule(
  "src/workers/efficiency-lab-fixture.ts",
  (specifier) => {
    assert.equal(specifier, "../lib/efficiency-lab-contract");
    return contract;
  },
);
const copyModule = await compileModule("src/components/efficiency-lab-copy.ts");
const {
  EFFICIENCY_LAB_CONFIG: config,
  createEfficiencySchedule,
  createUnrunEfficiencyObservation,
  scoreEfficiencyCompletion,
  scoreEfficiencyFailure,
  rawCompletionsMatch,
  summarizeEfficiencyPairs,
  createEfficiencyExport,
} = contract;
const cases = fixtureModule.EFFICIENCY_LAB_CASES;
const schedule = createEfficiencySchedule();
const languages = ["en-US", "en-GB", "es", "fr", "ja", "ko", "uk"];
assert.deepEqual(
  Object.keys(copyModule.efficiencyLabCopy).sort(),
  [...languages].sort(),
);
for (const language of languages) {
  const languageCopy = copyModule.getEfficiencyLabCopy(language);
  for (const [key, value] of Object.entries(languageCopy)) {
    if (typeof value === "string") assert.ok(value.trim(), `${language}.${key}`);
  }
}

assert.equal(cases.length, 5);
assert.equal(schedule.warmups.length, 2);
assert.equal(schedule.measuredPairs.length, 15);
assert.deepEqual(schedule.warmups.map((warmup) => warmup.order), [
  ["reference", "quantized"],
  ["quantized", "reference"],
]);
assert.equal(
  schedule.measuredPairs.filter((pair) => pair.order[0] === "reference").length,
  8,
);
assert.equal(
  schedule.measuredPairs.filter((pair) => pair.order[0] === "quantized").length,
  7,
);
assert.equal(new Set(schedule.measuredPairs.map((pair) => pair.pairIndex)).size, 15);

const frozenFixtureBytes = await readFile(
  path.join(packageRoot, "public", config.fixturePath),
);
assert.equal(
  createHash("sha256").update(frozenFixtureBytes).digest("hex"),
  config.fixtureSha256,
);
const frozenFixture = JSON.parse(frozenFixtureBytes.toString("utf8"));
for (const item of cases) {
  const sourceCase = frozenFixture.comparison_cases.find(
    (candidate) => candidate.id === item.id,
  );
  assert.ok(sourceCase, `The frozen diagnostic includes ${item.id}.`);
  assert.equal(item.prompt, sourceCase.prompt);
  assert.equal(item.expectedAnswer, sourceCase.independent_expected_answer);
}

const correct = scoreEfficiencyCompletion(
  "5",
  "eos",
  "5",
  1.25,
  "reference",
  "g4lo-01",
  1,
);
assert.equal(correct.correct, true);
assert.equal(correct.formatValid, true);
assert.equal(correct.terminated, true);
assert.equal(correct.attempted, true);
assert.equal(correct.status, "complete");

for (const [text, expected] of [
  ["5 ", "5"],
  [" 5", "5"],
  ["5\n", "5"],
  ["05", "5"],
  ["５", "5"],
  ["5 extra", "5"],
]) {
  const scored = scoreEfficiencyCompletion(
    text,
    "eos",
    expected,
    2,
    "reference",
    "g4lo-01",
    1,
  );
  assert.equal(scored.correct, false, `Raw equality rejects ${JSON.stringify(text)}.`);
  assert.equal(scored.formatValid, false);
}
assert.equal(
  scoreEfficiencyCompletion(
    "5",
    "cap",
    "5",
    2,
    "reference",
    "g4lo-01",
    1,
  ).correct,
  false,
  "Exact text without EOS is not a complete answer.",
);
assert.equal(
  scoreEfficiencyCompletion(
    "6",
    "eos",
    "5",
    2,
    "reference",
    "g4lo-01",
    1,
  ).formatValid,
  true,
  "A valid but wrong integer is distinguished from a format failure.",
);
assert.equal(
  scoreEfficiencyCompletion(
    "",
    "eos",
    "5",
    2,
    "reference",
    "g4lo-01",
    1,
  ).formatValid,
  false,
);
assert.equal(
  scoreEfficiencyCompletion(
    null,
    "invalid_output",
    "5",
    2,
    "reference",
    "g4lo-01",
    1,
  ).correct,
  false,
);
assert.equal(
  scoreEfficiencyFailure("quantized", "g4lo-01", 1, "error").attempted,
  true,
);
assert.equal(
  rawCompletionsMatch(
    { text: "5", finishReason: "eos" },
    { text: "5", finishReason: "eos" },
  ),
  true,
);
assert.equal(
  rawCompletionsMatch(
    { text: "5", finishReason: "eos" },
    { text: "5 ", finishReason: "eos" },
  ),
  false,
);
assert.equal(
  rawCompletionsMatch(
    { text: "5", finishReason: "eos" },
    { text: "5", finishReason: "cap" },
  ),
  true,
  "Raw text agreement is separate from EOS and completion-status counts.",
);
assert.equal(
  rawCompletionsMatch(
    { text: "5", finishReason: "eos" },
    { text: "6", finishReason: "eos" },
  ),
  false,
);

const emptyPairs = schedule.measuredPairs.map((plan) => ({
  ...plan,
  reference: createUnrunEfficiencyObservation(
    "reference",
    plan.caseId,
    "measured",
    plan.trial,
  ),
  quantized: createUnrunEfficiencyObservation(
    "quantized",
    plan.caseId,
    "measured",
    plan.trial,
  ),
  rawCompletionAgreement: null,
  pairElapsedMs: null,
}));
const emptyWarmups = schedule.warmups.map((warmup) => ({
  ...warmup,
  observations: warmup.order.map((model) =>
    createUnrunEfficiencyObservation(
      model,
      warmup.caseId,
      "warmup",
      null,
      "cancelled",
    ),
  ),
}));
const zeroScore = summarizeEfficiencyPairs(
  emptyPairs,
  "complete",
  100,
  emptyWarmups,
  [],
  [],
  [],
  [],
  null,
);
assert.equal(zeroScore.referenceSummary.exactCorrect, 0);
assert.equal(zeroScore.quantizedSummary.exactCorrect, 0);
assert.equal(zeroScore.referenceSummary.exactCorrectRate, 0);
assert.equal(zeroScore.referenceSummary.correctCompleteAnswersPerSecond, null);
assert.equal(zeroScore.agreement.matched, 0);
assert.equal(zeroScore.agreement.compared, 0);
assert.equal(zeroScore.agreement.rateAmongComparedPairs, null);
assert.equal(zeroScore.referenceSummary.notRun, 15);
assert.equal(zeroScore.quantizedSummary.notRun, 15);

const onePair = [...emptyPairs];
onePair[0] = {
  ...onePair[0],
  reference: correct,
  quantized: {
    ...correct,
    model: "quantized",
    correct: false,
    formatValid: true,
  },
  rawCompletionAgreement: false,
  pairElapsedMs: 8,
};
const partial = summarizeEfficiencyPairs(
  onePair,
  "cancelled",
  100,
  emptyWarmups,
  [],
  [],
  [1.25],
  [1.25],
  "user",
);
assert.equal(partial.referenceSummary.planned, 15);
assert.equal(partial.referenceSummary.exactCorrect, 1);
assert.equal(partial.referenceSummary.attempted, 1);
assert.equal(partial.referenceSummary.cancelled, 14);
assert.equal(partial.referenceSummary.notRun, 0);
assert.equal(partial.agreement.planned, 15);
assert.equal(partial.agreement.compared, 1);
assert.equal(partial.agreement.matched, 0);
assert.equal(partial.agreement.rateOfPlannedPairs, 0);

const inFlight = [...emptyPairs];
inFlight[0] = {
  ...inFlight[0],
  reference: {
    ...createUnrunEfficiencyObservation(
      "reference",
      inFlight[0].caseId,
      "measured",
      inFlight[0].trial,
    ),
    attempted: true,
  },
};
const interrupted = summarizeEfficiencyPairs(
  inFlight,
  "cancelled",
  10,
  emptyWarmups,
  [],
  [],
  [],
  [],
  "hidden",
);
assert.equal(interrupted.referenceSummary.attempted, 1);
assert.equal(interrupted.referenceSummary.cancelled, 15);
assert.equal(interrupted.referenceSummary.exactCorrect, 0);
assert.equal(interrupted.pairs[0].reference.attempted, true);

const failed = summarizeEfficiencyPairs(
  emptyPairs,
  "failed",
  0,
  emptyWarmups,
  [],
  [],
  [],
  [],
  null,
);
assert.equal(failed.status, "failed");
assert.equal(failed.referenceSummary.errors, 15);
assert.equal(failed.quantizedSummary.errors, 15);
assert.equal(failed.referenceSummary.notRun, 0);

const exportRecord = {
  schema: config.resultSchema,
  protocolId: config.id,
  runStatus: "complete",
  startedAt: "2026-12-23T00:00:00.000Z",
  completedAt: "2026-12-23T00:00:01.000Z",
  build: { version: "test", commit: "abc123", identity: "test" },
  fixture: {
    id: config.fixtureId,
    sha256: config.fixtureSha256,
    caseIds: [...config.caseIds],
  },
  model: {
    parameterCount: 94528,
    seed: 7331,
    sourceCheckpointSha256: "a".repeat(64),
    tokenizerSha256: "b".repeat(64),
    reference: { sha256: "c".repeat(64), storedBytes: 384120 },
    quantizedStored: {
      sha256: "d".repeat(64),
      storedBytes: 108472,
      computation: "dequantized-floating-point",
    },
  },
  settings: {
    outputTokenCap: config.maxGeneratedTokens,
    decoding: config.decoding,
    randomSeed: null,
    warmupPairs: config.warmupPairs,
    measuredPairs: config.measuredPairs,
    trialsPerCase: config.trialsPerCase,
    maxDurationMs: config.maxDurationMs,
    exactAnswerPolicy: config.exactAnswerPolicy,
    completionAgreementPolicy: config.completionAgreementPolicy,
    warmupOrder: schedule.warmups,
    trialOrder: schedule.measuredPairs,
    privatePrompt: "SENSITIVE PROMPT SENTINEL",
  },
  runtime: {
    browserFamily: "Chromium",
    browserMajorVersion: 159,
    backend: "shared-public-bpe-module-worker",
    inferenceNetworkFallback: false,
    rawOutput: "SENSITIVE RUNTIME SENTINEL",
  },
  offline: {
    navigatorOnlineHint: false,
    serviceWorkerControllerPresent: true,
    relaunchInferenceTestedByThisRun: false,
    note: "This run's connectivity hint is not offline validation.",
    expectedAnswer: "SENSITIVE OFFLINE SENTINEL",
  },
  timings: {
    modelLoadVerificationMs: { reference: 1, quantized: 1 },
    workerInitializationMs: 1,
    inferenceRoundTripMs: 2,
    referenceGeneration: zeroScore.referenceSummary.generationMs,
    quantizedGeneration: zeroScore.quantizedSummary.generationMs,
  },
  results: {
    ...zeroScore,
    pairs: [
      {
        ...zeroScore.pairs[0],
        prompt: "SENSITIVE PAIR SENTINEL",
        reference: {
          ...zeroScore.pairs[0].reference,
          rawOutput: "SENSITIVE MODEL OUTPUT SENTINEL",
          expectedAnswer: "SENSITIVE ANSWER SENTINEL",
        },
      },
      ...zeroScore.pairs.slice(1),
    ],
    warmups: zeroScore.warmups.map((warmup) => ({
      ...warmup,
      privateField: "SENSITIVE WARMUP SENTINEL",
      observations: warmup.observations.map((observation) => ({
        ...observation,
        rawOutput: "SENSITIVE WARMUP OUTPUT SENTINEL",
      })),
    })),
  },
  energyJoules: 999,
  correctnessPerJoule: 999,
  privacy: {
    promptsIncluded: true,
    expectedAnswersIncluded: true,
    rawOutputsIncluded: true,
    persistence: "durable",
    export: "automatic",
  },
};
const exportedText = createEfficiencyExport(exportRecord);
const exported = JSON.parse(exportedText);
for (const sentinel of [
  "SENSITIVE PROMPT SENTINEL",
  "SENSITIVE RUNTIME SENTINEL",
  "SENSITIVE OFFLINE SENTINEL",
  "SENSITIVE PAIR SENTINEL",
  "SENSITIVE MODEL OUTPUT SENTINEL",
  "SENSITIVE ANSWER SENTINEL",
  "SENSITIVE WARMUP SENTINEL",
  "SENSITIVE WARMUP OUTPUT SENTINEL",
]) {
  assert.equal(exportedText.includes(sentinel), false, sentinel);
}
assert.equal(exported.energyJoules, null);
assert.equal(exported.correctnessPerJoule, null);
assert.equal(exported.privacy.promptsIncluded, false);
assert.equal(exported.privacy.expectedAnswersIncluded, false);
assert.equal(exported.privacy.rawOutputsIncluded, false);
assert.equal(exported.results.pairs[0].reference.attempted, false);

const workerSource = await readFile(
  path.join(packageRoot, "src/workers/public-bpe-comparison-worker.ts"),
  "utf8",
);
assert.match(workerSource, /type: "efficiency-run"; requestId: string/);
assert.doesNotMatch(workerSource, /efficiency-run[^;]*prompt/i);
const appSource = await readFile(
  path.join(packageRoot, "src/components/g4lo-quantized-exercise.tsx"),
  "utf8",
);
assert.doesNotMatch(appSource, /efficiency-lab-fixture/);
assert.match(appSource, /interruptEfficiencyRunRef\.current = interruptEfficiencyRun/);
assert.equal(
  (appSource.match(/interruptEfficiencyRunRef\.current\("hidden"\)/g) ?? []).length,
  2,
  "Both visibility handlers must dispatch cancellation through the latest render's callback.",
);
const runRequestSource = appSource.match(
  /function runEfficiencyLab\(\) \{[\s\S]*?\n  \}\n\n  function cancelEfficiencyLab/,
);
assert.ok(runRequestSource, "The user-triggered run function exists.");
assert.doesNotMatch(runRequestSource[0], /prompt|expectedAnswer/i);
const staticLabs = await readFile(
  path.join(packageRoot, "public/labs/index.html"),
  "utf8",
);
assert.match(staticLabs, /id="efficiency-lab-method"/);
assert.match(staticLabs, /Energy remains unknown/);

console.log(
  "PASS efficiency-lab-contract: 15-pair schedule, frozen fixture/hash, strict raw scorer, seven-locale copy, cancellation/error denominators, timing summaries, and metadata-only null-energy export.",
);

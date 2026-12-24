export const EFFICIENCY_LAB_CONFIG = {
  id: "efficiency-lab-v0.1-december-16-five-case-subset",
  resultSchema: "archon.efficiency-lab-result.v0.1",
  fixtureId: "2026-12-16-int8-drift-audit-five-case-subset",
  fixturePath: "evidence/data/2026-12-16-int8-drift-audit.json",
  fixtureSha256:
    "1250efb92fbbf038ec558a760578a5bb69b576db1c825615cda1eaee263e9c05",
  caseIds: [
    "g4lo-01",
    "short-count-02",
    "multilingual-01",
    "utf8-and-punctuation-01",
    "variable-length-01",
  ],
  trialsPerCase: 3,
  measuredPairs: 15,
  warmupPairs: 2,
  maxGeneratedTokens: 16,
  maxDurationMs: 120_000,
  decoding: "deterministic-greedy-argmax",
  randomSeed: null,
  exactAnswerPolicy: "raw-complete-text-equality-no-normalization",
  completionAgreementPolicy: "raw-text-equality-no-normalization",
} as const;

export const EFFICIENCY_FAMILY_BY_CASE_ID = {
  "g4lo-01": "g4lo-displacement",
  "short-count-02": "short-count",
  "multilingual-01": "multilingual",
  "utf8-and-punctuation-01": "utf8-and-punctuation",
  "variable-length-01": "variable-length",
} as const;

export type EfficiencyCaseId = keyof typeof EFFICIENCY_FAMILY_BY_CASE_ID;
export type EfficiencyFamily =
  (typeof EFFICIENCY_FAMILY_BY_CASE_ID)[EfficiencyCaseId];
export type EfficiencyModel = "reference" | "quantized";
export type EfficiencyPhase = "warmup" | "measured";
export type EfficiencyStatus =
  | "not_run"
  | "complete"
  | "partial"
  | "error"
  | "cancelled";
export type EfficiencyRunStatus = "complete" | "cancelled" | "failed";

export interface EfficiencyObservation {
  readonly model: EfficiencyModel;
  readonly caseId: EfficiencyCaseId;
  readonly family: EfficiencyFamily;
  readonly phase: EfficiencyPhase;
  readonly trial: number | null;
  readonly status: EfficiencyStatus;
  readonly attempted: boolean;
  readonly elapsedMs: number | null;
  readonly finishReason:
    | "eos"
    | "cap"
    | "max_new_tokens"
    | "invalid_output"
    | "error"
    | null;
  readonly formatValid: boolean | null;
  readonly terminated: boolean | null;
  readonly correct: boolean | null;
}

export interface EfficiencyPairPlan {
  readonly pairIndex: number;
  readonly caseId: EfficiencyCaseId;
  readonly family: EfficiencyFamily;
  readonly trial: number;
  readonly order: readonly [EfficiencyModel, EfficiencyModel];
}

export interface EfficiencyPairResult extends EfficiencyPairPlan {
  readonly reference: EfficiencyObservation;
  readonly quantized: EfficiencyObservation;
  readonly rawCompletionAgreement: boolean | null;
  readonly pairElapsedMs: number | null;
}

export interface EfficiencyWarmupPlan {
  readonly warmupIndex: number;
  readonly caseId: EfficiencyCaseId;
  readonly order: readonly [EfficiencyModel, EfficiencyModel];
}

export interface EfficiencyWarmupResult extends EfficiencyWarmupPlan {
  readonly observations: readonly EfficiencyObservation[];
}

export interface EfficiencyVariantSummary {
  readonly planned: number;
  readonly attempted: number;
  readonly exactCorrect: number;
  readonly exactCorrectRate: number;
  readonly complete: number;
  readonly validNumericFormat: number;
  readonly terminatedWithEos: number;
  readonly partial: number;
  readonly errors: number;
  readonly cancelled: number;
  readonly notRun: number;
  readonly generationMs: {
    readonly count: number;
    readonly total: number | null;
    readonly median: number | null;
    readonly minimum: number | null;
    readonly maximum: number | null;
  };
  readonly correctCompleteAnswersPerSecond: number | null;
}

export interface EfficiencyFamilySummary {
  readonly family: EfficiencyFamily;
  readonly plannedPairs: number;
  readonly referenceCorrect: number;
  readonly quantizedCorrect: number;
  readonly rawAgreementMatched: number;
}

export interface EfficiencyAgreementSummary {
  readonly matched: number;
  readonly compared: number;
  readonly planned: number;
  readonly rateOfPlannedPairs: number;
  readonly rateAmongComparedPairs: number | null;
}

export interface EfficiencyWorkerResult {
  readonly status: EfficiencyRunStatus;
  readonly elapsedMs: number;
  readonly cancellationReason: "user" | "hidden" | "time_limit" | null;
  readonly pairs: readonly EfficiencyPairResult[];
  readonly warmups: readonly EfficiencyWarmupResult[];
  readonly referenceWarmupMs: readonly number[];
  readonly quantizedWarmupMs: readonly number[];
  readonly referenceGenerationMs: readonly number[];
  readonly quantizedGenerationMs: readonly number[];
  readonly referenceSummary: EfficiencyVariantSummary;
  readonly quantizedSummary: EfficiencyVariantSummary;
  readonly agreement: EfficiencyAgreementSummary;
  readonly byFamily: readonly EfficiencyFamilySummary[];
}

export interface EfficiencyTimingSummary {
  readonly modelLoadVerificationMs: {
    readonly reference: number | null;
    readonly quantized: number | null;
  };
  readonly workerInitializationMs: number | null;
  readonly inferenceRoundTripMs: number;
  readonly referenceGeneration: EfficiencyVariantSummary["generationMs"];
  readonly quantizedGeneration: EfficiencyVariantSummary["generationMs"];
}

export interface EfficiencyLabRecord {
  readonly schema: typeof EFFICIENCY_LAB_CONFIG.resultSchema;
  readonly protocolId: typeof EFFICIENCY_LAB_CONFIG.id;
  readonly runStatus: EfficiencyRunStatus;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly build: {
    readonly version: string | null;
    readonly commit: string | null;
    readonly identity: string | null;
  };
  readonly fixture: {
    readonly id: typeof EFFICIENCY_LAB_CONFIG.fixtureId;
    readonly sha256: typeof EFFICIENCY_LAB_CONFIG.fixtureSha256;
    readonly caseIds: readonly EfficiencyCaseId[];
  };
  readonly model: {
    readonly parameterCount: number | null;
    readonly seed: number | null;
    readonly sourceCheckpointSha256: string | null;
    readonly tokenizerSha256: string | null;
    readonly reference: { readonly sha256: string; readonly storedBytes: number };
    readonly quantizedStored: {
      readonly sha256: string;
      readonly storedBytes: number;
      readonly computation: "dequantized-floating-point";
    };
  };
  readonly settings: {
    readonly outputTokenCap: typeof EFFICIENCY_LAB_CONFIG.maxGeneratedTokens;
    readonly decoding: typeof EFFICIENCY_LAB_CONFIG.decoding;
    readonly randomSeed: null;
    readonly warmupPairs: typeof EFFICIENCY_LAB_CONFIG.warmupPairs;
    readonly measuredPairs: typeof EFFICIENCY_LAB_CONFIG.measuredPairs;
    readonly trialsPerCase: typeof EFFICIENCY_LAB_CONFIG.trialsPerCase;
    readonly maxDurationMs: typeof EFFICIENCY_LAB_CONFIG.maxDurationMs;
    readonly exactAnswerPolicy: typeof EFFICIENCY_LAB_CONFIG.exactAnswerPolicy;
  readonly completionAgreementPolicy:
    typeof EFFICIENCY_LAB_CONFIG.completionAgreementPolicy;
    readonly warmupOrder: readonly EfficiencyWarmupPlan[];
    readonly trialOrder: readonly Pick<
      EfficiencyPairPlan,
      "pairIndex" | "caseId" | "family" | "trial" | "order"
    >[];
  };
  readonly runtime: {
    readonly browserFamily: "Chromium" | "Firefox" | "Safari" | "Other";
    readonly browserMajorVersion: number | null;
    readonly backend: "shared-public-bpe-module-worker";
    readonly inferenceNetworkFallback: false;
  };
  readonly offline: {
    readonly navigatorOnlineHint: boolean;
    readonly serviceWorkerControllerPresent: boolean;
    readonly relaunchInferenceTestedByThisRun: false;
    readonly note: "This run's connectivity hint is not offline validation.";
  };
  readonly timings: EfficiencyTimingSummary;
  readonly results: EfficiencyWorkerResult;
  readonly energyJoules: null;
  readonly correctnessPerJoule: null;
  readonly privacy: {
    readonly promptsIncluded: false;
    readonly expectedAnswersIncluded: false;
    readonly rawOutputsIncluded: false;
    readonly persistence: "none";
    readonly export: "explicit-human-action";
  };
}

export function createEfficiencySchedule(): {
  readonly warmups: readonly EfficiencyWarmupPlan[];
  readonly measuredPairs: readonly EfficiencyPairPlan[];
} {
  const caseIds = EFFICIENCY_LAB_CONFIG.caseIds as readonly EfficiencyCaseId[];
  const firstCase = caseIds[0];
  const warmups: EfficiencyWarmupPlan[] = [
    {
      warmupIndex: 0,
      caseId: firstCase,
      order: ["reference", "quantized"],
    },
    {
      warmupIndex: 1,
      caseId: firstCase,
      order: ["quantized", "reference"],
    },
  ];
  const measuredPairs: EfficiencyPairPlan[] = [];
  for (const caseId of caseIds) {
    for (let trial = 1; trial <= EFFICIENCY_LAB_CONFIG.trialsPerCase; trial += 1) {
      const pairIndex = measuredPairs.length;
      const order: readonly [EfficiencyModel, EfficiencyModel] =
        pairIndex % 2 === 0
          ? ["reference", "quantized"]
          : ["quantized", "reference"];
      measuredPairs.push({
        pairIndex,
        caseId,
        family: EFFICIENCY_FAMILY_BY_CASE_ID[caseId],
        trial,
        order,
      });
    }
  }
  return { warmups, measuredPairs };
}

export function createUnrunEfficiencyObservation(
  model: EfficiencyModel,
  caseId: EfficiencyCaseId,
  phase: EfficiencyPhase,
  trial: number | null,
  status: EfficiencyStatus = "not_run",
): EfficiencyObservation {
  return {
    model,
    caseId,
    family: EFFICIENCY_FAMILY_BY_CASE_ID[caseId],
    phase,
    trial,
    status,
    attempted: false,
    elapsedMs: null,
    finishReason: null,
    formatValid: null,
    terminated: null,
    correct: null,
  };
}

export function scoreEfficiencyCompletion(
  text: string | null,
  finishReason: EfficiencyObservation["finishReason"],
  expected: string,
  elapsedMs: number,
  model: EfficiencyModel,
  caseId: EfficiencyCaseId,
  trial: number,
): EfficiencyObservation {
  const terminated = finishReason === "eos";
  const formatValid = text !== null && /^(?:0|[1-9][0-9]*)$/.test(text);
  return {
    model,
    caseId,
    family: EFFICIENCY_FAMILY_BY_CASE_ID[caseId],
    phase: "measured",
    trial,
    status: finishReason === "eos" ? "complete" : "partial",
    attempted: true,
    elapsedMs,
    finishReason,
    formatValid,
    terminated,
    correct: terminated && text === expected,
  };
}

export function scoreEfficiencyFailure(
  model: EfficiencyModel,
  caseId: EfficiencyCaseId,
  trial: number,
  status: "error" | "cancelled",
): EfficiencyObservation {
  return {
    model,
    caseId,
    family: EFFICIENCY_FAMILY_BY_CASE_ID[caseId],
    phase: "measured",
    trial,
    status,
    attempted: true,
    elapsedMs: null,
    finishReason: status === "error" ? "error" : null,
    formatValid: null,
    terminated: null,
    correct: false,
  };
}

export function rawCompletionsMatch(
  left: { readonly text: string | null; readonly finishReason: string },
  right: { readonly text: string | null; readonly finishReason: string },
): boolean {
  return left.text === right.text;
}

function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function summarizeVariant(
  pairs: readonly EfficiencyPairResult[],
  model: EfficiencyModel,
): EfficiencyVariantSummary {
  const observations = pairs.map((pair) => pair[model]);
  const durations = observations.flatMap((observation) =>
    observation.elapsedMs === null ? [] : [observation.elapsedMs],
  );
  const exactCorrect = observations.filter((observation) => observation.correct === true).length;
  const attempted = observations.filter(
    (observation) => observation.attempted,
  ).length;
  const generationTotal = durations.length
    ? durations.reduce((total, duration) => total + duration, 0)
    : null;
  return {
    planned: EFFICIENCY_LAB_CONFIG.measuredPairs,
    attempted,
    exactCorrect,
    exactCorrectRate: exactCorrect / EFFICIENCY_LAB_CONFIG.measuredPairs,
    complete: observations.filter((observation) => observation.status === "complete").length,
    validNumericFormat: observations.filter((observation) => observation.formatValid === true).length,
    terminatedWithEos: observations.filter((observation) => observation.terminated === true).length,
    partial: observations.filter((observation) => observation.status === "partial").length,
    errors: observations.filter((observation) => observation.status === "error").length,
    cancelled: observations.filter((observation) => observation.status === "cancelled").length,
    notRun: observations.filter((observation) => observation.status === "not_run").length,
    generationMs: {
      count: durations.length,
      total: generationTotal,
      median: median(durations),
      minimum: durations.length ? Math.min(...durations) : null,
      maximum: durations.length ? Math.max(...durations) : null,
    },
    correctCompleteAnswersPerSecond:
      durations.length === EFFICIENCY_LAB_CONFIG.measuredPairs &&
      generationTotal !== null &&
      generationTotal > 0
        ? exactCorrect / (generationTotal / 1_000)
        : null,
  };
}

export function summarizeEfficiencyPairs(
  pairs: readonly EfficiencyPairResult[],
  status: EfficiencyRunStatus,
  elapsedMs: number,
  warmups: readonly EfficiencyWarmupResult[],
  referenceWarmupMs: readonly number[],
  quantizedWarmupMs: readonly number[],
  referenceGenerationMs: readonly number[],
  quantizedGenerationMs: readonly number[],
  cancellationReason: EfficiencyWorkerResult["cancellationReason"],
): EfficiencyWorkerResult {
  const plan = createEfficiencySchedule();
  const normalized = plan.measuredPairs.map((planned) => {
    const observed = pairs.find((pair) => pair.pairIndex === planned.pairIndex);
    const reference =
      observed?.reference ??
      createUnrunEfficiencyObservation("reference", planned.caseId, "measured", planned.trial);
    const quantized =
      observed?.quantized ??
      createUnrunEfficiencyObservation("quantized", planned.caseId, "measured", planned.trial);
    const interruptedReference =
      status !== "complete" && reference.status === "not_run"
        ? {
            ...reference,
            status: status === "failed" ? ("error" as const) : ("cancelled" as const),
            correct: false,
          }
        : reference;
    const interruptedQuantized =
      status !== "complete" && quantized.status === "not_run"
        ? {
            ...quantized,
            status: status === "failed" ? ("error" as const) : ("cancelled" as const),
            correct: false,
          }
        : quantized;
    return {
      ...planned,
      reference: interruptedReference,
      quantized: interruptedQuantized,
      rawCompletionAgreement: observed?.rawCompletionAgreement ?? null,
      pairElapsedMs: observed?.pairElapsedMs ?? null,
    };
  });
  const matched = normalized.filter((pair) => pair.rawCompletionAgreement === true).length;
  const compared = normalized.filter((pair) => pair.rawCompletionAgreement !== null).length;
  const agreement: EfficiencyAgreementSummary = {
    matched,
    compared,
    planned: EFFICIENCY_LAB_CONFIG.measuredPairs,
    rateOfPlannedPairs: matched / EFFICIENCY_LAB_CONFIG.measuredPairs,
    rateAmongComparedPairs: compared ? matched / compared : null,
  };
  const byFamily = (
    Object.keys(EFFICIENCY_FAMILY_BY_CASE_ID) as EfficiencyCaseId[]
  ).map((caseId) => {
    const family = EFFICIENCY_FAMILY_BY_CASE_ID[caseId];
    const familyPairs = normalized.filter((pair) => pair.family === family);
    return {
      family,
      plannedPairs: familyPairs.length,
      referenceCorrect: familyPairs.filter((pair) => pair.reference.correct === true).length,
      quantizedCorrect: familyPairs.filter((pair) => pair.quantized.correct === true).length,
      rawAgreementMatched: familyPairs.filter((pair) => pair.rawCompletionAgreement === true).length,
    };
  });
  return {
    status,
    elapsedMs,
    cancellationReason,
    pairs: normalized,
    warmups,
    referenceWarmupMs,
    quantizedWarmupMs,
    referenceGenerationMs,
    quantizedGenerationMs,
    referenceSummary: summarizeVariant(normalized, "reference"),
    quantizedSummary: summarizeVariant(normalized, "quantized"),
    agreement,
    byFamily,
  };
}

export function createEfficiencyExport(record: EfficiencyLabRecord): string {
  const safeObservation = (observation: EfficiencyObservation) => ({
    model: observation.model,
    caseId: observation.caseId,
    family: observation.family,
    phase: observation.phase,
    trial: observation.trial,
    status: observation.status,
    attempted: observation.attempted,
    elapsedMs: observation.elapsedMs,
    finishReason: observation.finishReason,
    formatValid: observation.formatValid,
    terminated: observation.terminated,
    correct: observation.correct,
  });
  const safeGenerationMs = (
    generationMs: EfficiencyVariantSummary["generationMs"],
  ) => ({
    count: generationMs.count,
    total: generationMs.total,
    median: generationMs.median,
    minimum: generationMs.minimum,
    maximum: generationMs.maximum,
  });
  const safeVariantSummary = (summary: EfficiencyVariantSummary) => ({
    planned: summary.planned,
    attempted: summary.attempted,
    exactCorrect: summary.exactCorrect,
    exactCorrectRate: summary.exactCorrectRate,
    complete: summary.complete,
    validNumericFormat: summary.validNumericFormat,
    terminatedWithEos: summary.terminatedWithEos,
    partial: summary.partial,
    errors: summary.errors,
    cancelled: summary.cancelled,
    notRun: summary.notRun,
    generationMs: safeGenerationMs(summary.generationMs),
    correctCompleteAnswersPerSecond: summary.correctCompleteAnswersPerSecond,
  });
  const exportRecord: EfficiencyLabRecord = {
    schema: record.schema,
    protocolId: record.protocolId,
    runStatus: record.runStatus,
    startedAt: record.startedAt,
    completedAt: record.completedAt,
    build: {
      version: record.build.version,
      commit: record.build.commit,
      identity: record.build.identity,
    },
    fixture: {
      id: record.fixture.id,
      sha256: record.fixture.sha256,
      caseIds: [...record.fixture.caseIds],
    },
    model: {
      parameterCount: record.model.parameterCount,
      seed: record.model.seed,
      sourceCheckpointSha256: record.model.sourceCheckpointSha256,
      tokenizerSha256: record.model.tokenizerSha256,
      reference: {
        sha256: record.model.reference.sha256,
        storedBytes: record.model.reference.storedBytes,
      },
      quantizedStored: {
        sha256: record.model.quantizedStored.sha256,
        storedBytes: record.model.quantizedStored.storedBytes,
        computation: "dequantized-floating-point",
      },
    },
    settings: {
      outputTokenCap: record.settings.outputTokenCap,
      decoding: record.settings.decoding,
      randomSeed: null,
      warmupPairs: record.settings.warmupPairs,
      measuredPairs: record.settings.measuredPairs,
      trialsPerCase: record.settings.trialsPerCase,
      maxDurationMs: record.settings.maxDurationMs,
      exactAnswerPolicy: record.settings.exactAnswerPolicy,
      completionAgreementPolicy: record.settings.completionAgreementPolicy,
      warmupOrder: record.settings.warmupOrder.map((warmup) => ({
        warmupIndex: warmup.warmupIndex,
        caseId: warmup.caseId,
        order: [...warmup.order] as [EfficiencyModel, EfficiencyModel],
      })),
      trialOrder: record.settings.trialOrder.map((pair) => ({
        pairIndex: pair.pairIndex,
        caseId: pair.caseId,
        family: pair.family,
        trial: pair.trial,
        order: [...pair.order] as [EfficiencyModel, EfficiencyModel],
      })),
    },
    runtime: {
      browserFamily: record.runtime.browserFamily,
      browserMajorVersion: record.runtime.browserMajorVersion,
      backend: "shared-public-bpe-module-worker",
      inferenceNetworkFallback: false,
    },
    offline: {
      navigatorOnlineHint: record.offline.navigatorOnlineHint,
      serviceWorkerControllerPresent:
        record.offline.serviceWorkerControllerPresent,
      relaunchInferenceTestedByThisRun: false,
      note: "This run's connectivity hint is not offline validation.",
    },
    timings: {
      modelLoadVerificationMs: { ...record.timings.modelLoadVerificationMs },
      workerInitializationMs: record.timings.workerInitializationMs,
      inferenceRoundTripMs: record.timings.inferenceRoundTripMs,
      referenceGeneration: safeGenerationMs(
        record.timings.referenceGeneration,
      ),
      quantizedGeneration: safeGenerationMs(
        record.timings.quantizedGeneration,
      ),
    },
    results: {
      status: record.results.status,
      elapsedMs: record.results.elapsedMs,
      cancellationReason: record.results.cancellationReason,
      pairs: record.results.pairs.map((pair) => ({
        pairIndex: pair.pairIndex,
        caseId: pair.caseId,
        family: pair.family,
        trial: pair.trial,
        order: [...pair.order] as [EfficiencyModel, EfficiencyModel],
        reference: safeObservation(pair.reference),
        quantized: safeObservation(pair.quantized),
        rawCompletionAgreement: pair.rawCompletionAgreement,
        pairElapsedMs: pair.pairElapsedMs,
      })),
      warmups: record.results.warmups.map((warmup) => ({
        warmupIndex: warmup.warmupIndex,
        caseId: warmup.caseId,
        order: [...warmup.order] as [EfficiencyModel, EfficiencyModel],
        observations: warmup.observations.map(safeObservation),
      })),
      referenceWarmupMs: [...record.results.referenceWarmupMs],
      quantizedWarmupMs: [...record.results.quantizedWarmupMs],
      referenceGenerationMs: [...record.results.referenceGenerationMs],
      quantizedGenerationMs: [...record.results.quantizedGenerationMs],
      referenceSummary: safeVariantSummary(record.results.referenceSummary),
      quantizedSummary: safeVariantSummary(record.results.quantizedSummary),
      agreement: {
        matched: record.results.agreement.matched,
        compared: record.results.agreement.compared,
        planned: record.results.agreement.planned,
        rateOfPlannedPairs: record.results.agreement.rateOfPlannedPairs,
        rateAmongComparedPairs: record.results.agreement.rateAmongComparedPairs,
      },
      byFamily: record.results.byFamily.map((family) => ({
        family: family.family,
        plannedPairs: family.plannedPairs,
        referenceCorrect: family.referenceCorrect,
        quantizedCorrect: family.quantizedCorrect,
        rawAgreementMatched: family.rawAgreementMatched,
      })),
    },
    energyJoules: null,
    correctnessPerJoule: null,
    privacy: {
      promptsIncluded: false,
      expectedAnswersIncluded: false,
      rawOutputsIncluded: false,
      persistence: "none",
      export: "explicit-human-action",
    },
  };
  return JSON.stringify(exportRecord, null, 2);
}

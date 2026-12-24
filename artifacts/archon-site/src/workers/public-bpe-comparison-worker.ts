import {
  countLocalPromptTokens,
  generateLocalOutput,
  verifyAndLoadPublicBpeBundle,
  type ArchonBrowserModel,
  type LocalGenerationProfile,
  type PublicBpeBundleExpectation,
  type PublicBpeBundleLoadProfile,
} from "@workspace/archon-inference/browser";
import {
  EFFICIENCY_LAB_CONFIG,
  createEfficiencySchedule,
  createUnrunEfficiencyObservation,
  rawCompletionsMatch,
  scoreEfficiencyCompletion,
  scoreEfficiencyFailure,
  summarizeEfficiencyPairs,
  type EfficiencyCaseId,
  type EfficiencyModel,
  type EfficiencyObservation,
  type EfficiencyPairResult,
  type EfficiencyRunStatus,
  type EfficiencyWarmupResult,
  type EfficiencyWorkerResult,
} from "../lib/efficiency-lab-contract";
import { EFFICIENCY_LAB_CASES } from "./efficiency-lab-fixture";

type WorkerRequest =
  | {
      type: "load";
      referenceBytes: ArrayBuffer;
      quantizedBytes: ArrayBuffer;
      referenceExpectation: PublicBpeBundleExpectation;
      quantizedExpectation: PublicBpeBundleExpectation;
    }
  | { type: "compare"; prompt: string; maxGeneratedTokens?: number }
  | {
      type: "triangle-compare";
      requestId: string;
      prompt: string;
      maxGeneratedTokens: number;
    }
  | { type: "efficiency-run"; requestId: string }
  | {
      type: "efficiency-cancel";
      requestId: string;
      reason: "user" | "hidden";
    }
  | {
      type: "chat";
      requestId: string;
      prompt: string;
      maxGeneratedTokens?: number;
    };
type BenchMode =
  | "quick"
  | "comparison"
  | "validation"
  | "endurance"
  | "device-stress";
type BenchmarkPrompt = {
  id: string;
  prompt: string;
  expectedDenominator?: number;
};
type BenchmarkRequest = {
  type: "benchmark";
  id: string;
  mode: BenchMode;
  runs: number;
  prompts: BenchmarkPrompt[];
  maxGeneratedTokens?: number;
};
type WorkerControl = {
  type: "benchmark-control";
  action: "pause" | "resume" | "stop";
};
type AllWorkerRequests = WorkerRequest | BenchmarkRequest | WorkerControl;

type WorkerResponse =
  | { type: "ready" }
  | {
      type: "loaded";
      referenceDigest: string;
      quantizedDigest: string;
      referenceLoadProfile: PublicBpeBundleLoadProfile;
      quantizedLoadProfile: PublicBpeBundleLoadProfile;
    }
  | {
      type: "comparison";
      reference: {
        text: string | null;
        finishReason: string;
        tokenCount: number;
      };
      quantized: {
        text: string | null;
        finishReason: string;
        tokenCount: number;
      };
      referenceDurationMs: number;
      quantizedDurationMs: number;
      referenceFirstTokenMs: number | null;
      quantizedFirstTokenMs: number | null;
    }
  | {
      type: "triangle-comparison";
      requestId: string;
      reference: {
        text: string | null;
        finishReason: string;
        tokenCount: number;
        durationMs: number;
        firstTokenMs: number | null;
      };
      quantized: {
        text: string | null;
        finishReason: string;
        tokenCount: number;
        durationMs: number;
        firstTokenMs: number | null;
      };
      referenceDigest: string;
      quantizedDigest: string;
      runtimeBackend: string;
      promptTokenCounts: { reference: number; quantized: number };
      contextTokenLimits: { reference: number; quantized: number };
    }
  | { type: "triangle-error"; requestId: string; message: string }
  | {
      type: "efficiency-progress";
      requestId: string;
      pairIndex: number;
      observation: EfficiencyObservation;
      rawCompletionAgreement?: boolean | null;
      pairElapsedMs?: number | null;
    }
  | {
      type: "efficiency-warmup-progress";
      requestId: string;
      warmupIndex: number;
      observation: EfficiencyObservation;
    }
  | {
      type: "efficiency-complete";
      requestId: string;
      result: EfficiencyWorkerResult;
    }
  | {
      type: "efficiency-error";
      requestId: string;
      category: "model_unavailable" | "invalid_request";
    }
  | {
      type: "chat-result";
      requestId: string;
      text: string | null;
      finishReason: string;
      tokenCount: number;
      durationMs: number;
      firstTokenMs: number | null;
      modelDigest: string;
    }
  | { type: "benchmark-progress"; id: string; completedRuns: number; requestedRuns: number }
  | {
      type: "benchmark-complete";
      id: string;
      status: "complete" | "stopped";
      mode: BenchMode;
      requestedRuns: number;
      completedRuns: number;
      durationMs: number;
      referenceDurationMs: number[];
      quantizedDurationMs: number[];
      referenceFirstTokenMs: Array<number | null>;
      quantizedFirstTokenMs: Array<number | null>;
      referenceGenerationProfiles: LocalGenerationProfile[];
      quantizedGenerationProfiles: LocalGenerationProfile[];
      firstPostLoadInferenceMs: { reference: number; quantized: number };
      warmupInferenceMs: { reference: number; quantized: number };
      referenceTokenCount: number;
      quantizedTokenCount: number;
      changedOutputs: number;
      cases: Array<{
        id: string;
        prompt: string;
        expectedDenominator?: number;
        reference: { text: string | null; finishReason: string; tokenCount: number };
        quantized: { text: string | null; finishReason: string; tokenCount: number };
        referenceFirstTokenMs: number | null;
        quantizedFirstTokenMs: number | null;
        referenceGenerationDurationMs: number;
        quantizedGenerationDurationMs: number;
      }>;
    }
  | { type: "error"; phase: "load" | "run"; message: string };

type WorkerScope = {
  onmessage:
    | ((event: MessageEvent<AllWorkerRequests>) => void | Promise<void>)
    | null;
  postMessage(message: WorkerResponse): void;
};

const workerScope = globalThis as unknown as WorkerScope;
let models: { reference: ArchonBrowserModel; quantized: ArchonBrowserModel } | null =
  null;
let busy = false;
let benchmarkPaused = false;
let benchmarkStopped = false;
let activeEfficiencyRequestId: string | null = null;
let efficiencyCancelReason: "user" | "hidden" | "time_limit" | null = null;

function yieldToWorkerMessages(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function runTimedGeneration(
  model: ArchonBrowserModel,
  prompt: string,
  maxGeneratedTokens?: number,
) {
  let firstTokenMs: number | null = null;
  let profile: LocalGenerationProfile | null = null;
  const startedAt = performance.now();
  const output = generateLocalOutput(model, prompt, {
    ...(maxGeneratedTokens === undefined ? {} : { maxGeneratedTokens }),
    onFirstToken: (durationMs) => {
      firstTokenMs = durationMs;
    },
    onProfile: (value) => {
      profile = value;
    },
  });
  return {
    output,
    durationMs: performance.now() - startedAt,
    firstTokenMs,
    profile,
  };
}

function createEfficiencyPair(plan: ReturnType<typeof createEfficiencySchedule>["measuredPairs"][number]): EfficiencyPairResult {
  return {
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
  };
}

function createWarmupObservation(
  model: EfficiencyModel,
  caseId: EfficiencyCaseId,
  status: EfficiencyObservation["status"],
  elapsedMs: number | null,
  finishReason: EfficiencyObservation["finishReason"],
): EfficiencyObservation {
  return {
    model,
    caseId,
    family: EFFICIENCY_LAB_CASES.find((item) => item.id === caseId)!.family,
    phase: "warmup",
    trial: null,
    status,
    attempted: true,
    elapsedMs,
    finishReason,
    formatValid: null,
    terminated: finishReason === "eos",
    correct: null,
  };
}

async function runEfficiencyExperiment(requestId: string): Promise<void> {
  if (!models) {
    workerScope.postMessage({
      type: "efficiency-error",
      requestId,
      category: "model_unavailable",
    });
    return;
  }
  if (
    typeof requestId !== "string" ||
    requestId.length < 1 ||
    requestId.length > 128
  ) {
    workerScope.postMessage({
      type: "efficiency-error",
      requestId: "",
      category: "invalid_request",
    });
    return;
  }

  activeEfficiencyRequestId = requestId;
  efficiencyCancelReason = null;
  const startedAt = performance.now();
  const schedule = createEfficiencySchedule();
  const pairResults = schedule.measuredPairs.map(createEfficiencyPair);
  const warmupResults: EfficiencyWarmupResult[] = schedule.warmups.map(
    (warmup) => ({
      ...warmup,
      observations: warmup.order.map((variant) =>
        createUnrunEfficiencyObservation(
          variant,
          warmup.caseId,
          "warmup",
          null,
          "cancelled",
        ),
      ),
    }),
  );
  const referenceWarmupMs: number[] = [];
  const quantizedWarmupMs: number[] = [];
  const referenceGenerationMs: number[] = [];
  const quantizedGenerationMs: number[] = [];

  const shouldStop = () => {
    if (efficiencyCancelReason) return true;
    if (performance.now() - startedAt >= EFFICIENCY_LAB_CONFIG.maxDurationMs) {
      efficiencyCancelReason = "time_limit";
      return true;
    }
    return false;
  };

  for (const warmup of schedule.warmups) {
    const fixture = EFFICIENCY_LAB_CASES.find((item) => item.id === warmup.caseId);
    if (!fixture) {
      efficiencyCancelReason = "time_limit";
      break;
    }
    const observations = [...warmupResults[warmup.warmupIndex].observations];
    for (let orderIndex = 0; orderIndex < warmup.order.length; orderIndex += 1) {
      const variant = warmup.order[orderIndex];
      if (shouldStop()) break;
      const model = variant === "reference" ? models.reference : models.quantized;
      observations[orderIndex] = {
        ...createUnrunEfficiencyObservation(
          variant,
          warmup.caseId,
          "warmup",
          null,
        ),
        attempted: true,
      };
      workerScope.postMessage({
        type: "efficiency-warmup-progress",
        requestId,
        warmupIndex: warmup.warmupIndex,
        observation: observations[orderIndex],
      });
      try {
        const run = runTimedGeneration(
          model,
          fixture.prompt,
          EFFICIENCY_LAB_CONFIG.maxGeneratedTokens,
        );
        const observation = createWarmupObservation(
          variant,
          warmup.caseId,
          run.output.finishReason === "eos" ? "complete" : "partial",
          run.durationMs,
          run.output.finishReason,
        );
        observations[orderIndex] = observation;
        if (variant === "reference") referenceWarmupMs.push(run.durationMs);
        else quantizedWarmupMs.push(run.durationMs);
      } catch {
        observations[orderIndex] = createWarmupObservation(
          variant,
          warmup.caseId,
          "error",
          null,
          "error",
        );
      }
      workerScope.postMessage({
        type: "efficiency-warmup-progress",
        requestId,
        warmupIndex: warmup.warmupIndex,
        observation: observations[orderIndex],
      });
      await yieldToWorkerMessages();
    }
    warmupResults[warmup.warmupIndex] = { ...warmup, observations };
    if (shouldStop()) break;
  }

  for (const plan of schedule.measuredPairs) {
    if (shouldStop()) break;
    const fixture = EFFICIENCY_LAB_CASES.find((item) => item.id === plan.caseId);
    if (!fixture) {
      efficiencyCancelReason = "time_limit";
      break;
    }
    const pairStartedAt = performance.now();
    const rawCompletions: Partial<
      Record<EfficiencyModel, { text: string | null; finishReason: string }>
    > = {};
    for (const variant of plan.order) {
      if (shouldStop()) break;
      const model = variant === "reference" ? models.reference : models.quantized;
      const startedObservation = {
        ...createUnrunEfficiencyObservation(
          variant,
          plan.caseId,
          "measured",
          plan.trial,
        ),
        attempted: true,
      };
      pairResults[plan.pairIndex] = {
        ...pairResults[plan.pairIndex],
        [variant]: startedObservation,
      };
      workerScope.postMessage({
        type: "efficiency-progress",
        requestId,
        pairIndex: plan.pairIndex,
        observation: startedObservation,
      });
      let observation: EfficiencyObservation;
      try {
        const run = runTimedGeneration(
          model,
          fixture.prompt,
          EFFICIENCY_LAB_CONFIG.maxGeneratedTokens,
        );
        rawCompletions[variant] = {
          text: run.output.text,
          finishReason: run.output.finishReason,
        };
        observation = scoreEfficiencyCompletion(
          run.output.text,
          run.output.finishReason,
          fixture.expectedAnswer,
          run.durationMs,
          variant,
          plan.caseId,
          plan.trial,
        );
        if (variant === "reference") referenceGenerationMs.push(run.durationMs);
        else quantizedGenerationMs.push(run.durationMs);
      } catch {
        observation = scoreEfficiencyFailure(
          variant,
          plan.caseId,
          plan.trial,
          "error",
        );
        rawCompletions[variant] = {
          text: null,
          finishReason: "error",
        };
      }
      pairResults[plan.pairIndex] = {
        ...pairResults[plan.pairIndex],
        [variant]: observation,
      };
      workerScope.postMessage({
        type: "efficiency-progress",
        requestId,
        pairIndex: plan.pairIndex,
        observation,
      });
      await yieldToWorkerMessages();
    }
    const referenceRaw = rawCompletions.reference;
    const quantizedRaw = rawCompletions.quantized;
    const bothProducedRawCompletion =
      referenceRaw !== undefined &&
      quantizedRaw !== undefined &&
      referenceRaw.text !== null &&
      quantizedRaw.text !== null &&
      pairResults[plan.pairIndex].reference.status !== "error" &&
      pairResults[plan.pairIndex].quantized.status !== "error";
    const pairElapsedMs = performance.now() - pairStartedAt;
    pairResults[plan.pairIndex] = {
      ...pairResults[plan.pairIndex],
      rawCompletionAgreement: bothProducedRawCompletion
        ? rawCompletionsMatch(referenceRaw, quantizedRaw)
        : null,
      pairElapsedMs,
    };
    workerScope.postMessage({
      type: "efficiency-progress",
      requestId,
      pairIndex: plan.pairIndex,
      observation:
        pairResults[plan.pairIndex].order[1] === "reference"
          ? pairResults[plan.pairIndex].reference
          : pairResults[plan.pairIndex].quantized,
      rawCompletionAgreement: pairResults[plan.pairIndex].rawCompletionAgreement,
      pairElapsedMs,
    });
    if (shouldStop()) break;
  }

  const runStatus: EfficiencyRunStatus =
    efficiencyCancelReason === null ? "complete" : "cancelled";
  const result = summarizeEfficiencyPairs(
    pairResults,
    runStatus,
    performance.now() - startedAt,
    warmupResults,
    referenceWarmupMs,
    quantizedWarmupMs,
    referenceGenerationMs,
    quantizedGenerationMs,
    efficiencyCancelReason,
  );
  workerScope.postMessage({
    type: "efficiency-complete",
    requestId,
    result,
  });
  activeEfficiencyRequestId = null;
  efficiencyCancelReason = null;
}

workerScope.onmessage = async (event) => {
  if (event.data.type === "benchmark-control") {
    if (event.data.action === "pause") benchmarkPaused = true;
    if (event.data.action === "resume") benchmarkPaused = false;
    if (event.data.action === "stop") benchmarkStopped = true;
    return;
  }
  if (event.data.type === "efficiency-cancel") {
    if (activeEfficiencyRequestId === event.data.requestId) {
      efficiencyCancelReason = event.data.reason;
    }
    return;
  }

  if (busy) {
    workerScope.postMessage({
      type: "error",
      phase: event.data.type === "load" ? "load" : "run",
      message: "One local model job is already running.",
    });
    return;
  }

  busy = true;
  try {
    if (event.data.type === "load") {
      models = null;
      let referenceLoadProfile: PublicBpeBundleLoadProfile | null = null;
      let quantizedLoadProfile: PublicBpeBundleLoadProfile | null = null;
      const reference = await verifyAndLoadPublicBpeBundle(
        event.data.referenceBytes,
        event.data.referenceExpectation,
        (profile) => {
          referenceLoadProfile = profile;
        },
      );
      const quantized = await verifyAndLoadPublicBpeBundle(
        event.data.quantizedBytes,
        event.data.quantizedExpectation,
        (profile) => {
          quantizedLoadProfile = profile;
        },
      );
      if (!referenceLoadProfile || !quantizedLoadProfile) {
        throw new Error("Model load profiling did not return both verified bundle profiles.");
      }
      models = { reference, quantized };
      workerScope.postMessage({
        type: "loaded",
        referenceDigest: reference.bundleSha256,
        quantizedDigest: quantized.bundleSha256,
        referenceLoadProfile,
        quantizedLoadProfile,
      });
      return;
    }

    if (event.data.type === "efficiency-run") {
      await runEfficiencyExperiment(event.data.requestId);
      return;
    }

    if (!models) {
      workerScope.postMessage({
        type: "error",
        phase: "run",
        message: "Load both verified model files before comparing outputs.",
      });
      return;
    }

    if (event.data.type === "triangle-compare") {
      const request = event.data;
      if (
        typeof request.requestId !== "string" ||
        request.requestId.length < 1 ||
        request.requestId.length > 128 ||
        typeof request.prompt !== "string" ||
        new TextEncoder().encode(request.prompt).byteLength > 512 ||
        !Number.isInteger(request.maxGeneratedTokens) ||
        request.maxGeneratedTokens < 1 ||
        request.maxGeneratedTokens > 16 ||
        request.maxGeneratedTokens > models.reference.maxGeneratedTokens ||
        request.maxGeneratedTokens > models.quantized.maxGeneratedTokens
      ) {
        workerScope.postMessage({
          type: "triangle-error",
          requestId: typeof request.requestId === "string" ? request.requestId : "",
          message: "Triangle inference exceeds the verified 512-byte prompt or 16-token output limit.",
        });
        return;
      }

      const referencePromptTokens = countLocalPromptTokens(
        models.reference,
        request.prompt,
      );
      const quantizedPromptTokens = countLocalPromptTokens(
        models.quantized,
        request.prompt,
      );
      if (
        referencePromptTokens + request.maxGeneratedTokens >
          models.reference.config.contextLength ||
        quantizedPromptTokens + request.maxGeneratedTokens >
          models.quantized.config.contextLength
      ) {
        workerScope.postMessage({
          type: "triangle-error",
          requestId: request.requestId,
          message: `Prompt tokenization plus the selected output cap exceeds the verified context (${referencePromptTokens}/${quantizedPromptTokens} prompt tokens, ${request.maxGeneratedTokens} output tokens).`,
        });
        return;
      }

      const referenceRun = runTimedGeneration(
        models.reference,
        request.prompt,
        request.maxGeneratedTokens,
      );
      const quantizedRun = runTimedGeneration(
        models.quantized,
        request.prompt,
        request.maxGeneratedTokens,
      );
      workerScope.postMessage({
        type: "triangle-comparison",
        requestId: request.requestId,
        reference: {
          text: referenceRun.output.text,
          finishReason: referenceRun.output.finishReason,
          tokenCount: referenceRun.output.tokenCount,
          durationMs: referenceRun.durationMs,
          firstTokenMs: referenceRun.firstTokenMs,
        },
        quantized: {
          text: quantizedRun.output.text,
          finishReason: quantizedRun.output.finishReason,
          tokenCount: quantizedRun.output.tokenCount,
          durationMs: quantizedRun.durationMs,
          firstTokenMs: quantizedRun.firstTokenMs,
        },
        referenceDigest: models.reference.bundleSha256,
        quantizedDigest: models.quantized.bundleSha256,
        runtimeBackend:
          "JavaScript Web Worker · F32 reference plus row-wise INT8 stored weights dequantized for floating-point compute",
        promptTokenCounts: {
          reference: referencePromptTokens,
          quantized: quantizedPromptTokens,
        },
        contextTokenLimits: {
          reference: models.reference.config.contextLength,
          quantized: models.quantized.config.contextLength,
        },
      });
      return;
    }

    if (event.data.type === "chat") {
      if (
        typeof event.data.requestId !== "string" ||
        event.data.requestId.length < 1 ||
        event.data.requestId.length > 128 ||
        typeof event.data.prompt !== "string" ||
        new TextEncoder().encode(event.data.prompt).byteLength > 512
      ) {
        workerScope.postMessage({
          type: "error",
          phase: "run",
          message: "The local prompt must be text no longer than 512 UTF-8 bytes.",
        });
        return;
      }
      const run = runTimedGeneration(
        models.quantized,
        event.data.prompt,
        event.data.maxGeneratedTokens,
      );
      workerScope.postMessage({
        type: "chat-result",
        requestId: event.data.requestId,
        text: run.output.text,
        finishReason: run.output.finishReason,
        tokenCount: run.output.tokenCount,
        durationMs: run.durationMs,
        firstTokenMs: run.firstTokenMs,
        modelDigest: models.quantized.bundleSha256,
      });
      return;
    }

    if (event.data.type === "benchmark") {
      const request = event.data;
      if (
        !["quick", "comparison", "validation", "endurance", "device-stress"].includes(request.mode) ||
        !Number.isSafeInteger(request.runs) ||
        request.runs < 1 ||
        request.runs > 100 ||
        (request.maxGeneratedTokens !== undefined &&
          (!Number.isInteger(request.maxGeneratedTokens) ||
            request.maxGeneratedTokens < 1 ||
            request.maxGeneratedTokens > models.reference.maxGeneratedTokens ||
            request.maxGeneratedTokens > models.quantized.maxGeneratedTokens)) ||
        request.prompts.length < 1 ||
        request.prompts.length > 100 ||
        request.prompts.some(
          (item) =>
            typeof item.prompt !== "string" ||
            new TextEncoder().encode(item.prompt).byteLength > 512,
        )
      ) {
        workerScope.postMessage({
          type: "error",
          phase: "run",
          message: "Benchmark settings exceed the supported local limits.",
        });
        return;
      }

      benchmarkPaused = false;
      benchmarkStopped = false;
      const startedAt = performance.now();
      const referenceDurationMs: number[] = [];
      const quantizedDurationMs: number[] = [];
      const referenceFirstTokenMs: Array<number | null> = [];
      const quantizedFirstTokenMs: Array<number | null> = [];
      const referenceGenerationProfiles: LocalGenerationProfile[] = [];
      const quantizedGenerationProfiles: LocalGenerationProfile[] = [];
      const cases: Array<{
        id: string;
        prompt: string;
        expectedDenominator?: number;
        reference: { text: string | null; finishReason: string; tokenCount: number };
        quantized: { text: string | null; finishReason: string; tokenCount: number };
        referenceFirstTokenMs: number | null;
        quantizedFirstTokenMs: number | null;
        referenceGenerationDurationMs: number;
        quantizedGenerationDurationMs: number;
      }> = [];
      let referenceTokenCount = 0;
      let quantizedTokenCount = 0;
      let changedOutputs = 0;
      let completedRuns = 0;
      const initialPrompt = request.prompts[0].prompt;
      const firstPostLoadReference = runTimedGeneration(
        models.reference,
        initialPrompt,
        request.maxGeneratedTokens,
      );
      const firstPostLoadQuantized = runTimedGeneration(
        models.quantized,
        initialPrompt,
        request.maxGeneratedTokens,
      );
      const warmupReference = runTimedGeneration(
        models.reference,
        initialPrompt,
        request.maxGeneratedTokens,
      );
      const warmupQuantized = runTimedGeneration(
        models.quantized,
        initialPrompt,
        request.maxGeneratedTokens,
      );
      if (
        !firstPostLoadReference.profile ||
        !firstPostLoadQuantized.profile ||
        !warmupReference.profile ||
        !warmupQuantized.profile
      ) {
        throw new Error("Generation profiling did not return a complete warmup profile.");
      }

      for (let index = 0; index < request.runs; index += 1) {
        while (benchmarkPaused && !benchmarkStopped) {
          await yieldToWorkerMessages();
        }
        if (benchmarkStopped) break;

        const promptCase = request.prompts[index % request.prompts.length];
        const referenceRun = runTimedGeneration(
          models.reference,
          promptCase.prompt,
          request.maxGeneratedTokens,
        );
        const reference = referenceRun.output;
        referenceDurationMs.push(referenceRun.durationMs);
        referenceFirstTokenMs.push(referenceRun.firstTokenMs);
        if (referenceRun.profile) {
          referenceGenerationProfiles.push(referenceRun.profile);
        }
        const quantizedRun = runTimedGeneration(
          models.quantized,
          promptCase.prompt,
          request.maxGeneratedTokens,
        );
        const quantized = quantizedRun.output;
        quantizedDurationMs.push(quantizedRun.durationMs);
        quantizedFirstTokenMs.push(quantizedRun.firstTokenMs);
        if (quantizedRun.profile) {
          quantizedGenerationProfiles.push(quantizedRun.profile);
        }
        referenceTokenCount += reference.tokenCount;
        quantizedTokenCount += quantized.tokenCount;
        const changed =
          reference.text !== quantized.text ||
          reference.finishReason !== quantized.finishReason;
        if (changed) changedOutputs += 1;
        cases.push({
          id: promptCase.id,
          prompt: promptCase.prompt,
          expectedDenominator: promptCase.expectedDenominator,
          reference: {
            text: reference.text,
            finishReason: reference.finishReason,
            tokenCount: reference.tokenCount,
          },
          quantized: {
            text: quantized.text,
            finishReason: quantized.finishReason,
            tokenCount: quantized.tokenCount,
          },
          referenceFirstTokenMs: referenceRun.firstTokenMs,
          quantizedFirstTokenMs: quantizedRun.firstTokenMs,
          referenceGenerationDurationMs: referenceRun.durationMs,
          quantizedGenerationDurationMs: quantizedRun.durationMs,
        });
        completedRuns += 1;
        workerScope.postMessage({
          type: "benchmark-progress",
          id: request.id,
          completedRuns,
          requestedRuns: request.runs,
        });
        await yieldToWorkerMessages();
      }

      workerScope.postMessage({
        type: "benchmark-complete",
        id: request.id,
        status: benchmarkStopped ? "stopped" : "complete",
        mode: request.mode,
        requestedRuns: request.runs,
        completedRuns,
        durationMs: performance.now() - startedAt,
        referenceDurationMs,
        quantizedDurationMs,
        referenceFirstTokenMs,
        quantizedFirstTokenMs,
        referenceGenerationProfiles,
        quantizedGenerationProfiles,
        firstPostLoadInferenceMs: {
          reference: firstPostLoadReference.durationMs,
          quantized: firstPostLoadQuantized.durationMs,
        },
        warmupInferenceMs: {
          reference: warmupReference.durationMs,
          quantized: warmupQuantized.durationMs,
        },
        referenceTokenCount,
        quantizedTokenCount,
        changedOutputs,
        cases,
      });
      return;
    }

    if (
      event.data.type !== "compare" ||
      typeof event.data.prompt !== "string" ||
      new TextEncoder().encode(event.data.prompt).byteLength > 512
    ) {
      workerScope.postMessage({
        type: "error",
        phase: "run",
        message: "The model prompt must be text no longer than 512 UTF-8 bytes.",
      });
      return;
    }
    if (
      event.data.maxGeneratedTokens !== undefined &&
      (!Number.isInteger(event.data.maxGeneratedTokens) ||
        event.data.maxGeneratedTokens < 1 ||
        event.data.maxGeneratedTokens > models.reference.maxGeneratedTokens ||
        event.data.maxGeneratedTokens > models.quantized.maxGeneratedTokens)
    ) {
      workerScope.postMessage({
        type: "error",
        phase: "run",
        message: "The runtime patch cannot exceed the verified model generation cap.",
      });
      return;
    }
    const referenceRun = runTimedGeneration(
      models.reference,
      event.data.prompt,
      event.data.maxGeneratedTokens,
    );
    const reference = referenceRun.output;
    const quantizedRun = runTimedGeneration(
      models.quantized,
      event.data.prompt,
      event.data.maxGeneratedTokens,
    );
    const quantized = quantizedRun.output;
    workerScope.postMessage({
      type: "comparison",
      reference: {
        text: reference.text,
        finishReason: reference.finishReason,
        tokenCount: reference.tokenCount,
      },
      quantized: {
        text: quantized.text,
        finishReason: quantized.finishReason,
        tokenCount: quantized.tokenCount,
      },
      referenceDurationMs: referenceRun.durationMs,
      quantizedDurationMs: quantizedRun.durationMs,
      referenceFirstTokenMs: referenceRun.firstTokenMs,
      quantizedFirstTokenMs: quantizedRun.firstTokenMs,
    });
  } catch (error) {
    if (event.data.type === "load") models = null;
    if (event.data.type === "triangle-compare") {
      workerScope.postMessage({
        type: "triangle-error",
        requestId: event.data.requestId,
        message:
          error instanceof Error
            ? error.message
            : "The local triangle inference comparison could not finish.",
      });
      return;
    }
    workerScope.postMessage({
      type: "error",
      phase: event.data.type === "load" ? "load" : "run",
      message:
        error instanceof Error
          ? error.message
          : "The local model comparison could not finish.",
    });
  } finally {
    busy = false;
  }
};

workerScope.postMessage({ type: "ready" });

import {
  computeLinearCpu,
  generateLocalOutput,
  generateLocalOutputWithWebGpu,
  PUBLIC_BPE_BUNDLE_PINS,
  verifyAndLoadPublicBpeBundle,
  WebGpuLinearBackend,
  WEBGPU_LINEAR_LIMITS,
  WEBGPU_LINEAR_TOLERANCE,
  type ArchonBrowserModel,
  type LocalGenerationResult,
  type PublicBpeBundleExpectation,
  type WebGpuGenerationReport,
} from "@workspace/archon-inference/browser";

type WorkerRequest = {
  readonly type: "run";
  readonly baseUrl: string;
  readonly prompt: string;
};

type ModelRun = {
  readonly label: "F32" | "INT8-stored";
  readonly digest: string;
  readonly bundleBytes: number;
  readonly downloadWallMs: number;
  readonly verifiedLoadMs: number | null;
  readonly retainedTensorArrayBytes: number;
  readonly cpuWallMs: number;
  readonly cpu: LocalGenerationResult;
  readonly gpuCold: { result: LocalGenerationResult; report: WebGpuGenerationReport } | null;
  readonly gpuWarm: { result: LocalGenerationResult; report: WebGpuGenerationReport } | null;
  readonly rawOutputAgreementCold: boolean | null;
  readonly rawOutputAgreementWarm: boolean | null;
};

type SyntheticLinearMetrics = {
  readonly status: "passed" | "failed" | "unavailable";
  readonly maxAbsoluteDifference: number | null;
  readonly dispatchMs: number | null;
  readonly readbackMs: number | null;
  readonly inputUploadMs: number | null;
  readonly weightUploadMs: number | null;
  readonly cachedWeightBufferBytes: number | null;
  readonly requestedTransientBufferBytes: number | null;
  readonly weightTileCount: number | null;
};

type SyntheticRow = {
  readonly dimension: number;
  readonly failureReason: string | null;
  readonly f32: SyntheticLinearMetrics;
  readonly int8: SyntheticLinearMetrics;
};

type ForcedChunkingCheck = {
  readonly status: "passed" | "failed" | "unavailable";
  readonly memoryCapBytes: number | null;
  readonly failureReason: string | null;
  readonly f32: SyntheticLinearMetrics;
  readonly int8: SyntheticLinearMetrics;
};

type WorkerResponse =
  | { readonly type: "progress"; readonly message: string }
  | {
      readonly type: "complete";
      readonly adapterStatus: "available" | "unavailable";
      readonly adapterLimits: {
        readonly maxBufferSize: number | null;
        readonly maxStorageBufferBindingSize: number | null;
        readonly maxComputeWorkgroupsPerDimension: number | null;
        readonly maxComputeWorkgroupSizeX: number | null;
        readonly maxComputeInvocationsPerWorkgroup: number | null;
      };
      readonly adapterInitializationMs: number | null;
      readonly adapterUnavailableReason: string | null;
      readonly modelParameterCount: number;
      readonly modelConfig: ArchonBrowserModel["config"];
      readonly kvCachePayloadBytes: number;
      readonly modelRuns: readonly ModelRun[];
      readonly synthetic: readonly SyntheticRow[];
      readonly forcedChunking: ForcedChunkingCheck;
      readonly syntheticLabel: string;
    }
  | { readonly type: "error"; readonly message: string };

type WorkerScope = {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void | Promise<void>) | null;
  postMessage(message: WorkerResponse): void;
};

const workerScope = globalThis as unknown as WorkerScope;
const MAX_PROMPT_BYTES = 512;
const GENERATION_CAP = 4;
const SYNTHETIC_DIMENSIONS = [1, 3, 4, 5, 16, 32, 64, 128, 256, 512, 1024] as const;
const SYNTHETIC_SEED = 15_122_026;

function safeError(error: unknown): string {
  return error instanceof Error ? error.message : "The local verification run failed.";
}

function sameRawOutput(left: LocalGenerationResult, right: LocalGenerationResult): boolean {
  return (
    left.text === right.text &&
    left.finishReason === right.finishReason &&
    left.tokenCount === right.tokenCount &&
    left.tokenIds.length === right.tokenIds.length &&
    left.tokenIds.every((value, index) => value === right.tokenIds[index])
  );
}

function deterministicValues(count: number, seed: number): Float32Array {
  let state = seed >>> 0;
  const values = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    values[index] = Math.fround((state / 0x1_0000_0000 - 0.5) * 0.2);
  }
  return values;
}

function syntheticInt8Weights(
  dimension: number,
  seed: number,
): { kind: "rowwise-int8"; values: Int8Array; scales: Float32Array } {
  let state = seed >>> 0;
  const values = new Int8Array(dimension * dimension);
  for (let index = 0; index < values.length; index += 1) {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    values[index] = (state & 255) - 128;
  }
  const scales = Float32Array.from(
    { length: dimension },
    (_, row) => Math.fround(0.0005 + (row % 13) * 0.00005),
  );
  return { kind: "rowwise-int8", values, scales };
}

function parameterCount(model: ArchonBrowserModel): number {
  let count = 0;
  for (const tensor of model.tensors.values()) {
    count += tensor instanceof Float32Array ? tensor.length : tensor.values.length;
  }
  // The public tied output projection aliases token_embedding.weight and is counted once.
  return count;
}

function retainedTensorBytes(model: ArchonBrowserModel): number {
  let bytes = 0;
  for (const tensor of model.tensors.values()) {
    bytes +=
      tensor instanceof Float32Array
        ? tensor.byteLength
        : tensor.values.byteLength + tensor.scales.byteLength;
  }
  return bytes;
}

function summarizeSynthetic(
  actual: Awaited<ReturnType<WebGpuLinearBackend["linear"]>>,
  reference: Float32Array,
  backend: WebGpuLinearBackend,
): SyntheticRow["f32"] {
  let maxAbsoluteDifference = 0;
  let passed = actual.output.length === reference.length;
  for (let index = 0; passed && index < reference.length; index += 1) {
    if (!Number.isFinite(actual.output[index]) || !Number.isFinite(reference[index])) {
      passed = false;
      break;
    }
    const difference = Math.abs(actual.output[index] - reference[index]);
    maxAbsoluteDifference = Math.max(maxAbsoluteDifference, difference);
    if (
      difference >
      WEBGPU_LINEAR_TOLERANCE.absolute +
        WEBGPU_LINEAR_TOLERANCE.relative * Math.abs(reference[index])
    ) {
      passed = false;
    }
  }
  return {
    status: passed ? "passed" : "failed",
    maxAbsoluteDifference,
    dispatchMs: actual.timings.dispatchWaitMs,
    readbackMs: actual.timings.readbackMs,
    inputUploadMs: actual.timings.inputUploadMs,
    weightUploadMs: actual.timings.weightUploadMs,
    cachedWeightBufferBytes: backend.cachedWeightBufferBytes,
    requestedTransientBufferBytes: actual.transientBufferBytes,
    weightTileCount: actual.weightTileCount,
  };
}

function emptyLinearMetrics(
  status: "failed" | "unavailable",
  cachedWeightBufferBytes: number | null,
): SyntheticLinearMetrics {
  return {
    status,
    maxAbsoluteDifference: null,
    dispatchMs: null,
    readbackMs: null,
    inputUploadMs: null,
    weightUploadMs: null,
    cachedWeightBufferBytes,
    requestedTransientBufferBytes: null,
    weightTileCount: null,
  };
}

workerScope.onmessage = async (event) => {
  let backend: WebGpuLinearBackend | null = null;
  try {
    const { baseUrl, prompt } = event.data;
    if (
      typeof prompt !== "string" ||
      new TextEncoder().encode(prompt).byteLength < 1 ||
      new TextEncoder().encode(prompt).byteLength > MAX_PROMPT_BYTES
    ) {
      throw new RangeError("Enter a prompt between 1 and 512 UTF-8 bytes.");
    }
    const workerLocation = new URL((globalThis as { location?: Location }).location?.href ?? "https://localhost/");
    const base = new URL(baseUrl, workerLocation);
    if (base.origin !== workerLocation.origin) {
      throw new Error("Model downloads must remain on this site; external URLs are rejected.");
    }
    const pinnedFiles = [
      PUBLIC_BPE_BUNDLE_PINS.reference,
      PUBLIC_BPE_BUNDLE_PINS.quantized,
    ] as const;
    workerScope.postMessage({
      type: "progress",
      message: "Downloading the two pinned public model files after your request.",
    });
    const loaded = await Promise.all(
      pinnedFiles.map(async (pin) => {
        const downloadStarted = performance.now();
        const url = new URL(`models/${pin.file}`, base);
        const response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
        if (!response.ok) throw new Error(`Pinned model request returned HTTP ${response.status}.`);
        const bytes = await response.arrayBuffer();
        const downloadWallMs = performance.now() - downloadStarted;
        const expectation: PublicBpeBundleExpectation = {
          bytes: pin.bytes,
          sha256: pin.sha256,
          quantization: pin.quantization,
        };
        let loadProfile:
          | {
              inputBytes: number;
              modelTensorArrayBytes: number;
              totalMs: number;
            }
          | undefined;
        const model = await verifyAndLoadPublicBpeBundle(
          bytes,
          expectation,
          (profile) => {
            loadProfile = {
              inputBytes: profile.inputBytes,
              modelTensorArrayBytes: profile.modelTensorArrayBytes,
              totalMs: profile.totalMs,
            };
          },
        );
        return {
          model,
          loadProfile,
          pin,
          downloadWallMs,
          verifiedLoadMs: loadProfile?.totalMs ?? null,
        };
      }),
    );

    workerScope.postMessage({
      type: "progress",
      message: "Attempting a real WebGPU adapter and reading its reported limits.",
    });
    let adapterUnavailableReason: string | null = null;
    try {
      backend = await WebGpuLinearBackend.create();
    } catch (error) {
      adapterUnavailableReason = safeError(error);
    }
    const adapterLimits = backend
      ? backend.limits
      : {
          maxBufferSize: null,
          maxStorageBufferBindingSize: null,
          maxComputeWorkgroupsPerDimension: null,
          maxComputeWorkgroupSizeX: null,
          maxComputeInvocationsPerWorkgroup: null,
        };
    const adapterInitializationMs = backend?.initializationMs ?? null;

    const modelRuns: ModelRun[] = [];
    for (const entry of loaded) {
      workerScope.postMessage({
        type: "progress",
        message: `Running the CPU reference and optional WGSL forward path for ${entry.model.quantization}.`,
      });
      const cpuStartedAt = performance.now();
      const cpu = generateLocalOutput(entry.model, prompt, {
        maxGeneratedTokens: GENERATION_CAP,
      });
      const cpuWallMs = performance.now() - cpuStartedAt;
      if (!backend) {
        modelRuns.push({
          label: entry.model.quantization === "float32" ? "F32" : "INT8-stored",
          digest: entry.model.bundleSha256,
          bundleBytes: entry.pin.bytes,
          downloadWallMs: entry.downloadWallMs,
          verifiedLoadMs: entry.verifiedLoadMs,
          retainedTensorArrayBytes:
            entry.loadProfile?.modelTensorArrayBytes ?? retainedTensorBytes(entry.model),
          cpuWallMs,
          cpu,
          gpuCold: null,
          gpuWarm: null,
          rawOutputAgreementCold: null,
          rawOutputAgreementWarm: null,
        });
        continue;
      }
      const gpuCold = await generateLocalOutputWithWebGpu(entry.model, prompt, {
        maxGeneratedTokens: GENERATION_CAP,
        backend,
      });
      const gpuWarm = backend.isAvailable
        ? await generateLocalOutputWithWebGpu(entry.model, prompt, {
            maxGeneratedTokens: GENERATION_CAP,
            backend,
          })
        : null;
      modelRuns.push({
        label: entry.model.quantization === "float32" ? "F32" : "INT8-stored",
        digest: entry.model.bundleSha256,
        bundleBytes: entry.pin.bytes,
          downloadWallMs: entry.downloadWallMs,
          verifiedLoadMs: entry.verifiedLoadMs,
        retainedTensorArrayBytes:
          entry.loadProfile?.modelTensorArrayBytes ?? retainedTensorBytes(entry.model),
        cpuWallMs,
        cpu,
        gpuCold,
        gpuWarm,
        rawOutputAgreementCold:
          gpuCold.report.backendStatus === "actual-dispatch-parity-passed"
            ? sameRawOutput(cpu, gpuCold.result)
            : null,
        rawOutputAgreementWarm:
          gpuWarm?.report.backendStatus === "actual-dispatch-parity-passed"
            ? sameRawOutput(cpu, gpuWarm.result)
            : null,
      });
    }

    const synthetic: SyntheticRow[] = [];
    if (backend?.isAvailable) {
      workerScope.postMessage({
        type: "progress",
        message: "The verified model comparison finished; running bounded synthetic matrix shapes.",
      });
      for (const dimension of SYNTHETIC_DIMENSIONS) {
        if (!backend.isAvailable) {
          synthetic.push({
            dimension,
            failureReason:
              "Stopped because the backend became unavailable after an earlier failure.",
            f32: emptyLinearMetrics("unavailable", backend.cachedWeightBufferBytes),
            int8: emptyLinearMetrics("unavailable", backend.cachedWeightBufferBytes),
          });
          continue;
        }
        try {
          const input = deterministicValues(2 * dimension, SYNTHETIC_SEED + dimension);
          const f32 = deterministicValues(
            dimension * dimension,
            SYNTHETIC_SEED + dimension * 3,
          );
          const f32Cpu = computeLinearCpu(input, 2, dimension, dimension, f32);
          const f32Gpu = await backend.linear(input, 2, dimension, dimension, f32);
          const int8 = syntheticInt8Weights(
            dimension,
            SYNTHETIC_SEED + dimension * 7,
          );
          const int8Cpu = computeLinearCpu(input, 2, dimension, dimension, int8);
          const int8Gpu = await backend.linear(input, 2, dimension, dimension, int8);
          synthetic.push({
            dimension,
            failureReason: null,
            f32: summarizeSynthetic(f32Gpu, f32Cpu, backend),
            int8: summarizeSynthetic(int8Gpu, int8Cpu, backend),
          });
        } catch (error) {
          synthetic.push({
            dimension,
            failureReason: safeError(error),
            f32: emptyLinearMetrics("failed", backend.cachedWeightBufferBytes),
            int8: emptyLinearMetrics("failed", backend.cachedWeightBufferBytes),
          });
        }
      }
    } else {
      for (const dimension of SYNTHETIC_DIMENSIONS) {
        synthetic.push({
          dimension,
          failureReason: adapterUnavailableReason,
          f32: emptyLinearMetrics("unavailable", null),
          int8: emptyLinearMetrics("unavailable", null),
        });
      }
    }

    let forcedChunking: ForcedChunkingCheck = {
      status: "unavailable",
      memoryCapBytes: null,
      failureReason: adapterUnavailableReason ?? "No usable WebGPU device is available.",
      f32: emptyLinearMetrics("unavailable", null),
      int8: emptyLinearMetrics("unavailable", null),
    };
    if (backend?.isAvailable) {
      let cappedBackend: WebGpuLinearBackend | null = null;
      try {
        cappedBackend = await WebGpuLinearBackend.create({ memoryCapBytes: 128 });
        const width = 5;
        const input = deterministicValues(width, SYNTHETIC_SEED + 5);
        const f32Weights = deterministicValues(
          width * width,
          SYNTHETIC_SEED + 20,
        );
        const f32Reference = computeLinearCpu(input, 1, width, width, f32Weights);
        const f32Actual = await cappedBackend.linear(
          input,
          1,
          width,
          width,
          f32Weights,
        );
        const int8Weights = syntheticInt8Weights(width, SYNTHETIC_SEED + 35);
        const int8Reference = computeLinearCpu(input, 1, width, width, int8Weights);
        const int8Actual = await cappedBackend.linear(
          input,
          1,
          width,
          width,
          int8Weights,
        );
        const f32 = summarizeSynthetic(f32Actual, f32Reference, cappedBackend);
        const int8 = summarizeSynthetic(int8Actual, int8Reference, cappedBackend);
        const f32Tiled =
          f32.weightTileCount === width &&
          (f32.requestedTransientBufferBytes ?? Infinity) <= 128;
        const int8Tiled =
          (int8.weightTileCount ?? 0) > 1 &&
          (int8.requestedTransientBufferBytes ?? Infinity) <= 128;
        const status =
          f32.status === "passed" &&
          int8.status === "passed" &&
          f32Tiled &&
          int8Tiled
            ? "passed"
            : "failed";
        forcedChunking = {
          status,
          memoryCapBytes: 128,
          failureReason:
            status === "passed"
              ? null
              : `F32 tiles=${f32.weightTileCount}; INT8 tiles=${int8.weightTileCount}; transient=${f32.requestedTransientBufferBytes}/${int8.requestedTransientBufferBytes} bytes.`,
          f32,
          int8,
        };
      } catch (error) {
        forcedChunking = {
          status: "failed",
          memoryCapBytes: 128,
          failureReason: safeError(error),
          f32: emptyLinearMetrics("failed", cappedBackend?.cachedWeightBufferBytes ?? null),
          int8: emptyLinearMetrics("failed", cappedBackend?.cachedWeightBufferBytes ?? null),
        };
      } finally {
        cappedBackend?.destroy();
      }
    }

    const firstModel = loaded[0].model;
    const kvCachePayloadBytes =
      firstModel.config.layers *
      2 *
      firstModel.config.contextLength *
      firstModel.config.keyValueHeads *
      firstModel.config.headDimension *
      Float32Array.BYTES_PER_ELEMENT;
    const response: WorkerResponse = {
      type: "complete",
      adapterStatus: adapterInitializationMs === null ? "unavailable" : "available",
      adapterLimits,
      adapterInitializationMs,
      adapterUnavailableReason,
      modelParameterCount: parameterCount(firstModel),
      modelConfig: firstModel.config,
      kvCachePayloadBytes,
      modelRuns,
      synthetic,
      forcedChunking,
      syntheticLabel: `Synthetic untrained matrices; deterministic seed ${SYNTHETIC_SEED}; row count 2; tail widths 1, 3, 4, 5, then widths 16, 32, 64, 128, 256, 512, 1024; maximum matrix weight elements ${WEBGPU_LINEAR_LIMITS.maxWeightElements}.`,
    };
    workerScope.postMessage(response);
  } catch (error) {
    workerScope.postMessage({ type: "error", message: safeError(error) });
  } finally {
    backend?.destroy();
  }
};

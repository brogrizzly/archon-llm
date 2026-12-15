import { Fragment, useEffect, useRef, useState } from "react";
import type { LocalGenerationResult, WebGpuGenerationReport } from "@workspace/archon-inference/browser";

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

type CompleteResult = {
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
  readonly modelConfig: {
    readonly layers: number;
    readonly hiddenSize: number;
    readonly intermediateSize: number;
    readonly attentionHeads: number;
    readonly keyValueHeads: number;
    readonly headDimension: number;
    readonly vocabularySize: number;
    readonly contextLength: number;
  };
  readonly kvCachePayloadBytes: number;
  readonly modelRuns: readonly ModelRun[];
  readonly synthetic: readonly SyntheticRow[];
  readonly forcedChunking: {
    readonly status: "passed" | "failed" | "unavailable";
    readonly memoryCapBytes: number | null;
    readonly failureReason: string | null;
    readonly f32: SyntheticLinearMetrics;
    readonly int8: SyntheticLinearMetrics;
  };
  readonly syntheticLabel: string;
};

type WorkerResponse =
  | { readonly type: "progress"; readonly message: string }
  | CompleteResult
  | { readonly type: "error"; readonly message: string };

const DEFAULT_PROMPT = "A point moves from (0, 0) to (3, 4). What is the distance?";

function number(value: number | null | undefined, digits = 3): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  return `${value.toFixed(digits)} ms`;
}

function bytes(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  return `${new Intl.NumberFormat("en-US").format(value)} bytes`;
}

function outputText(value: string | null): string {
  return value === null ? "[output is not valid UTF-8]" : value || "[empty output]";
}

function isComplete(value: WorkerResponse): value is CompleteResult {
  return value.type === "complete";
}

export function WebGpuForwardLab() {
  const workerRef = useRef<Worker | null>(null);
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<CompleteResult | null>(null);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    [],
  );

  const run = () => {
    const promptBytes = new TextEncoder().encode(prompt).byteLength;
    if (promptBytes < 1 || promptBytes > 512) {
      setError("Enter a prompt between 1 and 512 UTF-8 bytes.");
      return;
    }
    workerRef.current?.terminate();
    const worker = new Worker(
      new URL("../workers/webgpu-forward-verification-worker.ts", import.meta.url),
      { type: "module" },
    );
    workerRef.current = worker;
    setBusy(true);
    setProgress("Starting local verification.");
    setError("");
    setResult(null);
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      if (message.type === "progress") {
        setProgress(message.message);
        return;
      }
      worker.terminate();
      workerRef.current = null;
      setBusy(false);
      setProgress("");
      if (message.type === "error") {
        setError(message.message);
        return;
      }
      if (isComplete(message)) setResult(message);
    };
    worker.onerror = (event) => {
      worker.terminate();
      workerRef.current = null;
      setBusy(false);
      setProgress("");
      setError(event.message || "The local verification worker failed.");
    };
    worker.postMessage({
      type: "run",
      baseUrl: new URL(import.meta.env.BASE_URL, window.location.href).href,
      prompt,
    });
  };

  const cancel = () => {
    workerRef.current?.terminate();
    workerRef.current = null;
    setBusy(false);
    setProgress("Cancelled locally. The verification worker was terminated.");
  };

  const exportResult = () => {
    if (!result) return;
    const record = {
      schema: "archon-webgpu-forward-verification-v1",
      recordedAt: new Date().toISOString(),
      prompt,
      accuracy: "not evaluated",
      result,
      limits: {
        rawOutputAgreementIsNotAccuracy: true,
        syntheticRowsAreUntrainedMatrices: true,
        noPhysicalDeviceOrEnergyMeasurement: true,
      },
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "archon-webgpu-forward-verification.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="webgpu-forward-lab"
      tabIndex={-1}
      className="mx-auto max-w-[1120px] scroll-mt-32 px-5 pb-10 md:px-12"
      aria-labelledby="webgpu-forward-title"
      data-testid="webgpu-forward-lab"
    >
      <div className="rounded-sm border border-morgan-yellow/70 bg-morgan-panel p-5 sm:p-7">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
          Opt-in local test · real browser WebGPU API
        </p>
        <h2 id="webgpu-forward-title" className="mt-2 text-2xl font-bold sm:text-3xl">
          WebGPU forward-path verification
        </h2>
        <div
          className="mt-4 border-2 border-morgan-yellow bg-[#0b0e11] p-4 text-base font-bold leading-7 text-morgan-yellow"
          role="note"
          data-testid="webgpu-forward-disclaimer"
        >
          Optional local compute only · CPU reference retained · not an energy or physical iPhone test.
        </div>
        <p className="mt-3 max-w-4xl text-sm leading-6 text-morgan-muted">
          After you press Run, this worker retrieves and verifies the pinned 94,528-parameter public BPE files from this site. It runs the existing CPU inference and an opt-in mixed forward path: WGSL performs actual model matrix projections while normalization, attention, activation, and token selection remain on JavaScript CPU. Each GPU projection is compared to the independent CPU projection; an error, device loss, or parity miss disables WebGPU and continues on CPU. It does not change MathCore, ProofGate, Ledger, model weights, or training.
        </p>
        <p className="mt-2 max-w-4xl text-sm leading-6 text-morgan-muted">
          The kernel reads F32 weights directly or decodes signed row-wise INT8 bytes and scales on demand, accumulating in WGSL FP32. It does not expand the full INT8 model to FP32. The comparison intentionally mirrors every projection on CPU for correctness, so GPU wall time is not a speedup measure.
        </p>

        <label className="mt-5 grid gap-2 text-sm font-semibold" htmlFor="webgpu-forward-prompt">
          Prompt · at most 512 UTF-8 bytes
          <textarea
            id="webgpu-forward-prompt"
            className="min-h-24 w-full border border-morgan-line bg-morgan-page px-3 py-2 font-normal text-morgan-ink"
            value={prompt}
            maxLength={512}
            onChange={(event) => setPrompt(event.currentTarget.value)}
            aria-describedby="webgpu-forward-prompt-help"
            data-testid="input-webgpu-forward-prompt"
          />
        </label>
        <p id="webgpu-forward-prompt-help" className="mt-1 text-sm text-morgan-muted">
          The browser does not save or upload this prompt. Exported JSON includes it and the raw outputs.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            className="min-h-12 border-2 border-morgan-yellow bg-morgan-yellow px-5 py-3 font-bold text-[#0B0E11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-morgan-yellow disabled:cursor-not-allowed disabled:opacity-60"
            onClick={run}
            disabled={busy}
            data-testid="button-run-webgpu-forward"
          >
            {busy ? "Running local checks…" : "Run WebGPU verification"}
          </button>
          {busy && (
            <button
              type="button"
              className="min-h-12 border border-morgan-line px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
              onClick={cancel}
              data-testid="button-cancel-webgpu-forward"
            >
              Cancel and stop worker
            </button>
          )}
          {result && (
            <button
              type="button"
              className="min-h-12 border border-morgan-line px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
              onClick={exportResult}
              data-testid="button-export-webgpu-forward"
            >
              Export JSON evidence
            </button>
          )}
        </div>
        {progress && (
          <p className="mt-3 text-sm" role="status" aria-live="polite" data-testid="status-webgpu-forward-progress">
            {progress}
          </p>
        )}
        {error && (
          <p className="mt-3 border-l-4 border-morgan-coral bg-[#211419] p-3 text-sm font-semibold text-morgan-ink" role="alert" data-testid="error-webgpu-forward">
            {error}
          </p>
        )}
        {result && (
          <div className="mt-6 space-y-5" data-testid="result-webgpu-forward" aria-live="polite">
            <section className="border border-morgan-line p-4" aria-labelledby="webgpu-adapter-title">
              <h3 id="webgpu-adapter-title" className="text-lg font-bold">Adapter and execution status</h3>
              <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[15rem_1fr]">
                <dt>Real adapter request</dt>
                <dd>{result.adapterStatus === "available" ? "Available · browser returned a device" : "Unavailable · no GPU dispatch claimed"}</dd>
                <dt>Initialization wall time</dt><dd>{number(result.adapterInitializationMs)}</dd>
                <dt>maxBufferSize</dt><dd>{bytes(result.adapterLimits.maxBufferSize)}</dd>
                <dt>maxStorageBufferBindingSize</dt><dd>{bytes(result.adapterLimits.maxStorageBufferBindingSize)}</dd>
                <dt>maxComputeWorkgroupsPerDimension</dt>
                <dd>{result.adapterLimits.maxComputeWorkgroupsPerDimension ?? "N/A"}</dd>
                <dt>maxComputeWorkgroupSizeX</dt><dd>{result.adapterLimits.maxComputeWorkgroupSizeX ?? "N/A"}</dd>
                <dt>maxComputeInvocationsPerWorkgroup</dt><dd>{result.adapterLimits.maxComputeInvocationsPerWorkgroup ?? "N/A"}</dd>
                <dt>Unavailable reason</dt><dd>{result.adapterUnavailableReason ?? "None reported"}</dd>
              </dl>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                A returned WebGPU device and completed dispatch are reported separately. Browser limits do not prove a physical GPU, iPhone support, or production performance.
              </p>
            </section>

            <section className="border border-morgan-line p-4" aria-labelledby="webgpu-model-results-title">
              <h3 id="webgpu-model-results-title" className="text-lg font-bold">
                Actual public model · {result.modelParameterCount.toLocaleString()} parameters
              </h3>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                Context {result.modelConfig.contextLength}; hidden width {result.modelConfig.hiddenSize}; intermediate width {result.modelConfig.intermediateSize}; KV cache payload {bytes(result.kvCachePayloadBytes)} derived from the current CPU cache arrays. Accuracy was not scored.
              </p>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {result.modelRuns.map((run) => {
                  const report = run.gpuWarm?.report ?? run.gpuCold?.report ?? null;
                  return (
                    <article key={run.label} className="min-w-0 border border-morgan-line bg-morgan-page p-4" data-testid={`webgpu-model-${run.label.toLowerCase()}`}>
                      <h4 className="text-lg font-bold">{run.label}</h4>
                      <dl className="mt-3 grid gap-x-3 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
                        <dt>Verified file bytes</dt><dd>{bytes(run.bundleBytes)}</dd>
                        <dt>Model response download time</dt><dd>{number(run.downloadWallMs)}</dd>
                        <dt>Hash, layout, and tensor-load time</dt><dd>{number(run.verifiedLoadMs)}</dd>
                        <dt>Model digest</dt><dd className="break-all font-mono text-xs">{run.digest}</dd>
                        <dt>Retained CPU tensor arrays</dt><dd>{bytes(run.retainedTensorArrayBytes)}</dd>
                        <dt>CPU full-run wall time</dt><dd>{number(run.cpuWallMs)}</dd>
                        <dt>Compiled WGSL pipelines</dt><dd>{report?.compiledPipelineCount ?? "Not compiled"}</dd>
                        <dt>Projection dispatches</dt><dd>{report?.dispatchCount ?? "No adapter/dispatch"}</dd>
                        <dt>Parity-checked projections</dt><dd>{report ? `${report.verifiedProjectionCount}/${report.dispatchCount}` : "N/A"}</dd>
                        <dt>Max projection absolute difference</dt><dd>{report ? report.maxAbsoluteDifference.toExponential(3) : "N/A"}</dd>
                        <dt>Max projection relative difference</dt><dd>{report ? report.maxRelativeDifference.toExponential(3) : "N/A"}</dd>
                        <dt>Final logits max absolute difference</dt><dd>{report ? report.finalLogitsMaxAbsoluteDifference.toExponential(3) : "N/A"}</dd>
                        <dt>Preregistered tolerance</dt><dd>{report ? `abs ${report.tolerance.absolute}; rel ${report.tolerance.relative}` : "Not run"}</dd>
                        <dt>Cold mixed-run wall time</dt><dd>{number(run.gpuCold?.report.generationWallMs)}</dd>
                        <dt>Warm mixed-run wall time</dt><dd>{number(run.gpuWarm?.report.generationWallMs)}</dd>
                        <dt>Cold pipeline compile wall</dt><dd>{number(run.gpuCold?.report.pipelineCompileMs)}</dd>
                        <dt>Warm pipeline compile wall</dt><dd>{number(run.gpuWarm?.report.pipelineCompileMs)}</dd>
                <dt>Cold input buffer upload</dt><dd>{number(run.gpuCold?.report.inputUploadMs)}</dd>
                <dt>Cold weight packing/upload</dt><dd>{number(run.gpuCold?.report.weightUploadMs)}</dd>
                <dt>Cold dispatch + queue completion</dt><dd>{number(run.gpuCold?.report.dispatchWaitMs)}</dd>
                <dt>Cold readback + map wait</dt><dd>{number(run.gpuCold?.report.readbackMs)}</dd>
                <dt>Warm input buffer upload</dt><dd>{number(run.gpuWarm?.report.inputUploadMs)}</dd>
                <dt>Warm weight packing/upload</dt><dd>{number(run.gpuWarm?.report.weightUploadMs)}</dd>
                <dt>Warm dispatch + queue completion</dt><dd>{number(run.gpuWarm?.report.dispatchWaitMs)}</dd>
                <dt>Warm readback + map wait</dt><dd>{number(run.gpuWarm?.report.readbackMs)}</dd>
                        <dt>Cached device weight buffers</dt><dd>{bytes(report?.cachedWeightBufferBytes)}</dd>
                        <dt>Largest requested transient buffers</dt><dd>{bytes(report?.maxTransientBufferBytes)}</dd>
                        <dt>Cold raw token/text agreement</dt>
                        <dd>{run.rawOutputAgreementCold === null ? "N/A · no GPU run" : run.rawOutputAgreementCold ? "Exact match" : "Different raw output"}</dd>
                        <dt>Warm raw token/text agreement</dt>
                        <dd>{run.rawOutputAgreementWarm === null ? "N/A · no GPU run" : run.rawOutputAgreementWarm ? "Exact match" : "Different raw output"}</dd>
                        <dt>Backend status</dt><dd>{report?.backendStatus ?? "Unavailable"}</dd>
                      </dl>
                      {report?.fallbackReason && (
                        <p className="mt-3 border-l-4 border-morgan-coral bg-[#211419] p-3 text-sm" role="status">
                          CPU fallback: {report.fallbackReason}
                        </p>
                      )}
                      <details className="mt-4 border-t border-morgan-line pt-3">
                        <summary className="min-h-11 cursor-pointer font-semibold text-morgan-cyan underline underline-offset-4">
                          Show session-only raw outputs
                        </summary>
                        <div className="mt-3 grid gap-3 text-sm">
                          <div><h5 className="font-semibold">CPU reference</h5><pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words border border-morgan-line p-3 font-mono text-xs">{outputText(run.cpu.text)}</pre></div>
                          {run.gpuCold && (
                            <div><h5 className="font-semibold">Cold mixed forward path</h5><pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words border border-morgan-line p-3 font-mono text-xs">{outputText(run.gpuCold.result.text)}</pre></div>
                          )}
                          {run.gpuWarm && (
                            <div><h5 className="font-semibold">Warm mixed forward path</h5><pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words border border-morgan-line p-3 font-mono text-xs">{outputText(run.gpuWarm.result.text)}</pre></div>
                          )}
                        </div>
                      </details>
                    </article>
                  );
                })}
              </div>
              <p className="mt-4 text-sm leading-6 text-morgan-muted">
                Cold/warm mixed-run wall times include CPU mirror calculations used for per-projection parity. Dispatch wait is browser wall time awaiting queue completion, not a GPU timestamp. Readback includes buffer copy/map wait. The shown weight-buffer byte counts describe app-requested buffers, not total VRAM/process memory; driver allocation, activations, KV caches outside the listed CPU payload, and allocator overhead are not observable here. Exact raw agreement is not correctness.
              </p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                A projection passes when each finite value satisfies |GPU − CPU| ≤ absoluteTolerance + relativeTolerance × |CPU|. The maximum relative-difference field is a diagnostic and can exceed 1e-4 for near-zero CPU values while the combined test passes. Non-finite reference or GPU outputs do not pass.
              </p>
            </section>

            <section className="border border-morgan-line p-4" aria-labelledby="webgpu-synthetic-title">
              <h3 id="webgpu-synthetic-title" className="text-lg font-bold">Bounded matrix scaling ladder</h3>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">{result.syntheticLabel}</p>
              <div className="mt-3 max-w-full overflow-x-auto" role="region" aria-label="Synthetic WebGPU matrix scaling results" tabIndex={0}>
                <table className="w-full min-w-[76rem] border-collapse text-left text-xs sm:text-sm">
                  <caption className="sr-only">Synthetic F32 and packed INT8 matrix shapes compared with the CPU projection.</caption>
                  <thead><tr>
                    <th className="border-b border-morgan-line p-2" scope="col">Matrix width</th>
                    <th className="border-b border-morgan-line p-2" scope="col">F32 parity</th>
                    <th className="border-b border-morgan-line p-2" scope="col">F32 input upload</th>
                    <th className="border-b border-morgan-line p-2" scope="col">F32 weight upload</th>
                    <th className="border-b border-morgan-line p-2" scope="col">F32 dispatch</th>
                    <th className="border-b border-morgan-line p-2" scope="col">INT8 parity</th>
                    <th className="border-b border-morgan-line p-2" scope="col">INT8 input upload</th>
                    <th className="border-b border-morgan-line p-2" scope="col">INT8 weight upload</th>
                    <th className="border-b border-morgan-line p-2" scope="col">INT8 dispatch</th>
                    <th className="border-b border-morgan-line p-2" scope="col">Cumulative cached weights</th>
                  </tr></thead>
                  <tbody>{result.synthetic.map((row) => (
                    <Fragment key={row.dimension}>
                      <tr data-testid={`webgpu-synthetic-row-${row.dimension}`}>
                        <th className="border-b border-morgan-line p-2" scope="row">{row.dimension} × {row.dimension}</th>
                        <td className="border-b border-morgan-line p-2">{row.f32.status}{row.f32.weightTileCount === null ? "" : ` · ${row.f32.weightTileCount} weight tile(s)`}{row.f32.maxAbsoluteDifference === null ? "" : ` · max |Δ| ${row.f32.maxAbsoluteDifference.toExponential(2)}`}</td>
                        <td className="border-b border-morgan-line p-2">{number(row.f32.inputUploadMs)}</td>
                        <td className="border-b border-morgan-line p-2">{number(row.f32.weightUploadMs)}</td>
                        <td className="border-b border-morgan-line p-2">{number(row.f32.dispatchMs)}</td>
                        <td className="border-b border-morgan-line p-2">{row.int8.status}{row.int8.weightTileCount === null ? "" : ` · ${row.int8.weightTileCount} weight tile(s)`}{row.int8.maxAbsoluteDifference === null ? "" : ` · max |Δ| ${row.int8.maxAbsoluteDifference.toExponential(2)}`}</td>
                        <td className="border-b border-morgan-line p-2">{number(row.int8.inputUploadMs)}</td>
                        <td className="border-b border-morgan-line p-2">{number(row.int8.weightUploadMs)}</td>
                        <td className="border-b border-morgan-line p-2">{number(row.int8.dispatchMs)}</td>
                        <td className="border-b border-morgan-line p-2">{bytes(Math.max(row.f32.cachedWeightBufferBytes ?? 0, row.int8.cachedWeightBufferBytes ?? 0))}</td>
                      </tr>
                      {row.failureReason && (
                        <tr>
                          <td className="border-b border-morgan-line p-2 text-morgan-coral" colSpan={10}>
                            {row.dimension} × {row.dimension} stopped: {row.failureReason}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}</tbody>
                </table>
              </div>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                These deterministic matrices are synthetic and untrained, not larger Archon models. Each INT8 case uses signed row-wise bytes and per-row scales, decoded during WGSL computation. No 2B allocation is attempted. A failed or unavailable stage is shown as such; no timing is filled in.
              </p>
              <div className="mt-5 border border-morgan-line bg-morgan-page p-4" data-testid="webgpu-forced-chunking">
                <h4 className="font-semibold">Forced output-row chunking check · {result.forcedChunking.status}</h4>
                <p className="mt-2 text-sm leading-6 text-morgan-muted">
                  {result.forcedChunking.memoryCapBytes === null
                    ? "N/A: no WebGPU dispatch was available."
                    : `Runs on the browser device with a stricter ${bytes(result.forcedChunking.memoryCapBytes)} application buffer cap; the device’s actual limits remain listed above. This verifies row-wise chunk uploads on 5 × 5 synthetic matrices, not a larger trained model.`}
                </p>
                <dl className="mt-3 grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[16rem_1fr]">
                  <dt>F32 output weight tiles</dt>
                  <dd data-testid="webgpu-forced-f32">{result.forcedChunking.f32.weightTileCount ?? "N/A"} · parity {result.forcedChunking.f32.status} · max difference {result.forcedChunking.f32.maxAbsoluteDifference === null ? "N/A" : result.forcedChunking.f32.maxAbsoluteDifference.toExponential(3)}</dd>
                  <dt>F32 largest requested transient buffers</dt><dd data-testid="webgpu-forced-f32-bytes">{bytes(result.forcedChunking.f32.requestedTransientBufferBytes)}</dd>
                  <dt>INT8 output weight tiles</dt>
                  <dd data-testid="webgpu-forced-int8">{result.forcedChunking.int8.weightTileCount ?? "N/A"} · parity {result.forcedChunking.int8.status} · max difference {result.forcedChunking.int8.maxAbsoluteDifference === null ? "N/A" : result.forcedChunking.int8.maxAbsoluteDifference.toExponential(3)}</dd>
                  <dt>INT8 largest requested transient buffers</dt><dd data-testid="webgpu-forced-int8-bytes">{bytes(result.forcedChunking.int8.requestedTransientBufferBytes)}</dd>
                </dl>
                {result.forcedChunking.failureReason && (
                  <p className="mt-3 border-l-4 border-morgan-coral p-3 text-sm" role="status">
                    {result.forcedChunking.failureReason}
                  </p>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </section>
  );
}

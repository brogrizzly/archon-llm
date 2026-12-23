import { Download, Play, Square } from "lucide-react";
import {
  EFFICIENCY_LAB_CONFIG,
  type EfficiencyFamily,
  type EfficiencyLabRecord,
  type EfficiencyPairResult,
} from "@/lib/efficiency-lab-contract";
import {
  createEfficiencyExport,
} from "@/lib/efficiency-lab-contract";
import type { PublicBpeBundleLoadProfile } from "@workspace/archon-inference/browser";

interface EfficiencyLabPanelProps {
  readonly workerReady: boolean;
  readonly otherJobActive: boolean;
  readonly running: boolean;
  readonly cancelling: boolean;
  readonly progress: readonly EfficiencyPairResult[] | null;
  readonly record: EfficiencyLabRecord | null;
  readonly error: string | null;
  readonly referenceLoadProfile: PublicBpeBundleLoadProfile | null;
  readonly quantizedLoadProfile: PublicBpeBundleLoadProfile | null;
  readonly onRun: () => void;
  readonly onCancel: () => void;
}

const familyLabels: Record<EfficiencyFamily, string> = {
  "g4lo-displacement": "G4LO displacement",
  "short-count": "Short count",
  multilingual: "Multilingual",
  "utf8-and-punctuation": "UTF-8 and punctuation",
  "variable-length": "Variable length",
};

function formatMs(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value)
    ? "Not measured"
    : `${value.toFixed(2)} ms`;
}

function formatRate(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function downloadRecord(record: EfficiencyLabRecord) {
  const blob = new Blob([createEfficiencyExport(record)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "archon-efficiency-lab-v0.1-results.json";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function progressCounts(pairs: readonly EfficiencyPairResult[] | null) {
  const all = pairs ?? [];
  return {
    started: all.filter(
      (pair) =>
        pair.reference.status !== "not_run" ||
        pair.quantized.status !== "not_run",
    ).length,
    referenceCorrect: all.filter((pair) => pair.reference.correct === true).length,
    quantizedCorrect: all.filter((pair) => pair.quantized.correct === true).length,
    completedPairs: all.filter(
      (pair) =>
        pair.reference.status !== "not_run" &&
        pair.reference.status !== "cancelled" &&
        pair.quantized.status !== "not_run" &&
        pair.quantized.status !== "cancelled",
    ).length,
  };
}

export function EfficiencyLabPanel({
  workerReady,
  otherJobActive,
  running,
  cancelling,
  progress,
  record,
  error,
  referenceLoadProfile,
  quantizedLoadProfile,
  onRun,
  onCancel,
}: EfficiencyLabPanelProps) {
  const currentProgress = progressCounts(progress);
  const results = record?.results;
  const familyRows = results?.byFamily ?? [];
  const referenceSummary = results?.referenceSummary;
  const quantizedSummary = results?.quantizedSummary;

  return (
    <details
      className="mt-6 border border-morgan-line bg-morgan-panel"
      data-testid="efficiency-lab-panel"
    >
      <summary className="flex min-h-12 cursor-pointer items-center px-4 py-3 font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow sm:px-5">
        Archon Efficiency Lab v0.1 · compare answers and runtime
      </summary>
      <div className="space-y-5 border-t border-morgan-line px-4 py-4 sm:px-5">
        <div>
          <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
            Opt-in synthetic diagnostic · no energy measurement
          </p>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-morgan-muted">
            This bounded comparison uses five public prompts from the fixed
            16 December 2026 diagnostic fixture, with three paired trials per
            prompt. It runs only after the existing F32 and INT8-stored files
            are verified and loaded in the shared browser worker. INT8-stored
            weights are dequantized for floating-point computation.
          </p>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-morgan-muted">
            Generation receives only the fixed prompt. The worker scores its
            raw complete output against the independent fixture answer; it does
            not extract answers or call MathCore during inference. Answers and
            raw output are never shown, saved, or included in the optional JSON
            export.
          </p>
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div className="border border-morgan-line p-3">
            <dt className="font-semibold text-morgan-ink">Planned work</dt>
            <dd className="mt-1 text-morgan-muted">
              {EFFICIENCY_LAB_CONFIG.measuredPairs} measured pairs ·{" "}
              {EFFICIENCY_LAB_CONFIG.trialsPerCase} repeats × 5 cases
            </dd>
          </div>
          <div className="border border-morgan-line p-3">
            <dt className="font-semibold text-morgan-ink">Controls</dt>
            <dd className="mt-1 text-morgan-muted">
              Two opposite-order warm-up pairs · alternating measured order ·
              greedy argmax · {EFFICIENCY_LAB_CONFIG.maxGeneratedTokens}-token cap
            </dd>
          </div>
          <div className="border border-morgan-line p-3">
            <dt className="font-semibold text-morgan-ink">Run limit</dt>
            <dd className="mt-1 text-morgan-muted">
              {EFFICIENCY_LAB_CONFIG.maxDurationMs / 1_000} seconds per run;
              page hiding stops the worker
            </dd>
          </div>
          <div className="border border-morgan-line p-3">
            <dt className="font-semibold text-morgan-ink">Model files</dt>
            <dd className="mt-1 break-all text-morgan-muted">
              F32 {record?.model.reference.sha256.slice(0, 12) ?? "not loaded"} ·
              INT8-stored{" "}
              {record?.model.quantizedStored.sha256.slice(0, 12) ??
                "not loaded"}
            </dd>
          </div>
        </dl>

        <div
          className="border-l-2 border-morgan-cyan bg-morgan-page p-3 text-sm leading-6"
          data-testid="efficiency-lab-readiness"
        >
          <p className="font-semibold text-morgan-ink">
            {workerReady
              ? "Both public model bundles are verified and loaded for this session."
              : "Load the verified public F32 and INT8-stored bundles in the model panel above to enable this run."}
          </p>
          <p className="mt-1 text-morgan-muted">
            Session readiness is not an offline test. This run records only the
            browser connectivity hint and service-worker controller state; the
            separate PWA regression test checks offline relaunch and inference.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="inline-flex min-h-12 items-center justify-center gap-2 border border-morgan-yellow bg-morgan-yellow px-4 py-2 font-semibold text-morgan-ink disabled:cursor-not-allowed disabled:opacity-50"
            onClick={onRun}
            disabled={!workerReady || otherJobActive || running}
            data-testid="button-efficiency-lab-run"
          >
            <Play size={16} aria-hidden="true" />
            Run 15 paired trials
          </button>
          {running ? (
            <button
              type="button"
              className="inline-flex min-h-12 items-center justify-center gap-2 border border-morgan-line px-4 py-2 font-semibold text-morgan-ink disabled:opacity-50"
              onClick={onCancel}
              disabled={cancelling}
              data-testid="button-efficiency-lab-cancel"
            >
              <Square size={15} aria-hidden="true" />
              {cancelling ? "Stopping…" : "Cancel run"}
            </button>
          ) : null}
          {record ? (
            <button
              type="button"
              className="inline-flex min-h-12 items-center justify-center gap-2 border border-morgan-line px-4 py-2 font-semibold text-morgan-ink"
              onClick={() => downloadRecord(record)}
              data-testid="button-efficiency-lab-export"
            >
              <Download size={16} aria-hidden="true" />
              Export result JSON
            </button>
          ) : null}
        </div>

        <p className="text-sm leading-6 text-morgan-muted" role="status" aria-live="polite" data-testid="efficiency-lab-status">
          {running
            ? `Measured pairs started: ${currentProgress.started}/${EFFICIENCY_LAB_CONFIG.measuredPairs}. Exact answers so far: F32 ${currentProgress.referenceCorrect}/${EFFICIENCY_LAB_CONFIG.measuredPairs}; INT8-stored ${currentProgress.quantizedCorrect}/${EFFICIENCY_LAB_CONFIG.measuredPairs}.`
            : record
              ? `Run ${record.runStatus}. Completed paired outputs: ${record.results.agreement.compared}/${EFFICIENCY_LAB_CONFIG.measuredPairs}.`
              : "No efficiency run has been started. Nothing runs automatically."}
        </p>
        {error ? (
          <p className="border border-morgan-yellow p-3 text-sm leading-6 text-morgan-ink" role="alert" data-testid="efficiency-lab-error">
            {error}
          </p>
        ) : null}

        {referenceSummary && quantizedSummary ? (
          <div className="space-y-5" data-testid="efficiency-lab-results">
            <div className="grid gap-3 sm:grid-cols-2">
              <section className="border border-morgan-line p-4" aria-labelledby="efficiency-f32-title">
                <h3 id="efficiency-f32-title" className="font-semibold text-morgan-ink">
                  F32 reference · model-only exact answers
                </h3>
                <p className="mt-2 text-2xl font-semibold text-morgan-ink">
                  {referenceSummary.exactCorrect}/{referenceSummary.planned}
                </p>
                <p className="text-sm text-morgan-muted">
                  {formatRate(referenceSummary.exactCorrectRate)} exact complete
                  answers · attempted {referenceSummary.attempted}/{referenceSummary.planned}
                </p>
              </section>
              <section className="border border-morgan-line p-4" aria-labelledby="efficiency-int8-title">
                <h3 id="efficiency-int8-title" className="font-semibold text-morgan-ink">
                  INT8-stored · dequantized floating-point compute
                </h3>
                <p className="mt-2 text-2xl font-semibold text-morgan-ink">
                  {quantizedSummary.exactCorrect}/{quantizedSummary.planned}
                </p>
                <p className="text-sm text-morgan-muted">
                  {formatRate(quantizedSummary.exactCorrectRate)} exact complete
                  answers · attempted {quantizedSummary.attempted}/{quantizedSummary.planned}
                </p>
              </section>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm" data-testid="efficiency-lab-metrics">
                <caption className="mb-2 text-left font-semibold text-morgan-ink">
                  Counts use the full planned denominator of 15; cancelled and
                  incomplete work is not removed.
                </caption>
                <thead>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="col">Measure</th>
                    <th className="p-2" scope="col">F32</th>
                    <th className="p-2" scope="col">INT8-stored</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">Exact complete answers / planned</th>
                    <td className="p-2">{referenceSummary.exactCorrect}/{referenceSummary.planned}</td>
                    <td className="p-2">{quantizedSummary.exactCorrect}/{quantizedSummary.planned}</td>
                  </tr>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">Valid integer format</th>
                    <td className="p-2">{referenceSummary.validNumericFormat}/{referenceSummary.planned}</td>
                    <td className="p-2">{quantizedSummary.validNumericFormat}/{quantizedSummary.planned}</td>
                  </tr>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">EOS termination</th>
                    <td className="p-2">{referenceSummary.terminatedWithEos}/{referenceSummary.planned}</td>
                    <td className="p-2">{quantizedSummary.terminatedWithEos}/{quantizedSummary.planned}</td>
                  </tr>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">Partial · errors · cancelled · not run</th>
                    <td className="p-2">{referenceSummary.partial} · {referenceSummary.errors} · {referenceSummary.cancelled} · {referenceSummary.notRun}</td>
                    <td className="p-2">{quantizedSummary.partial} · {quantizedSummary.errors} · {quantizedSummary.cancelled} · {quantizedSummary.notRun}</td>
                  </tr>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">Generation time (median · range)</th>
                    <td className="p-2">{formatMs(referenceSummary.generationMs.median)} · {formatMs(referenceSummary.generationMs.minimum)}–{formatMs(referenceSummary.generationMs.maximum)}</td>
                    <td className="p-2">{formatMs(quantizedSummary.generationMs.median)} · {formatMs(quantizedSummary.generationMs.minimum)}–{formatMs(quantizedSummary.generationMs.maximum)}</td>
                  </tr>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">Correct complete answers / second</th>
                    <td className="p-2">{referenceSummary.correctCompleteAnswersPerSecond?.toFixed(3) ?? "Not meaningful"}</td>
                    <td className="p-2">{quantizedSummary.correctCompleteAnswersPerSecond?.toFixed(3) ?? "Not meaningful"}</td>
                  </tr>
                  <tr>
                    <th className="p-2" scope="row">Raw completion agreement</th>
                    <td className="p-2" colSpan={2}>
                      {results.agreement.matched}/{results.agreement.planned} planned pairs
                      ({formatRate(results.agreement.rateOfPlannedPairs)}); compared{" "}
                      {results.agreement.compared}/{results.agreement.planned}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm" data-testid="efficiency-lab-categories">
                <caption className="mb-2 text-left font-semibold text-morgan-ink">
                  Exact complete answers and raw completion agreement by fixed
                  prompt family (three planned pairs each).
                </caption>
                <thead>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="col">Family</th>
                    <th className="p-2" scope="col">F32 correct / 3</th>
                    <th className="p-2" scope="col">INT8 correct / 3</th>
                    <th className="p-2" scope="col">Agreement / 3</th>
                  </tr>
                </thead>
                <tbody>
                  {familyRows.map((row) => (
                    <tr className="border-b border-morgan-line" key={row.family}>
                      <th className="p-2" scope="row">{familyLabels[row.family]}</th>
                      <td className="p-2">{row.referenceCorrect}/{row.plannedPairs}</td>
                      <td className="p-2">{row.quantizedCorrect}/{row.plannedPairs}</td>
                      <td className="p-2">{row.rawAgreementMatched}/{row.plannedPairs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <section className="grid gap-3 text-sm sm:grid-cols-2" aria-label="Timing provenance">
              <p className="border border-morgan-line p-3">
                <strong className="text-morgan-ink">F32 verify/load:</strong>{" "}
                <span className="text-morgan-muted">
                  {formatMs(record.timings.modelLoadVerificationMs.reference)}
                </span>
              </p>
              <p className="border border-morgan-line p-3">
                <strong className="text-morgan-ink">INT8-stored verify/load:</strong>{" "}
                <span className="text-morgan-muted">
                  {formatMs(record.timings.modelLoadVerificationMs.quantized)}
                </span>
              </p>
              <p className="border border-morgan-line p-3">
                <strong className="text-morgan-ink">Worker initialization:</strong>{" "}
                <span className="text-morgan-muted">
                  {formatMs(record.timings.workerInitializationMs)}
                </span>
              </p>
              <p className="border border-morgan-line p-3">
                <strong className="text-morgan-ink">Inference round trip:</strong>{" "}
                <span className="text-morgan-muted">
                  {formatMs(record.timings.inferenceRoundTripMs)}
                </span>
              </p>
            </section>

            <details className="border border-morgan-line p-3">
              <summary className="min-h-12 cursor-pointer py-2 font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                Per-case IDs, status, order, and timings
              </summary>
              <div className="overflow-x-auto pt-3">
                <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                  <caption className="mb-2 text-left text-morgan-muted">
                    No prompts, expected answers, or raw model text are included.
                  </caption>
                  <thead>
                    <tr className="border-b border-morgan-line">
                      <th className="p-2" scope="col">Case / trial</th>
                      <th className="p-2" scope="col">Order</th>
                      <th className="p-2" scope="col">F32</th>
                      <th className="p-2" scope="col">INT8-stored</th>
                      <th className="p-2" scope="col">Agreement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.pairs.map((pair) => (
                      <tr className="border-b border-morgan-line" key={`${pair.caseId}-${pair.trial}`}>
                        <th className="p-2" scope="row">{pair.caseId} · {pair.trial}</th>
                        <td className="p-2">{pair.order.map((model) => model === "reference" ? "F32" : "INT8").join(" → ")}</td>
                        <td className="p-2">
                          {pair.reference.status} · {pair.reference.correct === true ? "exact" : "not exact"} · {formatMs(pair.reference.elapsedMs)}
                        </td>
                        <td className="p-2">
                          {pair.quantized.status} · {pair.quantized.correct === true ? "exact" : "not exact"} · {formatMs(pair.quantized.elapsedMs)}
                        </td>
                        <td className="p-2">{pair.rawCompletionAgreement === null ? "not compared" : pair.rawCompletionAgreement ? "match" : "different"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <p className="text-sm leading-6 text-morgan-muted">
              Total measured model-generation time is summarized with median
              and range. Output agreement is not correctness. This synthetic
              headless/browser result cannot establish whole-model efficiency,
              device speed, native INT8 arithmetic, or energy savings.
            </p>
          </div>
        ) : null}

        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <p className="border border-morgan-line p-3 text-morgan-muted">
            Model verification/load profiles already recorded by the shared
            worker: F32 {formatMs(referenceLoadProfile?.totalMs)} · INT8-stored{" "}
            {formatMs(quantizedLoadProfile?.totalMs)}. These are separate from
            inference timing.
          </p>
          <p className="border border-morgan-line p-3 text-morgan-muted">
            Energy (J), battery change, thermal state, and correctness per joule
            are unknown and remain null. No battery-percentage conversion is
            performed.
          </p>
        </div>
      </div>
    </details>
  );
}

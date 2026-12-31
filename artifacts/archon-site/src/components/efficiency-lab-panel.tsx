import { Download, Play, Square } from "lucide-react";
import {
  EFFICIENCY_LAB_CONFIG,
  type EfficiencyLabRecord,
  type EfficiencyPairResult,
} from "@/lib/efficiency-lab-contract";
import { createEfficiencyExport } from "@/lib/efficiency-lab-contract";
import type { PublicBpeBundleLoadProfile } from "@workspace/archon-inference/browser";
import type { SiteLanguage } from "./accessibility-settings";
import { getEfficiencyLabCopy } from "./efficiency-lab-copy";

interface EfficiencyLabPanelProps {
  readonly language: SiteLanguage;
  readonly workerReady: boolean;
  readonly loadedBundleDigests: Readonly<{
    reference: string;
    quantized: string;
  }> | null;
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

function formatMs(
  value: number | null | undefined,
  language: SiteLanguage,
  notMeasured: string,
): string {
  return value === null || value === undefined || !Number.isFinite(value)
    ? notMeasured
    : `${value.toLocaleString(language, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} ms`;
}

function formatPercent(value: number, language: SiteLanguage): string {
  return new Intl.NumberFormat(language, {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatRate(value: number | null, language: SiteLanguage, fallback: string) {
  return value === null
    ? fallback
    : new Intl.NumberFormat(language, {
        minimumFractionDigits: 3,
        maximumFractionDigits: 3,
      }).format(value);
}

function format(template: string, values: Record<string, string | number>) {
  return template.replace(/\{([a-zA-Z]+)\}/g, (_match, key: string) =>
    String(values[key] ?? ""),
  );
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
        pair.reference.attempted || pair.quantized.attempted,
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
  language,
  workerReady,
  loadedBundleDigests,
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
  const copy = getEfficiencyLabCopy(language);
  const currentProgress = progressCounts(progress);
  const results = record?.results;
  const familyRows = results?.byFamily ?? [];
  const referenceSummary = results?.referenceSummary;
  const quantizedSummary = results?.quantizedSummary;
  const displayedReferenceDigest =
    workerReady && loadedBundleDigests
      ? loadedBundleDigests.reference.slice(0, 12)
      : copy.modelNotLoaded;
  const displayedQuantizedDigest =
    workerReady && loadedBundleDigests
      ? loadedBundleDigests.quantized.slice(0, 12)
      : copy.modelNotLoaded;

  return (
    <details
      className="mt-6 border border-morgan-line bg-morgan-panel"
      data-testid="efficiency-lab-panel"
    >
      <summary className="flex min-h-12 cursor-pointer items-center px-4 py-3 font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow sm:px-5">
        {copy.title}
      </summary>
      <div className="space-y-5 border-t border-morgan-line px-4 py-4 sm:px-5">
        <div>
          <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-ink">
            {copy.eyebrow}
          </p>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-morgan-muted">
            {copy.introBundles}
          </p>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-morgan-muted">
            {copy.introScoring}
          </p>
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div className="border border-morgan-line p-3">
            <dt className="font-semibold text-morgan-ink">{copy.plannedTitle}</dt>
            <dd className="mt-1 text-morgan-muted">
              {format(copy.planDetail, {
                pairs: EFFICIENCY_LAB_CONFIG.measuredPairs,
                trials: EFFICIENCY_LAB_CONFIG.trialsPerCase,
              })}
            </dd>
          </div>
          <div className="border border-morgan-line p-3">
            <dt className="font-semibold text-morgan-ink">{copy.controlsTitle}</dt>
            <dd className="mt-1 text-morgan-muted">
              {format(copy.controlsDetail, {
                tokens: EFFICIENCY_LAB_CONFIG.maxGeneratedTokens,
              })}
            </dd>
          </div>
          <div className="border border-morgan-line p-3">
            <dt className="font-semibold text-morgan-ink">{copy.runLimitTitle}</dt>
            <dd className="mt-1 text-morgan-muted">
              {format(copy.runLimitDetail, {
                seconds: EFFICIENCY_LAB_CONFIG.maxDurationMs / 1_000,
              })}
            </dd>
          </div>
          <div className="border border-morgan-line p-3">
            <dt className="font-semibold text-morgan-ink">{copy.modelFilesTitle}</dt>
            <dd
              className="mt-1 break-all text-morgan-muted"
              data-testid="efficiency-lab-model-files"
            >
              F32{" "}
              <span data-testid="efficiency-lab-reference-digest">
                {displayedReferenceDigest}
              </span>{" "}
              · INT8-stored{" "}
              <span data-testid="efficiency-lab-quantized-digest">
                {displayedQuantizedDigest}
              </span>
            </dd>
          </div>
        </dl>

        <div
          className="border-l-2 border-morgan-cyan bg-morgan-page p-3 text-sm leading-6"
          data-testid="efficiency-lab-readiness"
        >
          <p className="font-semibold text-morgan-ink">
            {workerReady ? copy.ready : copy.needLoad}
          </p>
          <p className="mt-1 text-morgan-muted">
            {copy.offlineNote}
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
            {copy.run}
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
              {cancelling ? copy.stopping : copy.cancel}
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
              {copy.export}
            </button>
          ) : null}
        </div>

        <p className="text-sm leading-6 text-morgan-muted" role="status" aria-live="polite" data-testid="efficiency-lab-status">
          {running
            ? format(copy.runningStatus, {
                started: currentProgress.started,
                reference: currentProgress.referenceCorrect,
                quantized: currentProgress.quantizedCorrect,
              })
            : record
              ? format(copy.finishedStatus, {
                  status: copy.runStatuses[record.runStatus],
                  compared: record.results.agreement.compared,
                })
              : copy.noRun}
        </p>
        {error ? (
          <p className="border border-morgan-yellow p-3 text-sm leading-6 text-morgan-ink" role="alert" data-testid="efficiency-lab-error">
            {copy.error}
          </p>
        ) : null}

        {referenceSummary && quantizedSummary ? (
          <div className="space-y-5" data-testid="efficiency-lab-results">
            <div className="grid gap-3 sm:grid-cols-2">
              <section className="border border-morgan-line p-4" aria-labelledby="efficiency-f32-title">
                <h3 id="efficiency-f32-title" className="font-semibold text-morgan-ink">
                  {copy.f32Title}
                </h3>
                <p className="mt-2 text-2xl font-semibold text-morgan-ink">
                  {referenceSummary.exactCorrect}/{referenceSummary.planned}
                </p>
                <p className="text-sm text-morgan-muted">
                  {formatPercent(referenceSummary.exactCorrectRate, language)}{" "}
                  {copy.exactRate} · {copy.attempted}{" "}
                  {referenceSummary.attempted}/{referenceSummary.planned}
                </p>
              </section>
              <section className="border border-morgan-line p-4" aria-labelledby="efficiency-int8-title">
                <h3 id="efficiency-int8-title" className="font-semibold text-morgan-ink">
                  {copy.quantizedTitle}
                </h3>
                <p className="mt-2 text-2xl font-semibold text-morgan-ink">
                  {quantizedSummary.exactCorrect}/{quantizedSummary.planned}
                </p>
                <p className="text-sm text-morgan-muted">
                  {formatPercent(quantizedSummary.exactCorrectRate, language)}{" "}
                  {copy.exactRate} · {copy.attempted}{" "}
                  {quantizedSummary.attempted}/{quantizedSummary.planned}
                </p>
              </section>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-sm" data-testid="efficiency-lab-metrics">
                <caption className="mb-2 text-left font-semibold text-morgan-ink">
                  {copy.denominator}
                </caption>
                <thead>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="col">{copy.measure}</th>
                    <th className="p-2" scope="col">F32</th>
                    <th className="p-2" scope="col">INT8-stored</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">{copy.exactCount}</th>
                    <td className="p-2">{referenceSummary.exactCorrect}/{referenceSummary.planned}</td>
                    <td className="p-2">{quantizedSummary.exactCorrect}/{quantizedSummary.planned}</td>
                  </tr>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">{copy.validFormat}</th>
                    <td className="p-2">{referenceSummary.validNumericFormat}/{referenceSummary.planned}</td>
                    <td className="p-2">{quantizedSummary.validNumericFormat}/{quantizedSummary.planned}</td>
                  </tr>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">{copy.eos}</th>
                    <td className="p-2">{referenceSummary.terminatedWithEos}/{referenceSummary.planned}</td>
                    <td className="p-2">{quantizedSummary.terminatedWithEos}/{quantizedSummary.planned}</td>
                  </tr>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">{copy.incomplete}</th>
                    <td className="p-2">{referenceSummary.partial} · {referenceSummary.errors} · {referenceSummary.cancelled} · {referenceSummary.notRun}</td>
                    <td className="p-2">{quantizedSummary.partial} · {quantizedSummary.errors} · {quantizedSummary.cancelled} · {quantizedSummary.notRun}</td>
                  </tr>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">{copy.generationTime}</th>
                    <td className="p-2">{formatMs(referenceSummary.generationMs.median, language, copy.notMeasured)} · {formatMs(referenceSummary.generationMs.minimum, language, copy.notMeasured)}–{formatMs(referenceSummary.generationMs.maximum, language, copy.notMeasured)}</td>
                    <td className="p-2">{formatMs(quantizedSummary.generationMs.median, language, copy.notMeasured)} · {formatMs(quantizedSummary.generationMs.minimum, language, copy.notMeasured)}–{formatMs(quantizedSummary.generationMs.maximum, language, copy.notMeasured)}</td>
                  </tr>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="row">{copy.answersPerSecond}</th>
                    <td className="p-2">{formatRate(referenceSummary.correctCompleteAnswersPerSecond, language, copy.notMeaningful)}</td>
                    <td className="p-2">{formatRate(quantizedSummary.correctCompleteAnswersPerSecond, language, copy.notMeaningful)}</td>
                  </tr>
                  <tr>
                    <th className="p-2" scope="row">{copy.agreement}</th>
                    <td className="p-2" colSpan={2}>
                      {results.agreement.matched}/{results.agreement.planned} planned pairs
                      ({formatPercent(results.agreement.rateOfPlannedPairs, language)}); compared{" "}
                      {results.agreement.compared}/{results.agreement.planned}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm" data-testid="efficiency-lab-categories">
                <caption className="mb-2 text-left font-semibold text-morgan-ink">
                  {copy.categoriesCaption}
                </caption>
                <thead>
                  <tr className="border-b border-morgan-line">
                    <th className="p-2" scope="col">{copy.familyHeader}</th>
                    <th className="p-2" scope="col">{copy.referenceCorrect}</th>
                    <th className="p-2" scope="col">{copy.quantizedCorrect}</th>
                    <th className="p-2" scope="col">{copy.textAgreement}</th>
                  </tr>
                </thead>
                <tbody>
                  {familyRows.map((row) => (
                    <tr className="border-b border-morgan-line" key={row.family}>
                      <th className="p-2" scope="row">{copy.families[row.family]}</th>
                      <td className="p-2">{row.referenceCorrect}/{row.plannedPairs}</td>
                      <td className="p-2">{row.quantizedCorrect}/{row.plannedPairs}</td>
                      <td className="p-2">{row.rawAgreementMatched}/{row.plannedPairs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <section className="grid gap-3 text-sm sm:grid-cols-2" aria-label={copy.timingHeading}>
              <p className="border border-morgan-line p-3">
                <strong className="text-morgan-ink">{copy.referenceLoad}:</strong>{" "}
                <span className="text-morgan-muted">
                  {formatMs(record?.timings.modelLoadVerificationMs.reference, language, copy.notMeasured)}
                </span>
              </p>
              <p className="border border-morgan-line p-3">
                <strong className="text-morgan-ink">{copy.quantizedLoad}:</strong>{" "}
                <span className="text-morgan-muted">
                  {formatMs(record?.timings.modelLoadVerificationMs.quantized, language, copy.notMeasured)}
                </span>
              </p>
              <p className="border border-morgan-line p-3">
                <strong className="text-morgan-ink">{copy.workerStart}:</strong>{" "}
                <span className="text-morgan-muted">
                  {formatMs(record?.timings.workerInitializationMs, language, copy.notMeasured)}
                </span>
              </p>
              <p className="border border-morgan-line p-3">
                <strong className="text-morgan-ink">{copy.roundTrip}:</strong>{" "}
                <span className="text-morgan-muted">
                  {formatMs(record?.timings.inferenceRoundTripMs, language, copy.notMeasured)}
                </span>
              </p>
            </section>

            <details className="border border-morgan-line p-3">
              <summary className="min-h-12 cursor-pointer py-2 font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                {copy.perCase}
              </summary>
              <div className="overflow-x-auto pt-3">
                <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                  <caption className="mb-2 text-left text-morgan-muted">
                    {copy.perCaseCaption}
                  </caption>
                  <thead>
                    <tr className="border-b border-morgan-line">
                      <th className="p-2" scope="col">{copy.caseTrial}</th>
                      <th className="p-2" scope="col">{copy.order}</th>
                      <th className="p-2" scope="col">F32</th>
                      <th className="p-2" scope="col">INT8-stored</th>
                      <th className="p-2" scope="col">{copy.agreement}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.pairs.map((pair) => (
                      <tr className="border-b border-morgan-line" key={`${pair.caseId}-${pair.trial}`}>
                        <th className="p-2" scope="row">{pair.caseId} · {pair.trial}</th>
                        <td className="p-2">{pair.order.map((model) => model === "reference" ? "F32" : "INT8").join(" → ")}</td>
                        <td className="p-2">
                          {copy.observationStatuses[pair.reference.status]} · {pair.reference.correct === true ? copy.exact : copy.notAccepted} · {formatMs(pair.reference.elapsedMs, language, copy.notMeasured)}
                        </td>
                        <td className="p-2">
                          {copy.observationStatuses[pair.quantized.status]} · {pair.quantized.correct === true ? copy.exact : copy.notAccepted} · {formatMs(pair.quantized.elapsedMs, language, copy.notMeasured)}
                        </td>
                        <td className="p-2">{pair.rawCompletionAgreement === null ? copy.notCompared : pair.rawCompletionAgreement ? copy.matches : copy.differs}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <p className="text-sm leading-6 text-morgan-muted">
              {copy.interpretation}
            </p>
          </div>
        ) : null}

        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <p className="border border-morgan-line p-3 text-morgan-muted">
            {format(copy.loadProfile, {
              reference: formatMs(referenceLoadProfile?.totalMs, language, copy.notMeasured),
              quantized: formatMs(quantizedLoadProfile?.totalMs, language, copy.notMeasured),
            })}
          </p>
          <p className="border border-morgan-line p-3 text-morgan-muted">
            {copy.energyUnknown}
          </p>
        </div>
      </div>
    </details>
  );
}

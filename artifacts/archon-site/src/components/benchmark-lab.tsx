import {
  Download,
  Pause,
  Play,
  RotateCcw,
  Square,
} from "lucide-react";
import type { ReactElement } from "react";
import type {
  LocalGenerationProfile,
  PublicBpeBundleLoadProfile,
} from "@workspace/archon-inference/browser";
import routeCopy from "@/content/release-route-copy.json" with { type: "json" };

export type BenchmarkMode =
  | "quick"
  | "comparison"
  | "validation"
  | "endurance"
  | "recovery"
  | "device-stress";

export type BenchmarkProfile =
  | "idle-control"
  | "controlled-inference"
  | "maximum-concurrent"
  | "offline-stress";

export type ManualDeviceObservations = {
  airplaneModeObservation: string;
  startBatteryPercent: string;
  endBatteryPercent: string;
  screenBrightnessPercent: string;
  concurrentApplications: string;
  musicPlayback: string;
  temperatureObservations: string;
  responsiveness: string;
  elapsedMinutes: string;
  deviceDescription: string;
  browserDescription: string;
  accessibilityChecks: string;
  failureNotes: string;
  windowStartedAfterPairs: number | null;
  windowFinishedAfterPairs: number | null;
};

export type BenchmarkTimingProfile = {
  loadSource: "file-selected" | "local-indexeddb" | "unknown";
  loadProfiles: {
    reference: PublicBpeBundleLoadProfile;
    quantized: PublicBpeBundleLoadProfile;
  } | null;
  firstPostLoadInferenceMs: { reference: number; quantized: number } | null;
  warmupInferenceMs: { reference: number; quantized: number } | null;
  warmSampleCount: number;
  percentileConvention: "nearest-rank";
  generationProfiles: {
    reference: readonly LocalGenerationProfile[];
    quantized: readonly LocalGenerationProfile[];
  };
  compute: {
    backend: "javascript-cpu";
    referenceDtype: "fp32";
    quantizedStorage: "int8-rowwise";
    quantizedComputeDtype: "fp32-dequantized";
    raggedReducerCalled: false;
    inferenceNetworkRequests: 0;
    separateInt8DecodeTiming: null;
  };
  environment: {
    userAgent: string;
    platform: string;
    hardwareConcurrency: number | null;
    deviceMemoryGb: number | null;
    scope: "browser_session_unverified";
    desktopBrowserVerified: false;
    jsHeapDeltaBytes: number | null;
    jsHeapDeltaAvailable: boolean;
    jsHeapIsTotalProcessMemory: false;
  };
};

type ManualObservationTextField =
  | "airplaneModeObservation"
  | "startBatteryPercent"
  | "endBatteryPercent"
  | "screenBrightnessPercent"
  | "concurrentApplications"
  | "musicPlayback"
  | "temperatureObservations"
  | "responsiveness"
  | "elapsedMinutes"
  | "deviceDescription"
  | "browserDescription"
  | "accessibilityChecks"
  | "failureNotes";

export type BenchmarkLabProps = {
  buildVersion: string;
  buildCommit: string;
  buildIdentity: string;
  buildDate: string;
  artifactManifestPath: string;
  modelIdentity: string;
  networkOnline: boolean;
  modelReady: boolean;
  canStart: boolean;
  runtimeGenerationCap: number | null;
  controlsLocked: boolean;
  manualReason: string | null;
  running: boolean;
  paused: boolean;
  mode: BenchmarkMode;
  runCount: number;
  records: ReadonlyArray<{
    id: string;
    mode: BenchmarkMode | "manual-control";
    status: "complete" | "failed" | "stopped";
    timestamp: string;
    profile: BenchmarkProfile;
    durationTargetMinutes: 1 | 5 | 10 | 15 | 30;
    manualObservations: ManualDeviceObservations;
    completedRuns: number;
    requestedRuns: number;
    durationMs: number;
      referenceTokenCount: number;
      quantizedTokenCount: number;
    referenceTokensPerSecond: number | null;
    quantizedTokensPerSecond: number | null;
    changedOutputs: number | null;
      referenceMeanMs: number | null;
      referenceMedianMs: number | null;
      referenceMaximumMs: number | null;
      quantizedMeanMs: number | null;
      quantizedMedianMs: number | null;
      quantizedMaximumMs: number | null;
      referenceMeanFirstTokenMs: number | null;
      referenceMedianFirstTokenMs: number | null;
      quantizedMeanFirstTokenMs: number | null;
      quantizedMedianFirstTokenMs: number | null;
      workerInitializationMs: number | null;
      modelLoadDurationMs: number | null;
      referenceFileBytes: number | null;
      quantizedFileBytes: number | null;
      runtimeHeapBeforeBytes: number | null;
      runtimeHeapAfterBytes: number | null;
      pageResourceEntriesAdded: number | null;
    timingProfile?: BenchmarkTimingProfile | null;
      cases: ReadonlyArray<{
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
    error?: string;
  }>;
  error: string | null;
  progress: { completedRuns: number; requestedRuns: number } | null;
  profile: BenchmarkProfile;
  durationMinutes: 1 | 5 | 10 | 15 | 30;
  manualObservations: ManualDeviceObservations;
  keepHistoryOnDevice: boolean;
  savedHistoryCount: number;
  historyStatus: string | null;
  importStatus: string | null;
  publicReleaseConsent: boolean;
  onModeChange(mode: BenchmarkMode): void;
  onRunCountChange(count: number): void;
  onProfileChange(profile: BenchmarkProfile): void;
  onDurationChange(duration: 1 | 5 | 10 | 15 | 30): void;
  onManualObservationChange(
    key: ManualObservationTextField,
    value: string,
  ): void;
  onCaptureObservationWindow(boundary: "start" | "finish"): void;
  onKeepHistoryChange(value: boolean): void;
  onLoadHistory(): void;
  onRemoveHistory(): void;
  onPublicReleaseConsentChange(value: boolean): void;
  onImport(file: File): void;
  onStart(): void;
  onPause(): void;
  onResume(): void;
  onStop(): void;
  onReset(): void;
  onExport(): void;
  onAddManualRecord(): void;
};

const modes: Array<{ key: BenchmarkMode; label: string; detail: string }> = [
  { key: "quick", label: "Quick", detail: "Short run · basic runtime signal" },
  { key: "comparison", label: "Comparison", detail: "Reference and quantized output" },
  { key: "validation", label: "Validation", detail: "Check output agreement" },
  { key: "endurance", label: "Endurance", detail: "Longer repeated run" },
  { key: "recovery", label: "Recovery", detail: "Observe restart behaviour" },
  { key: "device-stress", label: "Device stress", detail: "Observe sustained device load" },
];

function formatDuration(durationMs: number): string {
  if (!Number.isFinite(durationMs)) return "Not recorded";
  if (durationMs < 1000) return `${durationMs.toFixed(2)} ms`;
  return `${(durationMs / 1000).toFixed(2)} s`;
}

function formatRate(rate: number | null): string {
  return rate === null || !Number.isFinite(rate)
    ? "Not recorded"
    : `${rate.toFixed(2)} tokens/s`;
}

function formatProfilePercentiles(
  profiles: readonly LocalGenerationProfile[],
  field: keyof LocalGenerationProfile,
): string {
  const values = profiles
    .map((profile) => profile[field])
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value))
    .sort((left, right) => left - right);
  if (values.length === 0) return "Not recorded";
  const middle = Math.floor(values.length / 2);
  const median = values.length % 2
    ? values[middle]
    : (values[middle - 1] + values[middle]) / 2;
  const p95 = values[Math.ceil(values.length * 0.95) - 1];
  return `${formatDuration(median)} / ${formatDuration(p95)}`;
}

function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? timestamp : date.toLocaleString();
}

function modeLabel(mode: BenchmarkMode | "manual-control"): string {
  if (mode === "manual-control") return "Manual observation";
  return modes.find((item) => item.key === mode)?.label ?? mode;
}

export function BenchmarkLab(props: BenchmarkLabProps): ReactElement {
  const {
    buildVersion,
    buildCommit,
    buildIdentity,
    buildDate,
    artifactManifestPath,
    modelIdentity,
    networkOnline,
    modelReady,
    canStart,
    manualReason,
    running,
    paused,
    mode,
    runCount,
    records,
    error,
    progress,
    profile,
    durationMinutes,
    manualObservations,
    keepHistoryOnDevice,
    savedHistoryCount,
    historyStatus,
    importStatus,
    publicReleaseConsent,
    onModeChange,
    onRunCountChange,
    onProfileChange,
    onDurationChange,
    onManualObservationChange,
    onCaptureObservationWindow,
    onKeepHistoryChange,
    onLoadHistory,
    onRemoveHistory,
    onPublicReleaseConsentChange,
    onImport,
    onStart,
    onPause,
    onResume,
    onStop,
    onReset,
    onExport,
    onAddManualRecord,
  } = props;

  const busy = running;
  const currentStatus = error
    ? `Benchmark error: ${error}`
    : paused
      ? "Benchmark paused."
      : running
        ? progress
          ? `Benchmark running: ${progress.completedRuns} of ${progress.requestedRuns} runs.`
          : "Benchmark running."
        : modelReady
          ? "Model ready. Choose a test and start when you are ready."
          : "Waiting for a model to become ready.";
  const startBattery = Number(manualObservations.startBatteryPercent);
  const endBattery = Number(manualObservations.endBatteryPercent);
  const elapsedMinutes = Number(manualObservations.elapsedMinutes);
  const batteryValuesValid =
    manualObservations.startBatteryPercent.trim() !== "" &&
    manualObservations.endBatteryPercent.trim() !== "" &&
    Number.isFinite(startBattery) &&
    Number.isFinite(endBattery) &&
    startBattery >= 0 &&
    startBattery <= 100 &&
    endBattery >= 0 &&
    endBattery <= 100;
  const consumedPercentagePoints =
    batteryValuesValid &&
    startBattery >= endBattery
      ? startBattery - endBattery
      : null;
  const percentagePointsPerHour =
    consumedPercentagePoints !== null &&
    manualObservations.elapsedMinutes.trim() !== "" &&
    Number.isFinite(elapsedMinutes) &&
    elapsedMinutes > 0
      ? (consumedPercentagePoints * 60) / elapsedMinutes
      : null;
  const completedRuns = records.reduce(
    (total, record) => total + record.completedRuns,
    0,
  );
  const observedModelPairs =
    manualObservations.windowStartedAfterPairs !== null &&
    manualObservations.windowFinishedAfterPairs !== null &&
    manualObservations.windowFinishedAfterPairs >=
      manualObservations.windowStartedAfterPairs
      ? manualObservations.windowFinishedAfterPairs -
        manualObservations.windowStartedAfterPairs
      : null;
  const runsPerPercentagePoint =
    observedModelPairs !== null &&
    consumedPercentagePoints !== null &&
    consumedPercentagePoints > 0
      ? observedModelPairs / consumedPercentagePoints
      : null;
  const profileNotes: Record<BenchmarkProfile, string> = {
    "idle-control":
      "Profile A · no model inference. Keep brightness fixed and record the chosen duration as an idle control.",
    "controlled-inference":
      "Profile B · turn on airplane mode, hold brightness around 30–40%, and close music and other apps. Record the actual device/browser versions, repetitions, failures, offline state, and accessibility checks.",
    "maximum-concurrent":
      "Profile C · high brightness, music, and other apps are observed manually while you trigger bounded inference runs. Stop if the device becomes too warm or unresponsive.",
    "offline-stress":
      "Profile D · airplane mode, downloaded music, high brightness, and repeated local inference. Stop manually for heat, lag, or runtime errors.",
  };

  return (
    <section
      id="benchmark-lab"
      lang="en"
      tabIndex={-1}
      className="benchmark-lab mx-auto w-full max-w-[1440px] px-4 py-12 text-morgan-ink sm:px-6 md:px-12 md:py-16 lg:px-[7.4%]"
      aria-labelledby="benchmark-lab-title"
      data-testid="benchmark-lab"
    >
      <div className="overflow-hidden border border-morgan-line bg-morgan-panel">
        <header className="border-b border-morgan-line px-5 py-6 sm:px-8 sm:py-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl">
              <p className="font-code text-xs uppercase tracking-[.18em] text-morgan-yellow">
                Archon / Benchmark lab
              </p>
              <h2
                id="benchmark-lab-title"
                className="mt-3 font-editorial text-4xl leading-tight tracking-[-.04em] sm:text-5xl"
              >
                Measure the run.
                <br />
                Keep the limits visible.
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-7 text-morgan-muted">
                A small, inspectable experiment—not a correctness certificate.
                Agreement between outputs is only agreement on this pilot, not
                proof that either output is right.
              </p>
            </div>
            <div className="grid min-w-48 grid-cols-2 gap-x-5 gap-y-2 border-l-2 border-morgan-cyan pl-4 text-sm">
              <span className="text-morgan-muted">Build</span>
              <span className="font-code" title={buildVersion}>{buildIdentity}</span>
              <span className="text-morgan-muted">Commit</span>
              <span className="truncate font-code" title={buildCommit}>
                {buildCommit}
              </span>
              <span className="text-morgan-muted">Built</span>
              <time className="font-code" dateTime={buildDate === "unavailable" ? undefined : buildDate}>
                {buildDate === "unavailable" ? "unavailable" : new Date(buildDate).toLocaleString()}
              </time>
              <span className="text-morgan-muted">Artifact hashes</span>
              <a className="inline-flex min-h-11 items-center font-code text-morgan-cyan underline underline-offset-4" href={artifactManifestPath}>
                External manifest
              </a>
            </div>
          </div>
          <dl className="mt-7 grid gap-3 border-t border-morgan-line pt-5 sm:grid-cols-2">
            <div>
              <dt className="font-code text-[11px] uppercase tracking-[.14em] text-morgan-muted">
                Model
              </dt>
              <dd className="mt-1 break-words text-sm font-semibold">
                {modelIdentity}
              </dd>
            </div>
            <div>
              <dt className="font-code text-[11px] uppercase tracking-[.14em] text-morgan-muted">
                Connection
              </dt>
              <dd className="mt-1 flex items-center gap-2 text-sm font-semibold">
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${networkOnline ? "bg-morgan-cyan" : "bg-morgan-yellow"}`}
                />
                {networkOnline ? "Online" : "Offline"}
                <span className="font-normal text-morgan-muted">
                  · network state only
                </span>
              </dd>
            </div>
          </dl>
        </header>

        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,.72fr)]">
          <div className="min-w-0 border-b border-morgan-line p-5 sm:p-8 lg:border-b-0 lg:border-r">
              <div className="flex min-w-0 items-start justify-between gap-4">
                <div className="min-w-0">
                <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-yellow">
                  01 / Configure
                </p>
                <h3 className="mt-2 font-editorial text-3xl">Choose a run</h3>
              </div>
              <div className="flex min-w-0 shrink flex-wrap items-center justify-end gap-2">
                <span className="border border-morgan-line px-3 py-1 font-code text-xs text-morgan-muted" data-testid="benchmark-model-status">
                  {modelReady ? "MODEL READY" : "MODEL NOT READY"}
                </span>
                {!modelReady && (
                  <a
                    className="min-h-11 inline-flex items-center font-semibold text-morgan-yellow underline underline-offset-4"
                    href="#offline-model-lab"
                    data-testid="link-benchmark-load-weights"
                  >
                    Load weights
                  </a>
                )}
              </div>
            </div>

            <fieldset className="mt-6" disabled={busy || props.controlsLocked}>
              <legend className="mb-3 text-sm font-semibold">Test mode</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {modes.map((item, index) => (
                  <label
                    key={item.key}
                    className={`flex min-h-[72px] cursor-pointer items-start gap-3 border p-3 transition-colors ${
                      mode === item.key
                        ? "border-morgan-yellow bg-morgan-blue"
                        : "border-morgan-line hover:border-morgan-cyan"
                    }`}
                  >
                    <input
                      className="mt-1 h-5 w-5 shrink-0 accent-morgan-yellow"
                      type="radio"
                      name="benchmark-mode"
                      value={item.key}
                      checked={mode === item.key}
                      onChange={() => onModeChange(item.key)}
                      aria-label={`${item.label}: ${item.detail}`}
                      data-testid={`benchmark-mode-${item.key}`}
                    />
                    <span className="min-w-0">
                      <span className="block font-code text-[11px] text-morgan-yellow">
                        0{index + 1}
                      </span>
                      <span className="block font-semibold">{item.label}</span>
                      <span className="block text-sm leading-5 text-morgan-muted">
                        {item.detail}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset
              className="mt-6"
              disabled={busy || props.controlsLocked || (mode !== "endurance" && mode !== "device-stress")}
              aria-describedby="benchmark-run-count-help"
            >
              <legend className="mb-3 text-sm font-semibold">Endurance run count</legend>
              <p id="benchmark-run-count-help" className="mb-3 text-sm leading-6 text-morgan-muted">
                Other modes use their fixed test count. Device stress repeats the
                paired run count you choose here; it does not read hardware sensors.
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[20, 50, 100].map((count) => (
                  <label
                    key={count}
                    className={`flex min-h-14 cursor-pointer items-center justify-center gap-2 border px-3 font-code text-sm transition-colors ${
                      runCount === count
                        ? "border-morgan-yellow bg-morgan-blue text-morgan-yellow"
                        : "border-morgan-line hover:border-morgan-cyan"
                    }`}
                  >
                    <input
                      className="h-4 w-4 accent-morgan-yellow"
                      type="radio"
                      name="benchmark-run-count"
                      value={count}
                      checked={runCount === count}
                      onChange={() => onRunCountChange(count)}
                      data-testid={`benchmark-count-${count}`}
                    />
                    {count} runs
                  </label>
                ))}
              </div>
            </fieldset>

            <p className="mb-3 border-l-4 border-morgan-coral bg-morgan-panel px-3 py-2 text-sm font-semibold leading-6 text-morgan-ink" data-testid="runtime-caveat-benchmark">
              {routeCopy.labs.runtimePublicBpe}
            </p>
              <p className="mb-3 text-sm font-semibold leading-6 text-morgan-cyan" data-testid="dynamic-patch-benchmark-cap">
                Per-run generation cap: {props.runtimeGenerationCap ?? 16} / 16 tokens
                {props.runtimeGenerationCap ? " · lowered by the approved Dynamic Patching lab overlay" : " · immutable baseline setting"}
              </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {!running ? (
                <button
                  type="button"
                  className="button-primary inline-flex min-h-14 items-center justify-center gap-2 rounded-sm bg-morgan-yellow px-5 py-3 font-semibold text-morgan-ink disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={onStart}
                  disabled={!modelReady || !canStart}
                  data-testid="benchmark-start"
                >
                  <Play size={18} aria-hidden="true" />
                  Start benchmark
                </button>
              ) : paused ? (
                <button
                  type="button"
                  className="button-primary inline-flex min-h-14 items-center justify-center gap-2 rounded-sm bg-morgan-yellow px-5 py-3 font-semibold text-morgan-ink"
                  onClick={onResume}
                  data-testid="benchmark-resume"
                >
                  <Play size={18} aria-hidden="true" />
                  Resume
                </button>
              ) : (
                <button
                  type="button"
                  className="inline-flex min-h-14 items-center justify-center gap-2 rounded-sm border border-morgan-cyan px-5 py-3 font-semibold text-morgan-cyan hover:bg-morgan-blue"
                  onClick={onPause}
                  data-testid="benchmark-pause"
                >
                  <Pause size={18} aria-hidden="true" />
                  Pause
                </button>
              )}
              <button
                type="button"
                className="inline-flex min-h-14 items-center justify-center gap-2 rounded-sm border border-morgan-line px-5 py-3 font-semibold hover:border-morgan-yellow disabled:cursor-not-allowed disabled:opacity-50"
                onClick={onStop}
                disabled={!running}
                data-testid="benchmark-stop"
              >
                <Square size={16} aria-hidden="true" />
                Stop
              </button>
              <button
                type="button"
                className="inline-flex min-h-14 items-center justify-center gap-2 rounded-sm border border-morgan-line px-5 py-3 font-semibold hover:border-morgan-yellow disabled:cursor-not-allowed disabled:opacity-50"
                onClick={onReset}
                disabled={running}
                data-testid="benchmark-reset"
              >
                <RotateCcw size={17} aria-hidden="true" />
                Reset
              </button>
            </div>
            {manualReason ? (
              <p
                className="mt-4 border-l-2 border-morgan-yellow bg-morgan-page p-4 text-sm leading-6 text-morgan-muted"
                role="note"
                data-testid="benchmark-manual-only"
              >
                {manualReason}
              </p>
            ) : null}
            <details className="mt-6 border-y border-morgan-line py-3" data-testid="benchmark-device-protocol">
              <summary className="min-h-12 cursor-pointer py-2 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                Device protocol and manual observations
              </summary>
              <div className="mt-3 space-y-5">
                <label className="block text-sm font-semibold">
                  Repeatable test profile
                  <select
                    className="mt-2 min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page px-3 text-base"
                    value={profile}
                    onChange={(event) =>
                      onProfileChange(event.currentTarget.value as BenchmarkProfile)
                    }
                    data-testid="benchmark-profile"
                  >
                    <option value="idle-control">A · Idle control</option>
                    <option value="controlled-inference">B · Controlled inference</option>
                    <option value="maximum-concurrent">C · Maximum concurrent workload</option>
                    <option value="offline-stress">D · Offline stress</option>
                  </select>
                </label>
                <p className="border-l-2 border-morgan-cyan pl-3 text-sm leading-6 text-morgan-muted" role="note">
                  {profileNotes[profile]}
                </p>
                {profile === "controlled-inference" ? (
                  <p className="text-sm leading-6 text-morgan-muted" data-testid="benchmark-profile-b-steps">
                    Record the phone’s actual elapsed time, battery observations, thermal observations, model/build identity, run count, errors, offline state, and accessibility checks. Browser online/offline status does not prove airplane mode. Leave unreadable or unavailable values blank; do not estimate them.
                  </p>
                ) : null}
                <label className="block text-sm font-semibold">
                  Target observation duration
                  <select
                    className="mt-2 min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page px-3 text-base"
                    value={durationMinutes}
                    onChange={(event) =>
                      onDurationChange(Number(event.currentTarget.value) as 1 | 5 | 10 | 15 | 30)
                    }
                    data-testid="benchmark-duration"
                  >
                    {[1, 5, 10, 15, 30].map((minutes) => (
                      <option key={minutes} value={minutes}>
                        {minutes} minute{minutes === 1 ? "" : "s"}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="text-sm leading-6 text-morgan-muted">
                  The target duration is your manual observation window. Each
                  worker job still has a hard cap of 100 paired runs; it does
                  not keep running to fill the entire window automatically.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-semibold">
                    Airplane mode (observed manually)
                    <select
                      className="mt-2 min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page px-3 text-base"
                      value={manualObservations.airplaneModeObservation}
                      onChange={(event) =>
                        onManualObservationChange(
                          "airplaneModeObservation",
                          event.currentTarget.value as "unknown" | "yes" | "no",
                        )
                      }
                      data-testid="manual-airplane-mode"
                    >
                      <option value="unknown">Unknown / not checked</option>
                      <option value="yes">On</option>
                      <option value="no">Off</option>
                    </select>
                  </label>
                  {([
                    ["startBatteryPercent", "Starting battery percentage"],
                    ["endBatteryPercent", "Ending battery percentage"],
                    ["screenBrightnessPercent", "Screen brightness percentage"],
                    ["elapsedMinutes", "Observed elapsed minutes"],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="block text-sm font-semibold">
                      {label}
                      <input
                        className="mt-2 min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page px-3 text-base"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max={key === "elapsedMinutes" ? "30" : "100"}
                        step="0.1"
                        value={manualObservations[key]}
                        onChange={(event) =>
                          onManualObservationChange(key, event.currentTarget.value)
                        }
                        data-testid={`manual-${key}`}
                      />
                    </label>
                  ))}
                  {([
                    ["concurrentApplications", "Other applications"],
                    ["musicPlayback", "Music playback"],
                    ["temperatureObservations", "Temperature observations"],
                    ["responsiveness", "Perceived responsiveness"],
                    ["deviceDescription", "Device model and OS (manual)"],
                    ["browserDescription", "Browser and version (manual)"],
                    ["accessibilityChecks", "Accessibility checks performed"],
                    ["failureNotes", "Failures or interruptions"],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="block text-sm font-semibold">
                      {label}
                      <input
                        className="mt-2 min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page px-3 text-base"
                        type="text"
                        value={manualObservations[key]}
                        onChange={(event) =>
                          onManualObservationChange(key, event.currentTarget.value)
                        }
                        data-testid={`manual-${key}`}
                      />
                    </label>
                  ))}
                </div>
                <div className="border-t border-morgan-line pt-4">
                  <p className="text-sm font-semibold">Mark the measured work window</p>
                  <p className="mt-1 text-sm leading-6 text-morgan-muted">
                    This counts paired model runs between your two taps, instead
                    of dividing today's battery change by unrelated older runs.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <button
                      type="button"
                      className="inline-flex min-h-12 items-center justify-center border border-morgan-cyan px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => onCaptureObservationWindow("start")}
                      disabled={busy}
                      data-testid="benchmark-observation-start"
                    >
                      Start observation window
                    </button>
                    <button
                      type="button"
                      className="inline-flex min-h-12 items-center justify-center border border-morgan-line px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => onCaptureObservationWindow("finish")}
                      disabled={
                        busy ||
                        manualObservations.windowStartedAfterPairs === null
                      }
                      data-testid="benchmark-observation-finish"
                    >
                      Finish observation window
                    </button>
                  </div>
                  <p className="mt-2 text-sm text-morgan-muted" role="status" aria-live="polite">
                    {observedModelPairs === null
                      ? manualObservations.windowStartedAfterPairs === null
                        ? "No work window recorded."
                        : `Started after ${manualObservations.windowStartedAfterPairs} earlier paired runs; finish the window to measure completed work.`
                      : `This window contains ${observedModelPairs} paired runs.`}
                  </p>
                </div>
                <dl className="grid gap-2 border-t border-morgan-line pt-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-morgan-muted">Battery change</dt>
                    <dd className="mt-1 font-code">
                      {consumedPercentagePoints === null
                        ? "Not recorded"
                        : `${consumedPercentagePoints.toFixed(1)} percentage points`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-morgan-muted">Percentage points per hour</dt>
                    <dd className="mt-1 font-code">
                      {percentagePointsPerHour === null
                        ? "Not calculated"
                        : `${percentagePointsPerHour.toFixed(2)} pp/hour`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-morgan-muted">Window pairs per battery point</dt>
                    <dd className="mt-1 font-code">
                      {runsPerPercentagePoint === null
                        ? "Not calculated"
                        : `${runsPerPercentagePoint.toFixed(2)} pairs/pp`}
                    </dd>
                  </div>
                </dl>
                {(
                  (manualObservations.startBatteryPercent.trim() !== "" &&
                    (!Number.isFinite(startBattery) || startBattery < 0 || startBattery > 100)) ||
                  (manualObservations.endBatteryPercent.trim() !== "" &&
                    (!Number.isFinite(endBattery) || endBattery < 0 || endBattery > 100))
                ) ? (
                  <p className="text-sm text-morgan-yellow" role="alert">
                    Enter battery percentages from 0 to 100.
                  </p>
                ) : null}
                <p className="text-sm leading-6 text-morgan-muted">
                  Battery values are manual percentage-point observations, not
                  joules or a direct measurement of energy per token.
                </p>
                <button
                  type="button"
                  className="inline-flex min-h-12 items-center justify-center border border-morgan-cyan px-4 py-2 text-sm font-semibold text-morgan-cyan hover:bg-morgan-blue"
                  onClick={onAddManualRecord}
                  data-testid="benchmark-add-manual-record"
                >
                  Save manual observation
                </button>
              </div>
            </details>

            <div
              className="mt-6 border-l-2 border-morgan-cyan bg-morgan-blue/40 p-4"
              role={error ? "alert" : "status"}
              aria-live={error ? "assertive" : "polite"}
              data-testid="benchmark-status"
            >
              <p className="font-code text-[11px] uppercase tracking-[.14em] text-morgan-cyan">
                Run status
              </p>
              <p className="mt-1 text-sm leading-6">{currentStatus}</p>
              {error ? (
                <p className="mt-2 text-sm leading-6 text-morgan-yellow">
                  {error}
                </p>
              ) : null}
            </div>
          </div>

          <aside className="min-w-0 p-5 sm:p-8" aria-labelledby="limits-title">
            <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-yellow">
              02 / Read carefully
            </p>
            <h3 id="limits-title" className="mt-2 font-editorial text-3xl">
              What this does not prove
            </h3>
            <ul className="mt-5 space-y-4 text-sm leading-6 text-morgan-muted">
              <li className="border-l border-morgan-yellow pl-3">
                Matching outputs are output agreement—not correctness,
                accuracy, or a quality score.
              </li>
              <li className="border-l border-morgan-yellow pl-3">
                Device-stress observations are manual-only. Watch the device
                yourself; this panel does not observe temperature, throttling,
                battery, or physical conditions.
              </li>
              <li className="border-l border-morgan-yellow pl-3">
                Browser measurements for heat and energy use are unsupported.
                No browser result here establishes battery life or energy per
                token.
              </li>
              <li className="border-l border-morgan-yellow pl-3">
                A small pilot and its measured results do not establish how a
                larger model will behave.
              </li>
            </ul>
            <div className="mt-7 border-t border-morgan-line pt-5">
              <p className="font-code text-[11px] uppercase tracking-[.14em] text-morgan-yellow">
                Data stays in your hands
              </p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                Records stay in this page unless you opt in to local history or choose Export. Exports can contain prompts, raw outputs, and manual notes. Archon does not upload or publish them.
              </p>
              <label className="mt-4 flex min-h-12 items-center gap-3 text-sm font-semibold">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-morgan-yellow"
                  checked={keepHistoryOnDevice}
                  onChange={(event) =>
                    onKeepHistoryChange(event.currentTarget.checked)
                  }
                  data-testid="benchmark-keep-history"
                />
                Keep new results in this browser
              </label>
              <p
                className="mt-2 text-sm leading-6 text-morgan-muted"
                role="status"
                aria-live="polite"
                data-testid="benchmark-history-status"
              >
                {historyStatus ??
                  `${savedHistoryCount} saved result${savedHistoryCount === 1 ? "" : "s"} on this device.`}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button
                  type="button"
                  className="inline-flex min-h-12 items-center justify-center border border-morgan-cyan px-4 py-2 text-sm font-semibold text-morgan-cyan disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={onLoadHistory}
                  disabled={savedHistoryCount === 0}
                  data-testid="benchmark-load-history"
                >
                  Load saved history
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-12 items-center justify-center border border-morgan-line px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={onRemoveHistory}
                  disabled={savedHistoryCount === 0}
                  data-testid="benchmark-remove-history"
                >
                  Delete saved history
                </button>
              </div>
              <button
                type="button"
                className="mt-4 inline-flex min-h-14 w-full items-center justify-center gap-2 border border-morgan-cyan px-4 py-3 font-semibold text-morgan-cyan hover:bg-morgan-blue disabled:cursor-not-allowed disabled:opacity-50"
                onClick={onExport}
                disabled={records.length === 0}
                data-testid="benchmark-export"
              >
                <Download size={18} aria-hidden="true" />
                Export JSON
              </button>
              <label className="mt-4 flex min-h-12 items-start gap-3 text-sm leading-6">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 shrink-0 accent-morgan-yellow"
                  checked={publicReleaseConsent}
                  onChange={(event) =>
                    onPublicReleaseConsentChange(event.currentTarget.checked)
                  }
                  data-testid="benchmark-public-release-consent"
                />
                <span>
                  I explicitly consent to public release of these records. This
                  only records my choice in an export; it does not publish or
                  upload anything. Exported prompts and outputs may be sensitive.
                </span>
              </label>
              <label className="mt-4 block text-sm font-semibold">
                Import a dated Archon benchmark JSON file
                <input
                  className="mt-2 block min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page p-2 text-sm file:mr-3 file:min-h-10 file:border-0 file:bg-morgan-yellow file:px-3 file:font-semibold file:text-morgan-ink"
                  type="file"
                  accept=".json,application/json"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file) onImport(file);
                    event.currentTarget.value = "";
                  }}
                  data-testid="benchmark-import"
                />
              </label>
              <p
                className="mt-2 text-sm leading-6 text-morgan-muted"
                role={importStatus?.startsWith("Import failed") ? "alert" : "status"}
                aria-live={importStatus?.startsWith("Import failed") ? "assertive" : "polite"}
                data-testid="benchmark-import-status"
              >
                {importStatus ?? "Imported records are validated and shown in this page only. They are not saved or shared automatically. Any later public release requires a separate review and fresh consent."}
              </p>
            </div>
          </aside>
        </div>

        <section
          className="border-t border-morgan-line px-5 py-6 sm:px-8 sm:py-8"
          aria-labelledby="benchmark-results-title"
          aria-describedby="benchmark-results-note"
          data-testid="benchmark-results"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-yellow">
                03 / Recorded runs
              </p>
              <h3 id="benchmark-results-title" className="mt-2 font-editorial text-3xl">
                Results from this session
              </h3>
            </div>
            <p id="benchmark-results-note" className="max-w-xl text-sm leading-6 text-morgan-muted">
              Values below are supplied by the benchmark runner. Missing
              measurements stay marked as not recorded; no scores or averages
              are inferred here.
            </p>
          </div>

          {records.length === 0 ? (
            <div
              className="mt-6 border border-dashed border-morgan-line px-5 py-8 text-center"
              role="region"
              aria-label="No benchmark results"
              data-testid="benchmark-empty-results"
            >
              <p className="font-editorial text-2xl">No runs recorded yet.</p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                Completed, failed, and stopped runs will appear here after the
                runner supplies a record.
              </p>
            </div>
          ) : (
            <ol className="mt-6 space-y-3">
              {records.map((record) => (
                <li
                  key={record.id}
                  className="min-w-0 border border-morgan-line bg-morgan-page p-4 sm:p-5"
                  data-testid={`benchmark-record-${record.id}`}
                >
                  <div className="flex flex-col justify-between gap-3 border-b border-morgan-line pb-3 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <h4 className="font-semibold">
                        {modeLabel(record.mode)}
                        <span className="ml-2 break-all font-code text-xs text-morgan-muted">
                          {record.id}
                        </span>
                      </h4>
                      <p className="mt-1 text-sm text-morgan-muted">
                        Profile: {record.profile.replaceAll("-", " ")} · target{" "}
                        {record.durationTargetMinutes} minutes
                      </p>
                      <p className="mt-1 text-sm text-morgan-muted">
                        {formatTimestamp(record.timestamp)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex min-h-9 items-center border px-3 font-code text-xs uppercase tracking-[.08em] ${
                        record.status === "complete"
                          ? "border-morgan-cyan text-morgan-cyan"
                          : "border-morgan-yellow text-morgan-yellow"
                      }`}
                    >
                      {record.status}
                    </span>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 text-sm sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                    <div>
                      <dt className="text-morgan-muted">Runs</dt>
                      <dd className="mt-1 font-code">
                        {record.completedRuns} / {record.requestedRuns}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">Duration</dt>
                      <dd className="mt-1 font-code">{formatDuration(record.durationMs)}</dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">Reference speed</dt>
                      <dd className="mt-1 font-code">{formatRate(record.referenceTokensPerSecond)}</dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">Quantized speed</dt>
                      <dd className="mt-1 font-code">{formatRate(record.quantizedTokensPerSecond)}</dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">Reference mean / median / max</dt>
                      <dd className="mt-1 font-code">
                        {formatDuration(record.referenceMeanMs ?? Number.NaN)} /{" "}
                        {formatDuration(record.referenceMedianMs ?? Number.NaN)} /{" "}
                        {formatDuration(record.referenceMaximumMs ?? Number.NaN)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">8-bit mean / median / max</dt>
                      <dd className="mt-1 font-code">
                        {formatDuration(record.quantizedMeanMs ?? Number.NaN)} /{" "}
                        {formatDuration(record.quantizedMedianMs ?? Number.NaN)} /{" "}
                        {formatDuration(record.quantizedMaximumMs ?? Number.NaN)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">F32 first token mean / median</dt>
                      <dd className="mt-1 font-code">
                        {formatDuration(record.referenceMeanFirstTokenMs ?? Number.NaN)} /{" "}
                        {formatDuration(record.referenceMedianFirstTokenMs ?? Number.NaN)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">8-bit first token mean / median</dt>
                      <dd className="mt-1 font-code">
                        {formatDuration(record.quantizedMeanFirstTokenMs ?? Number.NaN)} /{" "}
                        {formatDuration(record.quantizedMedianFirstTokenMs ?? Number.NaN)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">Model load / worker init</dt>
                      <dd className="mt-1 font-code">
                        {formatDuration(record.modelLoadDurationMs ?? Number.NaN)} /{" "}
                        {formatDuration(record.workerInitializationMs ?? Number.NaN)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">Saved model files</dt>
                      <dd className="mt-1 font-code">
                        F32 {record.referenceFileBytes ?? "Not recorded"} B · 8-bit{" "}
                        {record.quantizedFileBytes ?? "Not recorded"} B
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">Whole-page JS heap before / after</dt>
                      <dd className="mt-1 font-code">
                        {record.runtimeHeapBeforeBytes === null
                          ? "Not supported"
                          : `${record.runtimeHeapBeforeBytes} B`}{" "}
                        /{" "}
                        {record.runtimeHeapAfterBytes === null
                          ? "Not supported"
                          : `${record.runtimeHeapAfterBytes} B`}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">New page resource entries</dt>
                      <dd className="mt-1 font-code">
                        {record.pageResourceEntriesAdded === null
                          ? "Not recorded"
                          : `${record.pageResourceEntriesAdded} · not a full network audit`}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">Generated tokens</dt>
                      <dd className="mt-1 font-code">
                        F32 {record.referenceTokenCount} · 8-bit {record.quantizedTokenCount}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">Changed outputs</dt>
                      <dd className="mt-1 font-code">
                        {record.changedOutputs === null
                          ? "Not recorded"
                          : record.changedOutputs}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-morgan-muted">Agreement note</dt>
                      <dd className="mt-1 leading-5 text-morgan-muted">
                        {record.changedOutputs === null
                          ? "Not recorded"
                          : "Difference count only; not a correctness measure."}
                      </dd>
                    </div>
                  </dl>
                  {record.timingProfile ? (
                    <details
                      className="mt-4 border-t border-morgan-line pt-3"
                      data-testid={`benchmark-stage-timings-${record.id}`}
                    >
                      <summary className="min-h-12 cursor-pointer py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                        Show load, warmup, and stage timings
                      </summary>
                      <div className="mt-2 space-y-3 text-sm leading-6">
                        <p>
                          Source: <code>{record.timingProfile.loadSource}</code> ·
                          JavaScript CPU · F32 compute · INT8-stored weights with
                          FP32 dequantized compute. Ragged reducer called: no.
                          Inference network requests: 0.
                        </p>
                        <p className="text-morgan-muted">
                          First inference after model load (not device-cold):
                          F32 {formatDuration(record.timingProfile.firstPostLoadInferenceMs?.reference ?? Number.NaN)} ·
                          INT8-stored {formatDuration(record.timingProfile.firstPostLoadInferenceMs?.quantized ?? Number.NaN)}.
                          One excluded warmup per variant:
                          F32 {formatDuration(record.timingProfile.warmupInferenceMs?.reference ?? Number.NaN)} ·
                          INT8-stored {formatDuration(record.timingProfile.warmupInferenceMs?.quantized ?? Number.NaN)}.
                          Warm samples: {record.timingProfile.warmSampleCount}; p95 uses nearest rank.
                        </p>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[40rem] border-collapse text-left text-xs">
                            <caption className="sr-only">
                              Stage median and nearest-rank p95 timings from warm samples.
                            </caption>
                            <thead>
                              <tr className="border-b border-morgan-line">
                                <th scope="col" className="p-2">Stage</th>
                                <th scope="col" className="p-2">F32 median / p95</th>
                                <th scope="col" className="p-2">INT8-stored, FP32 median / p95</th>
                              </tr>
                            </thead>
                            <tbody>
                              {([
                                ["Run-limit validation", "runLimitValidationMs"],
                                ["Prompt validation and tokenization", "promptValidationAndTokenizationMs"],
                                ["Prefill (includes projection/decode work)", "prefillMs"],
                                ["Decode loop (includes projection/decode work)", "decodeLoopMs"],
                                ["Output validation and UTF-8 decode", "outputValidationAndUtf8DecodeMs"],
                                ["End-to-end generation", "totalMs"],
                              ] as const).map(([label, field]) => (
                                <tr key={field} className="border-b border-morgan-line/60">
                                  <th scope="row" className="p-2 font-medium">{label}</th>
                                  <td className="p-2 font-code">
                                    {formatProfilePercentiles(record.timingProfile!.generationProfiles.reference, field)}
                                  </td>
                                  <td className="p-2 font-code">
                                    {formatProfilePercentiles(record.timingProfile!.generationProfiles.quantized, field)}
                                  </td>
                                </tr>
                              ))}
                              {([
                                ["Bundle preflight", "preflightChecksMs"],
                                ["Bundle SHA-256", "bundleHashMs"],
                                ["Metadata and tensor layout validation", "metadataAndTensorLayoutValidationMs"],
                                ["Tensor load and finite validation", "tensorLoadAndFiniteValidationMs"],
                              ] as const).map(([label, field]) => (
                                <tr key={field} className="border-b border-morgan-line/60">
                                  <th scope="row" className="p-2 font-medium">{label}</th>
                                  <td className="p-2 font-code">
                                    {record.timingProfile!.loadProfiles
                                      ? formatDuration(record.timingProfile!.loadProfiles.reference[field])
                                      : "Not recorded"}
                                  </td>
                                  <td className="p-2 font-code">
                                    {record.timingProfile!.loadProfiles
                                      ? formatDuration(record.timingProfile!.loadProfiles.quantized[field])
                                      : "Not recorded"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <p className="text-morgan-muted">
                          INT8 decode is not timed separately; its CPU projection
                          work is inside prefill/decode. JS heap delta:{" "}
                          {record.timingProfile.environment.jsHeapDeltaAvailable
                            ? `${record.timingProfile.environment.jsHeapDeltaBytes} B`
                            : "N/A"}.
                          This is a whole-page JS heap diagnostic, not total process
                          or GPU memory. Device scope is unverified.
                        </p>
                      </div>
                    </details>
                  ) : null}
                  {record.error ? (
                    <p className="mt-4 border-l-2 border-morgan-yellow pl-3 text-sm leading-6 text-morgan-yellow">
                      {record.error}
                    </p>
                  ) : null}
                  {record.cases.length > 0 ? (
                    <details className="mt-4 border-t border-morgan-line pt-3">
                      <summary
                        className="min-h-12 cursor-pointer py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                        data-testid={`benchmark-details-${record.id}`}
                      >
                        Show the fixture expectation and actual model text
                      </summary>
                      <ol className="mt-3 space-y-4">
                        {record.cases.map((testCase, index) => (
                          <li
                            key={`${testCase.id}-${index}`}
                            className="min-w-0 border-l-2 border-morgan-cyan pl-4"
                            data-testid={`benchmark-case-${record.id}-${index}`}
                          >
                            <h5 className="font-code text-xs text-morgan-yellow">
                              {testCase.id}
                            </h5>
                            <p className="mt-2 break-words font-code text-xs leading-5 text-morgan-muted">
                              Prompt: {testCase.prompt}
                            </p>
                            <p className="mt-2 text-sm leading-6">
                              Independent fixture expectation:{" "}
                              {testCase.expectedDenominator === undefined
                                ? "not recorded"
                                : testCase.expectedDenominator}
                            </p>
                            <div className="mt-2 grid gap-3 sm:grid-cols-2">
                              {(
                                [
                                  {
                                    label: "F32 actual output",
                                    result: testCase.reference,
                                  },
                                  {
                                    label: "8-bit actual output",
                                    result: testCase.quantized,
                                  },
                                ] as const
                              ).map(({ label, result }) => {
                                return (
                                  <div
                                    key={label}
                                    className="min-w-0 border border-morgan-line p-3"
                                  >
                                    <p className="text-xs font-semibold">{label}</p>
                                    <p className="mt-2 break-words whitespace-pre-wrap font-code text-sm leading-6">
                                      {result.text ?? "[invalid UTF-8 output]"}
                                    </p>
                                    <p className="mt-2 text-xs text-morgan-muted">
                                      {result.finishReason} · {result.tokenCount} tokens ·{" "}
                                      {formatDuration(
                                        label === "F32 actual output"
                                          ? testCase.referenceGenerationDurationMs
                                          : testCase.quantizedGenerationDurationMs,
                                      )}{" "}
                                      generation · first token{" "}
                                      {formatDuration(
                                        label === "F32 actual output"
                                          ? testCase.referenceFirstTokenMs ?? Number.NaN
                                          : testCase.quantizedFirstTokenMs ?? Number.NaN,
                                      )}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </li>
                        ))}
                      </ol>
                    </details>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </section>
  );
}

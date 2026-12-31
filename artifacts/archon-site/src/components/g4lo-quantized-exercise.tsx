import {
  calculateG4loDisplacementFixture,
  G4LO_DISPLACEMENT_FIXTURE,
  PUBLIC_BPE_BUNDLE_PINS,
  type LocalGenerationProfile,
  type PublicBpeBundleExpectation,
  type PublicBpeBundleLoadProfile,
} from "@workspace/archon-inference/browser";
import { ArrowDown, Download, LoaderCircle, Square } from "lucide-react";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import routeCopy from "@/content/release-route-copy.json" with { type: "json" };
import { useAccessibilityPreferences, type SiteLanguage } from "./accessibility-settings";
import { EfficiencyLabPanel } from "./efficiency-lab-panel";
import { getG4loCopy } from "./g4lo-copy";
import { getPwaInstallCopy } from "./pwa-install-copy";
import { FixtureEquation } from "./fixture-equation";
import {
  ArchonChatDock,
  type ArchonChatMessage,
} from "./archon-chat-dock";
import {
  BenchmarkLab,
  type BenchmarkMode,
  type BenchmarkProfile,
  type BenchmarkTimingProfile,
  type ManualDeviceObservations,
} from "./benchmark-lab";
import type { OfflineShellReadiness } from "@/hooks/use-offline-shell-readiness";
import {
  getPublicBpeStorageStatus,
  readVerifiedPublicBpeBundles,
  removeSavedPublicBpeBundles,
  requestPersistentModelStorage,
  saveVerifiedPublicBpeBundles,
  type PublicBpeStorageStatus,
} from "@/lib/public-model-storage";
import {
  appendBenchmarkHistoryRecord,
  getBenchmarkHistoryCount,
  readBenchmarkHistory,
  removeBenchmarkHistory,
} from "@/lib/benchmark-history";
import {
  normalizeBenchmarkHistoryRecord,
  parseBenchmarkExportText,
} from "@/lib/benchmark-export.mjs";
import {
  createChatLedgerEntry,
  exportChatLedgerJson,
  MAX_CHAT_LEDGER_ENTRIES,
  type ArchonChatLedgerEntry,
  type ChatInputSource,
  type ChatRunOutcome,
} from "@/lib/archon-chat-ledger";
import {
  Day27MobilePromptBridge,
  IndexedDbDay27Persistence,
  type Day27RuntimeIdentity,
  type MobilePromptEnvelope,
  type WorkerProposalResponse,
} from "@/prototypes/day27/mobile-prompt-bridge";
import type {
  TriangleModelRuntime,
  TriangleRuntimeComparison,
} from "@/lib/triangle-model-runtime";
import {
  EFFICIENCY_LAB_CONFIG,
  createEfficiencySchedule,
  createUnrunEfficiencyObservation,
  summarizeEfficiencyPairs,
  type EfficiencyLabRecord,
  type EfficiencyObservation,
  type EfficiencyPairResult,
  type EfficiencyWarmupResult,
  type EfficiencyWorkerResult,
} from "@/lib/efficiency-lab-contract";

type BundleRecord = PublicBpeBundleExpectation & {
  readonly file: string;
  readonly label: string;
  readonly quantization: PublicBpeBundleExpectation["quantization"];
};

type BundleManifest = {
  readonly format: "archon-public-bpe-downloads-v1";
  readonly license: "CC0-1.0";
  readonly parameter_count: number;
  readonly seed: number;
  readonly source_checkpoint_sha256: string;
  readonly tokenizer_sha256: string;
  readonly architecture: Readonly<Record<string, number>>;
  readonly files: {
    readonly reference: BundleRecord;
    readonly quantized: BundleRecord;
  };
};

type ModelOutput = {
  readonly text: string | null;
  readonly finishReason: string;
  readonly tokenCount: number;
  readonly generationDurationMs?: number;
  readonly firstTokenMs?: number | null;
};

type Comparison = {
  readonly reference: ModelOutput;
  readonly quantized: ModelOutput;
};

type BenchmarkCase = {
  readonly id: string;
  readonly prompt: string;
  readonly expectedDenominator?: number;
  readonly reference: ModelOutput;
  readonly quantized: ModelOutput;
  readonly referenceFirstTokenMs: number | null;
  readonly quantizedFirstTokenMs: number | null;
  readonly referenceGenerationDurationMs: number;
  readonly quantizedGenerationDurationMs: number;
};

type BenchmarkRecord = {
  readonly id: string;
  readonly mode: BenchmarkMode | "manual-control";
  readonly status: "complete" | "failed" | "stopped";
  readonly timestamp: string;
  readonly profile: BenchmarkProfile;
  readonly durationTargetMinutes: 1 | 5 | 10 | 15 | 30;
  readonly manualObservations: ManualDeviceObservations;
  readonly completedRuns: number;
  readonly requestedRuns: number;
  readonly durationMs: number;
  readonly referenceTokenCount: number;
  readonly quantizedTokenCount: number;
  readonly referenceTokensPerSecond: number | null;
  readonly quantizedTokensPerSecond: number | null;
  readonly changedOutputs: number | null;
  readonly referenceMeanMs: number | null;
  readonly referenceMedianMs: number | null;
  readonly referenceMaximumMs: number | null;
  readonly quantizedMeanMs: number | null;
  readonly quantizedMedianMs: number | null;
  readonly quantizedMaximumMs: number | null;
  readonly referenceMeanFirstTokenMs: number | null;
  readonly referenceMedianFirstTokenMs: number | null;
  readonly quantizedMeanFirstTokenMs: number | null;
  readonly quantizedMedianFirstTokenMs: number | null;
  readonly workerInitializationMs: number | null;
  readonly modelLoadDurationMs: number | null;
  readonly referenceFileBytes: number | null;
  readonly quantizedFileBytes: number | null;
  readonly runtimeHeapBeforeBytes: number | null;
  readonly runtimeHeapAfterBytes: number | null;
  readonly pageResourceEntriesAdded: number | null;
  readonly timingProfile?: BenchmarkTimingProfile | null;
  readonly cases: readonly BenchmarkCase[];
  readonly error?: string;
};

function isBenchmarkRecord(value: unknown): value is BenchmarkRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<BenchmarkRecord>;
  return (
    typeof record.id === "string" &&
    typeof record.timestamp === "string" &&
    typeof record.completedRuns === "number" &&
    typeof record.requestedRuns === "number" &&
    Array.isArray(record.cases) &&
    (record.status === "complete" ||
      record.status === "failed" ||
      record.status === "stopped") &&
    (record.mode === "manual-control" ||
      record.mode === "quick" ||
      record.mode === "comparison" ||
      record.mode === "validation" ||
      record.mode === "endurance" ||
      record.mode === "recovery" ||
      record.mode === "device-stress") &&
    (record.profile === "idle-control" ||
      record.profile === "controlled-inference" ||
      record.profile === "maximum-concurrent" ||
      record.profile === "offline-stress") &&
    typeof record.manualObservations === "object" &&
    record.manualObservations !== null &&
    [
      record.manualObservations.airplaneModeObservation,
      record.manualObservations.startBatteryPercent,
      record.manualObservations.endBatteryPercent,
      record.manualObservations.screenBrightnessPercent,
      record.manualObservations.concurrentApplications,
      record.manualObservations.musicPlayback,
      record.manualObservations.temperatureObservations,
      record.manualObservations.responsiveness,
      record.manualObservations.elapsedMinutes,
      record.manualObservations.deviceDescription,
      record.manualObservations.browserDescription,
      record.manualObservations.accessibilityChecks,
      record.manualObservations.failureNotes,
    ].every((field) => typeof field === "string") &&
    [record.manualObservations.windowStartedAfterPairs, record.manualObservations.windowFinishedAfterPairs].every(
      (field) => field === null || (typeof field === "number" && Number.isFinite(field)),
    ) &&
    record.cases.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.prompt === "string" &&
        typeof item.reference === "object" &&
        item.reference !== null &&
        (typeof item.reference.text === "string" ||
          item.reference.text === null) &&
        typeof item.quantized === "object" &&
        item.quantized !== null &&
        (typeof item.quantized.text === "string" ||
          item.quantized.text === null),
    )
  );
}

type WorkerMessage =
  | { readonly type: "ready" }
  | {
      readonly type: "loaded";
      readonly referenceDigest: string;
      readonly quantizedDigest: string;
      readonly referenceLoadProfile: PublicBpeBundleLoadProfile;
      readonly quantizedLoadProfile: PublicBpeBundleLoadProfile;
    }
  | {
      readonly type: "comparison";
      readonly reference: ModelOutput;
      readonly quantized: ModelOutput;
      readonly referenceDurationMs: number;
      readonly quantizedDurationMs: number;
      readonly referenceFirstTokenMs: number | null;
      readonly quantizedFirstTokenMs: number | null;
    }
  | {
      readonly type: "triangle-comparison";
      readonly requestId: string;
      readonly reference: TriangleRuntimeComparison["reference"];
      readonly quantized: TriangleRuntimeComparison["quantized"];
      readonly referenceDigest: string;
      readonly quantizedDigest: string;
      readonly runtimeBackend: string;
      readonly promptTokenCounts: { readonly reference: number; readonly quantized: number };
      readonly contextTokenLimits: { readonly reference: number; readonly quantized: number };
    }
  | { readonly type: "triangle-error"; readonly requestId: string; readonly message: string }
  | {
      readonly type: "efficiency-progress";
      readonly requestId: string;
      readonly pairIndex: number;
      readonly observation: EfficiencyPairResult["reference"];
      readonly rawCompletionAgreement?: boolean | null;
      readonly pairElapsedMs?: number | null;
    }
  | {
      readonly type: "efficiency-warmup-progress";
      readonly requestId: string;
      readonly warmupIndex: number;
      readonly observation: EfficiencyObservation;
    }
  | {
      readonly type: "efficiency-complete";
      readonly requestId: string;
      readonly result: EfficiencyWorkerResult;
    }
  | {
      readonly type: "efficiency-error";
      readonly requestId: string;
      readonly category: "model_unavailable" | "invalid_request";
    }
  | {
      readonly type: "chat-result";
      readonly requestId: string;
      readonly text: string | null;
      readonly finishReason: string;
      readonly tokenCount: number;
      readonly durationMs: number;
      readonly firstTokenMs: number | null;
      readonly modelDigest: string;
    }
  | {
      readonly type: "benchmark-progress";
      readonly id: string;
      readonly completedRuns: number;
      readonly requestedRuns: number;
    }
  | {
      readonly type: "benchmark-complete";
      readonly id: string;
      readonly status: "complete" | "stopped";
      readonly mode:
        | "quick"
        | "comparison"
        | "validation"
        | "endurance"
        | "device-stress";
      readonly requestedRuns: number;
      readonly completedRuns: number;
      readonly durationMs: number;
      readonly referenceDurationMs: number[];
      readonly quantizedDurationMs: number[];
      readonly referenceFirstTokenMs: Array<number | null>;
      readonly quantizedFirstTokenMs: Array<number | null>;
      readonly referenceGenerationProfiles: LocalGenerationProfile[];
      readonly quantizedGenerationProfiles: LocalGenerationProfile[];
      readonly firstPostLoadInferenceMs: { readonly reference: number; readonly quantized: number };
      readonly warmupInferenceMs: { readonly reference: number; readonly quantized: number };
      readonly referenceTokenCount: number;
      readonly quantizedTokenCount: number;
      readonly changedOutputs: number;
      readonly cases: BenchmarkCase[];
    }
  | { readonly type: "error"; readonly phase: "load" | "run"; readonly message: string };

type ComparisonWorker = Worker & {
  onmessage: ((event: MessageEvent<WorkerMessage>) => void) | null;
};

const manifestUrl = `${import.meta.env.BASE_URL}models/archon-bpe-manifest.json`;
const modelPromptLimitBytes = 512;
const speechWatchdogMs = 45_000;
const chatWorkerWatchdogMs = 60_000;

function isPageHidden(): boolean {
  return document.visibilityState === "hidden";
}

type SpeechRecognitionResultLike = {
  readonly isFinal?: boolean;
  readonly 0?: { readonly transcript?: string };
};

type SpeechResultEventLike = Event & {
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
};

type SpeechErrorEventLike = Event & { readonly error?: string };

type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: SpeechErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

function getBrowserSpeechRecognitionConstructor():
  | BrowserSpeechRecognitionConstructor
  | null {
  if (typeof window === "undefined") return null;
  const speechWindow = window as Window & {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

function parseManifest(value: unknown): BundleManifest {
  if (!value || typeof value !== "object") {
    throw new Error("The public model manifest is not an object.");
  }
  const manifest = value as Partial<BundleManifest>;
  const files = manifest.files;
  if (
    manifest.format !== "archon-public-bpe-downloads-v1" ||
    manifest.license !== "CC0-1.0" ||
    manifest.parameter_count !== 94_528 ||
    manifest.seed !== 7331 ||
    manifest.source_checkpoint_sha256 !==
      PUBLIC_BPE_BUNDLE_PINS.sourceCheckpointSha256 ||
    manifest.tokenizer_sha256 !== PUBLIC_BPE_BUNDLE_PINS.tokenizerSha256 ||
    !files ||
    !files.reference ||
    !files.quantized ||
    !manifest.architecture ||
    typeof manifest.architecture !== "object" ||
    Object.values(manifest.architecture).some(
      (value) => typeof value !== "number" || !Number.isFinite(value),
    )
  ) {
    throw new Error("The public model download manifest is incomplete or unsupported.");
  }
  const records = [
    [files.reference, PUBLIC_BPE_BUNDLE_PINS.reference],
    [files.quantized, PUBLIC_BPE_BUNDLE_PINS.quantized],
  ] as const;
  for (const [record, pin] of records) {
    if (
      !Number.isSafeInteger(record.bytes) ||
      record.bytes !== pin.bytes ||
      record.sha256 !== pin.sha256 ||
      record.quantization !== pin.quantization ||
      record.file !== pin.file
    ) {
      throw new Error("A public model download does not match its pinned size and digest.");
    }
  }
  return manifest as BundleManifest;
}

function parseCoordinate(
  value: string,
  copy: ReturnType<typeof getG4loCopy>,
): { value?: number; error?: string } {
  if (value.trim() === "") return { error: copy.emptyError };
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return { error: copy.finiteError };
  if (Math.abs(parsed) > G4LO_DISPLACEMENT_FIXTURE.maximumAbsoluteInput) {
    return { error: copy.rangeError };
  }
  if (Math.abs(parsed * 1_000_000 - Math.round(parsed * 1_000_000)) > 1e-7) {
    return { error: copy.precisionError };
  }
  return { value: parsed };
}

function formatCoordinate(value: number): string {
  return value.toFixed(6).replace(/\.?0+$/, "") || "0";
}

function makePrompt(horizontal: number, vertical: number): string {
  return `G4LO x=${formatCoordinate(horizontal)},y=${formatCoordinate(vertical)},t=0,d=0,a=0,e=0. denominator:`;
}

function readableSize(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function mean(values: readonly number[]): number | null {
  return values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : null;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function maximum(values: readonly number[]): number | null {
  return values.length ? Math.max(...values) : null;
}

function rate(tokens: number, durationMs: number): number | null {
  return durationMs > 0 ? (tokens * 1000) / durationMs : null;
}

function readRuntimeHeapBytes(): number | null {
  const performanceWithMemory = performance as Performance & {
    memory?: { usedJSHeapSize?: number };
  };
  const value = performanceWithMemory.memory?.usedJSHeapSize;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function finishDescription(
  reason: string,
  copy: ReturnType<typeof getG4loCopy>,
): string {
  switch (reason) {
    case "eos":
      return copy.finishEos;
    case "max_new_tokens":
      return copy.finishCap;
    case "invalid_output":
      return copy.finishInvalid;
    default:
      return `Finished with status: ${reason}.`;
  }
}

function chatOutcomeFromFinishReason(reason: string): ChatRunOutcome {
  if (
    reason === "eos" ||
    reason === "max_new_tokens" ||
    reason === "invalid_output"
  ) {
    return reason;
  }
  return "runtime_error";
}

async function copyTextFromExplicitGesture(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Try the selection-based fallback while still inside the user's gesture.
    }
  }

  const activeElement =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  const temporaryInput = document.createElement("textarea");
  temporaryInput.value = text;
  temporaryInput.readOnly = true;
  temporaryInput.setAttribute("aria-hidden", "true");
  temporaryInput.tabIndex = -1;
  temporaryInput.style.position = "fixed";
  temporaryInput.style.left = "-10000px";
  temporaryInput.style.top = "0";
  document.body.append(temporaryInput);
  temporaryInput.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } finally {
    temporaryInput.remove();
    activeElement?.focus();
  }
  if (!copied) throw new Error("Clipboard write was rejected.");
}

function OutputCard({
  title,
  subtitle,
  output,
  copy,
  testId,
}: {
  title: string;
  subtitle: string;
  output?: ModelOutput;
  copy: ReturnType<typeof getG4loCopy>;
  testId: string;
}) {
  return (
    <article
      className="min-w-0 rounded-sm border border-morgan-line bg-morgan-page p-4 sm:p-5"
      data-testid={testId}
    >
      <h4 className="font-editorial text-2xl">{title}</h4>
      <p className="mt-1 text-sm leading-6 text-morgan-muted">{subtitle}</p>
      {output ? (
        <>
          <p className="mt-4 font-code text-[11px] uppercase tracking-[.12em] text-morgan-yellow">
            {copy.rawOutput}
          </p>
          <p
            className="mt-2 min-h-16 overflow-wrap-anywhere whitespace-pre-wrap rounded-sm border border-morgan-line p-3 font-code text-base leading-7 text-morgan-ink"
            aria-label={`${title} ${copy.rawOutput}`}
          >
            {output.text === null
              ? "[invalid UTF-8 output]"
              : output.text.length > 0
                ? output.text
                : "[empty output]"}
          </p>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">
            {finishDescription(output.finishReason, copy)} Generated {output.tokenCount} tokens.
          </p>
          {output.generationDurationMs !== undefined ? (
            <p className="mt-2 text-xs leading-5 text-morgan-muted">
              This browser run: {output.generationDurationMs.toFixed(2)} ms total;{" "}
              {output.firstTokenMs === null || output.firstTokenMs === undefined
                ? "first token not recorded"
                : `${output.firstTokenMs.toFixed(2)} ms to first token`}
              . No energy or battery measurement.
            </p>
          ) : null}
        </>
      ) : (
        <p className="mt-4 text-sm text-morgan-muted">{copy.noOutput}</p>
      )}
    </article>
  );
}

export function G4loQuantizedExercise({
  offlineShellReadiness,
  languageOverride,
  onModelStatusChange,
  onInferenceBusyChange,
  runtimeGenerationCap,
  runtimeTransitionBusy,
  isRuntimeTransitionBusy,
  triangleModelRuntimeRef,
  openChatOnMount = false,
  onChatLaunchHandled,
  referenceFile,
  quantizedFile,
  iphoneGuideContainer = null,
}: {
  offlineShellReadiness: OfflineShellReadiness;
  languageOverride?: SiteLanguage;
  onModelStatusChange?: (status: string | null) => void;
  onInferenceBusyChange?: (busy: boolean) => void;
  runtimeGenerationCap?: number | null;
  runtimeTransitionBusy?: boolean;
  isRuntimeTransitionBusy?: () => boolean;
  triangleModelRuntimeRef?: { current: TriangleModelRuntime | null };
  openChatOnMount?: boolean;
  onChatLaunchHandled?: () => void;
  referenceFile: File | null;
  quantizedFile: File | null;
  iphoneGuideContainer?: HTMLElement | null;
}) {
  const { language, mathDisplay } = useAccessibilityPreferences();
  const copy = getG4loCopy(languageOverride ?? language);
  const installCopy = getPwaInstallCopy(language);
  const [manifest, setManifest] = useState<BundleManifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [horizontal, setHorizontal] = useState("3");
  const [vertical, setVertical] = useState("4");
  const selectedFilesRef = useRef({ referenceFile, quantizedFile });
  const [workerReady, setWorkerReady] = useState(false);
  const [loadedBundleDigests, setLoadedBundleDigests] = useState<{
    reference: string;
    quantized: string;
  } | null>(null);
  const [busy, setBusyState] = useState(false);
  const [benchmarkRunning, setBenchmarkRunningState] = useState(false);
  const busyRef = useRef(false);
  const benchmarkRunningRef = useRef(false);
  const busyCallbackRef = useRef(onInferenceBusyChange);
  busyCallbackRef.current = onInferenceBusyChange;
  const setBusy = (value: boolean) => {
    busyRef.current = value;
    setBusyState(value);
    busyCallbackRef.current?.(value || benchmarkRunningRef.current);
  };
  const setBenchmarkRunning = (value: boolean) => {
    benchmarkRunningRef.current = value;
    setBenchmarkRunningState(value);
    busyCallbackRef.current?.(busyRef.current || value);
  };
  const [status, setStatus] = useState<string | null>(null);
  useEffect(
    () => () => busyCallbackRef.current?.(false),
    [],
  );
  useEffect(() => {
    onModelStatusChange?.(
      workerReady ? "Public BPE file pair verified and loaded in one local worker." : status,
    );
    return () => onModelStatusChange?.(null);
  }, [onModelStatusChange, status, workerReady]);
  const [error, setError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [efficiencyRunning, setEfficiencyRunning] = useState(false);
  const [efficiencyCancelling, setEfficiencyCancelling] = useState(false);
  const [efficiencyProgress, setEfficiencyProgress] =
    useState<EfficiencyPairResult[] | null>(null);
  const [efficiencyRecord, setEfficiencyRecord] =
    useState<EfficiencyLabRecord | null>(null);
  const [efficiencyError, setEfficiencyError] = useState<string | null>(null);
  const [savedBundles, setSavedBundles] = useState<PublicBpeStorageStatus[]>([]);
  const [keepModelsOnDevice, setKeepModelsOnDevice] = useState(false);
  const [storageBusy, setStorageBusy] = useState(false);
  const [storageMessage, setStorageMessage] = useState<string | null>(null);
  const [benchmarkMode, setBenchmarkMode] = useState<BenchmarkMode>("quick");
  const [benchmarkRunCount, setBenchmarkRunCount] = useState(20);
  const [benchmarkPaused, setBenchmarkPaused] = useState(false);
  const [benchmarkProgress, setBenchmarkProgress] = useState<{
    completedRuns: number;
    requestedRuns: number;
  } | null>(null);
  const [benchmarkRecords, setBenchmarkRecords] = useState<BenchmarkRecord[]>([]);
  const [benchmarkError, setBenchmarkError] = useState<string | null>(null);
  const [benchmarkProfile, setBenchmarkProfile] =
    useState<BenchmarkProfile>("controlled-inference");
  const [benchmarkDurationMinutes, setBenchmarkDurationMinutes] = useState<
    1 | 5 | 10 | 15 | 30
  >(5);
  const [manualDeviceObservations, setManualDeviceObservations] =
    useState<ManualDeviceObservations>({
      airplaneModeObservation: "unknown",
      startBatteryPercent: "",
      endBatteryPercent: "",
      screenBrightnessPercent: "",
      concurrentApplications: "",
      musicPlayback: "",
      temperatureObservations: "",
      responsiveness: "",
      elapsedMinutes: "",
      deviceDescription: "",
      browserDescription: "",
      accessibilityChecks: "",
      failureNotes: "",
      windowStartedAfterPairs: null,
      windowFinishedAfterPairs: null,
    });
  const [keepHistoryOnDevice, setKeepHistoryOnDevice] = useState(false);
  const [savedHistoryCount, setSavedHistoryCount] = useState(0);
  const [historyStatus, setHistoryStatus] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [publicReleaseConsent, setPublicReleaseConsent] = useState(false);
  const [buildInfo, setBuildInfo] = useState({
    version: "unavailable",
    commit: "unavailable",
    commitSha: "unavailable",
    workingTreeDirty: null as boolean | null,
    builtAt: "unavailable",
    identity: "unavailable",
    artifactManifest: "artifact-manifest.json",
    inputHashes: {} as Record<string, string | null>,
  });
  const [networkOnline, setNetworkOnline] = useState(
    typeof navigator === "undefined" ? false : navigator.onLine,
  );
  const [chatOpen, setChatOpen] = useState(false);
  useEffect(() => {
    if (!openChatOnMount) return;
    setChatOpen(true);
    onChatLaunchHandled?.();
  }, [onChatLaunchHandled, openChatOnMount]);
  const [chatDraft, setChatDraft] = useState("");
  const [chatMessages, setChatMessages] = useState<ArchonChatMessage[]>([]);
  const [chatLedger, setChatLedger] = useState<ArchonChatLedgerEntry[]>([]);
  const [chatStatus, setChatStatus] = useState(
    "Chat stays in this page. Export includes metadata only, never prompt or reply text.",
  );
  const [chatError, setChatError] = useState<string | null>(null);
  const [speechConsent, setSpeechConsent] = useState(false);
  const [speechListening, setSpeechListening] = useState(false);
  const [speechStatus, setSpeechStatus] = useState(
    getBrowserSpeechRecognitionConstructor()
      ? "Optional browser speech is off until you consent."
      : "Speech recognition is not available in this browser.",
  );
  const activeBenchmarkRef = useRef<{
    id: string;
    mode: BenchmarkMode;
    startedAt: number;
    requestedRuns: number;
    completedRuns: number;
    profile: BenchmarkProfile;
    durationTargetMinutes: 1 | 5 | 10 | 15 | 30;
    manualObservations: ManualDeviceObservations;
    loadSource: BenchmarkTimingProfile["loadSource"];
    loadProfiles: BenchmarkTimingProfile["loadProfiles"];
    workerInitializationMs: number | null;
    modelLoadDurationMs: number | null;
    referenceFileBytes: number | null;
    quantizedFileBytes: number | null;
    runtimeHeapBeforeBytes: number | null;
    pageResourceEntriesBefore: number | null;
  } | null>(null);
  const keepHistoryOnDeviceRef = useRef(false);
  const workerInitializationStartedAtRef = useRef<number | null>(null);
  const workerInitializationMsRef = useRef<number | null>(null);
  const modelLoadStartedAtRef = useRef<number | null>(null);
  const modelLoadDurationMsRef = useRef<number | null>(null);
  const modelLoadSourceRef = useRef<BenchmarkTimingProfile["loadSource"]>("unknown");
  const bundleLoadProfilesRef = useRef<BenchmarkTimingProfile["loadProfiles"]>(null);
  const workerRef = useRef<ComparisonWorker | null>(null);
  const pendingTriangleRequestRef = useRef<{
    requestId: string;
    resolve: (result: TriangleRuntimeComparison) => void;
    reject: (error: Error) => void;
    timeoutHandle: number;
  } | null>(null);
  const activeEfficiencyRunRef = useRef<{
    requestId: string;
    startedAt: number;
    startedAtIso: string;
    timeoutHandle: number;
    cancelWatchdog: number | null;
    progress: EfficiencyPairResult[];
    warmups: EfficiencyWarmupResult[];
    referenceWarmupMs: number[];
    quantizedWarmupMs: number[];
  } | null>(null);
  const interruptEfficiencyRunRef = useRef<
    (reason: "hidden" | "time_limit" | "user") => void
  >(() => undefined);
  const verifiedRuntimeIdentityRef = useRef<Day27RuntimeIdentity | null>(null);
  const day27BridgeRef = useRef<Day27MobilePromptBridge | null>(null);
  if (!day27BridgeRef.current) {
    day27BridgeRef.current = new Day27MobilePromptBridge(
      new IndexedDbDay27Persistence(),
      () => verifiedRuntimeIdentityRef.current,
    );
  }
  const chatSubmissionLockRef = useRef(false);
  const chatSubmissionGenerationRef = useRef(0);
  const activeChatRef = useRef<{
    requestId: string;
    ledgerId: string;
    prompt: string;
    envelope: MobilePromptEnvelope;
  } | null>(null);
  const chatInputSourceRef = useRef<ChatInputSource>("unknown");
  const speechSessionSequenceRef = useRef(0);
  const speechRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const speechWatchdogRef = useRef<number | null>(null);
  const chatWorkerWatchdogRef = useRef<number | null>(null);
  const speechHasTranscriptRef = useRef(false);

  const appendBenchmarkRecord = (record: BenchmarkRecord) => {
    setBenchmarkRecords((records) => [record, ...records]);
    if (!keepHistoryOnDeviceRef.current) return;
    void appendBenchmarkHistoryRecord(record)
      .then(() => getBenchmarkHistoryCount())
      .then((count) => {
        setSavedHistoryCount(count);
        setHistoryStatus(
          `Saved result. ${count} saved result${count === 1 ? "" : "s"} in this browser's append-only history.`,
        );
      })
      .catch((cause: unknown) => {
        setHistoryStatus(
          cause instanceof Error
            ? cause.message
            : "The result remains in this page but could not be saved to local history.",
        );
      });
  };

  const recordInterruptedBenchmark = (
    reason: string,
    status: "stopped" | "failed" = "stopped",
  ) => {
    const activeRun = activeBenchmarkRef.current;
    if (!activeRun) return;
    activeBenchmarkRef.current = null;
    appendBenchmarkRecord({
        id: activeRun.id,
        mode: activeRun.mode,
        status,
        timestamp: new Date().toISOString(),
        profile: activeRun.profile,
        durationTargetMinutes: activeRun.durationTargetMinutes,
        manualObservations: activeRun.manualObservations,
        completedRuns: activeRun.completedRuns,
        requestedRuns: activeRun.requestedRuns,
        durationMs: Math.max(0, performance.now() - activeRun.startedAt),
        referenceTokenCount: 0,
        quantizedTokenCount: 0,
        referenceTokensPerSecond: null,
        quantizedTokensPerSecond: null,
        changedOutputs: null,
        referenceMeanMs: null,
        referenceMedianMs: null,
        referenceMaximumMs: null,
        quantizedMeanMs: null,
        quantizedMedianMs: null,
        quantizedMaximumMs: null,
        referenceMeanFirstTokenMs: null,
        referenceMedianFirstTokenMs: null,
        quantizedMeanFirstTokenMs: null,
        quantizedMedianFirstTokenMs: null,
        workerInitializationMs: activeRun.workerInitializationMs,
        modelLoadDurationMs: activeRun.modelLoadDurationMs,
        referenceFileBytes: activeRun.referenceFileBytes,
        quantizedFileBytes: activeRun.quantizedFileBytes,
        runtimeHeapBeforeBytes: activeRun.runtimeHeapBeforeBytes,
        runtimeHeapAfterBytes: readRuntimeHeapBytes(),
        pageResourceEntriesAdded:
          activeRun.pageResourceEntriesBefore === null
            ? null
            : Math.max(
                0,
                performance.getEntriesByType("resource").length -
                  activeRun.pageResourceEntriesBefore,
              ),
        cases: [],
        error: reason,
    });
    setBenchmarkRunning(false);
    setBenchmarkPaused(false);
    setBenchmarkProgress(null);
    setBenchmarkError(status === "failed" ? reason : null);
  };

  const updateChatLedgerEntry = (
    id: string,
    update: Partial<ArchonChatLedgerEntry>,
  ) => {
    setChatLedger((records) =>
      records.map((record) =>
        record.id === id ? { ...record, ...update } : record,
      ),
    );
  };

  const finishActiveChat = (
    outcome: ChatRunOutcome,
    message: string,
    errorMessage?: string,
  ) => {
    const activeChat = activeChatRef.current;
    if (!activeChat) return;
    if (chatWorkerWatchdogRef.current !== null) {
      window.clearTimeout(chatWorkerWatchdogRef.current);
      chatWorkerWatchdogRef.current = null;
    }
    activeChatRef.current = null;
    chatSubmissionLockRef.current = false;
    void day27BridgeRef.current?.markWorkerFailure(activeChat.requestId);
    updateChatLedgerEntry(activeChat.ledgerId, { outcome });
    setBusy(false);
    setChatStatus(message);
    if (errorMessage) setChatError(errorMessage);
  };

  const clearSpeechWatchdog = () => {
    if (speechWatchdogRef.current !== null) {
      window.clearTimeout(speechWatchdogRef.current);
      speechWatchdogRef.current = null;
    }
  };

  const stopBrowserSpeech = (message: string, abort = true) => {
    speechSessionSequenceRef.current += 1;
    clearSpeechWatchdog();
    const recognition = speechRecognitionRef.current;
    speechRecognitionRef.current = null;
    setSpeechListening(false);
    setSpeechStatus(message);
    if (recognition) {
      try {
        if (abort) recognition.abort();
        else recognition.stop();
      } catch {
        // The recognition session may already have ended.
      }
    }
  };

  const startBrowserSpeech = () => {
    const Recognition = getBrowserSpeechRecognitionConstructor();
    if (!speechConsent || !Recognition) {
      setSpeechStatus(
        Recognition
          ? "Turn on consent before starting browser speech."
          : "Speech recognition is not available in this browser.",
      );
      return;
    }
    if (speechRecognitionRef.current) {
      stopBrowserSpeech("Stopped listening. Review the draft before running it.");
      return;
    }

    const recognition = new Recognition();
    const sessionId = ++speechSessionSequenceRef.current;
    chatInputSourceRef.current = "unknown";
    speechHasTranscriptRef.current = false;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.lang =
      language === "en-GB"
        ? "en-GB"
        : language === "es"
          ? "es-ES"
          : language === "fr"
            ? "fr-FR"
            : language === "ja"
              ? "ja-JP"
              : language === "ko"
                ? "ko-KR"
                : language === "uk"
                  ? "uk-UA"
                  : "en-US";
    speechRecognitionRef.current = recognition;
    setSpeechListening(true);
    setSpeechStatus("Starting browser speech. You can stop it at any time.");

    const finishWithError = (message: string) => {
      if (speechSessionSequenceRef.current !== sessionId) return;
      speechSessionSequenceRef.current += 1;
      clearSpeechWatchdog();
      speechRecognitionRef.current = null;
      setSpeechListening(false);
      setSpeechStatus(message);
    };

    recognition.onstart = () => {
      if (speechSessionSequenceRef.current === sessionId) {
        setSpeechStatus("Listening. Speech is not sent to Archon’s model worker.");
      }
    };
    recognition.onresult = (event) => {
      if (speechSessionSequenceRef.current !== sessionId) return;
      const transcript = Array.from(event.results)
        .filter((result) => result.isFinal !== false)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (transcript) {
        speechHasTranscriptRef.current = true;
        chatInputSourceRef.current = "web-speech";
        setChatDraft(transcript);
        setChatError(null);
        setSpeechStatus("Speech text captured. Review or edit it, then press RUN.");
      }
    };
    recognition.onerror = () =>
      finishWithError(
        "Browser speech recognition failed. Check microphone permission, or type instead.",
      );
    recognition.onend = () => {
      if (speechSessionSequenceRef.current !== sessionId) return;
      const hadText = speechHasTranscriptRef.current;
      speechSessionSequenceRef.current += 1;
      clearSpeechWatchdog();
      speechRecognitionRef.current = null;
      setSpeechListening(false);
      setSpeechStatus(
        hadText
          ? "Speech text captured. Review or edit it, then press RUN."
          : "No speech text received. Try again or type a prompt.",
      );
    };

    speechWatchdogRef.current = window.setTimeout(() => {
      finishWithError(
        "Browser speech recognition timed out. The draft was not sent; try again or type.",
      );
      try {
        recognition.abort();
      } catch {
        // A timed-out recognizer may already have stopped.
      }
    }, speechWatchdogMs);

    try {
      recognition.start();
    } catch {
      finishWithError(
        "Browser speech could not start. Check microphone permission, or type instead.",
      );
    }
  };

  useEffect(
    () => () => {
      speechSessionSequenceRef.current += 1;
      if (speechWatchdogRef.current !== null) {
        window.clearTimeout(speechWatchdogRef.current);
      }
      if (chatWorkerWatchdogRef.current !== null) {
        window.clearTimeout(chatWorkerWatchdogRef.current);
        chatWorkerWatchdogRef.current = null;
      }
      try {
        speechRecognitionRef.current?.abort();
      } catch {
        // Ignore a recognizer already stopped during unmount.
      }
      speechRecognitionRef.current = null;
    },
    [],
  );

  useEffect(() => {
    let active = true;
    fetch(manifestUrl, { cache: "force-cache" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Model manifest request failed (${response.status}).`);
        return parseManifest(await response.json());
      })
      .then((value) => {
        if (active) setManifest(value);
      })
      .catch((cause: unknown) => {
        if (active) {
          setManifestError(
            cause instanceof Error
              ? cause.message
              : "Model download details could not be loaded.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void getBenchmarkHistoryCount()
      .then((count) => {
        if (active) setSavedHistoryCount(count);
      })
      .catch((cause: unknown) => {
        if (active) {
          setHistoryStatus(
            cause instanceof Error
              ? cause.message
              : "Local result history is unavailable in this browser.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${import.meta.env.BASE_URL}build-info.json`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Build information is not available.");
        return (await response.json()) as {
          version?: unknown;
          commit?: unknown;
          commitSha?: unknown;
          workingTreeDirty?: unknown;
          builtAt?: unknown;
          identity?: unknown;
          artifactManifest?: unknown;
          inputHashes?: unknown;
        };
      })
      .then((info) => {
        if (active) {
          setBuildInfo({
            version: typeof info.version === "string" ? info.version : "unavailable",
            commit: typeof info.commit === "string" ? info.commit : "unavailable",
            commitSha: typeof info.commitSha === "string" ? info.commitSha : "unavailable",
            workingTreeDirty: typeof info.workingTreeDirty === "boolean" ? info.workingTreeDirty : null,
            builtAt: typeof info.builtAt === "string" ? info.builtAt : "unavailable",
            identity: typeof info.identity === "string" ? info.identity : "unavailable",
            artifactManifest: typeof info.artifactManifest === "string" ? info.artifactManifest : "artifact-manifest.json",
            inputHashes:
              info.inputHashes && typeof info.inputHashes === "object"
                ? (info.inputHashes as Record<string, string | null>)
                : {},
          });
        }
      })
      .catch(() => {
        if (active) {
          setBuildInfo({
            version: "unavailable",
            commit: "unavailable",
            commitSha: "unavailable",
            workingTreeDirty: null,
            builtAt: "unavailable",
            identity: "unavailable",
            artifactManifest: "artifact-manifest.json",
            inputHashes: {},
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const updateNetwork = () => setNetworkOnline(navigator.onLine);
    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);
    return () => {
      window.removeEventListener("online", updateNetwork);
      window.removeEventListener("offline", updateNetwork);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void getPublicBpeStorageStatus()
      .then((status) => {
        if (active) setSavedBundles(status);
      })
      .catch((cause: unknown) => {
        if (active) {
          setStorageMessage(
            cause instanceof Error
              ? cause.message
              : "Local model storage is unavailable in this browser.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const stopWhenHidden = () => {
      if (document.visibilityState !== "hidden") return;
      if (activeEfficiencyRunRef.current) {
        interruptEfficiencyRunRef.current("hidden");
        return;
      }
      rejectPendingTriangleRequest("Triangle inference stopped because the page went into the background.");
      chatSubmissionGenerationRef.current += 1;
      if (speechRecognitionRef.current) {
        stopBrowserSpeech(
          "Listening stopped because the page moved to the background.",
        );
      }
      if (!workerRef.current) {
        if (chatSubmissionLockRef.current) {
          chatSubmissionLockRef.current = false;
          setBusy(false);
          setChatStatus(
            "Submission stopped before inference because the page moved to the background. The prompt remains in the input.",
          );
        }
        return;
      }
      recordInterruptedBenchmark(
        "Stopped because the page moved to the background.",
      );
      finishActiveChat(
        "stopped_background",
        "Generation stopped because the page moved to the background. Load the model files again to continue.",
      );
      workerRef.current.terminate();
      workerRef.current = null;
      verifiedRuntimeIdentityRef.current = null;
      setLoadedBundleDigests(null);
      setWorkerReady(false);
      setBusy(false);
      setComparison(null);
      setStatus("Stopped when the page went into the background. Load the files again to continue.");
    };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", stopWhenHidden);
      rejectPendingTriangleRequest("The shared model runner was unloaded.");
      const activeEfficiency = activeEfficiencyRunRef.current;
      if (activeEfficiency) {
        window.clearTimeout(activeEfficiency.timeoutHandle);
        if (activeEfficiency.cancelWatchdog !== null) {
          window.clearTimeout(activeEfficiency.cancelWatchdog);
        }
        activeEfficiencyRunRef.current = null;
      }
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const horizontalResult = parseCoordinate(horizontal, copy);
  const verticalResult = parseCoordinate(vertical, copy);
  const parsedHorizontal = horizontalResult.value;
  const parsedVertical = verticalResult.value;
  const fixture =
    parsedHorizontal !== undefined && parsedVertical !== undefined
      ? calculateG4loDisplacementFixture(parsedHorizontal, parsedVertical)
      : null;
  const prompt = fixture
    ? makePrompt(fixture.proposed.x, fixture.proposed.y)
    : null;
  const coordinateError = horizontalResult.error ?? verticalResult.error;
  const chatPromptByteCount = new TextEncoder().encode(chatDraft).byteLength;
  const chatValidationError =
    chatPromptByteCount > modelPromptLimitBytes
      ? "Prompt is over the 512-byte limit. Shorten it before running."
      : chatLedger.length >= MAX_CHAT_LEDGER_ENTRIES
        ? "This page has reached 200 metadata records. Export them or clear the chat to start a new session."
        : null;
  const chatCanSend =
    workerReady &&
    !busy &&
    !benchmarkRunning &&
    !storageBusy &&
    chatDraft.trim().length > 0 &&
    !chatValidationError;
  const canLoad =
    manifest !== null &&
    referenceFile !== null &&
    quantizedFile !== null &&
    referenceFile.size <= 1_048_576 &&
    quantizedFile.size <= 1_048_576 &&
    !busy &&
    !benchmarkRunning;

  const rejectPendingTriangleRequest = (message: string) => {
    const pending = pendingTriangleRequestRef.current;
    if (!pending) return;
    pendingTriangleRequestRef.current = null;
    window.clearTimeout(pending.timeoutHandle);
    pending.reject(new Error(message));
  };

  const stopWorker = (message = copy.stopped) => {
    if (activeEfficiencyRunRef.current) {
      interruptEfficiencyRun("user");
      return;
    }
    rejectPendingTriangleRequest(message);
    recordInterruptedBenchmark(message);
    finishActiveChat("stopped_user", "Generation stopped. The prompt remains in the input.");
    workerRef.current?.terminate();
    workerRef.current = null;
    verifiedRuntimeIdentityRef.current = null;
    setLoadedBundleDigests(null);
    setWorkerReady(false);
    setBusy(false);
    setComparison(null);
    setStatus(message);
    setError(null);
  };

  const runTriangleModelComparison = useCallback(
    (
      promptText: string,
      maxGeneratedTokens: number,
      timeoutMs: number,
    ): Promise<TriangleRuntimeComparison> => {
      if (runtimeTransitionBusy || isRuntimeTransitionBusy?.()) {
        return Promise.reject(new Error("Wait for the current runtime transition to finish."));
      }
      if (!workerReady || !workerRef.current || !verifiedRuntimeIdentityRef.current) {
        return Promise.reject(new Error("Load and verify the public BPE F32/INT8 pair first."));
      }
      if (busyRef.current || benchmarkRunningRef.current) {
        return Promise.reject(new Error("Another local model job is active. One worker job is allowed at a time."));
      }
      const promptBytes = new TextEncoder().encode(promptText).byteLength;
      const effectiveCap = Math.min(runtimeGenerationCap ?? 16, 16);
      if (
        promptBytes > modelPromptLimitBytes ||
        !Number.isInteger(maxGeneratedTokens) ||
        maxGeneratedTokens < 1 ||
        maxGeneratedTokens > effectiveCap ||
        !Number.isInteger(timeoutMs) ||
        timeoutMs < 1_000 ||
        timeoutMs > 15_000
      ) {
        return Promise.reject(new Error("Triangle inference exceeds its prompt, output, or 15-second runtime limit."));
      }

      const worker = workerRef.current;
      const requestId = crypto.randomUUID();
      setBusy(true);
      setComparison(null);
      setStatus("Running one bounded F32/INT8 local comparison…");
      return new Promise<TriangleRuntimeComparison>((resolve, reject) => {
        const timeoutHandle = window.setTimeout(() => {
          if (pendingTriangleRequestRef.current?.requestId !== requestId) return;
          rejectPendingTriangleRequest("Triangle inference exceeded its selected time limit; the shared worker was unloaded.");
          stopWorker("Triangle inference timed out and was stopped. Reload the verified model pair before another run.");
        }, timeoutMs);
        pendingTriangleRequestRef.current = {
          requestId,
          resolve,
          reject,
          timeoutHandle,
        };
        try {
          worker.postMessage({
            type: "triangle-compare",
            requestId,
            prompt: promptText,
            maxGeneratedTokens,
          });
        } catch (cause) {
          rejectPendingTriangleRequest(
            cause instanceof Error ? cause.message : "The local worker did not accept the triangle request.",
          );
          setBusy(false);
        }
      });
    },
    [
      isRuntimeTransitionBusy,
      runtimeGenerationCap,
      runtimeTransitionBusy,
      workerReady,
    ],
  );

  const cancelTriangleModelComparison = useCallback(() => {
    if (!pendingTriangleRequestRef.current) return;
    stopWorker("Triangle inference was cancelled. The shared worker was unloaded; no late result can be approved.");
  }, []);

  useEffect(() => {
    if (!triangleModelRuntimeRef) return;
    const runtime: TriangleModelRuntime = {
      getIdentity: () => {
        const verified = verifiedRuntimeIdentityRef.current;
        if (
          !workerReady ||
          !verified ||
          !manifest ||
          verified.modelDigest !== manifest.files.quantized.sha256
        ) {
          return null;
        }
        return {
          build: {
            version: buildInfo.version === "unavailable" ? null : buildInfo.version,
            commit: buildInfo.commit === "unavailable" ? null : buildInfo.commit,
          },
          runtimeBackend:
            "JavaScript Web Worker · F32 reference plus row-wise INT8 stored weights dequantized for floating-point compute",
          modelManifest: {
            seed: manifest.seed,
            parameterCount: manifest.parameter_count,
            sourceCheckpointSha256: manifest.source_checkpoint_sha256,
            tokenizerSha256: manifest.tokenizer_sha256,
          },
          modelDigests: {
            reference: manifest.files.reference.sha256,
            quantized: manifest.files.quantized.sha256,
          },
          contextTokenLimits: {
            reference: manifest.architecture.context_length,
            quantized: manifest.architecture.context_length,
          },
        };
      },
      run: runTriangleModelComparison,
      cancel: cancelTriangleModelComparison,
    };
    triangleModelRuntimeRef.current = runtime;
    return () => {
      if (triangleModelRuntimeRef.current === runtime) {
        triangleModelRuntimeRef.current = null;
      }
    };
  }, [
    cancelTriangleModelComparison,
    buildInfo,
    manifest,
    runTriangleModelComparison,
    triangleModelRuntimeRef,
    workerReady,
  ]);
  useEffect(() => {
    const previous = selectedFilesRef.current;
    if (
      previous.referenceFile !== referenceFile ||
      previous.quantizedFile !== quantizedFile
    ) {
      stopWorker(copy.filesChanged);
      selectedFilesRef.current = { referenceFile, quantizedFile };
    }
  }, [copy.filesChanged, quantizedFile, referenceFile]);

  function createEfficiencyProgressPlan(): EfficiencyPairResult[] {
    return createEfficiencySchedule().measuredPairs.map((planned) => ({
      ...planned,
      reference: createUnrunEfficiencyObservation(
        "reference",
        planned.caseId,
        "measured",
        planned.trial,
      ),
      quantized: createUnrunEfficiencyObservation(
        "quantized",
        planned.caseId,
        "measured",
        planned.trial,
      ),
      rawCompletionAgreement: null,
      pairElapsedMs: null,
    }));
  }

  function createEfficiencyWarmupPlan(): EfficiencyWarmupResult[] {
    return createEfficiencySchedule().warmups.map((planned) => ({
      ...planned,
      observations: planned.order.map((model) =>
        createUnrunEfficiencyObservation(
          model,
          planned.caseId,
          "warmup",
          null,
          "cancelled",
        ),
      ),
    }));
  }

  function updateEfficiencyProgress(message: Extract<WorkerMessage, { type: "efficiency-progress" }>) {
    const active = activeEfficiencyRunRef.current;
    if (!active || active.requestId !== message.requestId) return;
    const previous = active.progress[message.pairIndex];
    if (!previous) return;
    const updatedPair: EfficiencyPairResult = {
      ...previous,
      [message.observation.model]: message.observation,
      ...(Object.hasOwn(message, "rawCompletionAgreement")
        ? { rawCompletionAgreement: message.rawCompletionAgreement ?? null }
        : {}),
      ...(Object.hasOwn(message, "pairElapsedMs")
        ? { pairElapsedMs: message.pairElapsedMs ?? null }
        : {}),
    };
    const progress = [...active.progress];
    progress[message.pairIndex] = updatedPair;
    active.progress = progress;
    setEfficiencyProgress(progress);
  }

  function updateEfficiencyWarmupProgress(
    message: Extract<WorkerMessage, { type: "efficiency-warmup-progress" }>,
  ) {
    const active = activeEfficiencyRunRef.current;
    if (!active || active.requestId !== message.requestId) return;
    const previous = active.warmups[message.warmupIndex];
    if (!previous) return;
    const observationIndex = previous.order.indexOf(message.observation.model);
    if (observationIndex < 0) return;
    const observations = [...previous.observations];
    observations[observationIndex] = message.observation;
    const warmups = [...active.warmups];
    warmups[message.warmupIndex] = { ...previous, observations };
    active.warmups = warmups;
    if (message.observation.elapsedMs !== null) {
      if (message.observation.model === "reference") {
        active.referenceWarmupMs.push(message.observation.elapsedMs);
      } else {
        active.quantizedWarmupMs.push(message.observation.elapsedMs);
      }
    }
  }

  function buildEfficiencyRecord(
    result: EfficiencyWorkerResult,
    active: NonNullable<typeof activeEfficiencyRunRef.current>,
  ): EfficiencyLabRecord {
    if (!manifest) {
      throw new Error("The verified model manifest is unavailable for this run.");
    }
    const userAgent = navigator.userAgent;
    const browserMatch = userAgent.match(
      /(?:Firefox|Chrome|Chromium|Edg|Version)\/(\d+)/,
    );
    const browserFamily: EfficiencyLabRecord["runtime"]["browserFamily"] =
      /Firefox\//.test(userAgent)
        ? "Firefox"
        : /Chrome\/|Chromium\/|Edg\//.test(userAgent)
          ? "Chromium"
          : /Safari\//.test(userAgent)
            ? "Safari"
            : "Other";
    const schedule = createEfficiencySchedule();
    const loadProfiles = bundleLoadProfilesRef.current;
    return {
      schema: EFFICIENCY_LAB_CONFIG.resultSchema,
      protocolId: EFFICIENCY_LAB_CONFIG.id,
      runStatus: result.status,
      startedAt: active.startedAtIso,
      completedAt: new Date().toISOString(),
      build: {
        version: buildInfo.version === "unavailable" ? null : buildInfo.version,
        commit: buildInfo.commit === "unavailable" ? null : buildInfo.commit,
        identity: buildInfo.identity === "unavailable" ? null : buildInfo.identity,
      },
      fixture: {
        id: EFFICIENCY_LAB_CONFIG.fixtureId,
        sha256: EFFICIENCY_LAB_CONFIG.fixtureSha256,
        caseIds: EFFICIENCY_LAB_CONFIG.caseIds,
      },
      model: {
        parameterCount: manifest.parameter_count,
        seed: manifest.seed,
        sourceCheckpointSha256: manifest.source_checkpoint_sha256,
        tokenizerSha256: manifest.tokenizer_sha256,
        reference: {
          sha256: manifest.files.reference.sha256,
          storedBytes: manifest.files.reference.bytes,
        },
        quantizedStored: {
          sha256: manifest.files.quantized.sha256,
          storedBytes: manifest.files.quantized.bytes,
          computation: "dequantized-floating-point",
        },
      },
      settings: {
        outputTokenCap: EFFICIENCY_LAB_CONFIG.maxGeneratedTokens,
        decoding: EFFICIENCY_LAB_CONFIG.decoding,
        randomSeed: null,
        warmupPairs: EFFICIENCY_LAB_CONFIG.warmupPairs,
        measuredPairs: EFFICIENCY_LAB_CONFIG.measuredPairs,
        trialsPerCase: EFFICIENCY_LAB_CONFIG.trialsPerCase,
        maxDurationMs: EFFICIENCY_LAB_CONFIG.maxDurationMs,
        exactAnswerPolicy: EFFICIENCY_LAB_CONFIG.exactAnswerPolicy,
        completionAgreementPolicy:
          EFFICIENCY_LAB_CONFIG.completionAgreementPolicy,
        warmupOrder: schedule.warmups,
        trialOrder: schedule.measuredPairs,
      },
      runtime: {
        browserFamily,
        browserMajorVersion: browserMatch ? Number(browserMatch[1]) : null,
        backend: "shared-public-bpe-module-worker",
        inferenceNetworkFallback: false,
      },
      offline: {
        navigatorOnlineHint: navigator.onLine,
        serviceWorkerControllerPresent: Boolean(
          navigator.serviceWorker?.controller,
        ),
        relaunchInferenceTestedByThisRun: false,
        note: "This run's connectivity hint is not offline validation.",
      },
      timings: {
        modelLoadVerificationMs: {
          reference: loadProfiles?.reference.totalMs ?? null,
          quantized: loadProfiles?.quantized.totalMs ?? null,
        },
        workerInitializationMs: workerInitializationMsRef.current,
        inferenceRoundTripMs: Math.max(0, performance.now() - active.startedAt),
        referenceGeneration: result.referenceSummary.generationMs,
        quantizedGeneration: result.quantizedSummary.generationMs,
      },
      results: result,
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
  }

  function finishEfficiencyRun(result: EfficiencyWorkerResult) {
    const active = activeEfficiencyRunRef.current;
    if (!active) return;
    window.clearTimeout(active.timeoutHandle);
    if (active.cancelWatchdog !== null) {
      window.clearTimeout(active.cancelWatchdog);
    }
    try {
      setEfficiencyRecord(buildEfficiencyRecord(result, active));
      setEfficiencyProgress([...result.pairs]);
      setEfficiencyError(null);
      setStatus(
        `Efficiency Lab ${result.status}; ${result.referenceSummary.exactCorrect}/${result.referenceSummary.planned} F32 and ${result.quantizedSummary.exactCorrect}/${result.quantizedSummary.planned} INT8-stored exact complete answers.`,
      );
    } catch (cause) {
      setEfficiencyError(
        cause instanceof Error
          ? cause.message
          : "The metadata-only Efficiency Lab result could not be assembled.",
      );
    }
    activeEfficiencyRunRef.current = null;
    setEfficiencyRunning(false);
    setEfficiencyCancelling(false);
    setBusy(false);
  }

  function interruptEfficiencyRun(
    reason: "hidden" | "time_limit" | "user",
  ) {
    const active = activeEfficiencyRunRef.current;
    if (!active) return;
    workerRef.current?.terminate();
    workerRef.current = null;
    verifiedRuntimeIdentityRef.current = null;
    setLoadedBundleDigests(null);
    setWorkerReady(false);
    const result = summarizeEfficiencyPairs(
      active.progress,
      "cancelled",
      Math.max(0, performance.now() - active.startedAt),
      active.warmups,
      active.referenceWarmupMs,
      active.quantizedWarmupMs,
      active.progress.flatMap((pair) =>
        pair.reference.elapsedMs === null ? [] : [pair.reference.elapsedMs],
      ),
      active.progress.flatMap((pair) =>
        pair.quantized.elapsedMs === null ? [] : [pair.quantized.elapsedMs],
      ),
      reason,
    );
    finishEfficiencyRun(result);
    setStatus(
      reason === "hidden"
        ? "Efficiency Lab stopped because the page moved into the background. Reload the verified model pair before another run."
        : reason === "time_limit"
          ? "Efficiency Lab reached its 120-second cap and stopped. Reload the verified model pair before another run."
          : "Efficiency Lab stopped after cancellation. Reload the verified model pair before another run.",
    );
  }

  interruptEfficiencyRunRef.current = interruptEfficiencyRun;

  function runEfficiencyLab() {
    if (
      !workerReady ||
      !manifest ||
      !workerRef.current ||
      busyRef.current ||
      benchmarkRunningRef.current ||
      efficiencyRunning
    ) {
      return;
    }
    const requestId = crypto.randomUUID();
    const startedAt = performance.now();
    const active = {
      requestId,
      startedAt,
      startedAtIso: new Date().toISOString(),
      timeoutHandle: 0,
      cancelWatchdog: null as number | null,
      progress: createEfficiencyProgressPlan(),
      warmups: createEfficiencyWarmupPlan(),
      referenceWarmupMs: [] as number[],
      quantizedWarmupMs: [] as number[],
    };
    active.timeoutHandle = window.setTimeout(
      () => interruptEfficiencyRun("time_limit"),
      EFFICIENCY_LAB_CONFIG.maxDurationMs,
    );
    activeEfficiencyRunRef.current = active;
    setEfficiencyProgress([...active.progress]);
    setEfficiencyRecord(null);
    setEfficiencyError(null);
    setEfficiencyCancelling(false);
    setEfficiencyRunning(true);
    setBusy(true);
    setStatus("Starting the fixed, bounded Efficiency Lab protocol…");
    try {
      workerRef.current.postMessage({ type: "efficiency-run", requestId });
    } catch {
      const failure = summarizeEfficiencyPairs(
        active.progress,
        "failed",
        0,
        active.warmups,
        [],
        [],
        [],
        [],
        null,
      );
      setEfficiencyError("The shared worker did not accept the Efficiency Lab request.");
      finishEfficiencyRun(failure);
    }
  }

  function cancelEfficiencyLab() {
    const active = activeEfficiencyRunRef.current;
    const worker = workerRef.current;
    if (!active || !worker) return;
    setEfficiencyCancelling(true);
    try {
      worker.postMessage({
        type: "efficiency-cancel",
        requestId: active.requestId,
        reason: "user",
      });
      active.cancelWatchdog = window.setTimeout(
        () => interruptEfficiencyRun("user"),
        1_000,
      );
    } catch {
      interruptEfficiencyRun("user");
    }
  }

  useEffect(() => {
    const stopEfficiencyWhenHidden = () => {
      if (
        document.visibilityState === "hidden" &&
        activeEfficiencyRunRef.current
      ) {
        interruptEfficiencyRunRef.current("hidden");
      }
    };
    document.addEventListener("visibilitychange", stopEfficiencyWhenHidden);
    return () =>
      document.removeEventListener("visibilitychange", stopEfficiencyWhenHidden);
  }, []);

  const createWorker = (
    saveAfterVerification: {
      readonly reference: ArrayBuffer;
      readonly quantized: ArrayBuffer;
    } | null = null,
  ) => {
    rejectPendingTriangleRequest("The shared model worker was replaced before the triangle comparison finished.");
    workerRef.current?.terminate();
    workerInitializationStartedAtRef.current = performance.now();
    setLoadedBundleDigests(null);
    setWorkerReady(false);
    const worker = new Worker(
      new URL("../workers/public-bpe-comparison-worker.ts", import.meta.url),
      { type: "module" },
    ) as ComparisonWorker;
    workerRef.current = worker;
    worker.onmessage = (event) => {
      if (workerRef.current !== worker) return;
      const message = event.data;
      if (message.type === "ready") {
        if (workerInitializationStartedAtRef.current !== null) {
          workerInitializationMsRef.current =
            performance.now() - workerInitializationStartedAtRef.current;
          workerInitializationStartedAtRef.current = null;
        }
      } else if (message.type === "loaded") {
        if (modelLoadStartedAtRef.current !== null) {
          modelLoadDurationMsRef.current =
            performance.now() - modelLoadStartedAtRef.current;
          modelLoadStartedAtRef.current = null;
        }
        bundleLoadProfilesRef.current = {
          reference: message.referenceLoadProfile,
          quantized: message.quantizedLoadProfile,
        };
        verifiedRuntimeIdentityRef.current = {
          runtimeId: "archon-public-bpe-browser-worker",
          modelId: "archon-public-bpe-pilot",
          modelDigest: message.quantizedDigest,
          weightStorage: "experimental-rowwise-int8",
          computation: "dequantized-floating-point",
        };
        setLoadedBundleDigests({
          reference: message.referenceDigest,
          quantized: message.quantizedDigest,
        });
        setWorkerReady(true);
        setBusy(false);
        setStatus(
          `${copy.verified} F32 ${message.referenceDigest.slice(0, 12)}…; 8-bit ${message.quantizedDigest.slice(0, 12)}….`,
        );
        setError(null);
        if (saveAfterVerification && manifest) {
          setStorageBusy(true);
          setStorageMessage("Checking whether this browser can request persistent storage…");
          void requestPersistentModelStorage()
            .then((persistence) =>
              saveVerifiedPublicBpeBundles(saveAfterVerification, {
                reference: manifest.files.reference,
                quantized: manifest.files.quantized,
              }).then((saved) => ({ persistence, saved })),
            )
            .then((saved) => {
              if (workerRef.current !== worker) return;
              setSavedBundles(saved.saved);
              setStorageMessage(
                `Both files were re-verified and saved locally. Browser persistent storage: ${saved.persistence}. The browser or operating system may still evict site data; keep a Files backup.`,
              );
            })
            .catch((cause: unknown) => {
              if (workerRef.current !== worker) return;
              setStorageMessage(
                cause instanceof Error
                  ? cause.message
                  : "The verified model files could not be saved on this device.",
              );
            })
            .finally(() => {
              setStorageBusy(false);
            });
        }
      } else if (message.type === "triangle-comparison") {
        const pending = pendingTriangleRequestRef.current;
        if (!pending || pending.requestId !== message.requestId) return;
        pendingTriangleRequestRef.current = null;
        window.clearTimeout(pending.timeoutHandle);
        setBusy(false);
        setStatus("The F32 and INT8-stored BPE candidates finished in the shared local worker.");
        setError(null);
        pending.resolve({
          requestId: message.requestId,
          reference: message.reference,
          quantized: message.quantized,
          referenceDigest: message.referenceDigest,
          quantizedDigest: message.quantizedDigest,
          runtimeBackend: message.runtimeBackend,
          build: {
            version: buildInfo.version === "unavailable" ? null : buildInfo.version,
            commit: buildInfo.commit === "unavailable" ? null : buildInfo.commit,
          },
          modelManifest: {
            seed: manifest?.seed ?? null,
            parameterCount: manifest?.parameter_count ?? null,
            sourceCheckpointSha256: manifest?.source_checkpoint_sha256 ?? null,
            tokenizerSha256: manifest?.tokenizer_sha256 ?? null,
          },
          promptTokenCounts: message.promptTokenCounts,
          contextTokenLimits: message.contextTokenLimits,
        });
      } else if (message.type === "triangle-error") {
        const pending = pendingTriangleRequestRef.current;
        if (!pending || pending.requestId !== message.requestId) return;
        pendingTriangleRequestRef.current = null;
        window.clearTimeout(pending.timeoutHandle);
        setBusy(false);
        setError(message.message);
        setStatus("The local triangle comparison was rejected; no candidate can be approved.");
        pending.reject(new Error(message.message));
      } else if (message.type === "efficiency-warmup-progress") {
        updateEfficiencyWarmupProgress(message);
      } else if (message.type === "efficiency-progress") {
        updateEfficiencyProgress(message);
      } else if (message.type === "efficiency-complete") {
        const active = activeEfficiencyRunRef.current;
        if (!active || active.requestId !== message.requestId) return;
        finishEfficiencyRun(message.result);
      } else if (message.type === "efficiency-error") {
        const active = activeEfficiencyRunRef.current;
        if (!active || active.requestId !== message.requestId) return;
        const failed = summarizeEfficiencyPairs(
          active.progress,
          "failed",
          Math.max(0, performance.now() - active.startedAt),
          active.warmups,
          active.referenceWarmupMs,
          active.quantizedWarmupMs,
          [],
          [],
          null,
        );
        finishEfficiencyRun(failed);
        setEfficiencyError(
          message.category === "model_unavailable"
            ? "The shared worker no longer has both verified model bundles loaded."
            : "The worker rejected the Efficiency Lab request metadata.",
        );
      } else if (message.type === "comparison") {
        setComparison({
          reference: {
            ...message.reference,
            generationDurationMs: message.referenceDurationMs,
            firstTokenMs: message.referenceFirstTokenMs,
          },
          quantized: {
            ...message.quantized,
            generationDurationMs: message.quantizedDurationMs,
            firstTokenMs: message.quantizedFirstTokenMs,
          },
        });
        setBusy(false);
        setStatus(copy.finished);
        setError(null);
      } else if (message.type === "chat-result") {
        const activeChat = activeChatRef.current;
        if (!activeChat || activeChat.requestId !== message.requestId) return;
        if (chatWorkerWatchdogRef.current !== null) {
          window.clearTimeout(chatWorkerWatchdogRef.current);
          chatWorkerWatchdogRef.current = null;
        }
        void (async () => {
          try {
            const receipt = await day27BridgeRef.current!.complete({
              requestId: message.requestId,
              text: message.text,
              finishReason: message.finishReason,
              tokenCount: message.tokenCount,
              modelDigest: message.modelDigest,
            } satisfies WorkerProposalResponse);
            if (activeChatRef.current?.requestId !== message.requestId) return;
            activeChatRef.current = null;
            chatSubmissionLockRef.current = false;
            const outcome = chatOutcomeFromFinishReason(message.finishReason);
            updateChatLedgerEntry(activeChat.ledgerId, {
              outcome,
              inferenceDurationMs: message.durationMs,
              firstTokenMs: message.firstTokenMs,
              generatedTokenCount: message.tokenCount,
              modelDigest: message.modelDigest,
            });
            setChatMessages((messages) => [
              ...messages,
              {
                id: `${message.requestId}-assistant`,
                ledgerId: activeChat.ledgerId,
                receiptId: receipt.receiptId,
                rawOutput: message.text,
                role: "assistant",
                text:
                  message.text === null
                    ? "[No valid text output: invalid UTF-8.]"
                    : message.text.length === 0
                      ? "[Empty model output: zero text bytes.]"
                      : message.text,
                detail: `Finish: ${message.finishReason}. ${message.tokenCount} tokens; ${message.durationMs.toFixed(2)} ms total; ${
                  message.firstTokenMs === null
                    ? "first-token time unavailable"
                    : `${message.firstTokenMs.toFixed(2)} ms to first token`
                }. Receipt ${receipt.receiptId.slice(0, 12)}…; offline is an observation, not proof. EOS means generation stopped; it does not verify the answer.`,
              },
            ]);
            setChatDraft((draft) => (draft === activeChat.prompt ? "" : draft));
            try {
              const pending = JSON.parse(
                sessionStorage.getItem("archon-day27-pending-intent-v1") ?? "null",
              ) as { intentId?: string } | null;
              if (pending?.intentId === activeChat.envelope.intentId) {
                sessionStorage.removeItem("archon-day27-pending-intent-v1");
              }
            } catch {
              // Session storage is optional; the durable receipt remains authoritative.
            }
            setBusy(false);
            setChatError(null);
            setChatStatus(
              "Local generation finished. A receipt with digests and model identity was saved on this device; prompt and output text were not saved.",
            );
          } catch (cause) {
            if (activeChatRef.current?.requestId !== message.requestId) return;
            activeChatRef.current = null;
            chatSubmissionLockRef.current = false;
            setBusy(false);
            setChatError(
              cause instanceof Error
                ? cause.message
                : "A trusted local proposal receipt could not be created.",
            );
            setChatStatus("The prompt remains available. No model answer was accepted without a matching receipt.");
          }
        })();
      } else if (message.type === "benchmark-progress") {
        const activeRun = activeBenchmarkRef.current;
        if (activeRun && activeRun.id === message.id) {
          activeRun.completedRuns = message.completedRuns;
        }
        setBenchmarkProgress({
          completedRuns: message.completedRuns,
          requestedRuns: message.requestedRuns,
        });
      } else if (message.type === "benchmark-complete") {
        const referenceFirstTokenMeasurements =
          message.referenceFirstTokenMs.filter(
            (value: number | null): value is number =>
              typeof value === "number" && Number.isFinite(value),
          );
        const quantizedFirstTokenMeasurements =
          message.quantizedFirstTokenMs.filter(
            (value: number | null): value is number =>
              typeof value === "number" && Number.isFinite(value),
          );
        const referenceDurationTotal = message.referenceDurationMs.reduce(
          (total: number, value: number) => total + value,
          0,
        );
        const quantizedDurationTotal = message.quantizedDurationMs.reduce(
          (total: number, value: number) => total + value,
          0,
        );
        const activeRun = activeBenchmarkRef.current;
        const matchedRun =
          activeRun && activeRun.id === message.id ? activeRun : null;
        const heapAfterBytes = readRuntimeHeapBytes();
        const heapBeforeBytes = matchedRun?.runtimeHeapBeforeBytes ?? null;
        const heapDeltaBytes =
          heapBeforeBytes !== null && heapAfterBytes !== null
            ? heapAfterBytes - heapBeforeBytes
            : null;
        const record: BenchmarkRecord = {
          id: message.id,
          mode: message.mode,
          status: message.status,
          timestamp: new Date().toISOString(),
          profile: matchedRun ? matchedRun.profile : "controlled-inference",
          durationTargetMinutes: matchedRun
            ? matchedRun.durationTargetMinutes
            : benchmarkDurationMinutes,
          manualObservations: matchedRun
            ? matchedRun.manualObservations
            : manualDeviceObservations,
          completedRuns: message.completedRuns,
          requestedRuns: message.requestedRuns,
          durationMs: message.durationMs,
          referenceTokenCount: message.referenceTokenCount,
          quantizedTokenCount: message.quantizedTokenCount,
          referenceTokensPerSecond: rate(
            message.referenceTokenCount,
            referenceDurationTotal,
          ),
          quantizedTokensPerSecond: rate(
            message.quantizedTokenCount,
            quantizedDurationTotal,
          ),
          changedOutputs: message.changedOutputs,
          referenceMeanMs: mean(message.referenceDurationMs),
          referenceMedianMs: median(message.referenceDurationMs),
          referenceMaximumMs: maximum(message.referenceDurationMs),
          quantizedMeanMs: mean(message.quantizedDurationMs),
          quantizedMedianMs: median(message.quantizedDurationMs),
          quantizedMaximumMs: maximum(message.quantizedDurationMs),
          referenceMeanFirstTokenMs: mean(referenceFirstTokenMeasurements),
          referenceMedianFirstTokenMs: median(referenceFirstTokenMeasurements),
          quantizedMeanFirstTokenMs: mean(quantizedFirstTokenMeasurements),
          quantizedMedianFirstTokenMs: median(quantizedFirstTokenMeasurements),
          workerInitializationMs: matchedRun
            ? matchedRun.workerInitializationMs
            : workerInitializationMsRef.current,
          modelLoadDurationMs: matchedRun
            ? matchedRun.modelLoadDurationMs
            : modelLoadDurationMsRef.current,
          referenceFileBytes: manifest?.files.reference.bytes ?? null,
          quantizedFileBytes: manifest?.files.quantized.bytes ?? null,
          runtimeHeapBeforeBytes: matchedRun
            ? matchedRun.runtimeHeapBeforeBytes
            : null,
          runtimeHeapAfterBytes: heapAfterBytes,
          pageResourceEntriesAdded:
            matchedRun &&
            matchedRun.pageResourceEntriesBefore !== null
              ? Math.max(
                  0,
                  performance.getEntriesByType("resource").length -
                    matchedRun.pageResourceEntriesBefore,
                )
              : null,
          timingProfile: {
            loadSource: matchedRun?.loadSource ?? "unknown",
            loadProfiles: matchedRun?.loadProfiles ?? null,
            firstPostLoadInferenceMs: message.firstPostLoadInferenceMs,
            warmupInferenceMs: message.warmupInferenceMs,
            warmSampleCount: message.referenceGenerationProfiles.length,
            percentileConvention: "nearest-rank",
            generationProfiles: {
              reference: message.referenceGenerationProfiles,
              quantized: message.quantizedGenerationProfiles,
            },
            compute: {
              backend: "javascript-cpu",
              referenceDtype: "fp32",
              quantizedStorage: "int8-rowwise",
              quantizedComputeDtype: "fp32-dequantized",
              raggedReducerCalled: false,
              inferenceNetworkRequests: 0,
              separateInt8DecodeTiming: null,
            },
            environment: {
              userAgent: navigator.userAgent || "unknown",
              platform: navigator.platform || "unknown",
              hardwareConcurrency: navigator.hardwareConcurrency ?? null,
              deviceMemoryGb:
                (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
              scope: "browser_session_unverified",
              desktopBrowserVerified: false,
              jsHeapDeltaBytes: heapDeltaBytes,
              jsHeapDeltaAvailable: heapDeltaBytes !== null,
              jsHeapIsTotalProcessMemory: false,
            },
          },
          cases: message.cases,
        };
        activeBenchmarkRef.current = null;
        appendBenchmarkRecord(record);
        setBenchmarkRunning(false);
        setBenchmarkPaused(false);
        setBenchmarkProgress(null);
        setBenchmarkError(null);
        setStatus(
          message.status === "complete"
            ? "Benchmark finished. Output agreement is not a correctness score."
            : "Benchmark stopped between local inference runs.",
        );
      } else {
        const activeEfficiency = activeEfficiencyRunRef.current;
        if (activeEfficiency) {
          const failed = summarizeEfficiencyPairs(
            activeEfficiency.progress,
            "failed",
            Math.max(0, performance.now() - activeEfficiency.startedAt),
            activeEfficiency.warmups,
            activeEfficiency.referenceWarmupMs,
            activeEfficiency.quantizedWarmupMs,
            [],
            [],
            null,
          );
          finishEfficiencyRun(failed);
          setEfficiencyError(message.message);
        }
        rejectPendingTriangleRequest(message.message);
        if (activeChatRef.current) {
          finishActiveChat(
            message.phase === "load" ? "worker_error" : "runtime_error",
            "No model reply was received. The prompt remains in the input.",
            message.message,
          );
        }
        if (activeBenchmarkRef.current) {
          recordInterruptedBenchmark(message.message, "failed");
        }
        setBusy(false);
        setBenchmarkRunning(false);
        setBenchmarkProgress(null);
        if (message.phase === "load") {
          setLoadedBundleDigests(null);
          setWorkerReady(false);
        }
        setError(message.message);
        setBenchmarkError(message.message);
        setStatus(null);
      }
    };
    worker.onerror = () => {
      if (workerRef.current !== worker) return;
      const activeEfficiency = activeEfficiencyRunRef.current;
      if (activeEfficiency) {
        const failed = summarizeEfficiencyPairs(
          activeEfficiency.progress,
          "failed",
          Math.max(0, performance.now() - activeEfficiency.startedAt),
          activeEfficiency.warmups,
          activeEfficiency.referenceWarmupMs,
          activeEfficiency.quantizedWarmupMs,
          [],
          [],
          null,
        );
        finishEfficiencyRun(failed);
        setEfficiencyError(copy.unexpectedWorker);
      }
      rejectPendingTriangleRequest(copy.unexpectedWorker);
      worker.terminate();
      workerRef.current = null;
      verifiedRuntimeIdentityRef.current = null;
      recordInterruptedBenchmark(copy.unexpectedWorker, "failed");
      finishActiveChat(
        "worker_error",
        "The local worker stopped unexpectedly. The prompt remains in the input.",
        copy.unexpectedWorker,
      );
      setLoadedBundleDigests(null);
      setWorkerReady(false);
      setBusy(false);
      setBenchmarkRunning(false);
      setError(copy.unexpectedWorker);
    };
    return worker;
  };

  const loadSelectedModels = async () => {
    if (!canLoad || !manifest || !referenceFile || !quantizedFile) return;
    modelLoadSourceRef.current = "file-selected";
    bundleLoadProfilesRef.current = null;
    setBusy(true);
    setLoadedBundleDigests(null);
    setWorkerReady(false);
    verifiedRuntimeIdentityRef.current = null;
    setComparison(null);
    setError(null);
    setStatus(copy.reading);
    modelLoadStartedAtRef.current = performance.now();
    let worker: ComparisonWorker | null = null;
    try {
      const [referenceBytes, quantizedBytes] = await Promise.all([
        referenceFile.arrayBuffer(),
        quantizedFile.arrayBuffer(),
      ]);
      const saveAfterVerification = keepModelsOnDevice
        ? {
            reference: referenceBytes.slice(0),
            quantized: quantizedBytes.slice(0),
          }
        : null;
      worker = createWorker(saveAfterVerification);
      const referenceExpectation: PublicBpeBundleExpectation = {
        bytes: manifest.files.reference.bytes,
        sha256: manifest.files.reference.sha256,
        quantization: manifest.files.reference.quantization,
      };
      const quantizedExpectation: PublicBpeBundleExpectation = {
        bytes: manifest.files.quantized.bytes,
        sha256: manifest.files.quantized.sha256,
        quantization: manifest.files.quantized.quantization,
      };
      worker.postMessage(
        {
          type: "load",
          referenceBytes,
          quantizedBytes,
          referenceExpectation,
          quantizedExpectation,
        },
        [referenceBytes, quantizedBytes],
      );
    } catch (cause) {
      worker?.terminate();
      if (workerRef.current === worker) workerRef.current = null;
      setLoadedBundleDigests(null);
      setWorkerReady(false);
      setBusy(false);
      setError(
        cause instanceof Error
          ? cause.message
          : copy.readingError,
      );
      modelLoadStartedAtRef.current = null;
      setStatus(null);
    }
  };

  const loadSavedModels = async () => {
    if (!manifest || busy || benchmarkRunning || savedBundles.length !== 2) return;
    modelLoadSourceRef.current = "local-indexeddb";
    bundleLoadProfilesRef.current = null;
    setStorageBusy(true);
    setStorageMessage("Checking saved files on this device…");
    setError(null);
    modelLoadStartedAtRef.current = performance.now();
    try {
      const saved = await readVerifiedPublicBpeBundles({
        reference: manifest.files.reference,
        quantized: manifest.files.quantized,
      });
      const worker = createWorker();
      setBusy(true);
      setWorkerReady(false);
      verifiedRuntimeIdentityRef.current = null;
      setComparison(null);
      setStatus(copy.reading);
      worker.postMessage(
        {
          type: "load",
          referenceBytes: saved.reference.data.slice(0),
          quantizedBytes: saved.quantized.data.slice(0),
          referenceExpectation: {
            bytes: manifest.files.reference.bytes,
            sha256: manifest.files.reference.sha256,
            quantization: manifest.files.reference.quantization,
          },
          quantizedExpectation: {
            bytes: manifest.files.quantized.bytes,
            sha256: manifest.files.quantized.sha256,
            quantization: manifest.files.quantized.quantization,
          },
        },
      );
      setStorageMessage("Saved files passed the local SHA-256 checks.");
    } catch (cause) {
      workerRef.current?.terminate();
      workerRef.current = null;
      modelLoadStartedAtRef.current = null;
      setLoadedBundleDigests(null);
      setWorkerReady(false);
      setBusy(false);
      setComparison(null);
      setStatus(null);
      setError(
        cause instanceof Error
          ? cause.message
          : "Saved model files could not be loaded.",
      );
      setStorageMessage("Saved model files were not loaded.");
    } finally {
      setStorageBusy(false);
    }
  };

  const removeSavedModels = async () => {
    if (busy || benchmarkRunning || storageBusy) return;
    setStorageBusy(true);
    try {
      await removeSavedPublicBpeBundles();
      setSavedBundles([]);
      setStorageMessage("Saved public model files were removed from this browser.");
      setKeepModelsOnDevice(false);
    } catch (cause) {
      setStorageMessage(
        cause instanceof Error
          ? cause.message
          : "Saved model files could not be removed.",
      );
    } finally {
      setStorageBusy(false);
    }
  };

  const compareOutputs = () => {
    if (
      !workerRef.current ||
      !workerReady ||
      !prompt ||
      busy ||
      benchmarkRunning ||
      isRuntimeTransitionBusy?.()
    ) return;
    if (new TextEncoder().encode(prompt).byteLength > modelPromptLimitBytes) {
      setError(copy.promptTooLong);
      return;
    }
    setBusy(true);
    setError(null);
    setStatus(copy.running);
    setComparison(null);
    workerRef.current.postMessage({
      type: "compare",
      prompt,
      ...(runtimeGenerationCap === null || runtimeGenerationCap === undefined
        ? {}
        : { maxGeneratedTokens: runtimeGenerationCap }),
    });
  };

  const submitChat = async () => {
    const currentWorker = workerRef.current;
    if (
      !currentWorker ||
      !workerReady ||
      busy ||
      benchmarkRunning ||
      isRuntimeTransitionBusy?.() ||
      storageBusy ||
      activeChatRef.current ||
      chatSubmissionLockRef.current
    ) {
      setChatError("The local model is not ready for another job.");
      return;
    }
    const promptText = chatDraft;
    const promptBytes = new TextEncoder().encode(promptText).byteLength;
    if (promptText.trim().length === 0) {
      setChatError("Enter a short prompt before running the model.");
      return;
    }
    if (promptBytes > modelPromptLimitBytes) {
      setChatError("Prompt is over the 512-byte limit. Shorten it before running.");
      return;
    }
    if (chatLedger.length >= MAX_CHAT_LEDGER_ENTRIES) {
      setChatError("Export or clear the metadata before starting a new session.");
      return;
    }
    chatSubmissionLockRef.current = true;
    const submissionGeneration = chatSubmissionGenerationRef.current;
    setBusy(true);
    setChatError(null);
    try {
      const bridge = day27BridgeRef.current;
      if (!bridge) throw new Error("The local proposal bridge is unavailable.");
      const source = chatInputSourceRef.current;
      const modality =
        source === "native-paste" || source === "web-speech" ? source : "unknown";
      const connectivity =
        typeof navigator === "undefined"
          ? "unknown"
          : navigator.onLine
            ? "online-observed"
            : "offline-observed";
      const pendingKey = "archon-day27-pending-intent-v1";
      type PendingIntent = { intentId?: string; requestDigest?: string };
      let pending: PendingIntent | null = null;
      try {
        pending = JSON.parse(
          sessionStorage.getItem(pendingKey) ?? "null",
        ) as PendingIntent | null;
      } catch {
        pending = null;
      }
      const proposedIntentId =
        typeof pending?.intentId === "string"
          ? pending.intentId
          : crypto.randomUUID();
      let envelope = await bridge.makeEnvelope({
        intentId: proposedIntentId,
        prompt: promptText,
        modality,
        connectivity,
      });
      if (
        submissionGeneration !== chatSubmissionGenerationRef.current ||
        isPageHidden()
      ) {
        chatSubmissionLockRef.current = false;
        setBusy(false);
        setChatStatus(
          "Submission stopped before inference because the page moved to the background. The prompt remains in the input.",
        );
        return;
      }
      if (pending && pending.requestDigest !== envelope.requestDigest) {
        envelope = await bridge.makeEnvelope({
          intentId: crypto.randomUUID(),
          prompt: promptText,
          modality,
          connectivity,
        });
      }
      try {
        sessionStorage.setItem(
          pendingKey,
          JSON.stringify({
            intentId: envelope.intentId,
            requestDigest: envelope.requestDigest,
          }),
        );
      } catch {
        // The digest-bound IndexedDB claim still protects this page session.
      }
      const started = await bridge.start(envelope);
      if (
        submissionGeneration !== chatSubmissionGenerationRef.current ||
        isPageHidden()
      ) {
        if (started.status === "started") {
          await bridge.markWorkerFailure(started.requestId);
        }
        chatSubmissionLockRef.current = false;
        setBusy(false);
        setChatStatus(
          "Submission stopped before inference because the page moved to the background. The prompt remains in the input.",
        );
        return;
      }
      if (started.status === "already-complete") {
        try {
          sessionStorage.removeItem(pendingKey);
        } catch {
          // A later user submission still creates a distinct intent.
        }
        setBusy(false);
        chatSubmissionLockRef.current = false;
        setChatStatus(
          "This exact intent already has a local receipt, so it was not run twice. Press RUN again to create a new, intentional submission.",
        );
        return;
      }
      if (started.status === "in-progress") {
        setBusy(false);
        chatSubmissionLockRef.current = false;
        setChatStatus(
          "This intent is already running in this browser profile. Its prompt remains in the input.",
        );
        return;
      }

      const requestId = started.requestId;
      const ledgerId = requestId;
      const modelDigest = started.envelope.context.expectedModel.digest;
      const entry = createChatLedgerEntry({
        id: ledgerId,
        timestamp: new Date().toISOString(),
        source,
        prompt: promptText,
        connectivityHint:
          connectivity === "online-observed"
            ? "online"
            : connectivity === "offline-observed"
              ? "offline"
              : "unknown",
        modelDigest,
      });
      activeChatRef.current = {
        requestId,
        ledgerId,
        prompt: promptText,
        envelope: started.envelope,
      };
      chatInputSourceRef.current = "unknown";
      setChatLedger((records) => [...records, entry]);
      setChatMessages((messages) => [
        ...messages,
        {
          id: `${requestId}-user`,
          ledgerId,
          role: "user",
          text: promptText,
        },
      ]);
      setChatStatus(
        "Running one user-triggered local job. Only opaque receipt metadata is saved; there is no remote fallback.",
      );
      currentWorker.postMessage({
        type: "chat",
        requestId,
        prompt: promptText,
        ...(runtimeGenerationCap === null || runtimeGenerationCap === undefined
          ? {}
          : { maxGeneratedTokens: runtimeGenerationCap }),
      });
      chatWorkerWatchdogRef.current = window.setTimeout(() => {
        if (activeChatRef.current?.requestId !== requestId) return;
        currentWorker.terminate();
        if (workerRef.current === currentWorker) workerRef.current = null;
        verifiedRuntimeIdentityRef.current = null;
        setLoadedBundleDigests(null);
        setWorkerReady(false);
        finishActiveChat(
          "worker_error",
          "Local inference timed out and was stopped. The prompt remains in the input; load the model again before retrying.",
          "The local inference job exceeded its 60-second limit.",
        );
      }, chatWorkerWatchdogMs);
    } catch (cause) {
      if (activeChatRef.current) {
        finishActiveChat(
          "worker_error",
          "The local worker could not accept this prompt. It remains in the input.",
        );
      } else {
        chatSubmissionLockRef.current = false;
        setBusy(false);
      }
      setChatError(
        cause instanceof Error
          ? cause.message
          : "The local proposal could not be prepared.",
      );
      setChatStatus("The prompt remains in the input. No request was sent remotely.");
    }
  };

  const copyChatMessage = async (messageId: string) => {
    const message = chatMessages.find((item) => item.id === messageId);
    if (!message) return;
    setChatMessages((messages) =>
      messages.map((item) =>
        item.id === messageId ? { ...item, copyStatus: null } : item,
      ),
    );
    if (message.ledgerId) {
      updateChatLedgerEntry(message.ledgerId, {
        copyOutcome: "not-attempted",
      });
    }
    try {
      const copyText =
        message.role === "assistant" ? message.rawOutput ?? "" : message.text;
      if (message.role === "assistant") {
        if (
          !message.receiptId ||
          message.rawOutput === undefined ||
          message.rawOutput === null ||
          !(await day27BridgeRef.current?.verifyReceiptCopy(
            message.receiptId,
            message.rawOutput,
          ))
        ) {
          throw new Error("This model output has no matching local receipt.");
        }
      }
      await copyTextFromExplicitGesture(copyText);
      setChatMessages((messages) =>
        messages.map((item) =>
          item.id === messageId ? { ...item, copyStatus: "copied" } : item,
        ),
      );
      if (message.ledgerId) {
        updateChatLedgerEntry(message.ledgerId, { copyOutcome: "copied" });
      }
    } catch {
      setChatMessages((messages) =>
        messages.map((item) =>
          item.id === messageId ? { ...item, copyStatus: "error" } : item,
        ),
      );
      if (message.ledgerId) {
        updateChatLedgerEntry(message.ledgerId, { copyOutcome: "failed" });
      }
    }
  };

  const exportChatLedger = () => {
    if (chatLedger.length === 0 || busy) return;
    const json = exportChatLedgerJson({
      exportedAt: new Date().toISOString(),
      buildVersion: buildInfo.identity,
      buildCommit: buildInfo.commit,
      modelDigest: manifest?.files.quantized.sha256 ?? "unavailable",
      records: chatLedger,
    });
    const url = URL.createObjectURL(
      new Blob([json], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `archon-chat-metadata-${new Date()
      .toISOString()
      .replaceAll(":", "-")}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  const clearChat = () => {
    if (activeChatRef.current) return;
    if (speechRecognitionRef.current) {
      stopBrowserSpeech("Speech stopped. The draft and conversation were cleared.");
    }
    void day27BridgeRef.current
      ?.clearLocalReceipts()
      .then(() => {
        try {
          sessionStorage.removeItem("archon-day27-pending-intent-v1");
        } catch {
          // The cleared IndexedDB store is authoritative for deduplication.
        }
        setChatMessages([]);
        setChatLedger([]);
        setChatDraft("");
        setChatError(null);
        setChatStatus("Conversation, local proposal receipts, and in-memory metadata cleared.");
        chatInputSourceRef.current = "unknown";
      })
      .catch((cause: unknown) => {
        setChatError(
          cause instanceof Error
            ? cause.message
            : "Local proposal receipts could not be cleared.",
        );
      });
  };

  const updateHorizontal = (value: string) => {
    setHorizontal(value);
    setComparison(null);
  };
  const updateVertical = (value: string) => {
    setVertical(value);
    setComparison(null);
  };
  const benchmarkManualReason =
    benchmarkProfile === "idle-control"
      ? "Profile A is a manual idle control. Do not run model inference; save the battery and time observations on their own."
      : benchmarkMode === "recovery"
      ? "Recovery checks are verified with the offline cold-relaunch browser suite and the later iPhone checklist. This mode does not pretend to suspend or restart your device."
      : benchmarkMode === "device-stress"
        ? "This starts real, bounded local F32/8-bit inference. Record brightness, other apps, music, elapsed time, and your own temperature or responsiveness observations; this browser cannot read those measurements."
        : null;
  const canStartBenchmark =
    workerReady &&
    !busy &&
    !isRuntimeTransitionBusy?.() &&
    !benchmarkRunning &&
    benchmarkProfile !== "idle-control" &&
    benchmarkMode !== "recovery";

  const startBenchmark = () => {
    if (
      !canStartBenchmark ||
      isRuntimeTransitionBusy?.() ||
      !workerRef.current ||
      !prompt
    ) return;
    const validationCases = [
      {
        id: "g4lo-3-4-5",
        prompt: makePrompt(3, 4),
        expectedDenominator: 5,
      },
      {
        id: "g4lo-zero-no-op",
        prompt: makePrompt(0, 0),
        expectedDenominator: 0,
      },
      {
        id: "g4lo-small-displacement",
        prompt: makePrompt(0.000001, 0),
        expectedDenominator: 0.000001,
      },
    ];
    const prompts =
      benchmarkMode === "validation"
        ? validationCases
        : [
            {
              id: "current-g4lo-fixture",
              prompt,
              expectedDenominator: fixture?.denominator,
            },
          ];
    const requestedRuns =
      benchmarkMode === "quick" || benchmarkMode === "comparison"
        ? 1
        : benchmarkMode === "validation"
          ? validationCases.length
          : benchmarkMode === "endurance" ||
              benchmarkMode === "device-stress"
            ? benchmarkRunCount
            : 0;
    const id = `archon-run-${Date.now()}-${benchmarkRecords.length + 1}`;
    activeBenchmarkRef.current = {
      id,
      mode: benchmarkMode,
      startedAt: performance.now(),
      requestedRuns,
      completedRuns: 0,
      profile: benchmarkProfile,
      durationTargetMinutes: benchmarkDurationMinutes,
      manualObservations: { ...manualDeviceObservations },
      loadSource: modelLoadSourceRef.current,
      loadProfiles: bundleLoadProfilesRef.current,
      workerInitializationMs: workerInitializationMsRef.current,
      modelLoadDurationMs: modelLoadDurationMsRef.current,
      referenceFileBytes: manifest?.files.reference.bytes ?? null,
      quantizedFileBytes: manifest?.files.quantized.bytes ?? null,
      runtimeHeapBeforeBytes: readRuntimeHeapBytes(),
      pageResourceEntriesBefore: performance.getEntriesByType("resource").length,
    };
    setBenchmarkRunning(true);
    setBenchmarkPaused(false);
    setBenchmarkProgress({ completedRuns: 0, requestedRuns });
    setBenchmarkError(null);
    setError(null);
    setStatus("Starting one local benchmark job. No request is sent to a server.");
    workerRef.current.postMessage({
      type: "benchmark",
      id,
      mode: benchmarkMode,
      runs: requestedRuns,
      prompts,
      ...(runtimeGenerationCap === null || runtimeGenerationCap === undefined
        ? {}
        : { maxGeneratedTokens: runtimeGenerationCap }),
    });
  };

  const pauseBenchmark = () => {
    if (!benchmarkRunning || !workerRef.current) return;
    workerRef.current.postMessage({
      type: "benchmark-control",
      action: "pause",
    });
    setBenchmarkPaused(true);
  };

  const resumeBenchmark = () => {
    if (!benchmarkRunning || !workerRef.current) return;
    workerRef.current.postMessage({
      type: "benchmark-control",
      action: "resume",
    });
    setBenchmarkPaused(false);
  };

  const stopBenchmark = () => {
    if (!benchmarkRunning || !workerRef.current) return;
    workerRef.current.postMessage({
      type: "benchmark-control",
      action: "stop",
    });
  };

  const resetBenchmarkControls = () => {
    if (benchmarkRunning) return;
    setBenchmarkError(null);
    setBenchmarkProgress(null);
    setBenchmarkMode("quick");
    setBenchmarkRunCount(20);
    // Reset returns run controls to defaults; saved observations and run records stay intact.
  };

  const saveManualObservation = () => {
    const id = `archon-manual-${Date.now()}-${benchmarkRecords.length + 1}`;
    const elapsed = Number(manualDeviceObservations.elapsedMinutes);
    appendBenchmarkRecord({
        id,
        mode: "manual-control",
        status: "complete",
        timestamp: new Date().toISOString(),
        profile: benchmarkProfile,
        durationTargetMinutes: benchmarkDurationMinutes,
        manualObservations: { ...manualDeviceObservations },
        completedRuns: 0,
        requestedRuns: 0,
        durationMs:
          manualDeviceObservations.elapsedMinutes.trim() !== "" &&
          Number.isFinite(elapsed) &&
          elapsed >= 0
            ? elapsed * 60_000
            : 0,
        referenceTokenCount: 0,
        quantizedTokenCount: 0,
        referenceTokensPerSecond: null,
        quantizedTokensPerSecond: null,
        changedOutputs: null,
        referenceMeanMs: null,
        referenceMedianMs: null,
        referenceMaximumMs: null,
        quantizedMeanMs: null,
        quantizedMedianMs: null,
        quantizedMaximumMs: null,
        referenceMeanFirstTokenMs: null,
        referenceMedianFirstTokenMs: null,
        quantizedMeanFirstTokenMs: null,
        quantizedMedianFirstTokenMs: null,
        workerInitializationMs: null,
        modelLoadDurationMs: null,
        referenceFileBytes: null,
        quantizedFileBytes: null,
        runtimeHeapBeforeBytes: null,
        runtimeHeapAfterBytes: null,
        pageResourceEntriesAdded: null,
        cases: [],
        error: "Manual observation only; no model inference or hardware telemetry was measured by the browser.",
    });
  };

  const changeHistoryPreference = (enabled: boolean) => {
    keepHistoryOnDeviceRef.current = enabled;
    setKeepHistoryOnDevice(enabled);
    setHistoryStatus(
      enabled
        ? "New run records will be saved locally, including prompts, raw outputs, and manual device notes."
        : "New run records will stay in this page unless exported.",
    );
  };

  const loadSavedHistory = async () => {
    setHistoryStatus("Reading the saved local history…");
    try {
      const saved = (await readBenchmarkHistory()).map(
        normalizeBenchmarkHistoryRecord,
      );
      if (!saved.every(isBenchmarkRecord)) {
        throw new Error("Saved history contains a record with an unsupported format.");
      }
      const existingIds = new Set(benchmarkRecords.map((record) => record.id));
      const newRecords = saved.filter((record) => !existingIds.has(record.id));
      setBenchmarkRecords((records) => [
        ...newRecords.reverse(),
        ...records,
      ]);
      setHistoryStatus(
        newRecords.length
          ? `Loaded ${newRecords.length} saved result${newRecords.length === 1 ? "" : "s"} into this page.`
          : "Saved history is already loaded in this page.",
      );
    } catch (cause) {
      setHistoryStatus(
        cause instanceof Error
          ? cause.message
          : "Saved benchmark history could not be loaded.",
      );
    }
  };

  const deleteSavedHistory = async () => {
    if (!window.confirm("Delete the saved benchmark history from this browser?")) {
      return;
    }
    try {
      await removeBenchmarkHistory();
      setSavedHistoryCount(0);
      keepHistoryOnDeviceRef.current = false;
      setKeepHistoryOnDevice(false);
      setHistoryStatus(
        "Saved local history was deleted. Results already shown in this page remain until you leave.",
      );
    } catch (cause) {
      setHistoryStatus(
        cause instanceof Error
          ? cause.message
          : "Saved benchmark history could not be deleted.",
      );
    }
  };

  const exportBenchmarkRecords = () => {
    if (benchmarkRecords.length === 0 || !manifest) return;
    const report = {
      format: "archon-local-benchmark-export-v2",
      exportedAt: new Date().toISOString(),
      build: buildInfo,
      model: {
        name: "Public CC0 BPE smoke-test pilot",
        parameterCount: manifest.parameter_count,
        seed: manifest.seed,
        architecture: manifest.architecture,
        sourceCheckpointSha256: manifest.source_checkpoint_sha256,
        tokenizerSha256: manifest.tokenizer_sha256,
        referenceSha256: manifest.files.reference.sha256,
        experimentalInt8Sha256: manifest.files.quantized.sha256,
      },
      runtime: {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        hardwareConcurrency: navigator.hardwareConcurrency ?? null,
        deviceMemoryGiB:
          (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
        measurementScope:
          "Whole-page heap and page resource-timing deltas are browser diagnostics, not a full worker/OS memory or network audit.",
      },
      currentManualProtocol: {
        profile: benchmarkProfile,
        targetDurationMinutes: benchmarkDurationMinutes,
        observations: { ...manualDeviceObservations },
      },
      releaseConsent: {
        forPublicRelease: publicReleaseConsent,
        acknowledgedAt: publicReleaseConsent ? new Date().toISOString() : null,
        note: "This is a user-recorded preference in this export, not a publication action. Any future public release requires a fresh review and explicit consent.",
      },
      note:
        "User-triggered local export. The cases may include prompts and raw model outputs. They are not uploaded by Archon. This is an output-comparison record, not evidence of correctness, device energy, battery, or thermal performance.",
      records: benchmarkRecords,
    };
    const contents = new Blob([`${JSON.stringify(report, null, 2)}\n`], {
      type: "application/json",
    });
    const url = URL.createObjectURL(contents);
    const link = document.createElement("a");
    link.href = url;
    link.download = `archon-benchmark-session-${new Date()
      .toISOString()
      .replaceAll(":", "-")}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  };

  const importBenchmarkRecords = async (file: File) => {
    setImportStatus("Validating the selected benchmark file…");
    try {
      if (file.size > 2 * 1024 * 1024) {
        throw new Error("The selected file exceeds the two-MiB import limit.");
      }
      const parsed = parseBenchmarkExportText(await file.text());
      const validatedRecords: BenchmarkRecord[] = [];
      for (const record of parsed.records) {
        if (!isBenchmarkRecord(record)) {
          throw new Error("The export contains records that are not supported by this browser build.");
        }
        validatedRecords.push(record);
      }
      const seenIds = new Set<string>();
      for (const record of validatedRecords) {
        if (seenIds.has(record.id)) {
          throw new Error("The export contains duplicate record identifiers.");
        }
        seenIds.add(record.id);
      }
      const existingIds = new Set(benchmarkRecords.map((record) => record.id));
      const incoming = validatedRecords.filter(
        (record) => !existingIds.has(record.id),
      );
      if (benchmarkRecords.length + incoming.length > 200) {
        throw new Error("Importing these records would exceed the 200-record page limit.");
      }
      setBenchmarkRecords((records) => [...incoming.reverse(), ...records]);
      setPublicReleaseConsent(false);
      setImportStatus(
        `Imported ${incoming.length} dated record${incoming.length === 1 ? "" : "s"} into this page only. Prior consent in the file was not carried forward. Nothing was uploaded or saved automatically.`,
      );
    } catch (cause) {
      setPublicReleaseConsent(false);
      setImportStatus(
        `Import failed: ${cause instanceof Error ? cause.message : "The file could not be validated."}`,
      );
    }
  };

  const changedCompletion =
    comparison !== null &&
    (comparison.reference.text !== comparison.quantized.text ||
      comparison.reference.finishReason !== comparison.quantized.finishReason);
  const storageMessageIsError =
    storageMessage !== null &&
    /could not|failed|wrong|exceed|unavailable|does not match|must be saved/i.test(
      storageMessage,
    );

  useEffect(() => {
    const openGuideFromHash = () => {
      if (window.location.hash !== "#iphone-install-guide") return;
      const summary = document.getElementById("iphone-install-guide");
      const details = summary?.closest("details");
      if (!summary || !details) return;
      details.open = true;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => {
        summary.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" });
        summary.focus({ preventScroll: true });
      });
    };
    openGuideFromHash();
    window.addEventListener("hashchange", openGuideFromHash);
    return () => window.removeEventListener("hashchange", openGuideFromHash);
  }, [iphoneGuideContainer]);

  return (
    <>
    <section
      id="g4lo-math"
              tabIndex={-1}
      className="scroll-mt-6 border-y border-morgan-line bg-morgan-panel focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
      aria-labelledby="g4lo-math-title"
    >
      <div className="mx-auto max-w-[1440px] px-5 py-14 md:px-12 md:py-20 lg:px-[7.4%]">
        <div className="grid min-w-0 grid-cols-1 gap-8 md:grid-cols-[.82fr_1.18fr] md:gap-12">
          <div className="min-w-0">
            <p className="font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">
              {copy.eyebrow}
            </p>
            <h2
              id="g4lo-math-title"
              className="mt-4 font-editorial text-4xl leading-tight tracking-[-.04em] sm:text-5xl"
            >
              {copy.title}
            </h2>
            <p className="mt-5 max-w-lg text-base leading-7 text-morgan-muted">
              {copy.intro}
            </p>
            <p className="mt-5 border-l-2 border-morgan-yellow pl-4 text-sm leading-6 text-morgan-ink">
              {copy.unresolvedSummary}
            </p>
            <details
              className="mt-3 border-b border-morgan-line py-2"
              data-testid="g4lo-unresolved-details"
            >
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                {copy.unresolvedDetailsTitle}
              </summary>
              <p className="pb-3 text-sm leading-6 text-morgan-muted">
                {copy.unresolved}
              </p>
            </details>
            <a
              href="#g4lo-displacement"
              className="mt-6 inline-flex min-h-12 items-center gap-2 font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
            >
              {copy.jump} <ArrowDown size={16} />
            </a>
          </div>

          <div className="min-w-0 space-y-8">
            <section
              className="min-w-0 rounded-sm border border-morgan-line p-4 sm:p-6"
              aria-labelledby="g4lo-equation-title"
            >
              <h3
                id="g4lo-equation-title"
                className="font-code text-[11px] uppercase tracking-[.13em] text-morgan-yellow"
              >
                {copy.equationTitle}
              </h3>
              {mathDisplay === "equation" ? (
                <div
                  className="mt-3 w-full max-w-full overflow-x-auto py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                  tabIndex={0}
                  role="region"
                  aria-label={copy.equationTitle}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
                      return;
                    }
                    const maximumScroll =
                      event.currentTarget.scrollWidth -
                      event.currentTarget.clientWidth;
                    if (maximumScroll <= 0) return;
                    event.preventDefault();
                    const direction = event.key === "ArrowRight" ? 1 : -1;
                    const step = Math.max(
                      32,
                      Math.round(event.currentTarget.clientWidth * 0.7),
                    );
                    event.currentTarget.scrollLeft = Math.max(
                      0,
                      Math.min(
                        maximumScroll,
                        event.currentTarget.scrollLeft + direction * step,
                      ),
                    );
                  }}
                  data-testid="fixture-equation-scroll-region"
                >
                  <FixtureEquation description={copy.equationAria} />
                </div>
              ) : null}
              <p className="mt-3 text-base leading-7 text-morgan-muted">
                {copy.equationWords}
              </p>
              <p
                id="g4lo-input-help"
                className="mt-3 text-sm leading-6 text-morgan-muted"
              >
                {copy.coordinateHelp}
              </p>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                <strong className="text-morgan-ink">{copy.scales}:</strong>{" "}
                {copy.scalesDetails}
              </p>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                {copy.workedExample}
              </p>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                {copy.fixtureEvidence}
              </p>
            </section>

            <section
              id="g4lo-displacement"
              tabIndex={-1}
              className="min-w-0 rounded-sm border border-morgan-line p-4 sm:p-6"
              aria-labelledby="g4lo-input-title"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <p className="font-code text-[11px] uppercase tracking-[.16em] text-morgan-yellow">
                    {copy.calculator}
                  </p>
                  <h3 id="g4lo-input-title" className="mt-2 font-editorial text-3xl">
                    {copy.inputTitle}
                  </h3>
                </div>
                <p className="max-w-xs text-sm leading-6 text-morgan-muted">
                  {copy.bounds}
                </p>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block text-base font-semibold">
                  {copy.xLabel}
                  <input
                    className="mt-2 min-h-14 w-full rounded-sm border border-morgan-line bg-morgan-page px-4 font-code text-lg text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    type="number"
                    inputMode="decimal"
                    step="0.000001"
                    min="-1000000"
                    max="1000000"
                    value={horizontal}
                    disabled={busy || benchmarkRunning || runtimeTransitionBusy}
                    aria-describedby="g4lo-input-help"
                    onChange={(event) => updateHorizontal(event.target.value)}
                  />
                </label>
                <label className="block text-base font-semibold">
                  {copy.yLabel}
                  <input
                    className="mt-2 min-h-14 w-full rounded-sm border border-morgan-line bg-morgan-page px-4 font-code text-lg text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    type="number"
                    inputMode="decimal"
                    step="0.000001"
                    min="-1000000"
                    max="1000000"
                    value={vertical}
                    disabled={busy || benchmarkRunning || runtimeTransitionBusy}
                    aria-describedby="g4lo-input-help"
                    onChange={(event) => updateVertical(event.target.value)}
                  />
                </label>
              </div>
              {coordinateError && (
                <p className="mt-3 text-sm text-morgan-yellow" role="alert">
                  {coordinateError}
                </p>
              )}

              <div className="mt-5 rounded-sm border border-morgan-line bg-morgan-page p-4">
                <p className="font-code text-[11px] uppercase tracking-[.13em] text-morgan-yellow">
                  {copy.calculation}
                </p>
                {fixture ? (
                  <p className="mt-2 font-editorial text-3xl" aria-live="polite">
                    {fixture.isNoOp
                      ? copy.noMovement
                      : `${copy.denominator}: ${String(fixture.denominator)}`}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-morgan-muted">{copy.enterValid}</p>
                )}
                {fixture?.isNoOp && (
                  <p className="mt-2 text-sm leading-6 text-morgan-muted">
                    {copy.zeroDetails}
                  </p>
                )}
              </div>
            </section>

            <section className="min-w-0 rounded-sm border border-morgan-line p-4 sm:p-6" aria-labelledby="g4lo-model-title">
              <p className="font-code text-[11px] uppercase tracking-[.16em] text-morgan-yellow">
                {copy.modelEyebrow}
              </p>
              <h3 id="g4lo-model-title" className="mt-2 font-editorial text-3xl">
                {copy.modelTitle}
              </h3>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                {copy.modelIntro}
              </p>
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                <p
                  className="border-l-2 border-morgan-cyan bg-morgan-page p-4 text-sm leading-6 text-morgan-muted"
                  role="status"
                  aria-live="polite"
                  data-testid="offline-app-status"
                >
                  <strong className="text-morgan-ink">{installCopy.appStatus}</strong>{" "}
                  {installCopy.appStates[offlineShellReadiness]}
                </p>
                <p
                  className="border-l-2 border-morgan-yellow bg-morgan-page p-4 text-sm leading-6 text-morgan-muted"
                  role="status"
                  aria-live="polite"
                  data-testid="model-files-status"
                >
                  <strong className="text-morgan-ink">{installCopy.modelStatus}</strong>{" "}
                  {workerReady
                    ? installCopy.modelLoaded
                    : installCopy.modelNotLoaded}
                </p>
              </div>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                {installCopy.modelFilesNote}
              </p>

              {manifest ? (
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <a
                    className="inline-flex min-h-14 items-center justify-center gap-2 border border-morgan-line bg-morgan-page px-4 py-3 text-left text-sm font-semibold text-morgan-ink hover:border-morgan-yellow focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    href={`${import.meta.env.BASE_URL}models/${manifest.files.reference.file}`}
                    download={manifest.files.reference.file}
                  >
                    <Download size={17} />
                    <span>
                      {copy.referenceDownload}
                      <span className="block font-normal text-morgan-muted">
                        {readableSize(manifest.files.reference.bytes)} · Safetensors
                      </span>
                    </span>
                  </a>
                  <a
                    className="inline-flex min-h-14 items-center justify-center gap-2 border border-morgan-line bg-morgan-page px-4 py-3 text-left text-sm font-semibold text-morgan-ink hover:border-morgan-yellow focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    href={`${import.meta.env.BASE_URL}models/${manifest.files.quantized.file}`}
                    download={manifest.files.quantized.file}
                  >
                    <Download size={17} />
                    <span>
                      {copy.quantizedDownload}
                      <span className="block font-normal text-morgan-muted">
                        {readableSize(manifest.files.quantized.bytes)} · Safetensors
                      </span>
                    </span>
                  </a>
                </div>
              ) : (
                <p className="mt-4 text-sm text-morgan-yellow" role={manifestError ? "alert" : "status"}>
                  {manifestError ?? copy.checkingManifest}
                </p>
              )}

              <p className="mt-4 text-sm leading-6 text-morgan-muted">
                {copy.downloadInstructions}
              </p>
              <section
                lang="en"
                className="mt-5 border border-morgan-line bg-morgan-page p-4"
                aria-labelledby="local-model-storage-title"
                data-testid="public-model-storage"
              >
                <h4
                  id="local-model-storage-title"
                  className="font-code text-[11px] uppercase tracking-[.13em] text-morgan-yellow"
                >
                  Keep public files on this device
                </h4>
                <p className="mt-2 text-sm leading-6 text-morgan-muted">
                  This saves only the two public CC0 model files in this
                  browser’s private site storage. The files are checked before
                  saving and checked again before use. The browser may clear
                  local storage; keep your original downloads as a backup.
                </p>
                <label className="mt-3 flex min-h-12 items-center gap-3 text-sm font-semibold">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-morgan-yellow"
                    checked={keepModelsOnDevice}
                    onChange={(event) =>
                      setKeepModelsOnDevice(event.currentTarget.checked)
                    }
                    disabled={busy || benchmarkRunning || storageBusy || runtimeTransitionBusy}
                    data-testid="checkbox-keep-public-models"
                  />
                  Save both files after they pass verification
                </label>
                <p
                  className="mt-3 text-sm leading-6 text-morgan-muted"
                  role={storageMessageIsError ? "alert" : "status"}
                  aria-live={storageMessageIsError ? "assertive" : "polite"}
                  data-testid="public-model-storage-status"
                >
                  {storageMessage ??
                    (savedBundles.length === 2
                      ? "Two model files are saved on this device; they are not loaded yet."
                      : "No model files are saved on this device.")}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="inline-flex min-h-12 items-center justify-center border border-morgan-cyan px-4 py-2 text-sm font-semibold text-morgan-cyan disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => void loadSavedModels()}
                    disabled={busy || benchmarkRunning || storageBusy || runtimeTransitionBusy || !manifest || savedBundles.length !== 2}
                    data-testid="button-g4lo-load-saved"
                  >
                    {storageBusy ? "Checking…" : "Load saved files"}
                  </button>
                  <button
                    type="button"
                    className="inline-flex min-h-12 items-center justify-center border border-morgan-line px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => void removeSavedModels()}
                    disabled={busy || benchmarkRunning || storageBusy || runtimeTransitionBusy || savedBundles.length === 0}
                    data-testid="button-g4lo-remove-saved"
                  >
                    Remove saved files
                  </button>
                </div>
              </section>
              <details lang="en" className="mt-4 border border-morgan-line p-4">
                <summary className="min-h-12 cursor-pointer py-2 font-semibold focus-visible:outline focus-visible:outline-morgan-yellow">
                  Download the offline exercise and read iPhone setup limits
                </summary>
                <p className="mt-3 text-sm leading-6 text-morgan-muted">
                  The ZIP contains this built web exercise, its local runtime,
                  and both public model files. It is not an iOS app: opening
                  HTML in the Files preview is not a supported install method.
                  Its START-HERE instructions explain HTTPS hosting and Safari
                  Add to Home Screen. No physical-iPhone install is verified.
                </p>
                <a
                  href={`${import.meta.env.BASE_URL}downloads/archon-offline-exercise.zip`}
                  download="archon-offline-exercise.zip"
                  className="mt-3 inline-flex min-h-12 items-center gap-2 text-morgan-cyan underline underline-offset-4"
                >
                  <Download size={17} aria-hidden="true" />
                  Download offline exercise ZIP
                </a>
              </details>
              <p className="mt-5 border-l-2 border-morgan-cyan pl-3 text-sm leading-6 text-morgan-muted">
                Select the F32 and experimental INT8 files in the shared model loader above. This same verified worker serves the comparison and benchmark controls below.
              </p>
              <p lang="en" id="g4lo-file-help" className="mt-3 text-sm leading-6 text-morgan-muted">
                Only the two pinned public CC0 bundles are accepted. Each is
                limited to 1 MiB. No PyTorch pickle, user prompt storage, remote
                inference, or fallback is used.
              </p>
              {(referenceFile?.size ?? 0) > 1_048_576 ||
              (quantizedFile?.size ?? 0) > 1_048_576 ? (
                <p className="mt-3 text-sm text-morgan-yellow" role="alert">
                  {copy.fileSize}
                </p>
              ) : null}

              <p className="mt-5 border-l-4 border-morgan-coral bg-morgan-panel px-3 py-2 text-sm font-semibold leading-6 text-morgan-ink" data-testid="runtime-caveat-compare">
                {routeCopy.labs.runtimePublicBpe}
              </p>
              <p className="mt-3 text-sm font-semibold leading-6 text-morgan-cyan" data-testid="dynamic-patch-runtime-status">
                Per-run generation cap: {runtimeGenerationCap ?? 16} / 16 tokens
                {runtimeGenerationCap ? " · lowered by the approved Dynamic Patching lab overlay" : " · immutable baseline setting"}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  className="button-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-sm bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-ink disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!canLoad || runtimeTransitionBusy}
                  onClick={() => void loadSelectedModels()}
                  data-testid="button-g4lo-load-models"
                >
                  {busy && !workerReady ? <LoaderCircle className="animate-spin" size={16} /> : null}
                  {copy.loadBoth}
                </button>
                <button
                  type="button"
                  className="button-secondary inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border border-morgan-line px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!workerReady || !fixture || busy || benchmarkRunning || runtimeTransitionBusy}
                  onClick={compareOutputs}
                  data-testid="button-g4lo-compare"
                >
                  {busy && workerReady ? <LoaderCircle className="animate-spin" size={16} /> : null}
                  {copy.compare}
                </button>
                {busy && (
                  <button
                    type="button"
                    className="inline-flex min-h-12 items-center gap-2 rounded-sm border border-morgan-line px-4 py-3 text-sm font-semibold"
                    onClick={() => stopWorker()}
                  >
                    <Square size={14} /> {copy.stop}
                  </button>
                )}
              </div>
              <p className="mt-3 text-sm leading-6 text-morgan-muted" role="status" aria-live="polite" data-testid="g4lo-model-status-message">
                {status ?? copy.noOutput}
              </p>
              {error && (
                <p className="mt-3 rounded-sm border border-morgan-yellow p-3 text-sm leading-6 text-morgan-ink" role="alert">
                  {error}
                </p>
              )}
              {prompt && (
                <details className="mt-4 border-t border-morgan-line pt-3">
                  <summary className="min-h-12 cursor-pointer py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                    {copy.promptLabel}
                  </summary>
                  <code lang="en" className="mt-2 block overflow-wrap-anywhere whitespace-pre-wrap rounded-sm bg-morgan-page p-3 text-sm leading-6 text-morgan-muted">
                    {prompt}
                  </code>
                </details>
              )}

              {comparison && (
                <div className="mt-6" aria-live="polite">
                  <div
                    className="mb-4 border-l-2 border-morgan-cyan bg-morgan-page p-4"
                    role="status"
                    data-testid="geometry-reference-result"
                  >
                    <h4 className="font-code text-[11px] uppercase tracking-[.13em] text-morgan-yellow">
                      {installCopy.geometryTitle}
                    </h4>
                    <p className="mt-2 font-editorial text-2xl">
                      {fixture?.isNoOp
                        ? copy.noMovement
                        : `${copy.denominator}: ${String(fixture?.denominator)}`}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-morgan-muted">
                      {installCopy.geometryNote}
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <OutputCard
                      title={copy.outputReference}
                      subtitle={copy.outputSubtitle}
                      output={comparison.reference}
                      copy={copy}
                      testId="output-f32-reference"
                    />
                    <OutputCard
                      title={copy.outputQuantized}
                      subtitle={copy.outputSubtitle}
                      output={comparison.quantized}
                      copy={copy}
                      testId="output-int8-experimental"
                    />
                  </div>
                  <p className="mt-4 border-l-2 border-morgan-yellow pl-4 text-sm leading-6 text-morgan-ink">
                    {changedCompletion
                      ? copy.resultsChanged
                      : copy.resultsSame}
                  </p>
                </div>
              )}
              <p className="mt-5 text-sm leading-6 text-morgan-muted">
                {copy.beginnerExplanation}
              </p>

              <details lang="en" className="mt-6 border-t border-morgan-line pt-4">
                <summary className="min-h-12 cursor-pointer py-2 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                  How the smaller file and later phone test fit together
                </summary>
                <ol className="mt-3 list-decimal space-y-3 pl-6 text-sm leading-6 text-morgan-muted">
                  <li>
                    The F32 download is the full-precision reference from the
                    public pilot; the 8-bit download is a smaller, experimental
                    copy of those same trained weights.
                  </li>
                  <li>
                    We enter one displacement prompt and run both files on this
                    device. The two raw text continuations are compared with the
                    independent math result; a changed answer is a measured
                    output difference, not a quality verdict.
                  </li>
                  <li>
                    A later physical-phone test can time loading and generation
                    on that specific iPhone, then measure energy per generated
                    token and observe heat. No battery life, phone timing, or
                    energy result is claimed here.
                  </li>
                </ol>
                <p className="mt-4 text-sm leading-6 text-morgan-muted">
                  This workspace preview still needs the internet. To use an
                  installed offline build later, its app shell must first be
                  cached and both model files saved to Files. Neither download
                  is automatically included in the app cache.
                </p>
                <p className="mt-4 break-all font-code text-xs leading-5 text-morgan-muted">
                  Source checkpoint SHA-256: {manifest?.source_checkpoint_sha256 ?? "loading"}
                </p>
              </details>
              {manifest && (
                <details className="mt-4 border-t border-morgan-line pt-3">
                  <summary className="min-h-12 cursor-pointer py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                    Show file fingerprints and license
                  </summary>
                  <p className="mt-2 text-sm leading-6 text-morgan-muted">
                    Public checkpoint files and derived weights are CC0 1.0.
                    Original checkpoint digest: {manifest.source_checkpoint_sha256}.
                  </p>
                  <p className="mt-2 break-all font-code text-xs leading-5 text-morgan-muted">
                    F32 SHA-256: {manifest.files.reference.sha256}
                    <br />
                    8-bit SHA-256: {manifest.files.quantized.sha256}
                    <br />
                    Tokenizer SHA-256: {manifest.tokenizer_sha256}
                  </p>
                </details>
              )}
            </section>
          </div>
        </div>
      </div>
    </section>
    {iphoneGuideContainer
      ? createPortal(
          <section
            className="iphone-install-guide-section mx-auto w-full max-w-[1440px] px-5 py-8 md:px-12 lg:px-[7.4%]"
            aria-labelledby="iphone-install-guide-title"
            data-testid="iphone-install-guide-section"
          >
            <div className="border border-morgan-line bg-morgan-panel p-4 sm:p-6">
              <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
                Device Lab / iPhone setup
              </p>
              <details className="mt-2 border-y border-morgan-line py-3">
                <summary
                  id="iphone-install-guide"
                  className="flex min-h-12 cursor-pointer items-center font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                >
                  <span id="iphone-install-guide-title">{installCopy.title}</span>
                </summary>
                <p className="mt-2 text-sm leading-6 text-morgan-muted">
                  {installCopy.intro}
                </p>
                <ol className="mt-3 list-decimal space-y-2 pb-3 pl-6 text-sm leading-6 text-morgan-muted">
                  {installCopy.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </details>
            </div>
          </section>,
          iphoneGuideContainer,
        )
      : null}
    <ArchonChatDock
      open={chatOpen}
      onOpenChange={(open) => {
        setChatOpen(open);
        if (!open && speechRecognitionRef.current) {
          stopBrowserSpeech("Listening stopped when Archon chat closed.");
        }
      }}
      messages={chatMessages}
      draft={chatDraft}
      onDraftChange={(draft) => {
        setChatDraft(draft);
        setChatError(null);
      }}
      onPromptModality={(modality) => {
        chatInputSourceRef.current = modality;
      }}
      onSubmit={submitChat}
      onClear={clearChat}
      onExportLedger={exportChatLedger}
      onCopy={(messageId) => void copyChatMessage(messageId)}
      ledgerCount={chatLedger.length}
      canSend={chatCanSend && !runtimeTransitionBusy}
      busy={busy || Boolean(runtimeTransitionBusy)}
      modelReady={workerReady}
      status={runtimeTransitionBusy ? "Applying an approved local patch at a safe boundary." : chatStatus}
      error={chatError ?? chatValidationError}
      promptByteCount={chatPromptByteCount}
      promptByteLimit={modelPromptLimitBytes}
      speechSupported={Boolean(getBrowserSpeechRecognitionConstructor())}
      speechConsent={speechConsent}
      listening={speechListening}
      speechStatus={speechStatus}
      onSpeechConsentChange={(consented) => {
        setSpeechConsent(consented);
        if (!consented) {
          stopBrowserSpeech("Browser speech consent is off.");
          chatInputSourceRef.current = "unknown";
        }
      }}
      onSpeechToggle={() => {
        if (speechListening) {
          stopBrowserSpeech("Stopped listening. Review the draft before running.");
        } else {
          startBrowserSpeech();
        }
      }}
    />
    <EfficiencyLabPanel
      language={languageOverride ?? language}
      workerReady={workerReady}
      loadedBundleDigests={loadedBundleDigests}
      otherJobActive={
        Boolean(busy && !efficiencyRunning) ||
        Boolean(runtimeTransitionBusy) ||
        benchmarkRunning
      }
      running={efficiencyRunning}
      cancelling={efficiencyCancelling}
      progress={efficiencyProgress}
      record={efficiencyRecord}
      error={efficiencyError}
      referenceLoadProfile={bundleLoadProfilesRef.current?.reference ?? null}
      quantizedLoadProfile={bundleLoadProfilesRef.current?.quantized ?? null}
      onRun={runEfficiencyLab}
      onCancel={cancelEfficiencyLab}
    />
    <BenchmarkLab
      buildVersion={buildInfo.identity}
      buildCommit={buildInfo.commit}
      buildIdentity={buildInfo.identity}
      buildDate={buildInfo.builtAt}
      artifactManifestPath={`${import.meta.env.BASE_URL}${buildInfo.artifactManifest}`}
      modelIdentity={
        manifest
          ? `Archon BPE · seed ${manifest.seed} · ${manifest.parameter_count.toLocaleString()} parameters`
          : "Public BPE pilot · checking identity"
      }
      networkOnline={networkOnline}
      modelReady={workerReady}
      canStart={canStartBenchmark}
      runtimeGenerationCap={runtimeGenerationCap ?? null}
      controlsLocked={Boolean(runtimeTransitionBusy)}
      manualReason={benchmarkManualReason}
      running={benchmarkRunning}
      paused={benchmarkPaused}
      mode={benchmarkMode}
      runCount={benchmarkRunCount}
      profile={benchmarkProfile}
      durationMinutes={benchmarkDurationMinutes}
      manualObservations={manualDeviceObservations}
      records={benchmarkRecords}
      error={benchmarkError}
      progress={benchmarkProgress}
      onModeChange={setBenchmarkMode}
      onRunCountChange={setBenchmarkRunCount}
      onProfileChange={setBenchmarkProfile}
      onDurationChange={setBenchmarkDurationMinutes}
      onManualObservationChange={(key, value) =>
        setManualDeviceObservations((observations) => ({
          ...observations,
          [key]: value,
        }))
      }
      onCaptureObservationWindow={(boundary) => {
        const pairCount = benchmarkRecords.reduce(
          (total, record) => total + record.completedRuns,
          0,
        );
        setManualDeviceObservations((observations) =>
          boundary === "start"
            ? {
                ...observations,
                windowStartedAfterPairs: pairCount,
                windowFinishedAfterPairs: null,
              }
            : { ...observations, windowFinishedAfterPairs: pairCount },
        );
      }}
      keepHistoryOnDevice={keepHistoryOnDevice}
      savedHistoryCount={savedHistoryCount}
      historyStatus={historyStatus}
      importStatus={importStatus}
      publicReleaseConsent={publicReleaseConsent}
      onKeepHistoryChange={changeHistoryPreference}
      onLoadHistory={() => void loadSavedHistory()}
      onRemoveHistory={() => void deleteSavedHistory()}
      onPublicReleaseConsentChange={setPublicReleaseConsent}
      onImport={(file) => void importBenchmarkRecords(file)}
      onStart={startBenchmark}
      onPause={pauseBenchmark}
      onResume={resumeBenchmark}
      onStop={stopBenchmark}
      onReset={resetBenchmarkControls}
      onExport={exportBenchmarkRecords}
      onAddManualRecord={saveManualObservation}
    />
    </>
  );
}

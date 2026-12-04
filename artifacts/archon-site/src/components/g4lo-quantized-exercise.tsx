import {
  calculateG4loDisplacementFixture,
  G4LO_DISPLACEMENT_FIXTURE,
  PUBLIC_BPE_BUNDLE_PINS,
  type PublicBpeBundleExpectation,
} from "@workspace/archon-inference/browser";
import { ArrowDown, Download, LoaderCircle, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAccessibilityPreferences } from "./accessibility-settings";
import { getG4loCopy } from "./g4lo-copy";
import { getPwaInstallCopy } from "./pwa-install-copy";
import { FixtureEquation } from "./fixture-equation";
import type { OfflineShellReadiness } from "@/hooks/use-offline-shell-readiness";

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
  readonly files: {
    readonly reference: BundleRecord;
    readonly quantized: BundleRecord;
  };
};

type ModelOutput = {
  readonly text: string | null;
  readonly finishReason: string;
  readonly tokenCount: number;
};

type Comparison = {
  readonly reference: ModelOutput;
  readonly quantized: ModelOutput;
};

type WorkerMessage =
  | {
      readonly type: "loaded";
      readonly referenceDigest: string;
      readonly quantizedDigest: string;
    }
  | { readonly type: "comparison"; readonly reference: ModelOutput; readonly quantized: ModelOutput }
  | { readonly type: "error"; readonly phase: "load" | "run"; readonly message: string };

type ComparisonWorker = Worker & {
  onmessage: ((event: MessageEvent<WorkerMessage>) => void) | null;
};

const manifestUrl = `${import.meta.env.BASE_URL}models/archon-bpe-manifest.json`;
const modelPromptLimitBytes = 512;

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
    !files.quantized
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
        </>
      ) : (
        <p className="mt-4 text-sm text-morgan-muted">{copy.noOutput}</p>
      )}
    </article>
  );
}

export function G4loQuantizedExercise({
  offlineShellReadiness,
}: {
  offlineShellReadiness: OfflineShellReadiness;
}) {
  const { language, mathDisplay } = useAccessibilityPreferences();
  const copy = getG4loCopy(language);
  const installCopy = getPwaInstallCopy(language);
  const [manifest, setManifest] = useState<BundleManifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [horizontal, setHorizontal] = useState("3");
  const [vertical, setVertical] = useState("4");
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [quantizedFile, setQuantizedFile] = useState<File | null>(null);
  const [workerReady, setWorkerReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const workerRef = useRef<ComparisonWorker | null>(null);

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
    const stopWhenHidden = () => {
      if (document.visibilityState !== "hidden" || !workerRef.current) return;
      workerRef.current.terminate();
      workerRef.current = null;
      setWorkerReady(false);
      setBusy(false);
      setComparison(null);
      setStatus("Stopped when the page went into the background. Load the files again to continue.");
    };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () => {
      document.removeEventListener("visibilitychange", stopWhenHidden);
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
  const canLoad =
    manifest !== null &&
    referenceFile !== null &&
    quantizedFile !== null &&
    referenceFile.size <= 1_048_576 &&
    quantizedFile.size <= 1_048_576 &&
    !busy;

  const stopWorker = (message = copy.stopped) => {
    workerRef.current?.terminate();
    workerRef.current = null;
    setWorkerReady(false);
    setBusy(false);
    setComparison(null);
    setStatus(message);
    setError(null);
  };

  const createWorker = () => {
    workerRef.current?.terminate();
    const worker = new Worker(
      new URL("../workers/public-bpe-comparison-worker.ts", import.meta.url),
      { type: "module" },
    ) as ComparisonWorker;
    workerRef.current = worker;
    worker.onmessage = (event) => {
      if (workerRef.current !== worker) return;
      const message = event.data;
      if (message.type === "loaded") {
        setWorkerReady(true);
        setBusy(false);
        setStatus(
          `${copy.verified} F32 ${message.referenceDigest.slice(0, 12)}…; 8-bit ${message.quantizedDigest.slice(0, 12)}….`,
        );
        setError(null);
      } else if (message.type === "comparison") {
        setComparison({
          reference: message.reference,
          quantized: message.quantized,
        });
        setBusy(false);
        setStatus(copy.finished);
        setError(null);
      } else {
        setBusy(false);
        setWorkerReady(false);
        setError(message.message);
        setStatus(null);
      }
    };
    worker.onerror = () => {
      if (workerRef.current !== worker) return;
      worker.terminate();
      workerRef.current = null;
      setWorkerReady(false);
      setBusy(false);
      setError(copy.unexpectedWorker);
    };
    return worker;
  };

  const loadSelectedModels = async () => {
    if (!canLoad || !manifest || !referenceFile || !quantizedFile) return;
    setBusy(true);
    setWorkerReady(false);
    setComparison(null);
    setError(null);
    setStatus(copy.reading);
    const worker = createWorker();
    try {
      const [referenceBytes, quantizedBytes] = await Promise.all([
        referenceFile.arrayBuffer(),
        quantizedFile.arrayBuffer(),
      ]);
      if (workerRef.current !== worker) return;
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
      worker.terminate();
      workerRef.current = null;
      setBusy(false);
      setError(
        cause instanceof Error
          ? cause.message
          : copy.readingError,
      );
      setStatus(null);
    }
  };

  const compareOutputs = () => {
    if (!workerRef.current || !workerReady || !prompt || busy) return;
    if (new TextEncoder().encode(prompt).byteLength > modelPromptLimitBytes) {
      setError(copy.promptTooLong);
      return;
    }
    setBusy(true);
    setError(null);
    setStatus(copy.running);
    setComparison(null);
    workerRef.current.postMessage({ type: "compare", prompt });
  };

  const updateHorizontal = (value: string) => {
    setHorizontal(value);
    setComparison(null);
  };
  const updateVertical = (value: string) => {
    setVertical(value);
    setComparison(null);
  };
  const updateFile = (kind: "reference" | "quantized", file: File | null) => {
    stopWorker(copy.filesChanged);
    if (kind === "reference") setReferenceFile(file);
    else setQuantizedFile(file);
  };

  const changedCompletion =
    comparison !== null &&
    (comparison.reference.text !== comparison.quantized.text ||
      comparison.reference.finishReason !== comparison.quantized.finishReason);

  return (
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
              {copy.unresolved}
            </p>
            <a
              href="#g4lo-displacement"
              className="mt-6 inline-flex min-h-12 items-center gap-2 font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
            >
              {copy.jump} <ArrowDown size={16} />
            </a>
          </div>

          <div className="min-w-0 space-y-8">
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
                    disabled={busy}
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
                    disabled={busy}
                    aria-describedby="g4lo-input-help"
                    onChange={(event) => updateVertical(event.target.value)}
                  />
                </label>
              </div>
              <p id="g4lo-input-help" className="mt-3 text-sm leading-6 text-morgan-muted">
                {copy.coordinateHelp}
              </p>
              {coordinateError && (
                <p className="mt-3 text-sm text-morgan-yellow" role="alert">
                  {coordinateError}
                </p>
              )}

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-sm border border-morgan-line bg-morgan-page p-4">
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
                <div className="rounded-sm border border-morgan-line bg-morgan-page p-4">
                  <p className="font-code text-[11px] uppercase tracking-[.13em] text-morgan-yellow">
                    {copy.scales}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-morgan-muted">
                    {copy.scalesDetails}
                  </p>
                </div>
              </div>
              <div className="mt-4 rounded-sm border border-morgan-line bg-morgan-page p-4">
                <h4 className="font-code text-[11px] uppercase tracking-[.13em] text-morgan-yellow">
                  {copy.equationTitle}
                </h4>
                {mathDisplay === "equation" ? (
                  <div
                    className="mt-3 max-w-full overflow-x-auto py-2 focus-visible:outline focus-visible:outline-morgan-yellow"
                    tabIndex={0}
                    role="region"
                    aria-label={copy.equationTitle}
                  >
                    <FixtureEquation description={copy.equationAria} />
                  </div>
                ) : null}
                <p className="mt-3 text-base leading-7 text-morgan-muted">
                  {copy.equationWords}
                </p>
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

              <details className="mt-5 border-y border-morgan-line py-3">
                <summary
                  id="iphone-install-guide"
                  className="flex min-h-12 cursor-pointer items-center font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                >
                  {installCopy.title}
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
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold">
                  {copy.referenceInput}
                  <input
                    className="mt-2 block min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page p-2 text-sm file:mr-3 file:min-h-10 file:border-0 file:bg-morgan-yellow file:px-3 file:font-semibold file:text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    type="file"
                    accept=".safetensors"
                    aria-describedby="g4lo-file-help"
                    data-testid="input-g4lo-reference-file"
                    onChange={(event) =>
                      updateFile("reference", event.target.files?.[0] ?? null)
                    }
                  />
                </label>
                <label className="block text-sm font-semibold">
                  {copy.quantizedInput}
                  <input
                    className="mt-2 block min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page p-2 text-sm file:mr-3 file:min-h-10 file:border-0 file:bg-morgan-yellow file:px-3 file:font-semibold file:text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    type="file"
                    accept=".safetensors"
                    aria-describedby="g4lo-file-help"
                    data-testid="input-g4lo-quantized-file"
                    onChange={(event) =>
                      updateFile("quantized", event.target.files?.[0] ?? null)
                    }
                  />
                </label>
              </div>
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

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  className="button-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-sm bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-ink disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!canLoad}
                  onClick={() => void loadSelectedModels()}
                  data-testid="button-g4lo-load-models"
                >
                  {busy && !workerReady ? <LoaderCircle className="animate-spin" size={16} /> : null}
                  {copy.loadBoth}
                </button>
                <button
                  type="button"
                  className="button-secondary inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border border-morgan-line px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!workerReady || !fixture || busy}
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
  );
}

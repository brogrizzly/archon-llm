import {
  calculateG4loDisplacementFixture,
  G4LO_DISPLACEMENT_FIXTURE,
} from "@workspace/anchor-core";
import type { PublicBpeBundleExpectation } from "@workspace/archon-inference/browser";
import { ArrowDown, Download, LoaderCircle, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
    !files ||
    !files.reference ||
    !files.quantized
  ) {
    throw new Error("The public model download manifest is incomplete or unsupported.");
  }
  for (const record of [files.reference, files.quantized]) {
    if (
      !Number.isSafeInteger(record.bytes) ||
      record.bytes <= 0 ||
      record.bytes > 1_048_576 ||
      !/^[a-f0-9]{64}$/.test(record.sha256) ||
      !/^[a-z0-9-]+\.safetensors$/.test(record.file)
    ) {
      throw new Error("A public model download record failed its size or digest checks.");
    }
  }
  return manifest as BundleManifest;
}

function parseCoordinate(value: string): { value?: number; error?: string } {
  if (value.trim() === "") return { error: "Enter a displacement." };
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return { error: "Enter a finite number." };
  if (Math.abs(parsed) > G4LO_DISPLACEMENT_FIXTURE.maximumAbsoluteInput) {
    return { error: "Use a value from −1,000,000 to 1,000,000." };
  }
  if (Math.abs(parsed * 1_000_000 - Math.round(parsed * 1_000_000)) > 1e-7) {
    return { error: "Use no more than six decimal places." };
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

function finishDescription(reason: string): string {
  switch (reason) {
    case "eos":
      return "EOS: generation stopped at its end marker; this does not verify an answer.";
    case "max_new_tokens":
      return "Stopped at the 16-token generation limit.";
    case "invalid_output":
      return "The model output was not valid UTF-8 text.";
    default:
      return `Finished with status: ${reason}.`;
  }
}

function OutputCard({
  title,
  subtitle,
  output,
}: {
  title: string;
  subtitle: string;
  output?: ModelOutput;
}) {
  return (
    <article className="min-w-0 rounded-sm border border-morgan-line bg-morgan-page p-4 sm:p-5">
      <h4 className="font-editorial text-2xl">{title}</h4>
      <p className="mt-1 text-sm leading-6 text-morgan-muted">{subtitle}</p>
      {output ? (
        <>
          <p className="mt-4 font-code text-[11px] uppercase tracking-[.12em] text-morgan-yellow">
            Raw model continuation
          </p>
          <p
            className="mt-2 min-h-16 overflow-wrap-anywhere whitespace-pre-wrap rounded-sm border border-morgan-line p-3 font-code text-base leading-7 text-morgan-ink"
            aria-label={`${title} raw model continuation`}
          >
            {output.text === null
              ? "[invalid UTF-8 output]"
              : output.text.length > 0
                ? output.text
                : "[empty output]"}
          </p>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">
            {finishDescription(output.finishReason)} Generated {output.tokenCount} tokens.
          </p>
        </>
      ) : (
        <p className="mt-4 text-sm text-morgan-muted">Run a comparison to see the model's actual output.</p>
      )}
    </article>
  );
}

export function G4loQuantizedExercise() {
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

  const horizontalResult = parseCoordinate(horizontal);
  const verticalResult = parseCoordinate(vertical);
  const validDisplacements =
    horizontalResult.value !== undefined && verticalResult.value !== undefined;
  const fixture = validDisplacements
    ? calculateG4loDisplacementFixture(
        horizontalResult.value,
        verticalResult.value,
      )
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

  const stopWorker = (message = "Stopped. No model continues running in the background.") => {
    workerRef.current?.terminate();
    workerRef.current = null;
    setWorkerReady(false);
    setBusy(false);
    setComparison(null);
    setStatus(message);
    setError(null);
  };

  const createWorker = () => {
    const worker = new Worker(
      new URL("../workers/public-bpe-comparison-worker.ts", import.meta.url),
      { type: "module" },
    ) as ComparisonWorker;
    workerRef.current = worker;
    worker.onmessage = (event) => {
      const message = event.data;
      if (message.type === "loaded") {
        setWorkerReady(true);
        setBusy(false);
        setStatus(
          `Both files passed digest checks. Float reference ${message.referenceDigest.slice(0, 12)}…; 8-bit file ${message.quantizedDigest.slice(0, 12)}….`,
        );
        setError(null);
      } else if (message.type === "comparison") {
        setComparison({
          reference: message.reference,
          quantized: message.quantized,
        });
        setBusy(false);
        setStatus("Both local model runs finished. No network fallback was used.");
        setError(null);
      } else {
        setBusy(false);
        setWorkerReady(false);
        setError(message.message);
        setStatus(null);
      }
    };
    worker.onerror = () => {
      worker.terminate();
      workerRef.current = null;
      setWorkerReady(false);
      setBusy(false);
      setError("The local model worker stopped unexpectedly. Select the files and load them again.");
    };
    return worker;
  };

  const loadSelectedModels = async () => {
    if (!canLoad || !manifest || !referenceFile || !quantizedFile) return;
    setBusy(true);
    setComparison(null);
    setError(null);
    setStatus("Reading and verifying the two selected files on this device…");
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
          : "The selected model files could not be read.",
      );
      setStatus(null);
    }
  };

  const compareOutputs = () => {
    if (!workerRef.current || !workerReady || !prompt || busy) return;
    if (new TextEncoder().encode(prompt).byteLength > modelPromptLimitBytes) {
      setError("The generated model prompt exceeds its 512-byte limit.");
      return;
    }
    setBusy(true);
    setError(null);
    setStatus("Running one short, local comparison…");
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
    stopWorker("Files changed. Load both verified files again before running.");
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
        <div className="grid gap-8 md:grid-cols-[.82fr_1.18fr] md:gap-12">
          <div>
            <p className="font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">
              01 / Anchor math exercise
            </p>
            <h2
              id="g4lo-math-title"
              className="mt-4 font-editorial text-4xl leading-tight tracking-[-.04em] sm:text-5xl"
            >
              Try the G4LO distance fixture.
            </h2>
            <p className="mt-5 max-w-lg text-base leading-7 text-morgan-muted">
              Change the horizontal and vertical movement. A small local calculator
              computes a six-coordinate denominator; the tiny language model gives
              a separate text continuation.
            </p>
            <p className="mt-5 border-l-2 border-morgan-yellow pl-4 text-sm leading-6 text-morgan-ink">
              This is only a geometry fixture. It does not resolve the full G4LO
              formula, Π, or the numerator, and it cannot write to a ledger.
            </p>
            <a
              href="#g4lo-displacement"
              className="mt-6 inline-flex min-h-12 items-center gap-2 font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
            >
              Jump to the displacement fields <ArrowDown size={16} />
            </a>
          </div>

          <div className="space-y-8">
            <section
              id="g4lo-displacement"
              className="rounded-sm border border-morgan-line p-4 sm:p-6"
              aria-labelledby="g4lo-input-title"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <p className="font-code text-[11px] uppercase tracking-[.16em] text-morgan-yellow">
                    Calculator · default is 3–4–5
                  </p>
                  <h3 id="g4lo-input-title" className="mt-2 font-editorial text-3xl">
                    Enter the movement
                  </h3>
                </div>
                <p className="max-w-xs text-sm leading-6 text-morgan-muted">
                  Inputs are limited to ±1,000,000 and six decimal places.
                </p>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block text-base font-semibold">
                  Horizontal displacement, x (metres)
                  <input
                    className="mt-2 min-h-14 w-full rounded-sm border border-morgan-line bg-morgan-page px-4 font-code text-lg text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    type="number"
                    inputMode="decimal"
                    step="0.000001"
                    min="-1000000"
                    max="1000000"
                    value={horizontal}
                    aria-describedby="g4lo-input-help"
                    onChange={(event) => updateHorizontal(event.target.value)}
                  />
                </label>
                <label className="block text-base font-semibold">
                  Vertical displacement, y (metres)
                  <input
                    className="mt-2 min-h-14 w-full rounded-sm border border-morgan-line bg-morgan-page px-4 font-code text-lg text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    type="number"
                    inputMode="decimal"
                    step="0.000001"
                    min="-1000000"
                    max="1000000"
                    value={vertical}
                    aria-describedby="g4lo-input-help"
                    onChange={(event) => updateVertical(event.target.value)}
                  />
                </label>
              </div>
              <p id="g4lo-input-help" className="mt-3 text-sm leading-6 text-morgan-muted">
                Base coordinates are (0, 0, 0, 0, 0, 0). Proposed coordinates are
                (x, y, 0, 0, 0, 0). The other four stay fixed at zero.
              </p>
              {coordinateError && (
                <p className="mt-3 text-sm text-morgan-yellow" role="alert">
                  {coordinateError}
                </p>
              )}

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-sm border border-morgan-line bg-morgan-page p-4">
                  <p className="font-code text-[11px] uppercase tracking-[.13em] text-morgan-yellow">
                    Independent calculation
                  </p>
                  {fixture ? (
                    <p className="mt-2 font-editorial text-3xl" aria-live="polite">
                      {fixture.isNoOp
                        ? "0 — no movement"
                        : `Denominator: ${String(fixture.denominator)}`}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-morgan-muted">Enter valid values to calculate.</p>
                  )}
                  {fixture?.isNoOp && (
                    <p className="mt-2 text-sm leading-6 text-morgan-muted">
                      This is a no-op. No division by zero or further G4LO evaluation occurs.
                    </p>
                  )}
                </div>
                <div className="rounded-sm border border-morgan-line bg-morgan-page p-4">
                  <p className="font-code text-[11px] uppercase tracking-[.13em] text-morgan-yellow">
                    Fixture units and scales
                  </p>
                  <p className="mt-2 text-sm leading-6 text-morgan-muted">
                    x and y use metres. t, d, a, and e use fixture units. Every
                    scale is 1. The denominator is the square root of the sum of
                    the six squared normalized deltas.
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-sm border border-morgan-line p-4 sm:p-6" aria-labelledby="g4lo-model-title">
              <p className="font-code text-[11px] uppercase tracking-[.16em] text-morgan-yellow">
                Manual local model comparison
              </p>
              <h3 id="g4lo-model-title" className="mt-2 font-editorial text-3xl">
                Compare the float and 8-bit pilot
              </h3>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                The F32 file is the reference. The experimental 8-bit file stores
                one byte per matrix weight plus a small scale for each row; norm
                vectors stay F32. Both are the same 94,528-parameter, 64-token
                context pilot and can still produce poor or repeated text.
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
                      Download F32 reference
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
                      Download experimental 8-bit weights
                      <span className="block font-normal text-morgan-muted">
                        {readableSize(manifest.files.quantized.bytes)} · Safetensors
                      </span>
                    </span>
                  </a>
                </div>
              ) : (
                <p className="mt-4 text-sm text-morgan-yellow" role="status">
                  {manifestError ?? "Checking the public model download details…"}
                </p>
              )}

              <p className="mt-4 text-sm leading-6 text-morgan-muted">
                Save both files in Files while online. Nothing downloads or runs
                automatically. Then select both files below and load them
                explicitly; the worker checks each size, SHA-256, dimensions,
                tokenizer, and format before inference.
              </p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold">
                  Select the F32 reference file
                  <input
                    className="mt-2 block min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page p-2 text-sm file:mr-3 file:min-h-10 file:border-0 file:bg-morgan-yellow file:px-3 file:font-semibold file:text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    type="file"
                    accept=".safetensors"
                    aria-describedby="g4lo-file-help"
                    onChange={(event) =>
                      updateFile("reference", event.target.files?.[0] ?? null)
                    }
                  />
                </label>
                <label className="block text-sm font-semibold">
                  Select the experimental 8-bit file
                  <input
                    className="mt-2 block min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page p-2 text-sm file:mr-3 file:min-h-10 file:border-0 file:bg-morgan-yellow file:px-3 file:font-semibold file:text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    type="file"
                    accept=".safetensors"
                    aria-describedby="g4lo-file-help"
                    onChange={(event) =>
                      updateFile("quantized", event.target.files?.[0] ?? null)
                    }
                  />
                </label>
              </div>
              <p id="g4lo-file-help" className="mt-3 text-sm leading-6 text-morgan-muted">
                Only the two pinned public CC0 bundles are accepted. Each is
                limited to 1 MiB. No PyTorch pickle, user prompt storage, remote
                inference, or fallback is used.
              </p>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  className="button-primary inline-flex min-h-12 items-center justify-center gap-2 rounded-sm bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-ink disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!canLoad}
                  onClick={() => void loadSelectedModels()}
                >
                  {busy && !workerReady ? <LoaderCircle className="animate-spin" size={16} /> : null}
                  Load both verified files
                </button>
                <button
                  type="button"
                  className="button-secondary inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border border-morgan-line px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!workerReady || !fixture || busy}
                  onClick={compareOutputs}
                >
                  {busy && workerReady ? <LoaderCircle className="animate-spin" size={16} /> : null}
                  Compare model outputs
                </button>
                {busy && (
                  <button
                    type="button"
                    className="inline-flex min-h-12 items-center gap-2 rounded-sm border border-morgan-line px-4 py-3 text-sm font-semibold"
                    onClick={() => stopWorker()}
                  >
                    <Square size={14} /> Stop
                  </button>
                )}
              </div>
              <p className="mt-3 text-sm leading-6 text-morgan-muted" role="status" aria-live="polite">
                {status ?? "Choose both files, load them, then run a comparison when you are ready."}
              </p>
              {error && (
                <p className="mt-3 rounded-sm border border-morgan-yellow p-3 text-sm leading-6 text-morgan-ink" role="alert">
                  The comparison could not continue: {error}
                </p>
              )}
              {prompt && (
                <details className="mt-4 border-t border-morgan-line pt-3">
                  <summary className="min-h-12 cursor-pointer py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                    Show the exact short prompt sent to both models
                  </summary>
                  <code className="mt-2 block overflow-wrap-anywhere whitespace-pre-wrap rounded-sm bg-morgan-page p-3 text-sm leading-6 text-morgan-muted">
                    {prompt}
                  </code>
                </details>
              )}

              {comparison && (
                <div className="mt-6" aria-live="polite">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <OutputCard
                      title="F32 reference"
                      subtitle="The original full-precision pilot weights."
                      output={comparison.reference}
                    />
                    <OutputCard
                      title="Experimental 8-bit"
                      subtitle="Same source weights, with row-wise INT8 matrices."
                      output={comparison.quantized}
                    />
                  </div>
                  <p className="mt-4 border-l-2 border-morgan-yellow pl-4 text-sm leading-6 text-morgan-ink">
                    {changedCompletion
                      ? "These raw completions differ. Quantization changed this output; that does not show which one is correct."
                      : "These raw completions match for this input. Matching here does not prove the models are accurate or generally equivalent."}
                    {" "}Compare both with the independent denominator above; no answer score is assigned.
                  </p>
                </div>
              )}

              <details className="mt-6 border-t border-morgan-line pt-4">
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

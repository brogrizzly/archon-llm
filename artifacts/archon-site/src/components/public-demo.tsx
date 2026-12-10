import { useEffect, useRef, useState, type FormEvent } from "react";
import { PUBLIC_BPE_BUNDLE_PINS } from "@workspace/archon-inference/browser";
import { Textarea } from "@/components/ui/textarea";
import {
  getPublicBpeStorageStatus,
  readVerifiedPublicBpeBundles,
  removeSavedPublicBpeBundles,
  requestPersistentModelStorage,
  saveVerifiedPublicBpeBundles,
  type PublicBpeStoragePin,
} from "@/lib/public-model-storage";

const EXAMPLE_PROMPT = "A small language model";
const MAX_PROMPT_BYTES = 512;
const MAX_GENERATED_TOKENS = 16;
const RUN_TIMEOUT_MS = 15_000;

type PublicModelFile = PublicBpeStoragePin & {
  readonly quantization:
    | "float32-reference"
    | "symmetric-rowwise-int8-weight-only-v1";
};

type PublicModelManifest = {
  readonly format: "archon-public-bpe-downloads-v1";
  readonly license: "CC0-1.0";
  readonly parameter_count: number;
  readonly seed: number;
  readonly source_checkpoint_sha256: string;
  readonly tokenizer_sha256: string;
  readonly architecture: { readonly context_length: number };
  readonly files: { readonly reference: PublicModelFile; readonly quantized: PublicModelFile };
};

type WorkerMessage =
  | { type: "ready" }
  | { type: "loaded"; referenceDigest: string; quantizedDigest: string }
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
  | { type: "error"; phase: "load" | "run"; message: string };

type PublicDemoResult = {
  text: string | null;
  finishReason: string;
  tokenCount: number;
  durationMs: number;
  modelDigest: string;
};

type WorkerWaiter<T> = {
  resolve: (value: T) => void;
  reject: (error: Error) => void;
  timeout: number;
  requestId?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseManifest(value: unknown): PublicModelManifest {
  if (!isRecord(value) || !isRecord(value.files) || !isRecord(value.architecture)) {
    throw new Error("The public model manifest is not a valid object.");
  }
  const manifest = value as unknown as PublicModelManifest;
  const expectedFiles = {
    reference: PUBLIC_BPE_BUNDLE_PINS.reference,
    quantized: PUBLIC_BPE_BUNDLE_PINS.quantized,
  };
  if (
    manifest.format !== "archon-public-bpe-downloads-v1" ||
    manifest.license !== "CC0-1.0" ||
    manifest.parameter_count !== 94_528 ||
    manifest.seed !== 7331 ||
    manifest.source_checkpoint_sha256 !== PUBLIC_BPE_BUNDLE_PINS.sourceCheckpointSha256 ||
    manifest.tokenizer_sha256 !== PUBLIC_BPE_BUNDLE_PINS.tokenizerSha256 ||
    manifest.architecture.context_length !== 64
  ) {
    throw new Error("The public model manifest does not match the reviewed BPE pilot.");
  }
  for (const kind of ["reference", "quantized"] as const) {
    const file = manifest.files[kind];
    const pin = expectedFiles[kind];
    if (
      !isRecord(file) ||
      file.file !== pin.file ||
      file.bytes !== pin.bytes ||
      file.sha256 !== pin.sha256 ||
      file.quantization !== pin.quantization
    ) {
      throw new Error(`The public ${kind} model entry does not match its pinned identity.`);
    }
  }
  return manifest;
}

async function sha256Hex(data: ArrayBuffer): Promise<string> {
  if (!crypto.subtle) throw new Error("This browser cannot verify SHA-256 model hashes.");
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function fetchPinnedFile(file: PublicModelFile): Promise<ArrayBuffer> {
  const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin);
  const url = new URL(`models/${file.file}`, baseUrl);
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`The public ${file.quantization} weight download failed (HTTP ${response.status}).`);
  }
  const contentType = response.headers.get("content-type")?.split(";", 1)[0].toLowerCase();
  if (contentType !== "application/octet-stream") {
    throw new Error(`The ${file.file} response was not a binary weight file.`);
  }
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== file.bytes) {
    throw new Error(`${file.file} has ${bytes.byteLength} bytes; expected ${file.bytes}.`);
  }
  if (await sha256Hex(bytes) !== file.sha256) {
    throw new Error(`${file.file} failed its pinned SHA-256 integrity check.`);
  }
  return bytes;
}

function finishReasonLabel(reason: string): string {
  if (reason === "eos") return "The model chose to stop.";
  if (reason === "context_limit") return "The model reached its reading limit.";
  if (reason === "cap") return "The model reached its 16-token reply cap.";
  if (reason === "max_new_tokens") return "The model used its 16-token reply limit.";
  return `Generation ended: ${reason}.`;
}

export function PublicDemo() {
  const workerRef = useRef<Worker | null>(null);
  const workerReadyRef = useRef(false);
  const workerStartedRef = useRef(false);
  const workerReadyPromiseRef = useRef<Promise<void> | null>(null);
  const workerReadyWaiterRef = useRef<WorkerWaiter<void> | null>(null);
  const loadWaiterRef = useRef<WorkerWaiter<void> | null>(null);
  const runWaiterRef = useRef<WorkerWaiter<PublicDemoResult> | null>(null);
  const keepWeightsRef = useRef(true);
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPT);
  const [result, setResult] = useState<PublicDemoResult | null>(null);
  const [requestError, setRequestError] = useState("");
  const [busy, setBusy] = useState(false);
  const [workerReady, setWorkerReady] = useState(false);
  const [keepWeights, setKeepWeights] = useState(true);
  const [manifest, setManifest] = useState<PublicModelManifest | null>(null);
  const [status, setStatus] = useState("Public weights are not loaded. The first run retrieves and verifies them after you press Generate.");
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [quantizedFile, setQuantizedFile] = useState<File | null>(null);
  const [savedWeights, setSavedWeights] = useState(false);
  const referencePickerRef = useRef<HTMLInputElement>(null);
  const quantizedPickerRef = useRef<HTMLInputElement>(null);

  keepWeightsRef.current = keepWeights;

  useEffect(() => {
    let active = true;
    const stopOnBackground = () => {
      if (document.visibilityState !== "hidden") return;
      if (!runWaiterRef.current && !loadWaiterRef.current) return;
      discardWorker("The browser page was backgrounded, so the local job was stopped. It will not resume automatically.");
      setBusy(false);
      setStatus("The browser stopped the local job when the page was backgrounded. Start a new run when you return.");
    };
    const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin);
    fetch(new URL("models/archon-bpe-manifest.json", baseUrl), { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Public model manifest unavailable (HTTP ${response.status}).`);
        return parseManifest(await response.json());
      })
      .then((value) => {
        if (active) setManifest(value);
      })
      .catch((error: unknown) => {
        if (active) setRequestError(error instanceof Error ? error.message : "The public model manifest could not be read.");
      });
    void getPublicBpeStorageStatus()
      .then((records) => {
        if (active) setSavedWeights(records.length === 2);
      })
      .catch(() => {
        if (active) setStatus("Local weight storage is unavailable. Model files can still be selected manually.");
      });
    document.addEventListener("visibilitychange", stopOnBackground);
    window.addEventListener("pagehide", stopOnBackground);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", stopOnBackground);
      window.removeEventListener("pagehide", stopOnBackground);
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  function settleWaiter<T>(waiter: WorkerWaiter<T> | null, error?: Error, value?: T) {
    if (!waiter) return;
    window.clearTimeout(waiter.timeout);
    if (error) waiter.reject(error);
    else waiter.resolve(value as T);
  }

  function discardWorker(message?: string) {
    workerRef.current?.terminate();
    workerRef.current = null;
    workerReadyRef.current = false;
    workerStartedRef.current = false;
    setWorkerReady(false);
    workerReadyPromiseRef.current = null;
    settleWaiter(workerReadyWaiterRef.current, new Error(message ?? "Local worker stopped."));
    settleWaiter(loadWaiterRef.current, new Error(message ?? "Local worker stopped."));
    settleWaiter(runWaiterRef.current, new Error(message ?? "Local worker stopped."));
    workerReadyWaiterRef.current = null;
    loadWaiterRef.current = null;
    runWaiterRef.current = null;
  }

  function createWorker(): Worker {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker(
      new URL("../workers/public-bpe-comparison-worker.ts", import.meta.url),
      { type: "module" },
    );
    workerRef.current = worker;
    workerReadyRef.current = false;
    workerStartedRef.current = false;
    const ready = new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("The local model worker did not start.")), 5_000);
      workerReadyWaiterRef.current = { resolve, reject, timeout };
    });
    workerReadyPromiseRef.current = ready;
    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type === "ready") {
        workerStartedRef.current = true;
        settleWaiter(workerReadyWaiterRef.current);
        workerReadyWaiterRef.current = null;
        return;
      }
      if (message.type === "loaded") {
        workerReadyRef.current = true;
        setWorkerReady(true);
        settleWaiter(loadWaiterRef.current);
        loadWaiterRef.current = null;
        return;
      }
      if (message.type === "chat-result") {
        const pending = runWaiterRef.current;
        if (!pending || pending.requestId !== message.requestId) return;
        const value = {
          text: message.text,
          finishReason: message.finishReason,
          tokenCount: message.tokenCount,
          durationMs: message.durationMs,
          modelDigest: message.modelDigest,
        };
        runWaiterRef.current = null;
        settleWaiter(pending, undefined, value);
        return;
      }
      const error = new Error(message.message);
      if (message.phase === "load") {
        setWorkerReady(false);
        workerReadyRef.current = false;
        settleWaiter(loadWaiterRef.current, error);
        loadWaiterRef.current = null;
      } else {
        settleWaiter(runWaiterRef.current, error);
        runWaiterRef.current = null;
      }
    };
    worker.onerror = () => {
      discardWorker("The local inference worker stopped unexpectedly. No remote fallback was used.");
    };
    void ready.catch((error) => {
      if (workerRef.current === worker) discardWorker(error instanceof Error ? error.message : "The local worker did not start.");
    });
    return worker;
  }

  async function loadWorkerPair(bytes: { reference: ArrayBuffer; quantized: ArrayBuffer }) {
    const worker = createWorker();
    if (!workerStartedRef.current) {
      const ready = workerReadyPromiseRef.current;
      if (!ready) throw new Error("The local model worker did not start.");
      await ready;
    }
    if (workerReadyRef.current) return;
    if (!manifest) throw new Error("The pinned public model manifest is not ready.");
    const referenceExpectation = {
      bytes: manifest.files.reference.bytes,
      sha256: manifest.files.reference.sha256,
      quantization: manifest.files.reference.quantization,
    };
    const quantizedExpectation = {
      bytes: manifest.files.quantized.bytes,
      sha256: manifest.files.quantized.sha256,
      quantization: manifest.files.quantized.quantization,
    };
    const saveCopies = keepWeightsRef.current
      ? { reference: bytes.reference.slice(0), quantized: bytes.quantized.slice(0) }
      : null;
    const loadPromise = new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("Model verification exceeded its time limit.")), 20_000);
      loadWaiterRef.current = { resolve, reject, timeout };
    });
    worker.postMessage(
      {
        type: "load",
        referenceBytes: bytes.reference,
        quantizedBytes: bytes.quantized,
        referenceExpectation,
        quantizedExpectation,
      },
      [bytes.reference, bytes.quantized],
    );
    await loadPromise;
    if (saveCopies) {
      try {
        const persistence = await requestPersistentModelStorage();
        await saveVerifiedPublicBpeBundles(saveCopies, {
          reference: manifest.files.reference,
          quantized: manifest.files.quantized,
        });
        setSavedWeights(true);
        setStatus(`Both model files passed verification and were saved on this device. Persistent-storage request: ${persistence}. The browser may still evict site data; keep a Files backup.`);
      } catch (error) {
        setStatus(`The model is loaded for this session, but saving it failed: ${error instanceof Error ? error.message : "local storage unavailable"}.`);
      }
    } else {
      setStatus("Both public model files passed verification and are loaded in this browser session.");
    }
  }

  async function getModelPair() {
    if (!manifest) throw new Error("The pinned public model manifest is not ready.");
    if (referenceFile || quantizedFile) {
      if (!referenceFile || !quantizedFile) {
        throw new Error("Select both F32 and experimental INT8 files, or clear the manual selection to use public retrieval.");
      }
      return {
        reference: await referenceFile.arrayBuffer(),
        quantized: await quantizedFile.arrayBuffer(),
        source: "manually selected files",
      };
    }

    if (savedWeights) {
      try {
        const saved = await readVerifiedPublicBpeBundles({
          reference: manifest.files.reference,
          quantized: manifest.files.quantized,
        });
        return {
          reference: saved.reference.data.slice(0),
          quantized: saved.quantized.data.slice(0),
          source: "saved on this device",
        };
      } catch (error) {
        setStatus(`Saved model files failed verification: ${error instanceof Error ? error.message : "unknown integrity error"}. Removing the damaged cache before recovery.`);
        await removeSavedPublicBpeBundles();
        setSavedWeights(false);
      }
    }

    if (!navigator.onLine) {
      throw new Error("No verified model is saved and this device appears offline. Connect once to retrieve weights, or select both files manually.");
    }
    setStatus("Downloading the pinned public model files. This happens only after you press Generate.");
    const [reference, quantized] = await Promise.all([
      fetchPinnedFile(manifest.files.reference),
      fetchPinnedFile(manifest.files.quantized),
    ]);
    return { reference, quantized, source: "public pinned downloads" };
  }

  async function ensureModelReady() {
    if (workerReadyRef.current && workerRef.current) return;
    const pair = await getModelPair();
    setStatus(`Checking ${pair.source} with SHA-256 and the model tensor validator…`);
    await loadWorkerPair({ reference: pair.reference, quantized: pair.quantized });
  }

  async function submitPrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    setRequestError("");
    const trimmed = prompt.trim();
    if (!trimmed) {
      setRequestError("Enter a short prompt.");
      return;
    }
    const promptBytes = new TextEncoder().encode(trimmed).byteLength;
    if (promptBytes > MAX_PROMPT_BYTES) {
      setRequestError(`Keep the prompt at or below ${MAX_PROMPT_BYTES} UTF-8 bytes.`);
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      await ensureModelReady();
      const worker = workerRef.current;
      if (!worker) throw new Error("The local model worker is not available.");
      const requestId = crypto.randomUUID();
      const runPromise = new Promise<PublicDemoResult>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          discardWorker("Local generation exceeded the 15-second limit and was stopped. Load the verified weights again before retrying.");
        }, RUN_TIMEOUT_MS);
        const waiter: WorkerWaiter<PublicDemoResult> = { resolve, reject, timeout, requestId };
        runWaiterRef.current = waiter;
      });
      worker.postMessage({
        type: "chat",
        requestId,
        prompt: trimmed,
        maxGeneratedTokens: MAX_GENERATED_TOKENS,
      });
      setStatus("Running actual 94,528-parameter BPE inference in a local browser worker. No server inference or remote fallback is used.");
      const output = await runPromise;
      setResult(output);
      setStatus("Local inference finished. The prompt and output remain in this page only.");
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Local inference could not finish.");
    } finally {
      setBusy(false);
    }
  }

  async function removeCachedWeights() {
    try {
      await removeSavedPublicBpeBundles();
      setSavedWeights(false);
      setStatus("Saved model files were removed from this browser. The currently loaded worker stays in memory until the page closes.");
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Saved model files could not be removed.");
    }
  }

  function cancelRun() {
    discardWorker("Generation was cancelled. The worker stopped; no remote fallback was used.");
    setBusy(false);
    setStatus("Generation was cancelled. Load or retrieve the weights again before continuing.");
  }

  return (
    <div className="grid min-w-0 md:grid-cols-[minmax(0,1fr)_320px]">
      <section
        id="public-demo"
        tabIndex={-1}
        className="scroll-mt-8 min-w-0 px-5 py-7 sm:px-8 sm:py-9 md:px-10 md:py-11"
        aria-labelledby="public-demo-prompt-title"
      >
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="mb-2 font-code text-[12px] uppercase tracking-[.16em] text-morgan-yellow">
              Public model · browser-local inference
            </p>
            <h3 id="public-demo-prompt-title" className="font-editorial text-3xl tracking-[-.035em] sm:text-4xl">
              Generate text with Archon
            </h3>
          </div>
          <span className="rounded-sm border border-morgan-line px-3 py-2 font-code text-xs text-morgan-muted">
            94,528 parameters · up to 16 tokens
          </span>
        </div>

        <p className="mb-6 max-w-2xl text-sm leading-6 text-morgan-muted">
          This is actual generation from the public BPE pilot in your browser, not a canned response or hosted inference. The first run retrieves two small public weight files only after you press Generate, verifies their pinned hashes, and can keep them for offline relaunch. INT8 weights are dequantized for floating-point compute; this is not native INT8 arithmetic.
        </p>

        <form className="space-y-5" onSubmit={(event) => void submitPrompt(event)} aria-busy={busy}>
          <label className="grid gap-2 text-sm font-semibold" htmlFor="input-public-demo-prompt">
            Your prompt
            <Textarea
              id="input-public-demo-prompt"
              rows={3}
              maxLength={MAX_PROMPT_BYTES}
              value={prompt}
              onChange={(event) => setPrompt(event.currentTarget.value)}
              placeholder="Example: A small language model"
              data-testid="input-public-demo-prompt"
              aria-describedby="public-demo-prompt-help public-demo-byte-count"
              className="min-h-28 resize-y rounded-sm border-morgan-line bg-morgan-page px-4 py-3 text-base leading-6 text-morgan-ink placeholder:text-morgan-muted focus-visible:ring-morgan-cyan"
            />
          </label>
          <p id="public-demo-prompt-help" className="text-sm leading-6 text-morgan-muted">
            Prompts are limited to 512 UTF-8 bytes and the pilot’s 64-token context. Replies stop at 16 tokens. Nothing is sent to the inference API or saved in the chat history.
          </p>
          <p id="public-demo-byte-count" className="font-code text-xs text-morgan-muted" aria-live="polite">
            {new TextEncoder().encode(prompt).byteLength}/{MAX_PROMPT_BYTES} UTF-8 bytes
          </p>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="h-5 w-5 accent-morgan-yellow"
              checked={keepWeights}
              onChange={(event) => setKeepWeights(event.currentTarget.checked)}
              disabled={busy}
            />
            Keep the verified public weights on this device for offline relaunch
          </label>
          <p className="text-xs leading-5 text-morgan-muted">
            Browser storage can be evicted by the operating system. This is a convenience cache, not permanent storage; keep a Files backup.
          </p>
          <details className="border-y border-morgan-line py-2">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
              Optional: choose model files from this device
            </summary>
            <div className="grid gap-3 py-3 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold">
                F32 reference file
                <input
                  ref={referencePickerRef}
                  type="file"
                  accept=".safetensors,application/octet-stream"
                  className="min-h-12 rounded-sm border border-morgan-line bg-morgan-page p-2 text-sm"
                  disabled={busy}
                  onChange={(event) => setReferenceFile(event.currentTarget.files?.[0] ?? null)}
                />
              </label>
              <label className="grid gap-2 text-sm font-semibold">
                Experimental INT8 weight file
                <input
                  ref={quantizedPickerRef}
                  type="file"
                  accept=".safetensors,application/octet-stream"
                  className="min-h-12 rounded-sm border border-morgan-line bg-morgan-page p-2 text-sm"
                  disabled={busy}
                  onChange={(event) => setQuantizedFile(event.currentTarget.files?.[0] ?? null)}
                />
              </label>
              <p className="text-xs leading-5 text-morgan-muted sm:col-span-2">
                Select both files to use them instead of public retrieval. The same pinned size, hash, tensor, tokenizer, and architecture checks still apply.
              </p>
              {(referenceFile || quantizedFile) && (
                <button
                  type="button"
                  className="min-h-11 justify-self-start border border-morgan-line px-3 py-2 text-sm underline underline-offset-4"
                  onClick={() => {
                    setReferenceFile(null);
                    setQuantizedFile(null);
                    if (referencePickerRef.current) referencePickerRef.current.value = "";
                    if (quantizedPickerRef.current) quantizedPickerRef.current.value = "";
                  }}
                  disabled={busy}
                >
                  Clear manual files
                </button>
              )}
            </div>
          </details>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="submit"
              disabled={busy || !manifest}
              data-testid="button-run-public-demo"
              className="inline-flex min-h-12 w-full items-center justify-center rounded-sm border border-morgan-yellow bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-blue transition-colors hover:bg-morgan-cyan disabled:cursor-wait disabled:opacity-60 sm:w-auto"
            >
              {busy ? "Preparing or generating…" : workerReady ? "Generate text locally" : "Retrieve, verify & generate"}
            </button>
            <button
              type="button"
              onClick={() => setPrompt(EXAMPLE_PROMPT)}
              disabled={busy}
              data-testid="button-load-demo-example"
              className="inline-flex min-h-12 w-full items-center justify-center rounded-sm border border-morgan-line px-5 py-3 text-sm font-semibold text-morgan-ink transition-colors hover:border-morgan-cyan disabled:opacity-60 sm:w-auto"
            >
              Load a sample prompt
            </button>
            {busy && (
              <button
                type="button"
                onClick={cancelRun}
                className="inline-flex min-h-12 w-full items-center justify-center border border-morgan-coral px-5 py-3 text-sm font-semibold text-morgan-ink sm:w-auto"
              >
                Stop
              </button>
            )}
            {savedWeights && !busy && (
              <button
                type="button"
                onClick={() => void removeCachedWeights()}
                className="inline-flex min-h-12 w-full items-center justify-center border border-morgan-line px-4 py-3 text-sm sm:w-auto"
              >
                Remove saved weights
              </button>
            )}
          </div>
        </form>

        <p className="mt-6 border-l-2 border-morgan-cyan pl-4 text-sm leading-6 text-morgan-muted" role="status" aria-live="polite" data-testid="status-public-demo-loading">
          {status}
        </p>
        {requestError && (
          <div role="alert" data-testid="status-public-demo-error" className="mt-4 border-l-4 border-morgan-yellow bg-morgan-page p-4 text-sm leading-6 text-morgan-ink">
            {requestError}
          </div>
        )}

        {result && (
          <section aria-labelledby="public-demo-result-title" aria-live="polite" data-testid="result-public-demo" className="mt-7 min-w-0 border-t border-morgan-line pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 id="public-demo-result-title" className="text-sm font-semibold text-morgan-ink">Generated text</h4>
              <span className="font-code text-xs text-morgan-muted">model SHA-256 {result.modelDigest.slice(0, 12)}…</span>
            </div>
            {result.text?.trim() ? (
              <pre data-testid="text-public-demo-response" className="mt-3 max-w-full whitespace-pre-wrap break-words rounded-sm border border-morgan-line bg-morgan-page p-4 font-sans text-base leading-7 text-morgan-ink">{result.text}</pre>
            ) : (
              <p data-testid="text-public-demo-empty-response" className="mt-3 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">The model stopped before writing a reply. Try another short prompt.</p>
            )}
            <p className="mt-3 text-xs leading-5 text-morgan-muted">
              {finishReasonLabel(result.finishReason)} {result.tokenCount} tokens · {result.durationMs.toFixed(1)} ms observed in this browser. Timing varies by device.
            </p>
          </section>
        )}
      </section>

      <aside className="border-t border-morgan-line bg-morgan-blue px-5 py-7 text-morgan-ink sm:px-8 sm:py-9 md:border-l md:border-t-0 md:px-7 md:py-9">
        <p className="font-code text-[12px] uppercase tracking-[.16em] text-morgan-yellow">About this model</p>
        <h3 className="mt-4 font-editorial text-3xl">A small text predictor</h3>
        <dl className="mt-6 divide-y divide-morgan-line border-y border-morgan-line">
          <div className="py-4"><dt className="text-xs text-morgan-muted">Training run</dt><dd className="mt-1 text-sm font-semibold">80 steps on a CPU</dd></div>
          <div className="py-4"><dt className="text-xs text-morgan-muted">Learned values</dt><dd className="mt-1 text-sm font-semibold">94,528 adjustable values</dd></div>
          <div className="py-4"><dt className="text-xs text-morgan-muted">Input limit</dt><dd className="mt-1 text-sm font-semibold">64 tokens maximum</dd></div>
          <div className="py-4"><dt className="text-xs text-morgan-muted">Reply limit</dt><dd className="mt-1 text-sm font-semibold">Up to 16 tokens</dd></div>
          <div className="py-4"><dt className="text-xs text-morgan-muted">Model files</dt><dd className="mt-1 text-sm font-semibold">384,120 B F32 + 108,472 B INT8-stored</dd></div>
        </dl>
        <p className="mt-5 text-sm leading-6 text-morgan-muted">
          The files are CC0 and pinned by SHA-256 so people can repeat the experiment. The INT8-stored file is dequantized for floating-point compute. The small synthetic training set does not show that this model can answer questions reliably.
        </p>
        <p className="mt-5 border-l-2 border-morgan-cyan pl-3 text-sm leading-6" data-testid="status-public-demo-scope">
          This is genuine local model execution in your browser. It does not call the Python inference endpoint, use private training runs, or fall back to a canned response.
        </p>
      </aside>
    </div>
  );
}

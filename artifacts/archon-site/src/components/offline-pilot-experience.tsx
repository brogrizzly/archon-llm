import { useEffect, useRef, useState } from "react";
import {
  generateG4loGeometryFixture,
} from "@workspace/archon-inference/browser";
import {
  OfflinePilotPanel,
  type OfflinePilotBundleState,
  type OfflinePilotGate,
  type OfflinePilotResult,
} from "@/components/offline-pilot-panel";

type WorkerResponse =
  | { type: "loaded"; digest: string; seed: number }
  | {
      type: "result";
      text: string | null;
      finishReason: "eos" | "cap" | "max_new_tokens" | "invalid_output";
      tokenCount: number;
    }
  | { type: "error"; phase: "load" | "run"; message: string };

const MAX_BUNDLE_BYTES = 1_048_576;
const gate: OfflinePilotGate = {
  status: "MANUAL_ONLY",
  reasons: [
    "Manual bounded inference is available only after a local bundle passes verification.",
    "No phone energy, battery, thermal, or memory readings are connected to this preview.",
  ],
};

function createOfflineWorker(): Worker {
  return new Worker(new URL("../workers/offline-inference-worker.ts", import.meta.url), {
    type: "module",
  });
}

export function OfflinePilotExperience({
  offlineShellStatus,
  onModelStatusChange,
  onLocalJobBusyChange,
  runtimeTransitionBusy,
  isRuntimeTransitionBusy,
  selectedFile,
}: {
  offlineShellStatus: string;
  onModelStatusChange?: (status: string | null) => void;
  onLocalJobBusyChange?: (busy: boolean) => void;
  runtimeTransitionBusy?: boolean;
  isRuntimeTransitionBusy?: () => boolean;
  selectedFile: File | null;
}) {
  const workerRef = useRef<Worker | null>(null);
  const busyRef = useRef(false);
  const [bundleState, setBundleState] = useState<OfflinePilotBundleState>({
    status: "empty",
    message:
      "No model is bundled with this page. Choose the approved file from this device.",
  });
  const [prompt, setPrompt] = useState("record sample | tiles 12 | bin 7. tile count?");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<OfflinePilotResult | null>(null);
  const [error, setError] = useState("");
  const [mathCheckResult, setMathCheckResult] = useState("");

  useEffect(() => {
    const sharedStatus =
      bundleState.status === "ready"
        ? `${bundleState.modelLabel ?? "Local model"} verified and loaded${bundleState.digest ? ` · SHA-256 ${bundleState.digest}` : ""}`
        : bundleState.message;
    onModelStatusChange?.(sharedStatus);
    return () => onModelStatusChange?.(null);
  }, [bundleState, onModelStatusChange]);

  function stopWorker(message: string) {
    workerRef.current?.terminate();
    workerRef.current = null;
    busyRef.current = false;
    onLocalJobBusyChange?.(false);
    setRunning(false);
    setResult(null);
    setError(message);
    setBundleState({
      status: "empty",
      message: "The local model was unloaded. Choose the bundle to load it again.",
    });
  }

  function attachWorker(worker: Worker) {
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (workerRef.current !== worker) return;
      const response = event.data;
      if (response.type === "loaded") {
        busyRef.current = false;
        onLocalJobBusyChange?.(false);
        setBundleState({
          status: "ready",
          message:
            "Verified and loaded in this browser's memory only. The bundle was not uploaded or saved.",
          modelLabel: `UTF-8 evidence model · seed ${response.seed}`,
          digest: response.digest,
        });
        return;
      }
      if (response.type === "result") {
        busyRef.current = false;
        onLocalJobBusyChange?.(false);
        setRunning(false);
        setError("");
        setResult({
          text: response.text,
          finishReason: response.finishReason,
          tokenCount: response.tokenCount,
        });
        return;
      }
      busyRef.current = false;
      onLocalJobBusyChange?.(false);
      setRunning(false);
      setResult(null);
      setError(response.message);
      if (response.phase === "load") {
        setBundleState({
          status: "error",
          message: "The selected file was rejected. No model was loaded.",
        });
      }
    };
    worker.onerror = () => {
      if (workerRef.current !== worker) return;
      busyRef.current = false;
      onLocalJobBusyChange?.(false);
      setRunning(false);
      setResult(null);
      setError("The local inference worker failed. No remote fallback was used.");
      setBundleState({
        status: "error",
        message: "The local model worker stopped unexpectedly.",
      });
      worker.terminate();
      workerRef.current = null;
    };
  }

  async function selectBundle(file: File) {
    workerRef.current?.terminate();
    workerRef.current = null;
    setResult(null);
    setError("");
    setMathCheckResult("");

    if (file.size > MAX_BUNDLE_BYTES) {
      setBundleState({
        status: "error",
        message: "The selected file exceeds the one-MiB hard limit.",
      });
      return;
    }
    setBundleState({
      status: "verifying",
      message: "Checking the local file before activating the model.",
      modelLabel: file.name,
    });
    busyRef.current = true;
    onLocalJobBusyChange?.(true);
    const worker = createOfflineWorker();
    workerRef.current = worker;
    attachWorker(worker);

    try {
      const bytes = await file.arrayBuffer();
      if (workerRef.current !== worker) return;
      worker.postMessage({ type: "load", bytes }, [bytes]);
    } catch {
      if (workerRef.current !== worker) return;
      busyRef.current = false;
      onLocalJobBusyChange?.(false);
      worker.terminate();
      workerRef.current = null;
      setBundleState({
        status: "error",
        message: "The selected local file could not be read.",
        modelLabel: file.name,
      });
      setError("No model was loaded. Choose the local bundle again.");
    }
  }

  useEffect(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    busyRef.current = false;
    onLocalJobBusyChange?.(false);
    setRunning(false);
    setResult(null);
    setError("");
    if (!selectedFile) {
      setBundleState({
        status: "empty",
        message: "No model is bundled with this page. Choose the approved file from this device.",
      });
      return;
    }
    void selectBundle(selectedFile);
  }, [selectedFile]);

  function runLocalModel() {
    if (isRuntimeTransitionBusy?.()) {
      setError("Wait until the approved local patch transition has finished.");
      return;
    }
    if (!workerRef.current || bundleState.status !== "ready") {
      setError("Choose and verify the local model bundle before running it.");
      return;
    }
    if (busyRef.current) {
      setError("A local job is already active.");
      return;
    }
    setError("");
    setResult(null);
    setRunning(true);
    busyRef.current = true;
    onLocalJobBusyChange?.(true);
    workerRef.current.postMessage({ type: "run", prompt });
  }

  function cancelLocalModel() {
    stopWorker("Run cancelled. The worker stopped and did not use a remote model.");
  }

  async function runMathCheck() {
    try {
      const fixture = await generateG4loGeometryFixture();
      setMathCheckResult(
        `Separate geometry-only fixture: 3-4-5 displacement = ${fixture.denominator}; replay digest ${fixture.replayDigest}. This does not resolve Pi or the numerator, and it makes no ledger change.`,
      );
    } catch {
      setMathCheckResult("The geometry fixture could not be verified in this browser.");
    }
  }

  useEffect(() => {
    const stopOnBackground = () => {
      if (document.visibilityState === "hidden" && busyRef.current) {
        stopWorker(
          "The local job stopped because the page went into the background. Choose the bundle again before another run.",
        );
      }
    };
    document.addEventListener("visibilitychange", stopOnBackground);
    return () => {
      document.removeEventListener("visibilitychange", stopOnBackground);
      workerRef.current?.terminate();
      workerRef.current = null;
      busyRef.current = false;
      onLocalJobBusyChange?.(false);
    };
  }, [onLocalJobBusyChange]);

  return (
    <OfflinePilotPanel
      bundleState={bundleState}
      onBundleSelected={(file) => void selectBundle(file)}
      showBundlePicker={false}
      prompt={prompt}
      onPromptChange={setPrompt}
      running={running}
      result={result}
      error={error}
      mathCheckResult={mathCheckResult}
      offlineShellStatus={offlineShellStatus}
      gate={gate}
      runDisabled={runtimeTransitionBusy}
      onRun={runLocalModel}
      onCancel={cancelLocalModel}
      onMathCheck={() => void runMathCheck()}
    />
  );
}

import {
  generateLocalOutput,
  verifyAndLoadPublicBpeBundle,
  type ArchonBrowserModel,
  type PublicBpeBundleExpectation,
} from "@workspace/archon-inference/browser";

type WorkerRequest =
  | {
      type: "load";
      referenceBytes: ArrayBuffer;
      quantizedBytes: ArrayBuffer;
      referenceExpectation: PublicBpeBundleExpectation;
      quantizedExpectation: PublicBpeBundleExpectation;
    }
  | { type: "compare"; prompt: string };

type WorkerResponse =
  | {
      type: "loaded";
      referenceDigest: string;
      quantizedDigest: string;
    }
  | {
      type: "comparison";
      reference: {
        text: string | null;
        finishReason: string;
        tokenCount: number;
      };
      quantized: {
        text: string | null;
        finishReason: string;
        tokenCount: number;
      };
    }
  | { type: "error"; phase: "load" | "run"; message: string };

type WorkerScope = {
  onmessage:
    | ((event: MessageEvent<WorkerRequest>) => void | Promise<void>)
    | null;
  postMessage(message: WorkerResponse): void;
};

const workerScope = globalThis as unknown as WorkerScope;
let models: { reference: ArchonBrowserModel; quantized: ArchonBrowserModel } | null =
  null;
let busy = false;

workerScope.onmessage = async (event) => {
  if (busy) {
    workerScope.postMessage({
      type: "error",
      phase: event.data.type === "load" ? "load" : "run",
      message: "One local model job is already running.",
    });
    return;
  }

  busy = true;
  try {
    if (event.data.type === "load") {
      models = null;
      const reference = await verifyAndLoadPublicBpeBundle(
        event.data.referenceBytes,
        event.data.referenceExpectation,
      );
      const quantized = await verifyAndLoadPublicBpeBundle(
        event.data.quantizedBytes,
        event.data.quantizedExpectation,
      );
      models = { reference, quantized };
      workerScope.postMessage({
        type: "loaded",
        referenceDigest: reference.bundleSha256,
        quantizedDigest: quantized.bundleSha256,
      });
      return;
    }

    if (!models) {
      workerScope.postMessage({
        type: "error",
        phase: "run",
        message: "Load both verified model files before comparing outputs.",
      });
      return;
    }
    if (
      typeof event.data.prompt !== "string" ||
      new TextEncoder().encode(event.data.prompt).byteLength > 512
    ) {
      workerScope.postMessage({
        type: "error",
        phase: "run",
        message: "The model prompt must be text no longer than 512 UTF-8 bytes.",
      });
      return;
    }
    const reference = generateLocalOutput(models.reference, event.data.prompt);
    const quantized = generateLocalOutput(models.quantized, event.data.prompt);
    workerScope.postMessage({
      type: "comparison",
      reference: {
        text: reference.text,
        finishReason: reference.finishReason,
        tokenCount: reference.tokenCount,
      },
      quantized: {
        text: quantized.text,
        finishReason: quantized.finishReason,
        tokenCount: quantized.tokenCount,
      },
    });
  } catch (error) {
    models = null;
    workerScope.postMessage({
      type: "error",
      phase: event.data.type === "load" ? "load" : "run",
      message:
        error instanceof Error
          ? error.message
          : "The local model comparison could not finish.",
    });
  } finally {
    busy = false;
  }
};

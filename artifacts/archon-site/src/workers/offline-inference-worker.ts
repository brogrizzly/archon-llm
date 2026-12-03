import {
  generateLocalOutput,
  verifyAndLoadArchonBundle,
  type ArchonBrowserModel,
} from "@workspace/archon-inference/browser";

type WorkerRequest =
  | { type: "load"; bytes: ArrayBuffer }
  | { type: "run"; prompt: string };

type WorkerResponse =
  | { type: "loaded"; digest: string; seed: number }
  | {
      type: "result";
      text: string | null;
      finishReason: "eos" | "cap" | "max_new_tokens" | "invalid_output";
      tokenCount: number;
    }
  | { type: "error"; phase: "load" | "run"; message: string };

type WorkerScope = {
  onmessage:
    | ((event: MessageEvent<WorkerRequest>) => void | Promise<void>)
    | null;
  postMessage(message: WorkerResponse): void;
};

const workerScope = globalThis as unknown as WorkerScope;
let model: ArchonBrowserModel | null = null;

workerScope.onmessage = async (event) => {
  if (event.data.type === "load") {
    model = null;
    try {
      model = await verifyAndLoadArchonBundle(event.data.bytes);
      workerScope.postMessage({
        type: "loaded",
        digest: model.bundleSha256,
        seed: model.seed,
      });
    } catch (error) {
      model = null;
      workerScope.postMessage({
        type: "error",
        phase: "load",
        message:
          error instanceof Error
            ? error.message
            : "The local model bundle could not be verified.",
      });
    }
    return;
  }

  if (!model) {
    workerScope.postMessage({
      type: "error",
      phase: "run",
      message: "Choose and verify the local model bundle before running it.",
    });
    return;
  }

  try {
    const result = generateLocalOutput(model, event.data.prompt);
    workerScope.postMessage({
      type: "result",
      text: result.text,
      finishReason: result.finishReason,
      tokenCount: result.tokenCount,
    });
  } catch (error) {
    workerScope.postMessage({
      type: "error",
      phase: "run",
      message:
        error instanceof Error
          ? error.message
          : "The local inference request could not be completed.",
    });
  }
};

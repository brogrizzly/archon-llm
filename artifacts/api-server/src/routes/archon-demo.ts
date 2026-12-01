import { LocalInferenceError, PythonArchonBackend } from "@workspace/archon-inference";
import { GenerateArchonDemoBody, GenerateArchonDemoResponse } from "@workspace/api-zod";
import { Router, type IRouter } from "express";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

const router: IRouter = Router();
function findWorkspaceRoot(): string {
  const configuredRoot = process.env["ARCHON_WORKSPACE_ROOT"];
  const candidates = configuredRoot
    ? [resolve(configuredRoot)]
    : [resolve(process.cwd()), resolve(process.cwd(), "../..")];
  return (
    candidates.find((candidate) =>
      existsSync(
        join(
          candidate,
          "archon/checkpoints/pilot-smoke-test/manifest.json",
        ),
      ),
    ) ?? candidates[0]!
  );
}

const workspaceRoot = findWorkspaceRoot();
const backend = new PythonArchonBackend({
  workspaceRoot,
  runDirectory: "archon/checkpoints/pilot-smoke-test",
  pythonExecutable:
    process.env["ARCHON_PYTHON"] ??
    resolve(workspaceRoot, ".pythonlibs/bin/python"),
  timeoutMs: 20_000,
  maxNewTokens: 16,
  maxPromptBytes: 8_192,
  maxOutputBytes: 8_192,
});

let inferenceRunning = false;

const inferenceErrorStatus: Record<string, number> = {
  INVALID_REQUEST: 400,
  PROMPT_TOO_LARGE: 413,
  PROMPT_TOO_LONG: 422,
  NO_GENERATION_CAPACITY: 422,
  CHECKPOINT_UNAVAILABLE: 503,
  INVALID_CHECKPOINT: 503,
  CHECKPOINT_MISMATCH: 503,
  INFERENCE_UNAVAILABLE: 503,
  INFERENCE_TIMEOUT: 504,
  OUTPUT_TOO_LARGE: 502,
  INVALID_INFERENCE_RESPONSE: 502,
};

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

router.post("/archon/demo", async (req, res): Promise<void> => {
  const submittedPrompt = isObject(req.body) ? req.body["prompt"] : undefined;
  if (
    typeof submittedPrompt === "string" &&
    Buffer.byteLength(submittedPrompt, "utf8") > 8_192
  ) {
    res.status(413).json({
      code: "PROMPT_TOO_LARGE",
      message: "Prompt exceeds the 8 KB request limit.",
    });
    return;
  }

  const parsed = GenerateArchonDemoBody.safeParse(req.body);
  if (
    !parsed.success ||
    !isObject(req.body) ||
    Object.keys(req.body).length !== 1
  ) {
    res.status(400).json({
      code: "INVALID_REQUEST",
      message: "Send exactly one non-empty prompt field.",
    });
    return;
  }

  if (inferenceRunning) {
    res.setHeader("Retry-After", "2");
    res.status(429).json({
      code: "INFERENCE_BUSY",
      message: "The local pilot is busy. Wait a moment and try again.",
    });
    return;
  }

  inferenceRunning = true;
  try {
    const output = await backend.generate(parsed.data.prompt);
    const response = GenerateArchonDemoResponse.parse({
      text: output.text,
      finish_reason: output.finishReason,
      model_digest: output.modelDigest,
    });
    res.json(response);
  } catch (error) {
    if (error instanceof LocalInferenceError) {
      const status = inferenceErrorStatus[error.code] ?? 502;
      res.status(status).json({ code: error.code, message: error.message });
      return;
    }

    req.log.error({ errorName: error instanceof Error ? error.name : "UnknownError" }, "Public pilot inference failed");
    res.status(502).json({
      code: "INFERENCE_FAILED",
      message: "The public pilot could not complete this request. Please try again.",
    });
  } finally {
    inferenceRunning = false;
  }
});

export default router;

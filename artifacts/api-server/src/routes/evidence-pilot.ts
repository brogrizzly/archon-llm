import {
  GenerateEvidencePilotOutputBody,
  GenerateEvidencePilotOutputResponse,
  GetEvidencePilotResultsResponse,
} from "@workspace/api-zod";
import { Router, type IRouter } from "express";
import { existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { join, resolve } from "node:path";

const router: IRouter = Router();
const RUN_DIRECTORY = "archon/runs/evidence-v1";
const MAX_PROMPT_BYTES = 84;
const MAX_CHILD_OUTPUT_BYTES = 16_384;
const INFERENCE_TIMEOUT_MS = 30_000;

function findWorkspaceRoot(): string {
  const configuredRoot = process.env["ARCHON_WORKSPACE_ROOT"];
  const candidates = configuredRoot
    ? [resolve(configuredRoot)]
    : [resolve(process.cwd()), resolve(process.cwd(), "../..")];
  return (
    candidates.find((candidate) =>
      existsSync(join(candidate, "evals/evidence/freeze.json")),
    ) ?? candidates[0]!
  );
}

const workspaceRoot = findWorkspaceRoot();
const runDirectory = join(workspaceRoot, RUN_DIRECTORY);
const pythonExecutable =
  process.env["ARCHON_PYTHON"] ??
  resolve(workspaceRoot, ".pythonlibs/bin/python");

let inferenceRunning = false;

type FailurePayload = {
  ok?: false;
  error?: { code?: string; message?: string };
};

class EvidenceApiFailure extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "EvidenceApiFailure";
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readJson(path: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!isObject(parsed)) {
    throw new Error("Expected a JSON object.");
  }
  return parsed;
}

function summarizeResults(): unknown {
  if (
    process.env["NODE_ENV"] === "production" ||
    !existsSync(join(runDirectory, "results.json")) ||
    !existsSync(join(runDirectory, "run-manifest.json"))
  ) {
    throw new EvidenceApiFailure(
      "CHECKPOINT_UNAVAILABLE",
      "The experimental evidence-pilot results are available only in the prepared workspace.",
      503,
    );
  }

  const report = readJson(join(runDirectory, "results.json"));
  const manifest = readJson(join(runDirectory, "run-manifest.json"));
  const seeds = [11, 22, 33].map((seed) => {
    const seedReport = (report["seeds"] as Record<string, Record<string, unknown>>)[
      String(seed)
    ];
    if (!isObject(seedReport)) {
      throw new Error("A seed evaluation is missing.");
    }
    const start = seedReport["start"] as Record<string, unknown>;
    const selected = seedReport["selected"] as Record<string, unknown>;
    const selection = readJson(join(runDirectory, String(seed), "selection.json"));
    const selectedPairs = Number(selected["pairs"]);
    const invented = Number(selected["invented"]);
    return {
      seed,
      selection_step: Number(selection["step"]),
      validation_answer_token_loss: Number(selection["loss"]),
      start_correct_answers: Number(start["correct"]),
      start_complete_pairs: Number(start["pairs"]),
      start_empty_outputs: Number(start["empty"]),
      start_invented_counts: Number(start["invented"]),
      start_checkpoint_digest: String(start["digest"]),
      selected_correct_answers: Number(selected["correct"]),
      selected_complete_pairs: selectedPairs,
      selected_empty_outputs: Number(selected["empty"]),
      selected_invented_counts: invented,
      selected_meets_first_pass: selectedPairs >= 9 && invented === 0,
      selected_checkpoint_digest: String(selected["digest"]),
    };
  });
  const pairScores = seeds.map((seed) => seed.selected_complete_pairs);
  const previewSeed = Number(report["preview_seed"]);
  const preview = seeds.find((seed) => seed.seed === previewSeed);
  if (!preview) {
    throw new Error("The validation-selected preview seed is missing.");
  }
  const config = report["config"] as Record<string, unknown>;
  const modelMetadata = manifest["model"] as Record<string, unknown>;
  const datasetMetadata = manifest["dataset"] as Record<string, unknown>;
  const frozen = datasetMetadata["frozen_splits"] as Record<
    string,
    Record<string, unknown>
  >;

  return GetEvidencePilotResultsResponse.parse({
    preview_seed: previewSeed,
    preview_checkpoint_digest: preview.selected_checkpoint_digest,
    parameter_count: modelMetadata["parameter_count"],
    steps_per_seed: report["steps"],
    batch_size: report["batch"],
    generation_cap_bytes: modelMetadata["generation_cap_bytes"],
    context_bytes: config["context_length"],
    test_pair_count: Number(frozen["test"]["records"]) / 2,
    test_answer_count: frozen["test"]["records"],
    codec: report["codec"],
    torch_version: report["torch"],
    complete_pair_mean:
      pairScores.reduce((total, score) => total + score, 0) / pairScores.length,
    complete_pair_min: Math.min(...pairScores),
    complete_pair_max: Math.max(...pairScores),
    seeds_meeting_first_pass: seeds.filter(
      (seed) => seed.selected_meets_first_pass,
    ).length,
    seeds,
  });
}

function runSelectedInference(prompt: string): Promise<unknown> {
  return new Promise((resolveResponse, rejectResponse) => {
    const child = spawn(
      pythonExecutable,
      [
        "-m",
        "evals.evidence.inference",
        "--run-dir",
        runDirectory,
      ],
      {
        cwd: workspaceRoot,
        env: {
          ...process.env,
          PYTHONDONTWRITEBYTECODE: "1",
          PYTHONUTF8: "1",
        },
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
    let stdout = "";
    let outputTooLarge = false;
    let settled = false;

    const finish = (error?: Error, value?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (error) rejectResponse(error);
      else resolveResponse(value);
    };

    const timeout = setTimeout(() => {
      child.kill("SIGKILL");
      finish(
        new EvidenceApiFailure(
          "INFERENCE_TIMEOUT",
          "The selected pilot exceeded its local inference time limit.",
          504,
        ),
      );
    }, INFERENCE_TIMEOUT_MS);

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
      if (Buffer.byteLength(stdout, "utf8") > MAX_CHILD_OUTPUT_BYTES) {
        outputTooLarge = true;
        child.kill("SIGKILL");
        finish(
          new EvidenceApiFailure(
            "INVALID_INFERENCE_RESPONSE",
            "The selected pilot returned an oversized response.",
            502,
          ),
        );
      }
    });
    child.stderr.on("data", () => {
      // Drain runtime warnings without persisting prompt or model output.
    });

    child.on("error", () => {
      finish(
        new EvidenceApiFailure(
          "INFERENCE_UNAVAILABLE",
          "The local evidence-pilot runtime could not start.",
          503,
        ),
      );
    });

    child.on("close", (code) => {
      if (settled) return;
      if (outputTooLarge) return;
      let payload: unknown;
      try {
        payload = JSON.parse(stdout);
      } catch {
        finish(
          new EvidenceApiFailure(
            "INVALID_INFERENCE_RESPONSE",
            "The selected pilot returned an invalid response.",
            502,
          ),
        );
        return;
      }

      if (code !== 0 || !isObject(payload) || payload["ok"] !== true) {
        const failure = payload as FailurePayload;
        const codeName = failure.error?.code ?? "INFERENCE_FAILED";
        const status =
          codeName === "INVALID_REQUEST"
            ? 400
            : codeName === "PROMPT_TOO_LARGE"
              ? 413
              : codeName === "CHECKPOINT_UNAVAILABLE" ||
                  codeName === "CHECKPOINT_MISMATCH"
                ? 503
                : 502;
        finish(
          new EvidenceApiFailure(
            codeName,
            failure.error?.message ??
              "The selected evidence pilot could not complete this request.",
            status,
          ),
        );
        return;
      }

      try {
        finish(
          undefined,
          GenerateEvidencePilotOutputResponse.parse(payload["result"]),
        );
      } catch {
        finish(
          new EvidenceApiFailure(
            "INVALID_INFERENCE_RESPONSE",
            "The selected pilot returned an invalid response.",
            502,
          ),
        );
      }
    });

    child.stdin.on("error", () => {
      child.kill("SIGKILL");
      finish(
        new EvidenceApiFailure(
          "INFERENCE_UNAVAILABLE",
          "The local evidence-pilot runtime could not receive this request.",
          503,
        ),
      );
    });
    child.stdin.end(JSON.stringify({ prompt }));
  });
}

router.get("/archon/evidence/results", (_req, res): void => {
  if (process.env["NODE_ENV"] === "production") {
    res.status(404).json({
      code: "NOT_FOUND",
      message: "The experimental workspace preview is not enabled here.",
    });
    return;
  }
  try {
    res.json(summarizeResults());
  } catch (error) {
    if (error instanceof EvidenceApiFailure) {
      res.status(error.status).json({ code: error.code, message: error.message });
      return;
    }
    res.status(503).json({
      code: "RESULTS_UNAVAILABLE",
      message: "The saved evidence-pilot results could not be read.",
    });
  }
});

router.post("/archon/evidence/generate", async (req, res): Promise<void> => {
  if (process.env["NODE_ENV"] === "production") {
    res.status(404).json({
      code: "NOT_FOUND",
      message: "The experimental workspace preview is not enabled here.",
    });
    return;
  }

  const submittedPrompt = isObject(req.body) ? req.body["prompt"] : undefined;
  if (
    typeof submittedPrompt === "string" &&
    Buffer.byteLength(submittedPrompt, "utf8") > MAX_PROMPT_BYTES
  ) {
    res.status(413).json({
      code: "PROMPT_TOO_LARGE",
      message: `Prompt exceeds the ${MAX_PROMPT_BYTES}-byte input limit.`,
    });
    return;
  }

  const parsed = GenerateEvidencePilotOutputBody.safeParse(req.body);
  if (
    !parsed.success ||
    !isObject(req.body) ||
    Object.keys(req.body).length !== 1 ||
    !parsed.data.prompt.trim()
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
      message: "The evidence pilot is handling another request. Try again shortly.",
    });
    return;
  }

  inferenceRunning = true;
  try {
    res.json(await runSelectedInference(parsed.data.prompt));
  } catch (error) {
    if (error instanceof EvidenceApiFailure) {
      res.status(error.status).json({ code: error.code, message: error.message });
      return;
    }
    req.log.error(
      { errorName: error instanceof Error ? error.name : "UnknownError" },
      "Experimental evidence-pilot inference failed",
    );
    res.status(502).json({
      code: "INFERENCE_FAILED",
      message: "The selected evidence pilot could not complete this request.",
    });
  } finally {
    inferenceRunning = false;
  }
});

export default router;

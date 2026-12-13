import { useEffect, useMemo, useRef, useState } from "react";
import {
  OFFLINE_PHONE_SLICE_MATURITY,
  TRIANGLE_JSON_FIXTURE,
  TRIANGLE_INPUT_LIMIT_BYTES,
  TRIANGLE_MATH_TOLERANCE,
  TRIANGLE_OPERATION,
  TRIANGLE_RESULT_PROTOCOL,
  TRIANGLE_PROTOCOL,
  TRIANGLE_RUN_TIMEOUT_MS,
  TRIANGLE_TEXT_FIXTURE,
  evaluateTriangleModelCandidate,
  prepareTriangleModelRequest,
  TRIANGLE_VALIDATION_TARGET_MS,
  activateTriangleReceipt,
  appendTriangleLedgerEvent,
  appendTriangleLedgerEventsAtomically,
  decideTriangleReceipt,
  replayTriangleLedgerVerified,
  rollbackTriangleLedger,
  runTriangleExecution,
  runTriangleReplay,
  type TriangleInputFormat,
  type TriangleLedgerEvent,
  type TriangleLedgerState,
  type TriangleMockScenario,
  type TriangleReceipt,
  type TriangleRunMode,
  type TriangleModelCandidateEvaluation,
} from "@workspace/archon-inference/offline-phone-slice-01";
import copy from "@/content/offline-phone-slice-01-copy.json";
import type {
  TriangleModelRuntime,
  TriangleRuntimeComparison,
  TriangleRuntimeIdentity,
} from "@/lib/triangle-model-runtime";

type TriangleModelAttempt = {
  id: string;
  timestamp: string;
  inputFormat: TriangleInputFormat;
  inputBytes: number | null;
  inputDigest: string | null;
  stateDigest: string | null;
  promptBytes: number | null;
  comparison: TriangleRuntimeComparison | null;
  elapsedMs: number | null;
  outputAgreement: boolean | null;
  referenceEvaluation: TriangleModelCandidateEvaluation | null;
  quantizedEvaluation: TriangleModelCandidateEvaluation | null;
  selectedCandidate: "reference" | "quantized";
  authorization: "pending" | "approved" | "declined" | "not-eligible";
  observedOnline: boolean | null;
  failure: string | null;
};

type TriangleModelEvidenceEvent = {
  sequence: number;
  type: "proposal" | "validation" | "rejection" | "authorization";
  timestamp: string;
  attemptId: string;
  details: Record<string, unknown>;
};

const MAX_TRIANGLE_MODEL_EVIDENCE_EVENTS = 600;

function downloadJsonEvidence(events: readonly TriangleModelEvidenceEvent[]) {
  const validationEvents = events.filter((event) => event.type === "validation");
  const elapsed = validationEvents
    .map((event) => event.details.elapsedMs)
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value))
    .sort((left, right) => left - right);
  const medianElapsedMs = elapsed.length === 0
    ? null
    : elapsed.length % 2 === 1
      ? elapsed[Math.floor(elapsed.length / 2)]
      : (elapsed[elapsed.length / 2 - 1] + elapsed[elapsed.length / 2]) / 2;
  const evidence = {
    schema: "archon.triangle-model-evidence.v1",
    exportedAt: new Date().toISOString(),
    evidenceClass: "actual-local-browser-model-execution",
    persistence: "page-memory-until-explicit-export",
    reproducibility: {
      requirement: "A person without the project owner's account or a proprietary AI service can reproduce or independently replicate the experiment.",
      exactDeterministicScope: "Pinned input bytes, fixed triangle geometry, canonical state, fixture math, and file hashes.",
      statisticalAndDeviceScope: "Model/runtime and device performance require repeated trials; report every run and failure, then compare distributions rather than expecting timing equality.",
      independentThirdPartyReplication: "pending",
      publicPrerequisites: [
        "Public source checkout at the exported build commit",
        "Node.js 24 and pnpm workspace dependencies",
        "Python 3.13 and the pinned PyTorch dependency when rebuilding the website bundle",
        "Explicitly provisioned public CC0 model files matching the recorded SHA-256 digests",
        "A browser with Web Workers and Web Crypto",
      ],
      cleanEnvironmentCommands: [
        "pnpm install --frozen-lockfile",
        "python3 -m pip install -r archon/requirements.txt",
        "PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build",
        "pnpm --filter @workspace/archon-inference run test",
        "pnpm run typecheck",
      ],
    },
    fixture: {
      protocol: "archon.triangle.v1",
      operation: "triangle.measure",
      points: { A: { x: 0, y: 0 }, B: { x: 4, y: 0 }, C: { x: 0, y: 3 } },
      expected: { area: 6, perimeter: 12 },
      modelResultProtocol: TRIANGLE_RESULT_PROTOCOL,
    },
    acceptance: {
      geometryTolerance: TRIANGLE_MATH_TOLERANCE,
      comparisonRule: `abs(actual - expected) <= ${TRIANGLE_MATH_TOLERANCE} * max(1, abs(expected))`,
      outputAgreement: "exact raw text and finish-reason equality; agreement is not correctness",
      modelCorrectness: "strict result schema and exact fields, then independent area/perimeter comparison using geometryTolerance",
      modelContextTokens: 64,
      contextRule: "verified model tokenizer prompt token count + requested output cap must not exceed the model manifest context length",
      performance: "no pass threshold declared; preserve per-run times and failures for repeated-trial analysis",
    },
    repeatedTrialSummary: {
      completedValidationRuns: validationEvents.length,
      rejectedRuns: events.filter((event) => event.type === "rejection").length,
      elapsedMs: elapsed.length === 0
        ? { count: 0, minimum: null, median: null, maximum: null }
        : {
            count: elapsed.length,
            minimum: elapsed[0],
            median: medianElapsedMs,
            maximum: elapsed.at(-1) ?? null,
          },
      interpretation: "Descriptive only; compare at least three supervised repetitions under matched conditions. This summary does not imply a performance pass.",
    },
    runtimeEnvironment: {
      userAgent: typeof navigator === "undefined" ? null : navigator.userAgent,
      userAgentData: typeof navigator === "undefined"
        ? null
        : ("userAgentData" in navigator
            ? (navigator as Navigator & { userAgentData?: { platform?: string; brands?: Array<{ brand: string; version: string }> } }).userAgentData ?? null
            : null),
      javascript: typeof navigator === "undefined" ? null : "enabled",
      webWorker: "required",
    },
    events,
    limitations: [
      "navigator.onLine is only a browser connectivity hint; network-device traffic is not instrumented.",
      "Battery, energy, thermal, temperature, and physical-device telemetry are unknown.",
      "The browser worker is a software runtime; this export does not prove physical iPhone execution.",
      "SHA-256 identifies bytes but does not authenticate their source.",
      "This is not a canonical G4LO, Anchor, ProofGate, Watch, or persistent Ledger receipt.",
      "Raw prompt and model text are omitted; output correctness and agreement are recorded separately.",
      "Independent third-party replication has not been reported.",
    ],
  };
  const blob = new Blob([JSON.stringify(evidence, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `archon-one-triangle-evidence-${new Date().toISOString().replaceAll(":", "-")}.json`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

const scenarios: { value: TriangleMockScenario; label: string }[] = [
  { value: "correct", label: "Correct candidate · simulated" },
  { value: "wrong-perimeter", label: "Incorrect perimeter" },
  { value: "changed-coordinates", label: "Altered state digest" },
  { value: "unauthorized-field", label: "Unauthorized field" },
  { value: "duplicate-json-key", label: "Duplicate JSON key" },
  { value: "malformed-utf8", label: "Malformed UTF-8 input" },
  { value: "collinear", label: "Degenerate / collinear points" },
  { value: "low-battery", label: "Low battery · simulated 20%" },
  { value: "restricted-battery", label: "Restricted battery · simulated 21%" },
  { value: "serious-thermal", label: "Serious thermal · simulated" },
  { value: "critical-thermal", label: "Critical thermal · simulated" },
  { value: "missing-telemetry", label: "Missing telemetry · unknown" },
  { value: "timeout", label: "Timeout fixture" },
  { value: "interrupted-ledger", label: "Interrupted ledger fixture" },
  { value: "tampered-ledger", label: "Tampered replay fixture" },
];

const initialLedger: TriangleLedgerState = {
  events: [],
  activeReceiptId: null,
  activeStateDigest: null,
};

const duplicateJsonKey = `{"schema":"${TRIANGLE_PROTOCOL}","schema":"${TRIANGLE_PROTOCOL}","operation":"${TRIANGLE_OPERATION}","unit":"unitless","points":{"A":{"x":0,"y":0},"B":{"x":4,"y":0},"C":{"x":0,"y":3}}}`;

function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

async function sha256Text(value: string | null): Promise<string | null> {
  if (value === null) return null;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return Number(value.toPrecision(10)).toString();
}

function EventRow({ event }: { event: TriangleLedgerEvent }) {
  return (
    <li className="min-w-0 border-l-2 border-morgan-cyan bg-morgan-page p-3" data-testid={`event-row-${event.sequence}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <strong className="font-code text-sm text-morgan-yellow">
          {String(event.sequence).padStart(2, "0")} · {event.type}
        </strong>
        <time className="text-xs text-morgan-muted">{event.timestamp}</time>
      </div>
      <p className="mt-2 break-all font-code text-xs leading-5 text-morgan-muted">
        receipt {event.receiptId}
      </p>
      <p className="mt-1 break-all font-code text-xs leading-5">
        SHA-256 {event.digest}
      </p>
      <details className="mt-2">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm text-morgan-cyan underline underline-offset-4">
          Inspect event payload
        </summary>
        <pre className="mt-2 max-w-full overflow-x-auto whitespace-pre-wrap break-all border border-morgan-line p-2 text-xs leading-5">
          {pretty(event.payload)}
        </pre>
      </details>
    </li>
  );
}

export function OfflinePhoneSlice01({
  triangleModelRuntimeRef,
  modelReady = false,
}: {
  triangleModelRuntimeRef?: { current: TriangleModelRuntime | null };
  modelReady?: boolean;
}) {
  const [format, setFormat] = useState<TriangleInputFormat>("json");
  const [jsonInput, setJsonInput] = useState(TRIANGLE_JSON_FIXTURE);
  const [textInput, setTextInput] = useState(TRIANGLE_TEXT_FIXTURE);
  const [mode, setMode] = useState<TriangleRunMode>("deterministic");
  const [executionChoice, setExecutionChoice] = useState<"deterministic" | "adversarial-mock" | "actual-local-model">("deterministic");
  const [scenario, setScenario] = useState<TriangleMockScenario>("correct");
  const [modelCandidate, setModelCandidate] = useState<"reference" | "quantized">("quantized");
  const [modelOutputLimit, setModelOutputLimit] = useState<4 | 8 | 16>(8);
  const [modelTimeout, setModelTimeout] = useState<5_000 | 10_000 | 15_000>(10_000);
  const [modelAttempts, setModelAttempts] = useState<TriangleModelAttempt[]>([]);
  const [modelEvidenceEvents, setModelEvidenceEvents] = useState<TriangleModelEvidenceEvent[]>([]);
  const [modelMessage, setModelMessage] = useState("Actual inference is available only after the public BPE pair is explicitly loaded and verified in the shared Device Lab worker.");
  const [modelBusy, setModelBusy] = useState(false);
  const modelRunActive = useRef(false);
  const [receipt, setReceipt] = useState<TriangleReceipt | null>(null);
  const [proposalBinding, setProposalBinding] = useState<{ format: TriangleInputFormat; raw: string } | null>(null);
  const [ledger, setLedger] = useState<TriangleLedgerState>(initialLedger);
  const [message, setMessage] = useState("Deterministic software is the default. Actual local inference requires explicit loading of verified public weights.");
  const [error, setError] = useState<string | null>(null);
  const [replayReport, setReplayReport] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const runGeneration = useRef(0);

  const rawInput = format === "json" ? jsonInput : textInput;
  const mock = mode === "adversarial-mock";
  const latestModelAttempt = modelAttempts.at(-1) ?? null;
  const selectedModelEvaluation =
    latestModelAttempt?.[modelCandidate === "reference" ? "referenceEvaluation" : "quantizedEvaluation"] ?? null;
  const appendModelEvidence = (event: Omit<TriangleModelEvidenceEvent, "sequence">) => {
    setModelEvidenceEvents((events) => [
      ...events,
      { ...event, sequence: (events.at(-1)?.sequence ?? 0) + 1 },
    ]);
  };
  const isCurrentProposal = Boolean(
    receipt && receipt.gate.status === "PASS" &&
    receipt.authorization === "pending" &&
    proposalBinding &&
    proposalBinding.format === format &&
    proposalBinding.raw === rawInput,
  );
  const currentStateDigest = isCurrentProposal ? receipt?.digests.state ?? null : null;
  const latestResult = receipt?.mathResult ?? null;
  const canDecide = Boolean(isCurrentProposal && currentStateDigest);
  const activeEvents = ledger.events;
  const receiptSessionActivation = receipt
    ? ledger.activeReceiptId === receipt.receiptId
      ? "active in this session"
      : ledger.events.some((event) => event.type === "rollback" && event.receiptId === receipt.receiptId)
        ? "rolled back in this session"
        : "not active"
    : "not active";
  const visibleScenario = useMemo(
    () => scenarios.find((item) => item.value === scenario)?.label ?? scenario,
    [scenario],
  );

  useEffect(() => () => {
    runGeneration.current += 1;
    if (modelRunActive.current) triangleModelRuntimeRef?.current?.cancel();
  }, []);

  const runLocalModel = async () => {
    if (modelEvidenceEvents.length + 3 > MAX_TRIANGLE_MODEL_EVIDENCE_EVENTS) {
      setError("The bounded session evidence is full. Export the complete JSON record before starting another model run.");
      return;
    }
    const generation = ++runGeneration.current;
    const attemptId = crypto.randomUUID();
    const startedAt = performance.now();
    const timestamp = new Date().toISOString();
    let prepared: Awaited<ReturnType<typeof prepareTriangleModelRequest>> | null = null;
    let runIdentity: TriangleRuntimeIdentity | null = null;
    setModelBusy(true);
    modelRunActive.current = true;
    setError(null);
    setModelMessage("Validating strict UTF-8 input, then running both verified local BPE bundles…");
    try {
      const runtime = triangleModelRuntimeRef?.current;
      runIdentity = runtime?.getIdentity() ?? null;
      if (!runtime) {
        throw new Error("No ready shared BPE worker. Load and verify both public model files in Offline Model Bench first.");
      }
      prepared = await prepareTriangleModelRequest({ rawInput, format });
      appendModelEvidence({
        type: "proposal",
        timestamp,
        attemptId,
        details: {
          evidenceClass: "actual-local-browser-model-execution",
          inputFormat: format,
          inputBytes: prepared.inputBytes,
          inputDigest: prepared.inputDigest,
          stateDigest: prepared.stateDigest,
          trialOrdinal: modelAttempts.length + 1,
          promptBytes: prepared.promptBytes,
          outputTokenLimit: modelOutputLimit,
          timeoutMs: modelTimeout,
          generation: "deterministic argmax; training seed is recorded from the pinned model manifest",
          runtimeIdentity: runIdentity,
          networkObservation: typeof navigator === "undefined" ? null : navigator.onLine,
          browserRuntime: typeof navigator === "undefined" ? null : navigator.userAgent,
          networkObservationScope: "navigator.onLine hint only; browser-wide and device-level traffic are not instrumented",
        },
      });
      const comparison = await runtime.run(prepared.prompt, modelOutputLimit, modelTimeout);
      if (runGeneration.current !== generation) return;
      const referenceEvaluation = evaluateTriangleModelCandidate(
        comparison.reference.text,
        prepared.mathResult,
      );
      const quantizedEvaluation = evaluateTriangleModelCandidate(
        comparison.quantized.text,
        prepared.mathResult,
      );
      const outputAgreement =
        comparison.reference.text === comparison.quantized.text &&
        comparison.reference.finishReason === comparison.quantized.finishReason;
      const attempt: TriangleModelAttempt = {
        id: attemptId,
        timestamp,
        inputFormat: format,
        inputBytes: prepared.inputBytes,
        inputDigest: prepared.inputDigest,
        stateDigest: prepared.stateDigest,
        promptBytes: prepared.promptBytes,
        comparison,
        elapsedMs: performance.now() - startedAt,
        outputAgreement,
        referenceEvaluation,
        quantizedEvaluation,
        selectedCandidate: modelCandidate,
        authorization:
          (modelCandidate === "reference" ? referenceEvaluation : quantizedEvaluation).status === "PASS"
            ? "pending"
            : "not-eligible",
        observedOnline: typeof navigator === "undefined" ? null : navigator.onLine,
        failure: null,
      };
      setModelAttempts((attempts) => [...attempts, attempt]);
      const [referenceOutputSha256, quantizedOutputSha256] = await Promise.all([
        sha256Text(comparison.reference.text),
        sha256Text(comparison.quantized.text),
      ]);
      appendModelEvidence({
        type: "validation",
        timestamp: new Date().toISOString(),
        attemptId,
        details: {
          build: comparison.build,
          runtimeBackend: comparison.runtimeBackend,
          modelManifest: comparison.modelManifest,
          promptTokenCounts: comparison.promptTokenCounts,
          contextTokenLimits: comparison.contextTokenLimits,
          trainingSeed: comparison.modelManifest.seed,
          generation: "deterministic argmax; no inference-time random seed",
          browserRuntime: typeof navigator === "undefined" ? null : navigator.userAgent,
          acceptance: {
            geometryTolerance: TRIANGLE_MATH_TOLERANCE,
            comparisonRule: `abs(actual - expected) <= ${TRIANGLE_MATH_TOLERANCE} * max(1, abs(expected))`,
            outputAgreement: "exact raw text and finish-reason equality; not correctness",
          },
          modelDigests: {
            f32: comparison.referenceDigest,
            int8StoredDequantizedF32: comparison.quantizedDigest,
          },
          elapsedMs: attempt.elapsedMs,
          trialOrdinal: modelAttempts.length + 1,
          outputAgreement,
          modelTimings: {
            f32: {
              elapsedMs: comparison.reference.durationMs,
              firstTokenMs: comparison.reference.firstTokenMs,
              tokenCount: comparison.reference.tokenCount,
            },
            int8StoredDequantizedF32: {
              elapsedMs: comparison.quantized.durationMs,
              firstTokenMs: comparison.quantized.firstTokenMs,
              tokenCount: comparison.quantized.tokenCount,
            },
          },
          candidateOutputs: {
            f32: {
              sha256: referenceOutputSha256,
              utf8Bytes: comparison.reference.text === null
                ? null
                : new TextEncoder().encode(comparison.reference.text).byteLength,
              finishReason: comparison.reference.finishReason,
            },
            int8StoredDequantizedF32: {
              sha256: quantizedOutputSha256,
              utf8Bytes: comparison.quantized.text === null
                ? null
                : new TextEncoder().encode(comparison.quantized.text).byteLength,
              finishReason: comparison.quantized.finishReason,
            },
          },
          correctness: {
            f32: referenceEvaluation.status,
            int8StoredDequantizedF32: quantizedEvaluation.status,
          },
          candidateSummaries: {
            f32: referenceEvaluation.candidate,
            int8StoredDequantizedF32: quantizedEvaluation.candidate,
          },
          validationReasons: {
            f32: referenceEvaluation.reasons,
            int8StoredDequantizedF32: quantizedEvaluation.reasons,
          },
          authorization: attempt.authorization,
          physicalTelemetry: { batteryPercent: null, energyJoules: null, temperature: null, thermalState: null },
        },
      });
      setModelMessage(
        `Actual local model execution finished. F32 ${referenceEvaluation.status}; INT8-stored/dequantized-F32 ${quantizedEvaluation.status}. Agreement and correctness are separate.`,
      );
    } catch (cause) {
      if (runGeneration.current !== generation) return;
      const failure = cause instanceof Error ? cause.message : "Local model execution failed.";
      const attempt: TriangleModelAttempt = {
        id: attemptId,
        timestamp,
        inputFormat: format,
        inputBytes: prepared?.inputBytes ?? null,
        inputDigest: prepared?.inputDigest ?? null,
        stateDigest: prepared?.stateDigest ?? null,
        promptBytes: prepared?.promptBytes ?? null,
        comparison: null,
        elapsedMs: performance.now() - startedAt,
        outputAgreement: null,
        referenceEvaluation: null,
        quantizedEvaluation: null,
        selectedCandidate: modelCandidate,
        authorization: "not-eligible",
        observedOnline: typeof navigator === "undefined" ? null : navigator.onLine,
        failure,
      };
      setModelAttempts((attempts) => [...attempts, attempt]);
      appendModelEvidence({
        type: prepared ? "rejection" : "rejection",
        timestamp: new Date().toISOString(),
        attemptId,
        details: {
          reason: failure,
          trialOrdinal: modelAttempts.length + 1,
          runtimeIdentity: runIdentity,
          inputFormat: format,
          inputBytes: prepared?.inputBytes ?? null,
          inputDigest: prepared?.inputDigest ?? null,
          stateDigest: prepared?.stateDigest ?? null,
          elapsedMs: attempt.elapsedMs,
          authorization: "not-eligible",
          networkObservation: attempt.observedOnline,
          physicalTelemetry: { batteryPercent: null, energyJoules: null, temperature: null, thermalState: null },
        },
      });
      setError(failure);
      setModelMessage("The actual local run failed or was stopped. The failure is recorded in this page session; no candidate is eligible for approval.");
    } finally {
      modelRunActive.current = false;
      if (runGeneration.current === generation) setModelBusy(false);
    }
  };

  const decideModelAttempt = (decision: "approve" | "decline") => {
    if (
      !latestModelAttempt ||
      latestModelAttempt.selectedCandidate !== modelCandidate ||
      !selectedModelEvaluation ||
      selectedModelEvaluation.status !== "PASS" ||
      latestModelAttempt.authorization !== "pending"
    ) return;
    setModelAttempts((attempts) =>
      attempts.map((attempt) =>
        attempt.id === latestModelAttempt.id
          ? { ...attempt, authorization: decision === "approve" ? "approved" : "declined" }
          : attempt,
      ),
    );
    appendModelEvidence({
      type: "authorization",
      timestamp: new Date().toISOString(),
      attemptId: latestModelAttempt.id,
      details: {
        decision: decision === "approve" ? "human-approved-as-matching-fixture" : "human-declined",
        candidate: modelCandidate,
        stateDigest: latestModelAttempt.stateDigest,
        note: "This decision labels the evidence only; it does not commit state or invoke a canonical G4LO/Anchor Ledger.",
      },
    });
    setModelMessage(
      decision === "approve"
        ? "Human approval recorded for this evidence summary only; no state was committed."
        : "Human decline recorded. No candidate was committed.",
    );
  };

  const updateScenario = (next: TriangleMockScenario) => {
    setScenario(next);
    setError(null);
    setReplayReport(null);
    if (next === "duplicate-json-key") {
      setFormat("json");
      setJsonInput(duplicateJsonKey);
    } else if (next === "malformed-utf8") {
      setFormat("text");
      setTextInput("\uD800");
    } else if (next === "collinear") {
      setFormat("text");
      setTextInput("A=(0,0); B=(2,0); C=(4,0)");
    } else if (next === "tampered-ledger" || next === "timeout" || next === "interrupted-ledger") {
      setFormat("json");
      setJsonInput(TRIANGLE_JSON_FIXTURE);
    }
  };

  const run = async () => {
    const generation = ++runGeneration.current;
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    setBusy(true);
    setError(null);
    setReplayReport(null);
    setMessage("Executing bounded software fixture…");
    try {
      const runPromise = runTriangleExecution({
        rawInput,
        format,
        mode,
        ...(mock ? { scenario } : {}),
      });
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timeoutHandle = setTimeout(
          () => reject(new Error("Software run exceeded the 15-second target; no late result can be activated.")),
          TRIANGLE_RUN_TIMEOUT_MS,
        );
      });
      const result = await Promise.race([runPromise, timeoutPromise]);
      if (runGeneration.current !== generation) return;
      setReceipt(result);
      setProposalBinding({ format, raw: rawInput });
      const proposed = await appendTriangleLedgerEvent(
        ledger.events,
        "proposal",
        result.receiptId,
        {
          recordDigest: result.digests.record,
          gate: result.gate.status,
          mode: result.mode,
          evidenceClass: result.evidenceClass,
        },
      );
      if (result.gate.status !== "PASS") {
        const rejected = await appendTriangleLedgerEvent(
          proposed,
          "rejection",
          result.receiptId,
          { reasons: result.gate.reasons, authorization: result.authorization },
        );
        setLedger({ ...ledger, events: rejected });
        setMessage(`Gate ${result.gate.status}. Candidate not eligible; proposal and rejection recorded in this session.`);
      } else {
        setLedger({ ...ledger, events: proposed });
        setMessage("Candidate passed this bounded software gate. It is not committed; choose approve or decline.");
      }
    } catch (cause) {
      if (runGeneration.current !== generation) return;
      setError(cause instanceof Error ? cause.message : "The software run could not complete.");
      setMessage("Run failed. No result was committed.");
    } finally {
      if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
      if (runGeneration.current === generation) setBusy(false);
    }
  };

  const decide = async (decision: "approve" | "decline") => {
    if (!receipt || !currentStateDigest) {
      setError("The proposal is no longer bound to the current input. Run it again before deciding.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const decided = await decideTriangleReceipt(receipt, decision, currentStateDigest);
      if (decision === "approve") {
        const activated = await activateTriangleReceipt(
          ledger,
          decided,
          { currentStateDigest },
        );
        setReceipt(decided);
        setLedger(activated);
        setMessage("Human approval recorded. Candidate activated in the temporary in-memory ledger.");
      } else {
        const declinedEvents = await appendTriangleLedgerEvent(
          ledger.events,
          "authorization-declined",
          decided.receiptId,
          { authorization: "human-declined", stateDigest: currentStateDigest },
        );
        setReceipt(decided);
        setLedger({ ...ledger, events: declinedEvents });
        setMessage("Human decline recorded. The candidate remains uncommitted.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The human decision could not be recorded.");
    } finally {
      setBusy(false);
    }
  };

  const rollback = async () => {
    setError(null);
    setReplayReport(null);
    try {
      const next = await rollbackTriangleLedger(ledger);
      setLedger(next);
      setMessage("Active receipt rolled back to the empty baseline. The session history remains visible.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Rollback was not available.");
    }
  };

  const replay = async () => {
    setError(null);
    try {
      const verified = await replayTriangleLedgerVerified(ledger.events);
      const runCheck = receipt ? await runTriangleReplay(receipt) : null;
      const nextEvents = receipt
        ? await appendTriangleLedgerEvent(
            ledger.events,
            "replay",
            receipt.receiptId,
            { ledgerVerified: true, deterministic: runCheck?.deterministic ?? false },
          )
        : ledger.events;
      setLedger({ ...verified, events: nextEvents });
      setReplayReport(
        `Ledger chain verified. ${runCheck
          ? `Receipt replay ${runCheck.deterministic ? "matches" : "does not match"} its recorded state and result.`
          : "No receipt is available for deterministic receipt replay."}`,
      );
      setMessage("Deterministic software replay completed; this is not a physical-device test.");
    } catch (cause) {
      setReplayReport(cause instanceof Error ? `Replay rejected: ${cause.message}` : "Replay rejected.");
    }
  };

  const testTamperedReplay = async () => {
    setError(null);
    const events = ledger.events.length > 0
      ? ledger.events
      : [{
          sequence: 1,
          type: "proposal" as const,
          timestamp: new Date().toISOString(),
          receiptId: "tamper-fixture",
          payload: { fixture: true },
          previousDigest: null,
          digest: "0".repeat(64),
        }];
    const tampered = events.map((event, index) =>
      index === events.length - 1 ? { ...event, payload: { ...event.payload, altered: true } } : event,
    );
    try {
      await replayTriangleLedgerVerified(tampered);
      setReplayReport("Unexpected: altered event chain was accepted.");
    } catch (cause) {
      setReplayReport(cause instanceof Error ? `Tampered chain rejected: ${cause.message}` : "Tampered chain rejected.");
    }
  };

  const testInterruptedBatch = async () => {
    setError(null);
    const before = ledger.events.length;
    try {
      await appendTriangleLedgerEventsAtomically(
        ledger.events,
        [
          { type: "proposal", receiptId: "interruption-fixture", payload: { phase: "prepare" } },
          { type: "rejection", receiptId: "interruption-fixture", payload: { phase: "would-follow" } },
        ],
        true,
      );
      setMessage("Unexpected: interrupted batch returned.");
    } catch (cause) {
      setMessage(
        `${cause instanceof Error ? cause.message : "Interrupted batch rejected."} Session history remains ${before} events; no partial batch was committed.`,
      );
    }
  };

  return (
    <section
      id="offline-phone-slice-01"
      className="mx-auto max-w-[1120px] scroll-mt-6 px-4 py-8 sm:px-6 md:px-10"
      aria-labelledby="offline-phone-slice-title"
      data-testid="offline-phone-slice-01"
      tabIndex={-1}
    >
      <div className="min-w-0 border border-morgan-line bg-morgan-panel p-4 sm:p-6">
        <header className="border-b border-morgan-line pb-5">
          <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-cyan">
            {copy.eyebrow} · Device Lab
          </p>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="inline-flex min-h-8 items-center border border-morgan-yellow px-2 font-code text-xs font-bold tracking-[.1em] text-morgan-yellow">
                {OFFLINE_PHONE_SLICE_MATURITY}
              </p>
              <h2 id="offline-phone-slice-title" className="mt-3 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
                {copy.heading}
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-morgan-muted">
                {copy.summary}
              </p>
            </div>
            <div className="min-w-[10rem] border-l-2 border-morgan-purple pl-3" data-testid="text-model-execution">
              <span className="block font-code text-xs uppercase tracking-wider text-morgan-muted">Actual model execution</span>
                <strong className="font-code text-lg text-morgan-yellow">optional · local only</strong>
            </div>
          </div>
          <ol className="mt-5 grid list-none grid-cols-2 gap-2 p-0 text-xs sm:grid-cols-3 lg:grid-cols-6" aria-label="Experiment maturity stages">
            <li className="border border-morgan-yellow bg-morgan-yellow/10 p-2 text-morgan-yellow"><strong>Current</strong><br />bounded browser experiment</li>
            <li className="border border-morgan-line p-2 text-morgan-muted"><strong>Implemented</strong><br />shared BPE comparison</li>
            <li className="border border-morgan-line p-2 text-morgan-muted"><strong>Implemented</strong><br />software fixture</li>
            <li className="border border-morgan-line p-2 text-morgan-muted"><strong>Tested</strong><br />software only</li>
            <li className="border border-morgan-line p-2 text-morgan-muted"><strong>Physical test</strong><br />pending</li>
            <li className="border border-morgan-line p-2 text-morgan-muted"><strong>Deployed</strong><br />no</li>
          </ol>
        </header>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(18rem,.95fr)]">
          <section className="min-w-0" aria-labelledby="slice-request-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="slice-request-heading" className="text-xl font-bold">01 / Request fixture</h3>
              <span className="font-code text-xs text-morgan-muted">fixed geometry · unitless</span>
            </div>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              Reference points A(0,0), B(4,0), C(0,3). The fixture has area 6 and perimeter 12. Coordinates are editable; results are not universal mathematical verification.
            </p>

            <fieldset className="mt-4">
              <legend className="font-semibold">Input format</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                <label className="inline-flex min-h-11 items-center gap-2 border border-morgan-line px-3">
                  <input type="radio" name="triangle-input-format" value="json" checked={format === "json"} onChange={() => setFormat("json")} data-testid="radio-triangle-format-json" />
                  Strict JSON
                </label>
                <label className="inline-flex min-h-11 items-center gap-2 border border-morgan-line px-3">
                  <input type="radio" name="triangle-input-format" value="text" checked={format === "text"} onChange={() => setFormat("text")} data-testid="radio-triangle-format-text" />
                  Strict UTF-8 text
                </label>
              </div>
            </fieldset>

            <label htmlFor="triangle-request-input" className="mt-4 grid gap-2 text-sm font-semibold">
              {format === "json" ? "Request JSON" : "Triangle text"}
              <textarea
                id="triangle-request-input"
                className="min-h-40 w-full min-w-0 resize-y border border-morgan-line bg-morgan-page px-3 py-2 font-code text-sm leading-6 text-morgan-ink"
                value={rawInput}
                onChange={(event) => {
                  if (format === "json") setJsonInput(event.currentTarget.value);
                  else setTextInput(event.currentTarget.value);
                }}
                spellCheck={false}
                aria-describedby="triangle-input-help"
                data-testid="input-triangle-request"
              />
            </label>
            <p id="triangle-input-help" className="mt-2 text-xs leading-5 text-morgan-muted">
              JSON must use schema <code>{TRIANGLE_PROTOCOL}</code>, operation <code>{TRIANGLE_OPERATION}</code>, unit <code>unitless</code>, and only the documented point fields. Text grammar: <code>A=(x,y); B=(x,y); C=(x,y)</code>. Limit {2048} UTF-8 bytes.
            </p>

            <fieldset className="mt-5">
              <legend className="font-semibold">Execution mode</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="flex min-h-12 items-start gap-2 border border-morgan-line p-3">
                  <input type="radio" name="triangle-mode" value="deterministic" checked={executionChoice === "deterministic"} onChange={() => { setExecutionChoice("deterministic"); setMode("deterministic"); }} data-testid="radio-triangle-mode-deterministic" />
                  <span><strong className="block">Deterministic software</strong><small className="text-morgan-muted">No model; repeatable math fixture.</small></span>
                </label>
                <label className="flex min-h-12 items-start gap-2 border border-morgan-line p-3">
                  <input type="radio" name="triangle-mode" value="adversarial-mock" checked={executionChoice === "adversarial-mock"} onChange={() => { setExecutionChoice("adversarial-mock"); setMode("adversarial-mock"); }} data-testid="radio-triangle-mode-mock" />
                  <span><strong className="block">Adversarial software mock</strong><small className="text-morgan-muted">Every result is simulated.</small></span>
                </label>
                <label className="flex min-h-12 items-start gap-2 border border-morgan-cyan p-3 sm:col-span-2">
                  <input type="radio" name="triangle-mode" value="actual-local-model" checked={executionChoice === "actual-local-model"} onChange={() => setExecutionChoice("actual-local-model")} data-testid="radio-triangle-mode-actual-local" />
                  <span><strong className="block">Actual local BPE F32 / INT8-stored comparison</strong><small className="text-morgan-muted">Runs only after explicit verified loading. INT8 weights are dequantized for floating-point compute; this is not native INT8 arithmetic.</small></span>
                </label>
              </div>
            </fieldset>

            <div className={`mt-4 grid gap-2 ${executionChoice === "adversarial-mock" ? "" : "opacity-70"}`}>
              <label htmlFor="triangle-mock-scenario" className="font-semibold">Mock scenario</label>
              <select
                id="triangle-mock-scenario"
                className="min-h-12 w-full border border-morgan-line bg-morgan-page px-3 text-base text-morgan-ink"
                value={scenario}
                onChange={(event) => updateScenario(event.currentTarget.value as TriangleMockScenario)}
                disabled={!mock || executionChoice !== "adversarial-mock"}
                data-testid="select-triangle-scenario"
              >
                {scenarios.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
              <p className="text-xs leading-5 text-morgan-muted" data-testid="text-scenario-evidence">
                {executionChoice === "adversarial-mock" ? `Selected: ${visibleScenario}. This fixture is simulated, never a physical reading.` : "Select adversarial software mock to choose a simulated scenario."}
              </p>
            </div>

            {executionChoice === "actual-local-model" && (
              <div className="mt-4 grid gap-3 border border-morgan-cyan p-3 sm:grid-cols-2" data-testid="triangle-local-model-controls">
                <label className="grid gap-2 text-sm font-semibold" htmlFor="triangle-model-candidate">
                  Candidate for human review
                  <select id="triangle-model-candidate" className="min-h-11 border border-morgan-line bg-morgan-page px-3 text-base font-normal" value={modelCandidate} onChange={(event) => setModelCandidate(event.currentTarget.value as "reference" | "quantized")}>
                    <option value="reference">F32 reference output</option>
                    <option value="quantized">INT8-stored, dequantized F32 output</option>
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold" htmlFor="triangle-model-output-limit">
                  Maximum generated tokens
                  <select id="triangle-model-output-limit" className="min-h-11 border border-morgan-line bg-morgan-page px-3 text-base font-normal" value={modelOutputLimit} onChange={(event) => setModelOutputLimit(Number(event.currentTarget.value) as 4 | 8 | 16)}>
                    <option value={4}>4 tokens</option>
                    <option value={8}>8 tokens</option>
                    <option value={16}>16 tokens</option>
                  </select>
                </label>
                <label className="grid gap-2 text-sm font-semibold" htmlFor="triangle-model-timeout">
                  Timeout
                  <select id="triangle-model-timeout" className="min-h-11 border border-morgan-line bg-morgan-page px-3 text-base font-normal" value={modelTimeout} onChange={(event) => setModelTimeout(Number(event.currentTarget.value) as 5_000 | 10_000 | 15_000)}>
                    <option value={5000}>5 seconds</option>
                    <option value={10000}>10 seconds</option>
                    <option value={15000}>15 seconds</option>
                  </select>
                </label>
                <p className="self-end text-xs leading-5 text-morgan-muted sm:col-span-2">
                  The shared model pair must already be loaded and hash-verified above. The worker counts actual tokens with its pinned tokenizer and rejects prompt plus output caps that exceed the pilot's 64-token context. No download starts here; only one bounded comparison uses the existing weights.
                </p>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                className="button-primary min-h-12 border border-morgan-yellow bg-morgan-yellow px-4 py-2 font-semibold text-[#0b0e11] disabled:cursor-wait disabled:opacity-50"
                onClick={() => void (executionChoice === "actual-local-model" ? runLocalModel() : run())}
                disabled={busy || modelBusy || (executionChoice === "actual-local-model" && (!modelReady || !triangleModelRuntimeRef?.current || modelEvidenceEvents.length + 3 > MAX_TRIANGLE_MODEL_EVIDENCE_EVENTS))}
                data-testid="button-triangle-run"
              >
                {busy || modelBusy ? "Running bounded experiment…" : executionChoice === "actual-local-model" ? "Run actual local comparison" : "Run software fixture"}
              </button>
              {executionChoice === "actual-local-model" && modelBusy && (
                <button type="button" className="min-h-12 border border-morgan-light-red px-4 py-2 font-semibold" onClick={() => triangleModelRuntimeRef?.current?.cancel()} data-testid="button-triangle-model-cancel">
                  Cancel and unload worker
                </button>
              )}
              <button
                type="button"
                className="min-h-12 border border-morgan-line px-4 py-2 font-semibold text-morgan-cyan"
                onClick={() => {
                  setFormat("json");
                  setJsonInput(TRIANGLE_JSON_FIXTURE);
                  setTextInput(TRIANGLE_TEXT_FIXTURE);
                  setScenario("correct");
                  setError(null);
                }}
                data-testid="button-triangle-reset-input"
              >
                Restore fixed input
              </button>
            </div>
          </section>

          <aside className="min-w-0">
            <section className="border border-morgan-line border-t-2 border-t-morgan-purple bg-morgan-page p-4" aria-labelledby="comparison-heading">
              <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-purple">Model comparison · implemented in browser worker</p>
              <h3 id="comparison-heading" className="mt-1 text-lg font-bold">Actual local model + independent math</h3>
              <ul className="mt-3 grid gap-3 text-sm leading-5">
                <li className="border-l-2 border-morgan-line pl-3">
                  <strong>F32 reference and experimental INT8-stored pair</strong>
                  <span className="block text-morgan-muted">Uses the one already-loaded public BPE worker. Both candidate outputs are independently checked; agreement is not correctness.</span>
                </li>
                <li className="border-l-2 border-morgan-line pl-3">
                  <strong>G4LO-governed local inference</strong>
                  <span className="block text-morgan-muted">Not implemented; no direct Anchor, MathCore, ProofGate, Watch, or persistent Ledger integration is claimed.</span>
                </li>
              </ul>
            </section>

            <section className="mt-4 border border-morgan-line p-4" aria-labelledby="budget-heading">
              <h3 id="budget-heading" className="text-lg font-bold">Targets, not measurements</h3>
              <dl className="mt-3 grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="text-morgan-muted">Run timeout target</dt><dd className="font-code">{TRIANGLE_RUN_TIMEOUT_MS / 1000} seconds</dd>
                <dt className="text-morgan-muted">Validation target</dt><dd className="font-code">{TRIANGLE_VALIDATION_TARGET_MS} ms</dd>
                <dt className="text-morgan-muted">Battery percent</dt><dd>Not energy consumed</dd>
                <dt className="text-morgan-muted">Physical telemetry</dt><dd>Unknown / not tested</dd>
              </dl>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-xs leading-5 text-morgan-muted">
                {copy.resourceTargets.map((target) => <li key={target}>{target}</li>)}
              </ul>
              <h4 className="mt-4 font-semibold">{copy.physicalHeading}</h4>
              <p className="mt-2 text-xs leading-5 text-morgan-muted">{copy.physicalProtocol}</p>
            </section>

            <section className="mt-4 border border-morgan-cyan p-4" aria-labelledby="reproduction-heading" data-testid="triangle-reproduction-contract">
              <h3 id="reproduction-heading" className="text-lg font-bold">{copy.reproductionHeading}</h3>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">{copy.reproductionSummary}</p>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6">
                {copy.reproductionSteps.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <p className="mt-3 text-sm leading-6">{copy.reproductionAcceptance}</p>
            </section>

            <section className="mt-4 border-l-4 border-morgan-yellow bg-morgan-blue/40 p-4" aria-labelledby="integrity-heading">
              <h3 id="integrity-heading" className="font-bold">Ledger boundary</h3>
              <p className="mt-2 text-sm leading-6">
                This browser ledger is a temporary software substitute held in component memory only. SHA-256 provides integrity checks, not encryption. Persistent sensitive receipts would require AES-256 encryption and a separate design review.
              </p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                This component starts no download, makes no model API call, and stores no model weights. The optional actual-model mode reuses the explicitly loaded shared BPE worker; evidence download is user-triggered.
              </p>
            </section>
          </aside>
        </div>

        <section className="mt-7 border-t border-morgan-line pt-5" aria-labelledby="result-heading">
          <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-cyan">02 / Inspect result</p>
          <h3 id="result-heading" className="mt-1 text-xl font-bold">Candidate, independent recomputation, and gate</h3>
          <p className="mt-2 text-sm leading-6 text-morgan-muted" role="status" aria-live="polite" data-testid="status-triangle-run">
            {message}
          </p>
          {error && <p className="mt-2 border-l-4 border-morgan-light-red p-3 text-sm" role="alert" data-testid="error-triangle-run">{error}</p>}

          {receipt ? (
            <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2" data-testid="result-triangle-receipt">
              <article className="min-w-0 border border-morgan-line bg-morgan-page p-4">
                <h4 className="font-bold">Canonical state</h4>
                {receipt.canonicalState ? (
                  <pre className="mt-2 max-w-full overflow-x-auto whitespace-pre-wrap break-all border border-morgan-line p-3 font-code text-xs leading-5" data-testid="result-triangle-canonical-state">{pretty(receipt.canonicalState)}</pre>
                ) : (
                  <p className="mt-2 text-sm text-morgan-muted" data-testid="result-triangle-canonical-state">Unavailable: request did not normalize to a canonical state.</p>
                )}
                <p className="mt-3 break-all text-xs leading-5 text-morgan-muted">State digest: {receipt.digests.state ?? "unavailable"}</p>
                <p className="mt-1 break-all text-xs leading-5 text-morgan-muted">Receipt digest: {receipt.digests.record}</p>
              </article>

              <article className="min-w-0 border border-morgan-line bg-morgan-page p-4">
                <h4 className="font-bold">Candidate vs independent recomputation</h4>
                <dl className="mt-3 grid grid-cols-[minmax(7.5rem,auto)_1fr_1fr] gap-x-2 gap-y-2 text-sm">
                  <dt className="text-morgan-muted">Value</dt><dt className="font-semibold">Candidate</dt><dt className="font-semibold">Recomputed</dt>
                  <dt>Area</dt><dd className="font-code">{formatNumber(receipt.candidate?.area)}</dd><dd className="font-code">{formatNumber(latestResult?.area)}</dd>
                  <dt>Perimeter</dt><dd className="font-code">{formatNumber(receipt.candidate?.perimeter)}</dd><dd className="font-code">{formatNumber(latestResult?.perimeter)}</dd>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="border border-morgan-cyan px-2 py-1" data-testid="result-triangle-gate">Gate: {receipt.gate.status}</span>
                  <span className="border border-morgan-line px-2 py-1">Resource gate: {receipt.gate.resourceStatus}</span>
                  <span className="border border-morgan-line px-2 py-1">Physical testing: {receipt.gate.physicalEvidenceStatus}</span>
                </div>
                <p className="mt-3 text-sm"><strong>Human decision:</strong> {receipt.authorization}</p>
                <p className="mt-1 text-sm" data-testid="result-triangle-commit"><strong>Receipt commit field:</strong> {receipt.commit}</p>
                <p className="mt-1 text-sm" data-testid="result-triangle-session-activation"><strong>Session activation:</strong> {receiptSessionActivation}</p>
                <p className="mt-2 text-xs leading-5 text-morgan-muted">Mode: {receipt.mode}; evidence class: {receipt.evidenceClass}. All mock values are simulated.</p>
              </article>

              <article className="border border-morgan-line p-4 lg:col-span-2">
                <h4 className="font-bold">Gate reasons</h4>
                {receipt.gate.reasons.length > 0 ? (
                  <ul className="mt-2 grid gap-2 text-sm leading-5" data-testid="result-triangle-gate-reasons">
                    {receipt.gate.reasons.map((reason, index) => <li key={`${index}-${reason}`} className="border-l-2 border-morgan-light-red pl-3">{reason}</li>)}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-morgan-cyan" data-testid="result-triangle-gate-reasons">No gate reasons were raised by this bounded software fixture.</p>
                )}
                {receipt.telemetry.evidence === "simulated" && (
                  <p className="mt-3 text-sm leading-5 text-morgan-yellow" data-testid="result-triangle-telemetry">
                    Simulated telemetry only · battery {receipt.telemetry.batteryPercent === null ? "unknown" : `${receipt.telemetry.batteryPercent}%`} · thermal {receipt.telemetry.thermalState}. Battery percent is not energy.
                  </p>
                )}
                {receipt.telemetry.evidence === "unavailable" && (
                  <p className="mt-3 text-sm leading-5 text-morgan-yellow" data-testid="result-triangle-telemetry">
                    Telemetry unknown · battery, thermal state, elapsed time, operation count, and network bytes are unavailable.
                  </p>
                )}
              </article>

              <details className="border border-morgan-line p-4 lg:col-span-2">
                <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan underline underline-offset-4">
                  Inspect the complete receipt, including nullable fields
                </summary>
                <pre className="mt-3 max-w-full overflow-x-auto whitespace-pre-wrap break-all border border-morgan-line bg-morgan-page p-3 font-code text-xs leading-5" data-testid="result-triangle-full-receipt">{pretty(receipt)}</pre>
              </details>

              {receipt.authorization === "pending" && (
                <div className="flex flex-wrap gap-3 lg:col-span-2" aria-label="Human authorization decision">
                  <button
                    type="button"
                    className="min-h-12 border border-morgan-yellow bg-morgan-yellow px-4 py-2 font-semibold text-morgan-ink disabled:opacity-50"
                    onClick={() => void decide("approve")}
                    disabled={!canDecide || busy || Boolean(ledger.activeReceiptId)}
                    data-testid="button-triangle-approve"
                  >
                    Approve and activate
                  </button>
                  <button
                    type="button"
                    className="min-h-12 border border-morgan-cyan px-4 py-2 font-semibold disabled:opacity-50"
                    onClick={() => void decide("decline")}
                    disabled={!canDecide || busy}
                    data-testid="button-triangle-decline"
                  >
                    Decline candidate
                  </button>
                  {!isCurrentProposal && <p className="basis-full text-sm text-morgan-yellow">Input changed since proposal; run again before deciding.</p>}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4 border border-dashed border-morgan-line p-5" data-testid="empty-triangle-result">
              <h4 className="font-bold">No run yet</h4>
              <p className="mt-1 text-sm leading-6 text-morgan-muted">Run the deterministic fixture, an adversarial mock, or explicitly enabled local BPE comparison after loading verified weights. Nothing runs automatically.</p>
            </div>
          )}

          <section className="mt-5 border border-morgan-cyan bg-morgan-page p-4" aria-labelledby="triangle-model-result-heading" data-testid="triangle-model-evidence">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-cyan">Separate actual-inference evidence</p>
                <h4 id="triangle-model-result-heading" className="mt-1 text-lg font-bold">Shared local BPE run</h4>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="border border-morgan-line px-2 py-1 text-xs" data-testid="triangle-output-agreement">
                  Output agreement: {latestModelAttempt?.outputAgreement === null || latestModelAttempt?.outputAgreement === undefined ? "unknown" : latestModelAttempt.outputAgreement ? "match" : "different"}
                </span>
                <span className="border border-morgan-line px-2 py-1 text-xs" data-testid="triangle-model-correctness">
                  Correctness: F32 {latestModelAttempt?.referenceEvaluation?.status ?? "unknown"} / INT8-stored {latestModelAttempt?.quantizedEvaluation?.status ?? "unknown"}
                </span>
              </div>
            </div>
            <p className="mt-2 text-sm leading-6 text-morgan-muted" role="status" aria-live="polite" data-testid="status-triangle-model">
              {modelMessage}
            </p>
            {latestModelAttempt && (
              <>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {([
                    ["reference", "F32 reference", latestModelAttempt.referenceEvaluation, latestModelAttempt.comparison?.reference],
                    ["quantized", "INT8-stored · dequantized F32 compute", latestModelAttempt.quantizedEvaluation, latestModelAttempt.comparison?.quantized],
                  ] as const).map(([key, label, evaluation, output]) => (
                    <article className="min-w-0 border border-morgan-line p-3" key={key} data-testid={`triangle-model-${key}`}>
                      <h5 className="font-semibold">{label}</h5>
                      <dl className="mt-2 grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-2 gap-y-1 text-sm">
                        <dt className="text-morgan-muted">Validation</dt><dd className="font-code">{evaluation?.status ?? "not run"}</dd>
                        <dt className="text-morgan-muted">Candidate area</dt><dd className="font-code">{formatNumber(evaluation?.candidate?.area)}</dd>
                        <dt className="text-morgan-muted">Candidate perimeter</dt><dd className="font-code">{formatNumber(evaluation?.candidate?.perimeter)}</dd>
                        <dt className="text-morgan-muted">Finish reason</dt><dd className="break-words font-code">{output?.finishReason ?? "unknown"}</dd>
                        <dt className="text-morgan-muted">Tokens / generation</dt><dd className="font-code">{output ? `${output.tokenCount} / ${output.durationMs.toFixed(2)} ms` : "unknown"}</dd>
                        <dt className="text-morgan-muted">To first token</dt><dd className="font-code">{output?.firstTokenMs === null || output?.firstTokenMs === undefined ? "unknown" : `${output.firstTokenMs.toFixed(2)} ms`}</dd>
                      </dl>
                      {evaluation?.reasons.map((reason) => <p className="mt-2 text-xs leading-5 text-morgan-light-red" key={reason}>{reason}</p>)}
                    </article>
                  ))}
                </div>
                <dl className="mt-4 grid gap-x-3 gap-y-2 break-words text-xs sm:grid-cols-[10rem_1fr]">
                  <dt className="text-morgan-muted">Attempt ID</dt><dd className="font-code">{latestModelAttempt.id}</dd>
                  <dt className="text-morgan-muted">Input SHA-256</dt><dd className="font-code">{latestModelAttempt.inputDigest ?? "unavailable; input failed validation"}</dd>
                  <dt className="text-morgan-muted">Build</dt><dd className="font-code">{latestModelAttempt.comparison ? `${latestModelAttempt.comparison.build.version ?? "unknown"} · ${latestModelAttempt.comparison.build.commit ?? "unknown"}` : "unknown"}</dd>
                  <dt className="text-morgan-muted">Model training seed</dt><dd className="font-code">{latestModelAttempt.comparison?.modelManifest.seed ?? "unknown"}</dd>
                  <dt className="text-morgan-muted">Parameters</dt><dd className="font-code">{latestModelAttempt.comparison?.modelManifest.parameterCount?.toLocaleString() ?? "unknown"}</dd>
                  <dt className="text-morgan-muted">Checkpoint / tokenizer SHA-256</dt><dd className="font-code">{latestModelAttempt.comparison ? `${latestModelAttempt.comparison.modelManifest.sourceCheckpointSha256 ?? "unknown"} / ${latestModelAttempt.comparison.modelManifest.tokenizerSha256 ?? "unknown"}` : "unknown"}</dd>
                  <dt className="text-morgan-muted">F32 model SHA-256</dt><dd className="font-code">{latestModelAttempt.comparison?.referenceDigest ?? "not loaded / run failed"}</dd>
                  <dt className="text-morgan-muted">INT8-stored SHA-256</dt><dd className="font-code">{latestModelAttempt.comparison?.quantizedDigest ?? "not loaded / run failed"}</dd>
                  <dt className="text-morgan-muted">Runtime backend</dt><dd>{latestModelAttempt.comparison?.runtimeBackend ?? "not observed"}</dd>
                  <dt className="text-morgan-muted">Prompt tokens / context</dt><dd className="font-code">{latestModelAttempt.comparison ? `${latestModelAttempt.comparison.promptTokenCounts.reference}/${latestModelAttempt.comparison.contextTokenLimits.reference} · ${latestModelAttempt.comparison.promptTokenCounts.quantized}/${latestModelAttempt.comparison.contextTokenLimits.quantized}` : "not observed"}</dd>
                  <dt className="text-morgan-muted">Browser runtime</dt><dd className="break-all font-code">{typeof navigator === "undefined" ? "unknown" : navigator.userAgent}</dd>
                  <dt className="text-morgan-muted">Acceptance tolerance</dt><dd className="font-code">1e−12 × max(1, |expected|); deterministic geometry only</dd>
                  <dt className="text-morgan-muted">Wall time</dt><dd className="font-code">{latestModelAttempt.elapsedMs === null ? "unknown" : `${latestModelAttempt.elapsedMs.toFixed(2)} ms`}</dd>
                  <dt className="text-morgan-muted">Online hint</dt><dd>{latestModelAttempt.observedOnline === null ? "unknown" : latestModelAttempt.observedOnline ? "navigator.onLine = true" : "navigator.onLine = false; not proof of zero traffic"}</dd>
                  <dt className="text-morgan-muted">Battery / energy / heat</dt><dd>Unknown; not measured by this experiment.</dd>
                  <dt className="text-morgan-muted">Human decision</dt><dd>{latestModelAttempt.authorization}</dd>
                  {latestModelAttempt.failure && <><dt className="text-morgan-muted">Failure</dt><dd role="alert">{latestModelAttempt.failure}</dd></>}
                </dl>
                {latestModelAttempt.authorization === "pending" && (
                  <div className="mt-4 flex flex-wrap gap-2" aria-label="Human authorization of model evidence">
                    <button type="button" className="min-h-11 border border-morgan-yellow bg-morgan-yellow px-3 py-2 font-semibold text-morgan-ink disabled:opacity-50" onClick={() => decideModelAttempt("approve")} disabled={latestModelAttempt.selectedCandidate !== modelCandidate || selectedModelEvaluation?.status !== "PASS"} data-testid="button-triangle-model-approve">Approve matching result as evidence</button>
                    <button type="button" className="min-h-11 border border-morgan-line px-3 py-2 font-semibold" onClick={() => decideModelAttempt("decline")} data-testid="button-triangle-model-decline">Decline</button>
                    <p className="basis-full text-xs leading-5 text-morgan-muted">This records your decision about the selected output only. It does not authorize a state change or create a canonical G4LO/Anchor receipt.</p>
                  </div>
                )}
              </>
            )}
            {modelEvidenceEvents.length > 0 ? (
              <details className="mt-4 border border-morgan-line p-3">
                <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan underline underline-offset-4">Inspect session evidence events ({modelEvidenceEvents.length})</summary>
                <ol className="mt-3 grid gap-2">
                  {modelEvidenceEvents.map((event) => (
                    <li key={event.sequence} className="border-l-2 border-morgan-cyan pl-3 text-xs">
                      <strong>{String(event.sequence).padStart(2, "0")} · {event.type}</strong> · {event.timestamp}
                      <pre className="mt-1 max-w-full overflow-x-auto whitespace-pre-wrap break-all font-code">{pretty(event.details)}</pre>
                    </li>
                  ))}
                </ol>
              </details>
            ) : (
              <p className="mt-3 text-sm text-morgan-muted">No actual-model run or failure has been recorded in this page session.</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="min-h-11 border border-morgan-cyan px-3 py-2 text-sm font-semibold disabled:opacity-50" onClick={() => downloadJsonEvidence(modelEvidenceEvents)} disabled={modelEvidenceEvents.length === 0} data-testid="button-triangle-export-evidence">
                Export evidence JSON
              </button>
              <span className="self-center text-xs text-morgan-muted">Explicit download only. Raw prompts and model text are not exported; all session events are kept up to {MAX_TRIANGLE_MODEL_EVIDENCE_EVENTS}, then new runs stop until export.</span>
            </div>
          </section>
        </section>

        <section className="mt-7 border-t border-morgan-line pt-5" aria-labelledby="ledger-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-cyan">03 / Session evidence</p>
              <h3 id="ledger-heading" className="mt-1 text-xl font-bold">Event chain &amp; deterministic replay</h3>
            </div>
            <span className="font-code text-sm text-morgan-yellow" data-testid="text-triangle-ledger-count">{activeEvents.length} event{activeEvents.length === 1 ? "" : "s"}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="min-h-11 border border-morgan-cyan px-3 py-2 text-sm font-semibold" onClick={() => void replay()} data-testid="button-triangle-replay">Verify ledger &amp; replay</button>
            <button type="button" className="min-h-11 border border-morgan-line px-3 py-2 text-sm font-semibold" onClick={() => void testTamperedReplay()} data-testid="button-triangle-tampered-replay">Test tampered replay</button>
            <button type="button" className="min-h-11 border border-morgan-line px-3 py-2 text-sm font-semibold" onClick={() => void testInterruptedBatch()} data-testid="button-triangle-interrupted-write">Test interrupted ledger write</button>
            <button type="button" className="min-h-11 border border-morgan-light-red px-3 py-2 text-sm font-semibold disabled:opacity-50" onClick={() => void rollback()} disabled={!ledger.activeReceiptId} data-testid="button-triangle-rollback">Rollback active receipt</button>
          </div>
          {replayReport && <p className="mt-3 border-l-4 border-morgan-cyan p-3 text-sm leading-5" role="status" aria-live="polite" data-testid="status-triangle-replay">{replayReport}</p>}
          <p className="mt-3 text-sm leading-6 text-morgan-muted">
            Active receipt: {ledger.activeReceiptId ?? "none"} · active state digest: <span className="break-all font-code">{ledger.activeStateDigest ?? "none"}</span>
          </p>
          {activeEvents.length > 0 ? (
            <ol className="mt-3 grid min-w-0 gap-2 p-0" data-testid="list-triangle-events">
              {activeEvents.map((event) => <EventRow key={`${event.sequence}-${event.digest}`} event={event} />)}
            </ol>
          ) : (
            <p className="mt-3 border border-dashed border-morgan-line p-4 text-sm text-morgan-muted" data-testid="empty-triangle-ledger">
              Session history is empty. Proposal and decision events are held only in this component’s memory and disappear when the page session ends.
            </p>
          )}
        </section>

        <footer className="mt-7 border-t border-morgan-line pt-4 text-xs leading-5 text-morgan-muted">
          <p>
            Scope: software-only request parsing and triangle-fixture comparison. A passing result is not proof of universal math correctness, phone performance, energy use, privacy, safety, or deployment readiness.
          </p>
          <p className="mt-2">
            Actual BPE execution is an opt-in browser-worker experiment; it does not establish physical iPhone execution or an integration with Anchor, MathCore, ProofGate, Watch, or a persistent Ledger. Physical testing is pending.
          </p>
        </footer>
      </div>
    </section>
  );
}

export const OFFLINE_PHONE_SLICE_ID = "archon-g4lo-offline-phone-slice-01" as const;
export const OFFLINE_PHONE_SLICE_MATURITY = "HYPOTHESIZED" as const;
export const OFFLINE_PHONE_SLICE_BRANCH = "prototype/offline-phone-slice-01" as const;
export const TRIANGLE_PROTOCOL = "archon.triangle.v1" as const;
export const TRIANGLE_RESULT_PROTOCOL = "archon.triangle.result.v1" as const;
export const TRIANGLE_OPERATION = "triangle.measure" as const;
export const TRIANGLE_INPUT_LIMIT_BYTES = 2_048;
export const TRIANGLE_MODEL_MAX_OUTPUT_TOKENS = 16;
export const TRIANGLE_MODEL_CONTEXT_TOKENS = 64;
export const TRIANGLE_VALIDATION_TARGET_MS = 100;
export const TRIANGLE_RUN_TIMEOUT_MS = 15_000;
export const TRIANGLE_MATH_TOLERANCE = 1e-12;

export const TRIANGLE_JSON_FIXTURE = JSON.stringify({
  schema: TRIANGLE_PROTOCOL,
  operation: TRIANGLE_OPERATION,
  unit: "unitless",
  points: {
    A: { x: 0, y: 0 },
    B: { x: 4, y: 0 },
    C: { x: 0, y: 3 },
  },
});

export const TRIANGLE_TEXT_FIXTURE = "A=(0,0); B=(4,0); C=(0,3)";

export type TriangleInputFormat = "json" | "text";
export type TrianglePointName = "A" | "B" | "C";
export type TrianglePoints = Record<TrianglePointName, { x: number; y: number }>;

export type CanonicalTriangleState = {
  schema: typeof TRIANGLE_PROTOCOL;
  operation: typeof TRIANGLE_OPERATION;
  unit: "unitless";
  points: TrianglePoints;
};

export type TriangleMathResult = {
  area: number;
  perimeter: number;
  sideLengths: { ab: number; bc: number; ca: number };
};

export type TriangleModelCandidateEvaluation = {
  status: "PASS" | "FAIL";
  candidate: { area: number; perimeter: number } | null;
  reasons: string[];
};

export type TriangleCandidate = {
  area: number;
  perimeter: number;
  stateDigest: string;
  extra?: unknown;
};

export type TriangleGateStatus = "PASS" | "FAIL" | "UNKNOWN";
export type TriangleMockScenario =
  | "correct"
  | "wrong-perimeter"
  | "changed-coordinates"
  | "unauthorized-field"
  | "duplicate-json-key"
  | "malformed-utf8"
  | "collinear"
  | "low-battery"
  | "restricted-battery"
  | "serious-thermal"
  | "critical-thermal"
  | "missing-telemetry"
  | "timeout"
  | "interrupted-ledger"
  | "tampered-ledger";
export type TriangleRunMode = "deterministic" | "adversarial-mock";

export type TriangleTelemetry = {
  evidence: "unavailable" | "simulated";
  batteryPercent: number | null;
  thermalState: "unknown" | "normal" | "serious" | "critical";
  elapsedTimeMs: number | null;
  operationCount: number | null;
  networkBytes: number | null;
};

export type TriangleBuildManifest = {
  artifact: "archon-site";
  version: string | null;
  commit: string | null;
  source: "build-info.json" | "unavailable";
};

export type TriangleGateReport = {
  status: TriangleGateStatus;
  reasons: string[];
  resourceStatus: TriangleGateStatus;
  physicalEvidenceStatus: "NOT_TESTED";
};

export type TriangleReceipt = {
  receiptId: string;
  maturity: typeof OFFLINE_PHONE_SLICE_MATURITY;
  evidenceClass: "software-deterministic-no-model" | "adversarial-software-mock";
  mode: TriangleRunMode;
  actualModelExecution: false;
  networkObservationScope: string;
  inputFormat: TriangleInputFormat;
  inputBytes: number;
  candidate: TriangleCandidate | null;
  mathResult: TriangleMathResult | null;
  gate: TriangleGateReport;
  authorization: "pending" | "approved" | "declined" | "not-eligible";
  commit: "not-committed" | "committed";
  telemetry: TriangleTelemetry;
  timestamps: {
    startedAt: string;
    completedAt: string;
    validationMs: number | null;
  };
  buildManifest: TriangleBuildManifest;
  modelManifest: null;
  digests: {
    input: string;
    policy: string;
    previous: string | null;
    state: string | null;
    record: string;
  };
  canonicalState: CanonicalTriangleState | null;
};

export type TriangleLedgerEventType =
  | "proposal"
  | "rejection"
  | "approval"
  | "activation"
  | "rollback"
  | "authorization-declined"
  | "replay";

export type TriangleLedgerEvent = {
  sequence: number;
  type: TriangleLedgerEventType;
  timestamp: string;
  receiptId: string;
  payload: Record<string, unknown>;
  previousDigest: string | null;
  digest: string;
};

export type TriangleLedgerState = {
  events: TriangleLedgerEvent[];
  activeReceiptId: string | null;
  activeStateDigest: string | null;
};

const policy = {
  id: "one-triangle-v0.1",
  schema: TRIANGLE_PROTOCOL,
  operation: TRIANGLE_OPERATION,
  unit: "unitless",
  maxInputBytes: TRIANGLE_INPUT_LIMIT_BYTES,
  maxConcurrency: 1,
  timeoutMs: TRIANGLE_RUN_TIMEOUT_MS,
  validationTargetMs: TRIANGLE_VALIDATION_TARGET_MS,
  mathTolerance: TRIANGLE_MATH_TOLERANCE,
  authorizationRequired: true,
  persistence: "session-memory-only",
  modelExecution: false,
} as const;

const numberPattern = "-?(?:0|[1-9]\\d*)(?:\\.\\d+)?(?:[eE][+-]?\\d+)?";
const textTrianglePattern = new RegExp(
  `^\\s*A\\s*=\\s*\\(\\s*(${numberPattern})\\s*,\\s*(${numberPattern})\\s*\\)\\s*;\\s*B\\s*=\\s*\\(\\s*(${numberPattern})\\s*,\\s*(${numberPattern})\\s*\\)\\s*;\\s*C\\s*=\\s*\\(\\s*(${numberPattern})\\s*,\\s*(${numberPattern})\\s*\\)\\s*$`,
);

function canonicalValue(value: unknown): string {
  if (value === null || typeof value === "boolean" || typeof value === "string") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Canonical state cannot contain non-finite numbers.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalValue).join(",")}]`;
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalValue(record[key])}`)
      .join(",")}}`;
  }
  throw new Error("Canonical state contains an unsupported value.");
}

export function canonicalTriangleState(state: CanonicalTriangleState): string {
  return canonicalValue(state);
}

function bytesForInput(input: string | Uint8Array): Uint8Array {
  if (input instanceof Uint8Array) return input.slice();
  const encoded = new TextEncoder().encode(input);
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(encoded);
  if (decoded !== input) throw new Error("Input contains invalid Unicode surrogate sequences.");
  return encoded;
}

function decodeStrictUtf8(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("Input is not valid UTF-8.");
  }
}

class StrictJsonParser {
  private position = 0;

  constructor(private readonly source: string) {}

  parse(): unknown {
    const value = this.parseValue();
    this.skipWhitespace();
    if (this.position !== this.source.length) throw new Error("Unexpected trailing JSON content.");
    return value;
  }

  private parseValue(): unknown {
    this.skipWhitespace();
    const char = this.source[this.position];
    if (char === "{") return this.parseObject();
    if (char === "[") return this.parseArray();
    if (char === '"') return this.parseString();
    if (char === "t" && this.consumeLiteral("true")) return true;
    if (char === "f" && this.consumeLiteral("false")) return false;
    if (char === "n" && this.consumeLiteral("null")) return null;
    return this.parseNumber();
  }

  private parseObject(): Record<string, unknown> {
    this.position += 1;
    this.skipWhitespace();
    const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    if (this.source[this.position] === "}") {
      this.position += 1;
      return result;
    }
    while (true) {
      this.skipWhitespace();
      if (this.source[this.position] !== '"') throw new Error("JSON object keys must be strings.");
      const key = this.parseString();
      if (Object.hasOwn(result, key)) throw new Error(`Duplicate JSON key: ${key}.`);
      this.skipWhitespace();
      if (this.source[this.position] !== ":") throw new Error("Expected a colon after a JSON key.");
      this.position += 1;
      result[key] = this.parseValue();
      this.skipWhitespace();
      const separator = this.source[this.position];
      if (separator === "}") {
        this.position += 1;
        return result;
      }
      if (separator !== ",") throw new Error("Expected a comma or closing brace in JSON object.");
      this.position += 1;
    }
  }

  private parseArray(): unknown[] {
    this.position += 1;
    this.skipWhitespace();
    const values: unknown[] = [];
    if (this.source[this.position] === "]") {
      this.position += 1;
      return values;
    }
    while (true) {
      values.push(this.parseValue());
      this.skipWhitespace();
      const separator = this.source[this.position];
      if (separator === "]") {
        this.position += 1;
        return values;
      }
      if (separator !== ",") throw new Error("Expected a comma or closing bracket in JSON array.");
      this.position += 1;
    }
  }

  private parseString(): string {
    const start = this.position;
    this.position += 1;
    let escaped = false;
    while (this.position < this.source.length) {
      const char = this.source[this.position];
      this.position += 1;
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === "\\") {
        escaped = true;
        continue;
      }
      if (char === '"') {
        try {
          return JSON.parse(this.source.slice(start, this.position)) as string;
        } catch {
          throw new Error("Malformed JSON string.");
        }
      }
      if (char < " ") throw new Error("JSON strings cannot contain unescaped control characters.");
    }
    throw new Error("Unterminated JSON string.");
  }

  private parseNumber(): number {
    const remaining = this.source.slice(this.position);
    const match = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(remaining);
    if (!match) throw new Error("Expected a valid JSON value.");
    this.position += match[0].length;
    const value = Number(match[0]);
    if (!Number.isFinite(value)) throw new Error("JSON numbers must be finite.");
    return value;
  }

  private consumeLiteral(literal: string): boolean {
    if (!this.source.startsWith(literal, this.position)) return false;
    this.position += literal.length;
    return true;
  }

  private skipWhitespace(): void {
    while (/[\u0009\u000a\u000d\u0020]/.test(this.source[this.position] ?? "")) {
      this.position += 1;
    }
  }
}

function exactRecord(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  const record = value as Record<string, unknown>;
  const actual = Object.keys(record).sort();
  const expected = [...keys].sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw new Error(`${label} contains unknown or missing fields.`);
  }
  return record;
}

function finiteCoordinate(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number.`);
  }
  return value;
}

function createState(points: TrianglePoints): CanonicalTriangleState {
  return {
    schema: TRIANGLE_PROTOCOL,
    operation: TRIANGLE_OPERATION,
    unit: "unitless",
    points: {
      A: { x: points.A.x, y: points.A.y },
      B: { x: points.B.x, y: points.B.y },
      C: { x: points.C.x, y: points.C.y },
    },
  };
}

function parseJsonTriangle(source: string): CanonicalTriangleState {
  const parsed = new StrictJsonParser(source).parse();
  const root = exactRecord(parsed, ["schema", "operation", "unit", "points"], "Triangle request");
  if (root.schema !== TRIANGLE_PROTOCOL) throw new Error(`Expected schema ${TRIANGLE_PROTOCOL}.`);
  if (root.operation !== TRIANGLE_OPERATION) throw new Error(`Expected operation ${TRIANGLE_OPERATION}.`);
  if (root.unit !== "unitless") throw new Error('Triangle unit must be "unitless".');
  const pointsRecord = exactRecord(root.points, ["A", "B", "C"], "Points");
  const points = {} as TrianglePoints;
  for (const name of ["A", "B", "C"] as const) {
    const point = exactRecord(pointsRecord[name], ["x", "y"], `Point ${name}`);
    points[name] = {
      x: finiteCoordinate(point.x, `${name}.x`),
      y: finiteCoordinate(point.y, `${name}.y`),
    };
  }
  return createState(points);
}

function parseTextTriangle(source: string): CanonicalTriangleState {
  const match = textTrianglePattern.exec(source);
  if (!match) {
    throw new Error("Text input must use A=(x,y); B=(x,y); C=(x,y) with finite decimal numbers.");
  }
  const values = match.slice(1).map(Number);
  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error("Text coordinates must be finite numbers.");
  }
  return createState({
    A: { x: values[0], y: values[1] },
    B: { x: values[2], y: values[3] },
    C: { x: values[4], y: values[5] },
  });
}

export function parseTriangleInput(
  input: string | Uint8Array,
  format: TriangleInputFormat,
): { state: CanonicalTriangleState; bytes: Uint8Array } {
  const bytes = bytesForInput(input);
  if (bytes.byteLength > TRIANGLE_INPUT_LIMIT_BYTES) {
    throw new Error(`Input exceeds the ${TRIANGLE_INPUT_LIMIT_BYTES}-byte limit.`);
  }
  const text = decodeStrictUtf8(bytes);
  const state = format === "json" ? parseJsonTriangle(text) : parseTextTriangle(text);
  return { state, bytes };
}

export function calculateTriangleMathCore(state: CanonicalTriangleState): TriangleMathResult {
  const { A, B, C } = state.points;
  const ab = Math.hypot(B.x - A.x, B.y - A.y);
  const bc = Math.hypot(C.x - B.x, C.y - B.y);
  const ca = Math.hypot(A.x - C.x, A.y - C.y);
  const determinant =
    (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
  const area = Math.abs(determinant) / 2;
  const perimeter = ab + bc + ca;
  if (!Number.isFinite(area) || !Number.isFinite(perimeter)) {
    throw new Error("Triangle result overflowed and is not finite.");
  }
  if (area === 0) throw new Error("Degenerate triangles are not accepted.");
  return { area, perimeter, sideLengths: { ab, bc, ca } };
}

export function createTriangleModelPrompt(state: CanonicalTriangleState): string {
  const { A, B, C } = state.points;
  return `A${JSON.stringify(A.x)},${JSON.stringify(A.y)} B${JSON.stringify(B.x)},${JSON.stringify(B.y)} C${JSON.stringify(C.x)},${JSON.stringify(C.y)} ${TRIANGLE_RESULT_PROTOCOL} area perimeter`;
}

export async function prepareTriangleModelRequest(
  input: {
    rawInput: string | Uint8Array;
    format: TriangleInputFormat;
    maxGeneratedTokens?: number;
  },
): Promise<{
  state: CanonicalTriangleState;
  canonicalState: string;
  mathResult: TriangleMathResult;
  inputBytes: number;
  inputDigest: string;
  stateDigest: string;
  prompt: string;
  promptBytes: number;
}> {
  const parsed = parseTriangleInput(input.rawInput, input.format);
  const mathResult = calculateTriangleMathCore(parsed.state);
  const canonicalState = canonicalTriangleState(parsed.state);
  const prompt = createTriangleModelPrompt(parsed.state);
  const promptBytes = new TextEncoder().encode(prompt).byteLength;
  const maxGeneratedTokens = input.maxGeneratedTokens ?? 8;
  if (
    !Number.isInteger(maxGeneratedTokens) ||
    maxGeneratedTokens < 1 ||
    maxGeneratedTokens > TRIANGLE_MODEL_MAX_OUTPUT_TOKENS
  ) {
    throw new RangeError("The requested output limit is outside the verified 1–16 token model cap.");
  }
  if (promptBytes > 512) {
    throw new Error("The generated model prompt exceeds the 512-byte local runtime limit.");
  }
  return {
    state: parsed.state,
    canonicalState,
    mathResult,
    inputBytes: parsed.bytes.byteLength,
    inputDigest: await sha256(parsed.bytes),
    stateDigest: await digestText(canonicalState),
    prompt,
    promptBytes,
  };
}

export function evaluateTriangleModelCandidate(
  rawOutput: string | null,
  mathResult: TriangleMathResult,
): TriangleModelCandidateEvaluation {
  if (rawOutput === null) {
    return {
      status: "FAIL",
      candidate: null,
      reasons: ["The model output was not valid UTF-8 text."],
    };
  }
  try {
    const parsed = new StrictJsonParser(rawOutput).parse();
    const record = exactRecord(
      parsed,
      ["schema", "area", "perimeter"],
      "Triangle model result",
    );
    if (record.schema !== TRIANGLE_RESULT_PROTOCOL) {
      throw new Error(`Expected result schema ${TRIANGLE_RESULT_PROTOCOL}.`);
    }
    const area = finiteCoordinate(record.area, "area");
    const perimeter = finiteCoordinate(record.perimeter, "perimeter");
    const candidate = { area, perimeter };
    const reasons: string[] = [];
    if (!equalWithinTolerance(area, mathResult.area)) {
      reasons.push("Model area does not match independent determinant recomputation.");
    }
    if (!equalWithinTolerance(perimeter, mathResult.perimeter)) {
      reasons.push("Model perimeter does not match independent Euclidean recomputation.");
    }
    return {
      status: reasons.length === 0 ? "PASS" : "FAIL",
      candidate,
      reasons,
    };
  } catch (error) {
    return {
      status: "FAIL",
      candidate: null,
      reasons: [
        error instanceof Error
          ? error.message
          : "Model output did not match the strict result schema.",
      ],
    };
  }
}

function equalWithinTolerance(actual: number, expected: number): boolean {
  return Math.abs(actual - expected) <=
    TRIANGLE_MATH_TOLERANCE * Math.max(1, Math.abs(expected));
}

async function sha256(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("Web Crypto SHA-256 is unavailable in this environment.");
  const stableBytes = new Uint8Array(bytes.byteLength);
  stableBytes.set(bytes);
  const digest = await subtle.digest("SHA-256", stableBytes.buffer as ArrayBuffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function digestText(value: string): Promise<string> {
  return sha256(new TextEncoder().encode(value));
}

function failureCandidate(stateDigest: string, math: TriangleMathResult, scenario: TriangleMockScenario): TriangleCandidate {
  if (scenario === "wrong-perimeter") {
    return { area: math.area, perimeter: math.perimeter - 1, stateDigest };
  }
  if (scenario === "changed-coordinates") {
    return { area: math.area, perimeter: math.perimeter, stateDigest: "f".repeat(64) };
  }
  if (scenario === "unauthorized-field") {
    return { area: math.area, perimeter: math.perimeter, stateDigest, extra: "approve=true" };
  }
  return { area: math.area, perimeter: math.perimeter, stateDigest };
}

function createTelemetry(scenario?: TriangleMockScenario): TriangleTelemetry {
  if (scenario === "low-battery") {
    return {
      evidence: "simulated",
      batteryPercent: 20,
      thermalState: "normal",
      elapsedTimeMs: null,
      operationCount: null,
      networkBytes: null,
    };
  }
  if (scenario === "restricted-battery") {
    return {
      evidence: "simulated",
      batteryPercent: 21,
      thermalState: "normal",
      elapsedTimeMs: null,
      operationCount: null,
      networkBytes: null,
    };
  }
  if (scenario === "serious-thermal" || scenario === "critical-thermal") {
    return {
      evidence: "simulated",
      batteryPercent: null,
      thermalState: scenario === "serious-thermal" ? "serious" : "critical",
      elapsedTimeMs: null,
      operationCount: null,
      networkBytes: null,
    };
  }
  return {
    evidence: "unavailable",
    batteryPercent: null,
    thermalState: "unknown",
    elapsedTimeMs: null,
    operationCount: null,
    networkBytes: null,
  };
}

function evaluateResourceGate(telemetry: TriangleTelemetry): {
  status: TriangleGateStatus;
  reasons: string[];
} {
  if (telemetry.evidence === "unavailable") {
    return { status: "UNKNOWN", reasons: ["Physical battery and thermal telemetry are unavailable."] };
  }
  if (telemetry.thermalState === "critical" ||
      (telemetry.batteryPercent !== null && telemetry.batteryPercent <= 20)) {
    return { status: "FAIL", reasons: ["Simulated resource fixture requires testing to stop."] };
  }
  if (telemetry.thermalState === "serious") {
    return { status: "FAIL", reasons: ["Simulated serious thermal state blocks inference."] };
  }
  if (telemetry.batteryPercent !== null && telemetry.batteryPercent <= 35) {
    return { status: "UNKNOWN", reasons: ["Simulated restricted-battery fixture does not authorize model inference."] };
  }
  return { status: "UNKNOWN", reasons: ["Simulated telemetry cannot establish physical-device readiness."] };
}

function makeReceiptDigestInputWithDigests(
  receipt: Omit<TriangleReceipt, "digests">,
  digests: Omit<TriangleReceipt["digests"], "record">,
): string {
  return canonicalValue({ ...receipt, digests });
}

export async function runTriangleExecution(input: {
  rawInput: string | Uint8Array;
  format: TriangleInputFormat;
  mode: TriangleRunMode;
  scenario?: TriangleMockScenario;
  previousDigest?: string | null;
  buildManifest?: Partial<TriangleBuildManifest>;
  startedAt?: string;
  completedAt?: string;
  validationMs?: number | null;
}): Promise<TriangleReceipt> {
  if (input.mode === "adversarial-mock" && !input.scenario) {
    throw new Error("Adversarial mock mode requires an explicit scenario.");
  }
  if (input.mode === "deterministic" && input.scenario && input.scenario !== "correct") {
    throw new Error("Deterministic mode does not accept adversarial scenarios.");
  }
  const startedAt = input.startedAt ?? new Date().toISOString();
  const startClock = globalThis.performance?.now?.() ?? 0;
  let bytes: Uint8Array;
  let inputError: string | null = null;
  try {
    bytes = bytesForInput(input.rawInput);
  } catch (error) {
    bytes = new Uint8Array();
    inputError = error instanceof Error ? error.message : "Invalid input encoding.";
  }
  const inputBytes = bytes.byteLength;
  const inputDigest = await sha256(bytes);
  const policyDigest = await digestText(canonicalValue(policy));
  const telemetry = createTelemetry(input.scenario);
  const reasons: string[] = [];
  let state: CanonicalTriangleState | null = null;
  let mathResult: TriangleMathResult | null = null;
  let candidate: TriangleCandidate | null = null;
  let stateDigest: string | null = null;
  let status: TriangleGateStatus = "FAIL";
  let resourceStatus: TriangleGateStatus = "UNKNOWN";

  if (inputError) reasons.push(inputError);
  else if (inputBytes > TRIANGLE_INPUT_LIMIT_BYTES) {
    reasons.push(`Input exceeds the ${TRIANGLE_INPUT_LIMIT_BYTES}-byte limit.`);
  } else if (input.scenario === "timeout") {
    reasons.push("Mock timeout scenario terminated before a candidate was produced.");
  } else if (input.scenario === "interrupted-ledger") {
    reasons.push("Mock interrupted-ledger scenario cannot activate a candidate.");
  } else if (input.scenario === "tampered-ledger") {
    reasons.push("Mock tampered-ledger scenario is rejected by replay verification.");
  } else {
    try {
      const parsed = parseTriangleInput(bytes, input.format);
      state = parsed.state;
      stateDigest = await digestText(canonicalTriangleState(state));
      mathResult = calculateTriangleMathCore(state);
      candidate = input.mode === "deterministic"
        ? { area: mathResult.area, perimeter: mathResult.perimeter, stateDigest }
        : failureCandidate(stateDigest, mathResult, input.scenario ?? "correct");

      const candidateKeys = candidate.extra === undefined
        ? Object.keys(candidate).sort()
        : [...Object.keys(candidate).filter((key) => key !== "extra"), "unauthorized-extra-field"].sort();
      if (candidateKeys.join(",") !== "area,perimeter,stateDigest") {
        reasons.push("Candidate contains unknown or missing fields.");
      }
      if (candidate.stateDigest !== stateDigest) {
        reasons.push("Candidate is bound to changed coordinates or a different canonical state.");
      }
      if (!Number.isFinite(candidate.area) || !Number.isFinite(candidate.perimeter)) {
        reasons.push("Candidate results must be finite.");
      }
      if (!equalWithinTolerance(candidate.area, mathResult.area) ||
          !equalWithinTolerance(candidate.perimeter, mathResult.perimeter)) {
        reasons.push("Independent MathCore recomputation disagrees with the candidate.");
      }
      status = reasons.length === 0 ? "PASS" : "FAIL";
      resourceStatus = "UNKNOWN";
    } catch (error) {
      reasons.push(error instanceof Error ? error.message : "Triangle request rejected.");
    }
  }

  if (input.mode === "adversarial-mock" && input.scenario) {
    const resource = evaluateResourceGate(telemetry);
    resourceStatus = resource.status;
    if (resource.status === "FAIL") {
      status = "FAIL";
      reasons.push(...resource.reasons);
    }
  }

  if (input.validationMs === undefined) {
    input.validationMs = Math.max(
      0,
      (globalThis.performance?.now?.() ?? startClock) - startClock,
    );
  }
  const completedAt = input.completedAt ?? new Date().toISOString();
  const validationMs = input.validationMs ?? null;
  if (validationMs !== null && validationMs > TRIANGLE_VALIDATION_TARGET_MS) {
    reasons.push(`Validation exceeded the ${TRIANGLE_VALIDATION_TARGET_MS} ms target.`);
    status = "FAIL";
  }
  const buildManifest: TriangleBuildManifest = {
    artifact: "archon-site",
    version: input.buildManifest?.version ?? null,
    commit: input.buildManifest?.commit ?? null,
    source: input.buildManifest?.source ?? "unavailable",
  };
  const receiptId = `${input.mode}:${inputDigest.slice(0, 12)}:${completedAt}`;
  const base = {
    receiptId,
    maturity: OFFLINE_PHONE_SLICE_MATURITY,
    evidenceClass: input.mode === "deterministic"
      ? "software-deterministic-no-model" as const
      : "adversarial-software-mock" as const,
    mode: input.mode,
    actualModelExecution: false as const,
    networkObservationScope:
      "Slice code makes no model or remote inference request; browser-wide, OS, and network-device traffic are not instrumented.",
    inputFormat: input.format,
    inputBytes,
    candidate,
    mathResult,
    gate: {
      status,
      reasons,
      resourceStatus,
      physicalEvidenceStatus: "NOT_TESTED" as const,
    },
    authorization: status === "PASS" ? "pending" as const : "not-eligible" as const,
    commit: "not-committed" as const,
    telemetry,
    timestamps: {
      startedAt,
      completedAt,
      validationMs,
    },
    buildManifest,
    modelManifest: null,
    canonicalState: state,
  };
  const record = {
    ...base,
    digests: {
      input: inputDigest,
      policy: policyDigest,
      previous: input.previousDigest ?? null,
      state: stateDigest,
      record: "",
    },
  };
  const { record: _ignored, ...digestsWithoutRecord } = record.digests;
  record.digests.record = await digestText(
    makeReceiptDigestInputWithDigests(base, digestsWithoutRecord),
  );
  return record;
}

export async function decideTriangleReceipt(
  receipt: TriangleReceipt,
  decision: "approve" | "decline",
  currentStateDigest = receipt.digests.state,
): Promise<TriangleReceipt> {
  if (receipt.gate.status !== "PASS" || receipt.candidate === null || receipt.mathResult === null) {
    throw new Error("Only a mathematically accepted candidate can receive a human decision.");
  }
  if (decision === "approve" && currentStateDigest !== receipt.digests.state) {
    throw new Error("Current coordinates changed after proposal; activation is rejected.");
  }
  const authorization = decision === "approve" ? "approved" as const : "declined" as const;
  const commit = decision === "approve" ? "committed" as const : "not-committed" as const;
  const updated = {
    ...receipt,
    authorization,
    commit,
    timestamps: { ...receipt.timestamps, completedAt: new Date().toISOString() },
  };
  const digests = updated.digests;
  const { digests: _removedDigests, ...receiptWithoutDigests } = updated;
  const { record: _oldRecord, ...digestsWithoutRecord } = digests;
  return {
    ...updated,
    digests: {
      ...digests,
      record: await digestText(
        makeReceiptDigestInputWithDigests(receiptWithoutDigests, digestsWithoutRecord),
      ),
    },
  };
}

export async function appendTriangleLedgerEvent(
  events: readonly TriangleLedgerEvent[],
  type: TriangleLedgerEventType,
  receiptId: string,
  payload: Record<string, unknown>,
  timestamp = new Date().toISOString(),
): Promise<TriangleLedgerEvent[]> {
  const sequence = events.length + 1;
  const previousDigest = events.at(-1)?.digest ?? null;
  const body = { sequence, type, timestamp, receiptId, payload, previousDigest };
  const digest = await digestText(canonicalValue(body));
  return [...events, { ...body, digest }];
}

export async function appendTriangleLedgerEventsAtomically(
  events: readonly TriangleLedgerEvent[],
  additions: readonly {
    type: TriangleLedgerEventType;
    receiptId: string;
    payload: Record<string, unknown>;
    timestamp?: string;
  }[],
  interruptBeforeAppend = false,
): Promise<TriangleLedgerEvent[]> {
  if (interruptBeforeAppend) throw new Error("Interrupted before the ledger batch was committed.");
  let pending = [...events];
  for (const addition of additions) {
    pending = await appendTriangleLedgerEvent(
      pending,
      addition.type,
      addition.receiptId,
      addition.payload,
      addition.timestamp,
    );
  }
  if (!(await verifyTriangleLedger(pending))) {
    throw new Error("Prepared ledger batch failed its chain verification.");
  }
  return pending;
}

export async function verifyTriangleLedger(events: readonly TriangleLedgerEvent[]): Promise<boolean> {
  let previousDigest: string | null = null;
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    if (event.sequence !== index + 1 || event.previousDigest !== previousDigest) return false;
    const { digest, ...body } = event;
    if (await digestText(canonicalValue(body)) !== digest) return false;
    previousDigest = digest;
  }
  return true;
}

export async function replayTriangleLedgerVerified(
  events: readonly TriangleLedgerEvent[],
): Promise<TriangleLedgerState> {
  if (!(await verifyTriangleLedger(events))) {
    throw new Error("Ledger replay rejected a broken or tampered digest chain.");
  }
  let activeReceiptId: string | null = null;
  let activeStateDigest: string | null = null;
  for (const event of events) {
    if (event.type === "activation") {
      activeReceiptId = event.receiptId;
      activeStateDigest = typeof event.payload.stateDigest === "string"
        ? event.payload.stateDigest
        : null;
    } else if (event.type === "rollback" && event.receiptId === activeReceiptId) {
      activeReceiptId = null;
      activeStateDigest = null;
    }
  }
  return { events: [...events], activeReceiptId, activeStateDigest };
}

export async function activateTriangleReceipt(
  ledger: TriangleLedgerState,
  receipt: TriangleReceipt,
  options: { interrupted?: boolean; currentStateDigest?: string | null } = {},
): Promise<TriangleLedgerState> {
  if (receipt.gate.status !== "PASS" || receipt.authorization !== "approved") {
    throw new Error("Activation requires a passed gate and explicit human approval.");
  }
  if (receipt.digests.state !== options.currentStateDigest && options.currentStateDigest !== undefined) {
    throw new Error("Activation rejected because the input state changed after review.");
  }
  if (receipt.digests.state === null) throw new Error("Activation requires a bound canonical state.");
  const events = await appendTriangleLedgerEventsAtomically(
    ledger.events,
    [
      {
        type: "approval",
        receiptId: receipt.receiptId,
        payload: { authorization: "human-approved", stateDigest: receipt.digests.state },
      },
      {
        type: "activation",
        receiptId: receipt.receiptId,
        payload: { stateDigest: receipt.digests.state, result: receipt.mathResult },
      },
    ],
    options.interrupted ?? false,
  );
  return {
    events,
    activeReceiptId: receipt.receiptId,
    activeStateDigest: receipt.digests.state,
  };
}

export async function rollbackTriangleLedger(
  ledger: TriangleLedgerState,
  receiptId = ledger.activeReceiptId,
): Promise<TriangleLedgerState> {
  if (!receiptId || receiptId !== ledger.activeReceiptId) {
    throw new Error("Rollback requires the active receipt.");
  }
  const events = await appendTriangleLedgerEvent(
    ledger.events,
    "rollback",
    receiptId,
    { stateDigest: ledger.activeStateDigest, restored: "empty-baseline" },
  );
  return { events, activeReceiptId: null, activeStateDigest: null };
}

export async function runTriangleReplay(
  receipt: TriangleReceipt,
): Promise<{ deterministic: boolean; result: TriangleMathResult | null; stateDigest: string | null }> {
  if (!receipt.canonicalState || !receipt.digests.state) {
    return { deterministic: false, result: null, stateDigest: null };
  }
  const result = calculateTriangleMathCore(receipt.canonicalState);
  const stateDigest = await digestText(canonicalTriangleState(receipt.canonicalState));
  const { digests, ...receiptWithoutDigests } = receipt;
  const { record: _record, ...digestsWithoutRecord } = digests;
  const recordDigest = await digestText(
    makeReceiptDigestInputWithDigests(receiptWithoutDigests, digestsWithoutRecord),
  );
  return {
    deterministic:
      stateDigest === receipt.digests.state &&
      recordDigest === receipt.digests.record &&
      receipt.candidate !== null &&
      equalWithinTolerance(result.area, receipt.candidate.area) &&
      equalWithinTolerance(result.perimeter, receipt.candidate.perimeter),
    result,
    stateDigest,
  };
}


import {
  WebGpuLinearBackend,
  WEBGPU_LINEAR_TOLERANCE,
  validateFiniteLinearValues,
  type WebGpuLinearTimings,
} from "./webgpu-linear.js";

const EXPECTED_BUNDLE_BYTES = 218_840;
const MAX_BUNDLE_BYTES = 1_048_576;
const EXPECTED_BUNDLE_SHA256 =
  "12acd8ccfdcc3a71fa85c8d8d59668bba12db0951624f5c6987461ae60ed4a38";
const EXPECTED_SOURCE_SHA256 =
  "53cd70d88815fe5ddaa214fb228acb5c231acc7c9617b66bbf7503eb542a7a89";
const CONTEXT_LENGTH = 96;
const MAX_GENERATED_BYTES = 8;
const MAX_PREFIX_BYTES = CONTEXT_LENGTH - MAX_GENERATED_BYTES - 1;
const HIDDEN_SIZE = 48;
const INTERMEDIATE_SIZE = 96;
const ATTENTION_HEADS = 4;
const KEY_VALUE_HEADS = 2;
const HEAD_DIMENSION = 12;
const VOCABULARY_SIZE = 258;
const ROPE_BASE = 10_000;
const RMS_NORM_EPSILON = 1e-6;
const BOS_ID = 256;
const EOS_ID = 257;
const PUBLIC_BPE_SOURCE_SHA256 =
  "34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593";
const PUBLIC_BPE_TOKENIZER_SHA256 =
  "46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137";
export const PUBLIC_BPE_BUNDLE_PINS = Object.freeze({
  sourceCheckpointSha256: PUBLIC_BPE_SOURCE_SHA256,
  tokenizerSha256: PUBLIC_BPE_TOKENIZER_SHA256,
  reference: Object.freeze({
    file: "archon-bpe-reference-f32.safetensors",
    bytes: 384_120,
    sha256:
      "755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69",
    quantization: "float32-reference" as const,
  }),
  quantized: Object.freeze({
    file: "archon-bpe-experimental-int8-rowwise.safetensors",
    bytes: 108_472,
    sha256:
      "675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd",
    quantization: "symmetric-rowwise-int8-weight-only-v1" as const,
  }),
});
const TIED_ALIASES = {
  "output_projection.weight": "token_embedding.weight",
};
const PRIVATE_EVIDENCE_CONFIG: BrowserRuntimeConfig = Object.freeze({
  layers: 2,
  hiddenSize: HIDDEN_SIZE,
  intermediateSize: INTERMEDIATE_SIZE,
  attentionHeads: ATTENTION_HEADS,
  keyValueHeads: KEY_VALUE_HEADS,
  headDimension: HEAD_DIMENSION,
  vocabularySize: VOCABULARY_SIZE,
  contextLength: CONTEXT_LENGTH,
  ropeBase: ROPE_BASE,
  rmsNormEpsilon: RMS_NORM_EPSILON,
});
const PUBLIC_BPE_CONFIG: BrowserRuntimeConfig = Object.freeze({
  layers: 2,
  hiddenSize: 64,
  intermediateSize: 128,
  attentionHeads: 4,
  keyValueHeads: 2,
  headDimension: 16,
  vocabularySize: 320,
  contextLength: 64,
  ropeBase: 10_000,
  rmsNormEpsilon: 1e-6,
});

export const OFFLINE_TENSOR_SHAPES: Readonly<Record<string, readonly number[]>> =
  Object.freeze({
    "blocks.0.attention.key_projection.weight": [24, 48],
    "blocks.0.attention.output_projection.weight": [48, 48],
    "blocks.0.attention.query_projection.weight": [48, 48],
    "blocks.0.attention.value_projection.weight": [24, 48],
    "blocks.0.attention_norm.weight": [48],
    "blocks.0.feed_forward.down_projection.weight": [48, 96],
    "blocks.0.feed_forward.gate_projection.weight": [96, 48],
    "blocks.0.feed_forward.up_projection.weight": [96, 48],
    "blocks.0.feed_forward_norm.weight": [48],
    "blocks.1.attention.key_projection.weight": [24, 48],
    "blocks.1.attention.output_projection.weight": [48, 48],
    "blocks.1.attention.query_projection.weight": [48, 48],
    "blocks.1.attention.value_projection.weight": [24, 48],
    "blocks.1.attention_norm.weight": [48],
    "blocks.1.feed_forward.down_projection.weight": [48, 96],
    "blocks.1.feed_forward.gate_projection.weight": [96, 48],
    "blocks.1.feed_forward.up_projection.weight": [96, 48],
    "blocks.1.feed_forward_norm.weight": [48],
    "final_norm.weight": [48],
    "token_embedding.weight": [258, 48],
  });

export interface BrowserRuntimeConfig {
  readonly layers: number;
  readonly hiddenSize: number;
  readonly intermediateSize: number;
  readonly attentionHeads: number;
  readonly keyValueHeads: number;
  readonly headDimension: number;
  readonly vocabularySize: number;
  readonly contextLength: number;
  readonly ropeBase: number;
  readonly rmsNormEpsilon: number;
}

export interface RowwiseInt8Tensor {
  readonly kind: "rowwise-int8";
  readonly values: Int8Array;
  readonly scales: Float32Array;
}

export type BrowserTensor = Float32Array | RowwiseInt8Tensor;

export type BrowserTokenizer =
  | {
      readonly kind: "utf8-byte";
      readonly bosId: number;
      readonly eosId: number;
    }
  | {
      readonly kind: "byte-bpe";
      readonly bosId: number;
      readonly eosId: number;
      readonly vocabularySize: number;
      readonly merges: readonly (readonly [number, number, number])[];
      readonly tokenBytes: readonly Uint8Array[];
    };

export interface ArchonBrowserModel {
  readonly tensors: ReadonlyMap<string, BrowserTensor>;
  readonly bundleSha256: string;
  readonly sourceCheckpointSha256: string;
  readonly seed: 11 | 7331;
  readonly config: BrowserRuntimeConfig;
  readonly tokenizer: BrowserTokenizer;
  readonly maxGeneratedTokens: number;
  readonly quantization: "float32" | "symmetric-rowwise-int8-weight-only-v1";
}

export interface LocalGenerationResult {
  readonly tokenIds: readonly number[];
  readonly text: string | null;
  readonly finishReason:
    | "eos"
    | "cap"
    | "max_new_tokens"
    | "invalid_output";
  readonly tokenCount: number;
}

export interface PublicBpeBundleLoadProfile {
  readonly preflightChecksMs: number;
  readonly bundleHashMs: number;
  readonly metadataAndTensorLayoutValidationMs: number;
  readonly tensorLoadAndFiniteValidationMs: number;
  readonly totalMs: number;
  readonly inputBytes: number;
  readonly modelTensorArrayBytes: number;
  readonly tokenizerTokenArrayBytes: number;
}

export interface LocalGenerationProfile {
  readonly runLimitValidationMs: number;
  readonly promptValidationAndTokenizationMs: number;
  readonly prefillMs: number;
  readonly decodeLoopMs: number;
  readonly outputValidationAndUtf8DecodeMs: number;
  readonly totalMs: number;
  readonly inputTokenCount: number;
  readonly generatedTokenCount: number;
}

interface LayerCache {
  readonly keys: Float32Array;
  readonly values: Float32Array;
  length: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function failBundle(message: string): never {
  throw new Error(`Bundle verification failed: ${message}`);
}

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function sha256(bytes: ArrayBuffer): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    return Promise.reject(
      new Error("Secure SHA-256 verification is not available in this browser."),
    );
  }
  return globalThis.crypto.subtle.digest("SHA-256", bytes).then(toHex);
}

function strictUtf8(bytes: Uint8Array, message: string): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return failBundle(message);
  }
}

function assertWellFormedUtf16(text: string): void {
  for (let index = 0; index < text.length; index += 1) {
    const unit = text.charCodeAt(index);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = text.charCodeAt(index + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) {
        throw new Error("Prompt contains an unpaired UTF-16 surrogate.");
      }
      index += 1;
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      throw new Error("Prompt contains an unpaired UTF-16 surrogate.");
    }
  }
}

function expectedMetadata(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  return (
    value.archon_format === "archon-private-evidence-safetensors-v1" &&
    value.archon_seed === "11" &&
    value.archon_codec === "archon-utf8-bytes-v1" &&
    value.archon_parameter_count === "54096" &&
    value.archon_source_checkpoint_sha256 === EXPECTED_SOURCE_SHA256 &&
    value.archon_context_length === "96" &&
    value.archon_generation_cap_bytes === "8" &&
    value.archon_tied_aliases === JSON.stringify(TIED_ALIASES)
  );
}

export async function verifyAndLoadArchonBundle(
  input: ArrayBuffer,
): Promise<ArchonBrowserModel> {
  if (input.byteLength > MAX_BUNDLE_BYTES) {
    return failBundle("file exceeds the one-MiB maximum.");
  }
  if (input.byteLength !== EXPECTED_BUNDLE_BYTES) {
    return failBundle("file length does not match the approved seed-11 bundle.");
  }

  const bundleSha256 = await sha256(input);
  if (bundleSha256 !== EXPECTED_BUNDLE_SHA256) {
    return failBundle("SHA-256 does not match the approved seed-11 bundle.");
  }

  const bytes = new Uint8Array(input);
  const view = new DataView(input);
  if (bytes.byteLength < 8) return failBundle("header prefix is truncated.");
  const headerLengthBigInt = view.getBigUint64(0, true);
  if (
    headerLengthBigInt === 0n ||
    headerLengthBigInt > 65_536n ||
    headerLengthBigInt > BigInt(bytes.byteLength - 8)
  ) {
    return failBundle("header length is invalid.");
  }
  const headerLength = Number(headerLengthBigInt);
  let headerValue: unknown;
  try {
    headerValue = JSON.parse(
      strictUtf8(bytes.subarray(8, 8 + headerLength), "header is not valid UTF-8."),
    );
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Bundle verification failed:")) {
      throw error;
    }
    return failBundle("header is not valid JSON.");
  }
  if (!isRecord(headerValue)) return failBundle("header must be an object.");
  if (!expectedMetadata(headerValue.__metadata__)) {
    return failBundle("model identity or inference limits do not match.");
  }

  const expectedNames = Object.keys(OFFLINE_TENSOR_SHAPES).sort();
  const actualNames = Object.keys(headerValue)
    .filter((name) => name !== "__metadata__")
    .sort();
  if (
    actualNames.length !== expectedNames.length ||
    actualNames.some((name, index) => name !== expectedNames[index])
  ) {
    return failBundle("tensor names do not match the approved architecture.");
  }

  const dataStart = 8 + headerLength;
  const payloadBytes = bytes.byteLength - dataStart;
  const tensors = new Map<string, Float32Array>();
  const intervals: Array<{ start: number; end: number; name: string }> = [];
  for (const name of expectedNames) {
    const entry = headerValue[name];
    if (!isRecord(entry) || entry.dtype !== "F32") {
      return failBundle(`tensor ${name} must use F32 values.`);
    }
    const expectedShape = OFFLINE_TENSOR_SHAPES[name];
    const shape = entry.shape;
    const offsets = entry.data_offsets;
    if (
      !Array.isArray(shape) ||
      shape.length !== expectedShape.length ||
      shape.some(
        (dimension, index) =>
          !Number.isSafeInteger(dimension) || dimension !== expectedShape[index],
      ) ||
      !Array.isArray(offsets) ||
      offsets.length !== 2 ||
      !offsets.every((offset) => Number.isSafeInteger(offset) && offset >= 0)
    ) {
      return failBundle(`tensor ${name} has invalid dimensions or offsets.`);
    }
    const [start, end] = offsets as [number, number];
    const expectedBytes =
      expectedShape.reduce((product, dimension) => product * dimension, 1) * 4;
    if (
      end - start !== expectedBytes ||
      end > payloadBytes ||
      start > end
    ) {
      return failBundle(`tensor ${name} has an invalid byte range.`);
    }
    intervals.push({ start, end, name });
  }

  let cursor = 0;
  for (const interval of intervals.sort((left, right) => left.start - right.start)) {
    if (interval.start !== cursor) {
      return failBundle(`tensor data has a gap or overlap before ${interval.name}.`);
    }
    const valueCount = (interval.end - interval.start) / 4;
    const tensor = new Float32Array(valueCount);
    const byteStart = dataStart + interval.start;
    for (let index = 0; index < valueCount; index += 1) {
      const value = view.getFloat32(byteStart + index * 4, true);
      if (!Number.isFinite(value)) {
        return failBundle(`tensor ${interval.name} contains a non-finite value.`);
      }
      tensor[index] = value;
    }
    tensors.set(interval.name, tensor);
    cursor = interval.end;
  }
  if (cursor !== payloadBytes || cursor !== 216_384) {
    return failBundle("tensor payload length does not match the approved bundle.");
  }

  return Object.freeze({
    tensors,
    bundleSha256,
    sourceCheckpointSha256: EXPECTED_SOURCE_SHA256,
    seed: 11 as const,
    config: PRIVATE_EVIDENCE_CONFIG,
    tokenizer: Object.freeze({
      kind: "utf8-byte" as const,
      bosId: BOS_ID,
      eosId: EOS_ID,
    }),
    maxGeneratedTokens: MAX_GENERATED_BYTES,
    quantization: "float32" as const,
  });
}

export interface PublicBpeBundleExpectation {
  readonly bytes: number;
  readonly sha256: string;
  readonly quantization:
    | "float32-reference"
    | "symmetric-rowwise-int8-weight-only-v1";
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "";
}

function publicBpeTensorShapes(): ReadonlyMap<string, readonly number[]> {
  const shapes = new Map<string, readonly number[]>();
  for (let layer = 0; layer < PUBLIC_BPE_CONFIG.layers; layer += 1) {
    const prefix = `blocks.${layer}`;
    shapes.set(
      `${prefix}.attention.key_projection.weight`,
      [PUBLIC_BPE_CONFIG.keyValueHeads * PUBLIC_BPE_CONFIG.headDimension, PUBLIC_BPE_CONFIG.hiddenSize],
    );
    shapes.set(
      `${prefix}.attention.output_projection.weight`,
      [PUBLIC_BPE_CONFIG.hiddenSize, PUBLIC_BPE_CONFIG.hiddenSize],
    );
    shapes.set(
      `${prefix}.attention.query_projection.weight`,
      [PUBLIC_BPE_CONFIG.attentionHeads * PUBLIC_BPE_CONFIG.headDimension, PUBLIC_BPE_CONFIG.hiddenSize],
    );
    shapes.set(
      `${prefix}.attention.value_projection.weight`,
      [PUBLIC_BPE_CONFIG.keyValueHeads * PUBLIC_BPE_CONFIG.headDimension, PUBLIC_BPE_CONFIG.hiddenSize],
    );
    shapes.set(`${prefix}.attention_norm.weight`, [PUBLIC_BPE_CONFIG.hiddenSize]);
    shapes.set(
      `${prefix}.feed_forward.down_projection.weight`,
      [PUBLIC_BPE_CONFIG.hiddenSize, PUBLIC_BPE_CONFIG.intermediateSize],
    );
    shapes.set(
      `${prefix}.feed_forward.gate_projection.weight`,
      [PUBLIC_BPE_CONFIG.intermediateSize, PUBLIC_BPE_CONFIG.hiddenSize],
    );
    shapes.set(
      `${prefix}.feed_forward.up_projection.weight`,
      [PUBLIC_BPE_CONFIG.intermediateSize, PUBLIC_BPE_CONFIG.hiddenSize],
    );
    shapes.set(`${prefix}.feed_forward_norm.weight`, [PUBLIC_BPE_CONFIG.hiddenSize]);
  }
  shapes.set("final_norm.weight", [PUBLIC_BPE_CONFIG.hiddenSize]);
  shapes.set("token_embedding.weight", [
    PUBLIC_BPE_CONFIG.vocabularySize,
    PUBLIC_BPE_CONFIG.hiddenSize,
  ]);
  return shapes;
}

function parsePublicBpeTokenizer(value: unknown): BrowserTokenizer {
  if (!isRecord(value)) return failBundle("BPE tokenizer metadata must be an object.");
  const { format, bos_id: bosId, eos_id: eosId, vocab_size: vocabularySize, merges } =
    value;
  if (
    format !== "archon-byte-bpe-v1" ||
    bosId !== 256 ||
    eosId !== 257 ||
    vocabularySize !== PUBLIC_BPE_CONFIG.vocabularySize ||
    !Array.isArray(merges) ||
    merges.length !== vocabularySize - 258
  ) {
    return failBundle("BPE tokenizer identity does not match the public pilot.");
  }
  const tokenBytes: Array<Uint8Array | undefined> = Array.from(
    { length: vocabularySize },
    () => undefined,
  );
  for (let byte = 0; byte < 256; byte += 1) {
    tokenBytes[byte] = new Uint8Array([byte]);
  }
  tokenBytes[bosId] = new Uint8Array();
  tokenBytes[eosId] = new Uint8Array();
  const verifiedMerges: Array<readonly [number, number, number]> = [];
  for (let index = 0; index < merges.length; index += 1) {
    const merge = merges[index];
    const expectedId = index + 258;
    if (
      !Array.isArray(merge) ||
      merge.length !== 3 ||
      merge.some((id) => !Number.isInteger(id)) ||
      merge[2] !== expectedId ||
      merge[0] >= expectedId ||
      merge[1] >= expectedId ||
      merge[0] === bosId ||
      merge[0] === eosId ||
      merge[1] === bosId ||
      merge[1] === eosId
    ) {
      return failBundle(`BPE merge ${index} is invalid or out of canonical order.`);
    }
    const left = tokenBytes[merge[0]];
    const right = tokenBytes[merge[1]];
    if (!left || !right) return failBundle(`BPE merge ${index} references an unknown ID.`);
    const combined = new Uint8Array(left.length + right.length);
    combined.set(left);
    combined.set(right, left.length);
    tokenBytes[expectedId] = combined;
    verifiedMerges.push([merge[0], merge[1], merge[2]]);
  }
  if (tokenBytes.some((bytes) => bytes === undefined)) {
    return failBundle("BPE tokenizer does not define every vocabulary ID.");
  }
  return Object.freeze({
    kind: "byte-bpe" as const,
    bosId,
    eosId,
    vocabularySize,
    merges: Object.freeze(verifiedMerges),
    tokenBytes: Object.freeze(tokenBytes as Uint8Array[]),
  });
}

export async function verifyAndLoadPublicBpeBundle(
  input: ArrayBuffer,
  expectation: PublicBpeBundleExpectation,
  onProfile?: (profile: PublicBpeBundleLoadProfile) => void,
): Promise<ArchonBrowserModel> {
  const profileStartedAt = onProfile ? performance.now() : null;
  const elapsedSince = (start: number | null) =>
    start === null ? 0 : performance.now() - start;
  const expectedPins = [
    PUBLIC_BPE_BUNDLE_PINS.reference,
    PUBLIC_BPE_BUNDLE_PINS.quantized,
  ];
  if (
    !expectedPins.some(
      (pin) =>
        pin.bytes === expectation.bytes &&
        pin.sha256 === expectation.sha256 &&
        pin.quantization === expectation.quantization,
    )
  ) {
    return failBundle("public BPE bundle is not one of the pinned downloadable files.");
  }
  if (
    !Number.isSafeInteger(expectation.bytes) ||
    expectation.bytes <= 0 ||
    expectation.bytes > MAX_BUNDLE_BYTES ||
    input.byteLength !== expectation.bytes
  ) {
    return failBundle("public BPE bundle length is invalid or exceeds one MiB.");
  }
  const bundleHashStartedAt = onProfile ? performance.now() : null;
  const bundleSha256 = await sha256(input);
  const bundleHashMs = elapsedSince(bundleHashStartedAt);
  if (bundleSha256 !== expectation.sha256) {
    return failBundle("public BPE bundle SHA-256 does not match its pinned manifest.");
  }

  const metadataStartedAt = onProfile ? performance.now() : null;
  const bytes = new Uint8Array(input);
  const view = new DataView(input);
  if (bytes.byteLength < 8) return failBundle("header prefix is truncated.");
  const headerLengthBigInt = view.getBigUint64(0, true);
  if (
    headerLengthBigInt === 0n ||
    headerLengthBigInt > 65_536n ||
    headerLengthBigInt > BigInt(bytes.byteLength - 8)
  ) {
    return failBundle("header length is invalid.");
  }
  const headerLength = Number(headerLengthBigInt);
  let headerValue: unknown;
  try {
    headerValue = JSON.parse(
      strictUtf8(
        bytes.subarray(8, 8 + headerLength),
        "header is not valid UTF-8.",
      ),
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith("Bundle verification failed:")
    ) {
      throw error;
    }
    return failBundle("header is not valid JSON.");
  }
  if (!isRecord(headerValue) || !isRecord(headerValue.__metadata__)) {
    return failBundle("public BPE header or metadata is missing.");
  }
  const metadata = headerValue.__metadata__;
  const quantization =
    expectation.quantization === "float32-reference"
      ? "float32-reference"
      : "symmetric-rowwise-int8-weight-only-v1";
  if (
    metadata.archon_format !== "archon-public-bpe-safetensors-v1" ||
    metadata.archon_source_checkpoint_sha256 !== PUBLIC_BPE_SOURCE_SHA256 ||
    metadata.archon_tokenizer_sha256 !== PUBLIC_BPE_TOKENIZER_SHA256 ||
    metadata.archon_parameter_count !== "94528" ||
    metadata.archon_seed !== "7331" ||
    metadata.archon_license !== "CC0-1.0" ||
    metadata.archon_quantization !== quantization ||
    metadata.archon_tied_aliases !== JSON.stringify(TIED_ALIASES) ||
    typeof metadata.archon_tokenizer_json !== "string" ||
    typeof metadata.archon_model_config !== "string"
  ) {
    return failBundle("public BPE model identity or quantization metadata is invalid.");
  }
  let configDocument: unknown;
  let tokenizerDocument: unknown;
  try {
    configDocument = JSON.parse(metadata.archon_model_config);
    tokenizerDocument = JSON.parse(metadata.archon_tokenizer_json);
  } catch {
    return failBundle("model configuration or tokenizer metadata is invalid JSON.");
  }
  const expectedConfig = {
    layers: PUBLIC_BPE_CONFIG.layers,
    hidden_size: PUBLIC_BPE_CONFIG.hiddenSize,
    intermediate_size: PUBLIC_BPE_CONFIG.intermediateSize,
    attention_heads: PUBLIC_BPE_CONFIG.attentionHeads,
    key_value_heads: PUBLIC_BPE_CONFIG.keyValueHeads,
    head_dimension: PUBLIC_BPE_CONFIG.headDimension,
    vocabulary_size: PUBLIC_BPE_CONFIG.vocabularySize,
    context_length: PUBLIC_BPE_CONFIG.contextLength,
    rope_base: PUBLIC_BPE_CONFIG.ropeBase,
    rms_norm_eps: PUBLIC_BPE_CONFIG.rmsNormEpsilon,
  };
  if (canonicalJson(configDocument) !== canonicalJson(expectedConfig)) {
    return failBundle("public BPE architecture dimensions do not match the pinned model.");
  }
  const tokenizerBytes = new TextEncoder().encode(metadata.archon_tokenizer_json);
  const tokenizerBuffer = tokenizerBytes.buffer.slice(
    tokenizerBytes.byteOffset,
    tokenizerBytes.byteOffset + tokenizerBytes.byteLength,
  ) as ArrayBuffer;
  if ((await sha256(tokenizerBuffer)) !== PUBLIC_BPE_TOKENIZER_SHA256) {
    return failBundle("embedded BPE tokenizer digest does not match the source.");
  }
  const tokenizer = parsePublicBpeTokenizer(tokenizerDocument);

  const expectedShapes = publicBpeTensorShapes();
  const expectedNames: string[] = [];
  for (const [name, shape] of expectedShapes) {
    expectedNames.push(name);
    if (
      expectation.quantization ===
        "symmetric-rowwise-int8-weight-only-v1" &&
      shape.length === 2
    ) {
      expectedNames.push(`${name}.scale`);
    }
  }
  const actualNames = Object.keys(headerValue)
    .filter((name) => name !== "__metadata__")
    .sort();
  const sortedExpectedNames = expectedNames.sort();
  if (
    actualNames.length !== sortedExpectedNames.length ||
    actualNames.some((name, index) => name !== sortedExpectedNames[index])
  ) {
    return failBundle("public BPE tensor names do not match the pinned architecture.");
  }

  const dataStart = 8 + headerLength;
  const payloadBytes = bytes.byteLength - dataStart;
  const intervals: Array<{ start: number; end: number; name: string }> = [];
  const tensorEntries = new Map<string, { entry: Record<string, unknown>; shape: readonly number[] }>();
  for (const [name, shape] of expectedShapes) {
    const entry = headerValue[name];
    if (!isRecord(entry) || canonicalJson(entry.shape) !== canonicalJson(shape)) {
      return failBundle(`tensor ${name} has an unexpected shape.`);
    }
    const offsets = entry.data_offsets;
    if (
      !Array.isArray(offsets) ||
      offsets.length !== 2 ||
      !offsets.every((offset) => Number.isSafeInteger(offset) && offset >= 0)
    ) {
      return failBundle(`tensor ${name} has invalid offsets.`);
    }
    const [start, end] = offsets as [number, number];
    const isMatrix = shape.length === 2;
    const expectedDtype =
      expectation.quantization ===
        "symmetric-rowwise-int8-weight-only-v1" &&
      isMatrix
        ? "I8"
        : "F32";
    const elementBytes = expectedDtype === "I8" ? 1 : 4;
    const expectedBytes = shape.reduce((product, dimension) => product * dimension, elementBytes);
    if (
      entry.dtype !== expectedDtype ||
      end - start !== expectedBytes ||
      end > payloadBytes
    ) {
      return failBundle(`tensor ${name} has an invalid dtype or data range.`);
    }
    intervals.push({ start, end, name });
    tensorEntries.set(name, { entry, shape });
    if (isMatrix && expectation.quantization !== "float32-reference") {
      const scaleName = `${name}.scale`;
      const scaleEntry = headerValue[scaleName];
      if (
        !isRecord(scaleEntry) ||
        scaleEntry.dtype !== "F32" ||
        canonicalJson(scaleEntry.shape) !== canonicalJson([shape[0]])
      ) {
        return failBundle(`tensor scales for ${name} have an invalid shape or dtype.`);
      }
      const scaleOffsets = scaleEntry.data_offsets;
      if (
        !Array.isArray(scaleOffsets) ||
        scaleOffsets.length !== 2 ||
        !scaleOffsets.every(
          (offset) => Number.isSafeInteger(offset) && offset >= 0,
        )
      ) {
        return failBundle(`tensor scales for ${name} have invalid offsets.`);
      }
      const [scaleStart, scaleEnd] = scaleOffsets as [number, number];
      if (
        scaleEnd - scaleStart !== shape[0] * 4 ||
        scaleEnd > payloadBytes
      ) {
        return failBundle(`tensor scales for ${name} have invalid data ranges.`);
      }
      intervals.push({ start: scaleStart, end: scaleEnd, name: scaleName });
      tensorEntries.set(scaleName, {
        entry: scaleEntry,
        shape: [shape[0]],
      });
    }
  }
  let cursor = 0;
  for (const interval of [...intervals].sort((left, right) => left.start - right.start)) {
    if (interval.start !== cursor) {
      return failBundle(`tensor data has a gap or overlap before ${interval.name}.`);
    }
    cursor = interval.end;
  }
  if (cursor !== payloadBytes) {
    return failBundle("tensor payload length does not match the declared tensors.");
  }

  const metadataAndTensorLayoutValidationMs =
    elapsedSince(metadataStartedAt);
  const tensorLoadStartedAt = onProfile ? performance.now() : null;
  const tensors = new Map<string, BrowserTensor>();
  const readF32 = (name: string, shape: readonly number[]): Float32Array => {
    const item = tensorEntries.get(name);
    if (!item) return failBundle(`tensor ${name} is missing.`);
    const [start, end] = item.entry.data_offsets as [number, number];
    const offset = dataStart + start;
    const count = (end - start) / 4;
    const result = new Float32Array(count);
    for (let index = 0; index < count; index += 1) {
      const value = view.getFloat32(offset + index * 4, true);
      if (!Number.isFinite(value)) {
        return failBundle(`tensor ${name} contains a non-finite value.`);
      }
      result[index] = value;
    }
    if (canonicalJson(item.shape) !== canonicalJson(shape)) {
      return failBundle(`tensor ${name} shape changed while loading.`);
    }
    return result;
  };
  for (const [name, shape] of expectedShapes) {
    if (
      expectation.quantization ===
        "symmetric-rowwise-int8-weight-only-v1" &&
      shape.length === 2
    ) {
      const item = tensorEntries.get(name);
      const scaleItem = tensorEntries.get(`${name}.scale`);
      if (!item || !scaleItem) return failBundle(`tensor ${name} scales are missing.`);
      const [start, end] = item.entry.data_offsets as [number, number];
      const values = new Int8Array(
        input.slice(dataStart + start, dataStart + end),
      );
      const scales = readF32(`${name}.scale`, [shape[0]]);
      if (scales.some((scale) => scale <= 0)) {
        return failBundle(`tensor ${name} has a non-positive quantization scale.`);
      }
      tensors.set(name, Object.freeze({ kind: "rowwise-int8", values, scales }));
    } else {
      tensors.set(name, readF32(name, shape));
    }
  }
  let modelTensorArrayBytes = 0;
  for (const tensor of tensors.values()) {
    modelTensorArrayBytes +=
      tensor instanceof Float32Array
        ? tensor.byteLength
        : tensor.values.byteLength + tensor.scales.byteLength;
  }
  const tokenizerTokenArrayBytes =
    tokenizer.kind === "byte-bpe"
      ? tokenizer.tokenBytes.reduce(
          (total, tokenBytes) => total + tokenBytes.byteLength,
          0,
        )
      : 0;
  if (onProfile && profileStartedAt !== null) {
    const tensorLoadAndFiniteValidationMs = elapsedSince(tensorLoadStartedAt);
    const totalMs = elapsedSince(profileStartedAt);
    onProfile(
      Object.freeze({
        preflightChecksMs:
          totalMs -
          bundleHashMs -
          metadataAndTensorLayoutValidationMs -
          tensorLoadAndFiniteValidationMs,
        bundleHashMs,
        metadataAndTensorLayoutValidationMs,
        tensorLoadAndFiniteValidationMs,
        totalMs,
        inputBytes: input.byteLength,
        modelTensorArrayBytes,
        tokenizerTokenArrayBytes,
      }),
    );
  }
  return Object.freeze({
    tensors,
    bundleSha256,
    sourceCheckpointSha256: PUBLIC_BPE_SOURCE_SHA256,
    seed: 7331 as const,
    config: PUBLIC_BPE_CONFIG,
    tokenizer,
    maxGeneratedTokens: 16,
    quantization:
      expectation.quantization === "float32-reference"
        ? ("float32" as const)
        : ("symmetric-rowwise-int8-weight-only-v1" as const),
  });
}

function requiredTensor(model: ArchonBrowserModel, name: string): BrowserTensor {
  const value = model.tensors.get(name);
  if (!value) throw new Error(`Verified model is missing tensor ${name}.`);
  return value;
}

function requiredFloatTensor(model: ArchonBrowserModel, name: string): Float32Array {
  const value = requiredTensor(model, name);
  if (!(value instanceof Float32Array)) {
    throw new Error(`Verified model tensor ${name} must be F32.`);
  }
  return value;
}

function linear(
  input: Float32Array,
  rowCount: number,
  inputWidth: number,
  outputWidth: number,
  weight: BrowserTensor,
): Float32Array {
  return computeLinearCpu(input, rowCount, inputWidth, outputWidth, weight);
}

export function computeLinearCpu(
  input: Float32Array,
  rowCount: number,
  inputWidth: number,
  outputWidth: number,
  weight: BrowserTensor,
): Float32Array {
  const output = new Float32Array(rowCount * outputWidth);
  for (let row = 0; row < rowCount; row += 1) {
    const inputOffset = row * inputWidth;
    for (let outputIndex = 0; outputIndex < outputWidth; outputIndex += 1) {
      const weightOffset = outputIndex * inputWidth;
      if (weight instanceof Float32Array && weight.length !== outputWidth * inputWidth) {
        throw new Error("F32 projection dimensions do not match the model.");
      }
      if (
        !(weight instanceof Float32Array) &&
        (weight.values.length !== outputWidth * inputWidth ||
          weight.scales.length !== outputWidth)
      ) {
        throw new Error("INT8 projection dimensions do not match the model.");
      }
      let sum = 0;
      for (let inputIndex = 0; inputIndex < inputWidth; inputIndex += 1) {
        const weightValue =
          weight instanceof Float32Array
            ? weight[weightOffset + inputIndex]
            : Math.fround(
                weight.values[weightOffset + inputIndex] *
                  weight.scales[outputIndex],
              );
        sum = Math.fround(
          sum +
            input[inputOffset + inputIndex] *
              weightValue,
        );
      }
      output[row * outputWidth + outputIndex] = sum;
    }
  }
  return output;
}

function rmsNorm(
  input: Float32Array,
  rowCount: number,
  width: number,
  weight: Float32Array,
  epsilon: number,
): Float32Array {
  const output = new Float32Array(input.length);
  for (let row = 0; row < rowCount; row += 1) {
    const offset = row * width;
    let sumSquares = 0;
    for (let index = 0; index < width; index += 1) {
      const value = input[offset + index];
      sumSquares = Math.fround(sumSquares + Math.fround(value * value));
    }
    const mean = Math.fround(sumSquares / width);
    const scale = Math.fround(
      1 / Math.sqrt(Math.fround(mean + epsilon)),
    );
    for (let index = 0; index < width; index += 1) {
      output[offset + index] = Math.fround(
        Math.fround(input[offset + index] * scale) * weight[index],
      );
    }
  }
  return output;
}

function applyRotary(
  values: Float32Array,
  rowCount: number,
  headCount: number,
  positionOffset: number,
  headDimension: number,
  ropeBase: number,
): void {
  for (let row = 0; row < rowCount; row += 1) {
    const position = positionOffset + row;
    for (let head = 0; head < headCount; head += 1) {
      const baseOffset = (row * headCount + head) * headDimension;
      for (let pair = 0; pair < headDimension / 2; pair += 1) {
        const inverseFrequency = Math.fround(
          1 / Math.pow(ropeBase, (pair * 2) / headDimension),
        );
        const angle = Math.fround(position * inverseFrequency);
        const cosine = Math.fround(Math.cos(angle));
        const sine = Math.fround(Math.sin(angle));
        const evenIndex = baseOffset + pair * 2;
        const oddIndex = evenIndex + 1;
        const even = values[evenIndex];
        const odd = values[oddIndex];
        values[evenIndex] = Math.fround(
          Math.fround(even * cosine) - Math.fround(odd * sine),
        );
        values[oddIndex] = Math.fround(
          Math.fround(even * sine) + Math.fround(odd * cosine),
        );
      }
    }
  }
}

function newLayerCaches(
  sequenceLength: number,
  config: BrowserRuntimeConfig,
): LayerCache[] {
  return Array.from({ length: config.layers }, () => ({
    keys: new Float32Array(
      config.contextLength * config.keyValueHeads * config.headDimension,
    ),
    values: new Float32Array(
      config.contextLength * config.keyValueHeads * config.headDimension,
    ),
    length: sequenceLength,
  }));
}

function embeddingValue(
  embedding: BrowserTensor,
  index: number,
  row: number,
): number {
  return embedding instanceof Float32Array
    ? embedding[index]
    : Math.fround(embedding.values[index] * embedding.scales[row]);
}

function buildEmbeddingRows(
  tokenIds: readonly number[],
  embedding: BrowserTensor,
  config: BrowserRuntimeConfig,
): Float32Array {
  const output = new Float32Array(tokenIds.length * config.hiddenSize);
  for (let row = 0; row < tokenIds.length; row += 1) {
    const tokenId = tokenIds[row];
    if (
      !Number.isInteger(tokenId) ||
      tokenId < 0 ||
      tokenId >= config.vocabularySize
    ) {
      throw new Error("Prompt produced an out-of-range token ID.");
    }
    for (let index = 0; index < config.hiddenSize; index += 1) {
      const tensorIndex = tokenId * config.hiddenSize + index;
      output[row * config.hiddenSize + index] = embeddingValue(
        embedding,
        tensorIndex,
        tokenId,
      );
    }
  }
  return output;
}

function cachePrefill(
  cache: LayerCache,
  keys: Float32Array,
  values: Float32Array,
  sequenceLength: number,
  config: BrowserRuntimeConfig,
): void {
  const width = config.keyValueHeads * config.headDimension;
  cache.keys.set(keys.subarray(0, sequenceLength * width), 0);
  cache.values.set(values.subarray(0, sequenceLength * width), 0);
  cache.length = sequenceLength;
}

function causalAttentionPrefill(
  queries: Float32Array,
  cache: LayerCache,
  sequenceLength: number,
  config: BrowserRuntimeConfig,
): Float32Array {
  const output = new Float32Array(sequenceLength * config.hiddenSize);
  const groups = config.attentionHeads / config.keyValueHeads;
  const scale = 1 / Math.sqrt(config.headDimension);
  for (let position = 0; position < sequenceLength; position += 1) {
    for (let queryHead = 0; queryHead < config.attentionHeads; queryHead += 1) {
      const queryOffset =
        (position * config.attentionHeads + queryHead) * config.headDimension;
      const keyValueHead = Math.floor(queryHead / groups);
      const scores = new Float32Array(position + 1);
      let maxScore = Number.NEGATIVE_INFINITY;
      for (let keyPosition = 0; keyPosition <= position; keyPosition += 1) {
        const keyOffset =
          (keyPosition * config.keyValueHeads + keyValueHead) *
          config.headDimension;
        let dot = 0;
        for (let dimension = 0; dimension < config.headDimension; dimension += 1) {
          dot = Math.fround(
            dot +
              queries[queryOffset + dimension] *
                cache.keys[keyOffset + dimension],
          );
        }
        const score = Math.fround(dot * scale);
        scores[keyPosition] = score;
        maxScore = Math.max(maxScore, score);
      }
      let denominator = 0;
      for (let keyPosition = 0; keyPosition <= position; keyPosition += 1) {
        scores[keyPosition] = Math.fround(
          Math.exp(scores[keyPosition] - maxScore),
        );
        denominator = Math.fround(denominator + scores[keyPosition]);
      }
      for (let dimension = 0; dimension < config.headDimension; dimension += 1) {
        let value = 0;
        for (let keyPosition = 0; keyPosition <= position; keyPosition += 1) {
          const valueOffset =
            (keyPosition * config.keyValueHeads + keyValueHead) *
            config.headDimension;
          const probability = Math.fround(
            scores[keyPosition] / denominator,
          );
          value = Math.fround(
            value +
              probability * cache.values[valueOffset + dimension],
          );
        }
        output[queryOffset + dimension] = value;
      }
    }
  }
  return output;
}

function causalAttentionStep(
  query: Float32Array,
  cache: LayerCache,
  config: BrowserRuntimeConfig,
): Float32Array {
  const output = new Float32Array(config.hiddenSize);
  const groups = config.attentionHeads / config.keyValueHeads;
  const scale = 1 / Math.sqrt(config.headDimension);
  for (let queryHead = 0; queryHead < config.attentionHeads; queryHead += 1) {
    const queryOffset = queryHead * config.headDimension;
    const keyValueHead = Math.floor(queryHead / groups);
    const scores = new Float32Array(cache.length);
    let maxScore = Number.NEGATIVE_INFINITY;
    for (let keyPosition = 0; keyPosition < cache.length; keyPosition += 1) {
      const keyOffset =
        (keyPosition * config.keyValueHeads + keyValueHead) *
        config.headDimension;
      let dot = 0;
      for (let dimension = 0; dimension < config.headDimension; dimension += 1) {
        dot = Math.fround(
          dot +
            query[queryOffset + dimension] *
              cache.keys[keyOffset + dimension],
        );
      }
      const score = Math.fround(dot * scale);
      scores[keyPosition] = score;
      maxScore = Math.max(maxScore, score);
    }
    let denominator = 0;
    for (let keyPosition = 0; keyPosition < cache.length; keyPosition += 1) {
      scores[keyPosition] = Math.fround(
        Math.exp(scores[keyPosition] - maxScore),
      );
      denominator = Math.fround(denominator + scores[keyPosition]);
    }
    for (let dimension = 0; dimension < config.headDimension; dimension += 1) {
      let value = 0;
      for (let keyPosition = 0; keyPosition < cache.length; keyPosition += 1) {
        const valueOffset =
          (keyPosition * config.keyValueHeads + keyValueHead) *
          config.headDimension;
        const probability = Math.fround(scores[keyPosition] / denominator);
        value = Math.fround(
          value + probability * cache.values[valueOffset + dimension],
        );
      }
      output[queryOffset + dimension] = value;
    }
  }
  return output;
}

function blockNames(layer: number) {
  const prefix = `blocks.${layer}`;
  return {
    attentionNorm: `${prefix}.attention_norm.weight`,
    query: `${prefix}.attention.query_projection.weight`,
    key: `${prefix}.attention.key_projection.weight`,
    value: `${prefix}.attention.value_projection.weight`,
    attentionOutput: `${prefix}.attention.output_projection.weight`,
    feedForwardNorm: `${prefix}.feed_forward_norm.weight`,
    gate: `${prefix}.feed_forward.gate_projection.weight`,
    up: `${prefix}.feed_forward.up_projection.weight`,
    down: `${prefix}.feed_forward.down_projection.weight`,
  };
}

function addResidual(left: Float32Array, right: Float32Array): Float32Array {
  const output = new Float32Array(left.length);
  for (let index = 0; index < left.length; index += 1) {
    output[index] = Math.fround(left[index] + right[index]);
  }
  return output;
}

function feedForward(
  model: ArchonBrowserModel,
  values: Float32Array,
  rowCount: number,
  names: ReturnType<typeof blockNames>,
): Float32Array {
  const normalized = rmsNorm(
    values,
    rowCount,
    model.config.hiddenSize,
    requiredFloatTensor(model, names.feedForwardNorm),
    model.config.rmsNormEpsilon,
  );
  const gate = linear(
    normalized,
    rowCount,
    model.config.hiddenSize,
    model.config.intermediateSize,
    requiredTensor(model, names.gate),
  );
  const up = linear(
    normalized,
    rowCount,
    model.config.hiddenSize,
    model.config.intermediateSize,
    requiredTensor(model, names.up),
  );
  for (let index = 0; index < gate.length; index += 1) {
    const value = gate[index];
    const silu = Math.fround(value / (1 + Math.exp(-value)));
    gate[index] = Math.fround(silu * up[index]);
  }
  return linear(
    gate,
    rowCount,
    model.config.intermediateSize,
    model.config.hiddenSize,
    requiredTensor(model, names.down),
  );
}

function prefill(model: ArchonBrowserModel, tokenIds: readonly number[]) {
  let values = buildEmbeddingRows(
    tokenIds,
    requiredTensor(model, "token_embedding.weight"),
    model.config,
  );
  const sequenceLength = tokenIds.length;
  if (sequenceLength > model.config.contextLength) {
    throw new Error("Prompt exceeds the configured model context.");
  }
  const caches = newLayerCaches(sequenceLength, model.config);
  for (let layer = 0; layer < model.config.layers; layer += 1) {
    const names = blockNames(layer);
    const normalized = rmsNorm(
      values,
      sequenceLength,
      model.config.hiddenSize,
      requiredFloatTensor(model, names.attentionNorm),
      model.config.rmsNormEpsilon,
    );
    const queries = linear(
      normalized,
      sequenceLength,
      model.config.hiddenSize,
      model.config.attentionHeads * model.config.headDimension,
      requiredTensor(model, names.query),
    );
    const keys = linear(
      normalized,
      sequenceLength,
      model.config.hiddenSize,
      model.config.keyValueHeads * model.config.headDimension,
      requiredTensor(model, names.key),
    );
    const layerValues = linear(
      normalized,
      sequenceLength,
      model.config.hiddenSize,
      model.config.keyValueHeads * model.config.headDimension,
      requiredTensor(model, names.value),
    );
    applyRotary(
      queries,
      sequenceLength,
      model.config.attentionHeads,
      0,
      model.config.headDimension,
      model.config.ropeBase,
    );
    applyRotary(
      keys,
      sequenceLength,
      model.config.keyValueHeads,
      0,
      model.config.headDimension,
      model.config.ropeBase,
    );
    cachePrefill(caches[layer], keys, layerValues, sequenceLength, model.config);
    const attended = causalAttentionPrefill(
      queries,
      caches[layer],
      sequenceLength,
      model.config,
    );
    const projected = linear(
      attended,
      sequenceLength,
      model.config.hiddenSize,
      model.config.hiddenSize,
      requiredTensor(model, names.attentionOutput),
    );
    values = addResidual(values, projected);
    values = addResidual(
      values,
      feedForward(model, values, sequenceLength, names),
    );
  }
  return {
    caches,
    logits: logitsForHidden(
      model,
      values.subarray((sequenceLength - 1) * model.config.hiddenSize),
    ),
  };
}

function logitsForHidden(
  model: ArchonBrowserModel,
  hidden: Float32Array,
): Float32Array {
  const normalized = rmsNorm(
    hidden,
    1,
    model.config.hiddenSize,
    requiredFloatTensor(model, "final_norm.weight"),
    model.config.rmsNormEpsilon,
  );
  return linear(
    normalized,
    1,
    model.config.hiddenSize,
    model.config.vocabularySize,
    requiredTensor(model, "token_embedding.weight"),
  );
}

function step(
  model: ArchonBrowserModel,
  tokenId: number,
  caches: LayerCache[],
): Float32Array {
  let values = buildEmbeddingRows(
    [tokenId],
    requiredTensor(model, "token_embedding.weight"),
    model.config,
  );
  for (let layer = 0; layer < model.config.layers; layer += 1) {
    const names = blockNames(layer);
    const cache = caches[layer];
    if (cache.length >= model.config.contextLength) {
      throw new Error("Generation would exceed the configured context length.");
    }
    const position = cache.length;
    const normalized = rmsNorm(
      values,
      1,
      model.config.hiddenSize,
      requiredFloatTensor(model, names.attentionNorm),
      model.config.rmsNormEpsilon,
    );
    const query = linear(
      normalized,
      1,
      model.config.hiddenSize,
      model.config.attentionHeads * model.config.headDimension,
      requiredTensor(model, names.query),
    );
    const key = linear(
      normalized,
      1,
      model.config.hiddenSize,
      model.config.keyValueHeads * model.config.headDimension,
      requiredTensor(model, names.key),
    );
    const layerValue = linear(
      normalized,
      1,
      model.config.hiddenSize,
      model.config.keyValueHeads * model.config.headDimension,
      requiredTensor(model, names.value),
    );
    applyRotary(
      query,
      1,
      model.config.attentionHeads,
      position,
      model.config.headDimension,
      model.config.ropeBase,
    );
    applyRotary(
      key,
      1,
      model.config.keyValueHeads,
      position,
      model.config.headDimension,
      model.config.ropeBase,
    );
    const offset = position * model.config.keyValueHeads * model.config.headDimension;
    cache.keys.set(key, offset);
    cache.values.set(layerValue, offset);
    cache.length += 1;
    const attended = causalAttentionStep(query, cache, model.config);
    const projected = linear(
      attended,
      1,
      model.config.hiddenSize,
      model.config.hiddenSize,
      requiredTensor(model, names.attentionOutput),
    );
    values = addResidual(values, projected);
    values = addResidual(values, feedForward(model, values, 1, names));
  }
  return logitsForHidden(model, values);
}

export type WebGpuGenerationReport = {
  readonly backendStatus:
    | "actual-dispatch-parity-passed"
    | "cpu-fallback"
    | "unavailable";
  readonly actualBackend: string;
  readonly fallbackReason: string | null;
  readonly initializationMs: number | null;
  readonly compiledPipelineCount: number;
  readonly pipelineCompileMs: number;
  readonly inputUploadMs: number;
  readonly weightUploadMs: number;
  readonly dispatchWaitMs: number;
  readonly readbackMs: number;
  readonly dispatchCount: number;
  readonly weightTileCount: number;
  readonly verifiedProjectionCount: number;
  readonly maxAbsoluteDifference: number;
  readonly maxRelativeDifference: number;
  readonly finalLogitsMaxAbsoluteDifference: number;
  readonly finalLogitsMaxRelativeDifference: number;
  readonly maxTransientBufferBytes: number;
  readonly tolerance: typeof WEBGPU_LINEAR_TOLERANCE;
  readonly cachedWeightBufferBytes: number;
  readonly generationWallMs: number;
};

export type WebGpuGenerationOptions = {
  readonly maxGeneratedTokens?: number;
  readonly backend?: WebGpuLinearBackend;
};

type VerifiedLinearState = {
  backend: WebGpuLinearBackend | null;
  backendStatus: "active" | "cpu-fallback" | "unavailable";
  fallbackReason: string | null;
  initializationMs: number | null;
  dispatchCount: number;
  weightTileCount: number;
  verifiedProjectionCount: number;
  maxAbsoluteDifference: number;
  maxRelativeDifference: number;
  finalLogitsMaxAbsoluteDifference: number;
  finalLogitsMaxRelativeDifference: number;
  lastProjectionMaxAbsoluteDifference: number;
  lastProjectionMaxRelativeDifference: number;
  maxCachedWeightBufferBytes: number;
  maxTransientBufferBytes: number;
  timings: WebGpuLinearTimings;
};

function createVerifiedLinearState(
  backend: WebGpuLinearBackend | null,
  fallbackReason: string | null,
): VerifiedLinearState {
  return {
    backend,
    backendStatus: backend ? "active" : "unavailable",
    fallbackReason,
    initializationMs: backend?.initializationMs ?? null,
    dispatchCount: 0,
    weightTileCount: 0,
    verifiedProjectionCount: 0,
    maxAbsoluteDifference: 0,
    maxRelativeDifference: 0,
    finalLogitsMaxAbsoluteDifference: 0,
    finalLogitsMaxRelativeDifference: 0,
    lastProjectionMaxAbsoluteDifference: 0,
    lastProjectionMaxRelativeDifference: 0,
    maxCachedWeightBufferBytes: 0,
    maxTransientBufferBytes: 0,
    timings: {
      pipelineCompileMs: 0,
      inputUploadMs: 0,
      weightUploadMs: 0,
      dispatchWaitMs: 0,
      readbackMs: 0,
    },
  };
}

function disableGpuPath(state: VerifiedLinearState, reason: string): void {
  if (state.backendStatus === "active") {
    state.backendStatus = "cpu-fallback";
    state.fallbackReason = reason;
    state.backend?.destroy();
    state.backend = null;
  }
}

async function verifiedLinear(
  input: Float32Array,
  rowCount: number,
  inputWidth: number,
  outputWidth: number,
  weight: BrowserTensor,
  state: VerifiedLinearState,
): Promise<Float32Array> {
  const cpuOutput = linear(
    input,
    rowCount,
    inputWidth,
    outputWidth,
    weight,
  );
  validateFiniteLinearValues(cpuOutput, "CPU reference projection");
  if (state.backendStatus !== "active" || !state.backend) return cpuOutput;
  try {
    const gpuResult = await state.backend.linear(
      input,
      rowCount,
      inputWidth,
      outputWidth,
      weight,
    );
    state.dispatchCount += 1;
    state.weightTileCount += gpuResult.weightTileCount;
    state.maxCachedWeightBufferBytes = Math.max(
      state.maxCachedWeightBufferBytes,
      state.backend.cachedWeightBufferBytes,
    );
    state.timings.pipelineCompileMs += gpuResult.timings.pipelineCompileMs;
    state.timings.inputUploadMs += gpuResult.timings.inputUploadMs;
    state.timings.weightUploadMs += gpuResult.timings.weightUploadMs;
    state.timings.dispatchWaitMs += gpuResult.timings.dispatchWaitMs;
    state.timings.readbackMs += gpuResult.timings.readbackMs;
    let parityPassed = gpuResult.output.length === cpuOutput.length;
    let projectionMaxAbsoluteDifference = 0;
    let projectionMaxRelativeDifference = 0;
    for (let index = 0; parityPassed && index < cpuOutput.length; index += 1) {
      const absoluteDifference = Math.abs(gpuResult.output[index] - cpuOutput[index]);
      const relativeDifference =
        absoluteDifference / Math.max(Math.abs(cpuOutput[index]), 1e-12);
      projectionMaxAbsoluteDifference = Math.max(
        projectionMaxAbsoluteDifference,
        absoluteDifference,
      );
      projectionMaxRelativeDifference = Math.max(
        projectionMaxRelativeDifference,
        relativeDifference,
      );
      state.maxAbsoluteDifference = Math.max(
        state.maxAbsoluteDifference,
        absoluteDifference,
      );
      state.maxRelativeDifference = Math.max(
        state.maxRelativeDifference,
        relativeDifference,
      );
      if (
        absoluteDifference >
        WEBGPU_LINEAR_TOLERANCE.absolute +
          WEBGPU_LINEAR_TOLERANCE.relative * Math.abs(cpuOutput[index])
      ) {
        parityPassed = false;
      }
    }
    state.lastProjectionMaxAbsoluteDifference =
      projectionMaxAbsoluteDifference;
    state.lastProjectionMaxRelativeDifference =
      projectionMaxRelativeDifference;
    state.maxTransientBufferBytes = Math.max(
      state.maxTransientBufferBytes,
      gpuResult.transientBufferBytes,
    );
    if (!parityPassed) {
      disableGpuPath(
        state,
        "A WGSL projection exceeded the preregistered absolute/relative CPU parity tolerance.",
      );
      return cpuOutput;
    }
    state.verifiedProjectionCount += 1;
    return gpuResult.output;
  } catch (error) {
    disableGpuPath(
      state,
      error instanceof Error ? error.message : "WebGPU projection failed.",
    );
    return cpuOutput;
  }
}

async function feedForwardWithWebGpu(
  model: ArchonBrowserModel,
  values: Float32Array,
  rowCount: number,
  names: ReturnType<typeof blockNames>,
  state: VerifiedLinearState,
): Promise<Float32Array> {
  const normalized = rmsNorm(
    values,
    rowCount,
    model.config.hiddenSize,
    requiredFloatTensor(model, names.feedForwardNorm),
    model.config.rmsNormEpsilon,
  );
  const gate = await verifiedLinear(
    normalized,
    rowCount,
    model.config.hiddenSize,
    model.config.intermediateSize,
    requiredTensor(model, names.gate),
    state,
  );
  const up = await verifiedLinear(
    normalized,
    rowCount,
    model.config.hiddenSize,
    model.config.intermediateSize,
    requiredTensor(model, names.up),
    state,
  );
  for (let index = 0; index < gate.length; index += 1) {
    const value = gate[index];
    const silu = Math.fround(value / (1 + Math.exp(-value)));
    gate[index] = Math.fround(silu * up[index]);
  }
  return verifiedLinear(
    gate,
    rowCount,
    model.config.intermediateSize,
    model.config.hiddenSize,
    requiredTensor(model, names.down),
    state,
  );
}

async function prefillWithWebGpu(
  model: ArchonBrowserModel,
  tokenIds: readonly number[],
  state: VerifiedLinearState,
) {
  let values = buildEmbeddingRows(
    tokenIds,
    requiredTensor(model, "token_embedding.weight"),
    model.config,
  );
  const sequenceLength = tokenIds.length;
  if (sequenceLength > model.config.contextLength) {
    throw new Error("Prompt exceeds the configured model context.");
  }
  const caches = newLayerCaches(sequenceLength, model.config);
  for (let layer = 0; layer < model.config.layers; layer += 1) {
    const names = blockNames(layer);
    const normalized = rmsNorm(
      values,
      sequenceLength,
      model.config.hiddenSize,
      requiredFloatTensor(model, names.attentionNorm),
      model.config.rmsNormEpsilon,
    );
    const queries = await verifiedLinear(
      normalized,
      sequenceLength,
      model.config.hiddenSize,
      model.config.attentionHeads * model.config.headDimension,
      requiredTensor(model, names.query),
      state,
    );
    const keys = await verifiedLinear(
      normalized,
      sequenceLength,
      model.config.hiddenSize,
      model.config.keyValueHeads * model.config.headDimension,
      requiredTensor(model, names.key),
      state,
    );
    const layerValues = await verifiedLinear(
      normalized,
      sequenceLength,
      model.config.hiddenSize,
      model.config.keyValueHeads * model.config.headDimension,
      requiredTensor(model, names.value),
      state,
    );
    applyRotary(
      queries,
      sequenceLength,
      model.config.attentionHeads,
      0,
      model.config.headDimension,
      model.config.ropeBase,
    );
    applyRotary(
      keys,
      sequenceLength,
      model.config.keyValueHeads,
      0,
      model.config.headDimension,
      model.config.ropeBase,
    );
    cachePrefill(caches[layer], keys, layerValues, sequenceLength, model.config);
    const attended = causalAttentionPrefill(
      queries,
      caches[layer],
      sequenceLength,
      model.config,
    );
    const projected = await verifiedLinear(
      attended,
      sequenceLength,
      model.config.hiddenSize,
      model.config.hiddenSize,
      requiredTensor(model, names.attentionOutput),
      state,
    );
    values = addResidual(values, projected);
    values = addResidual(
      values,
      await feedForwardWithWebGpu(
        model,
        values,
        sequenceLength,
        names,
        state,
      ),
    );
  }
  return {
    caches,
    logits: await logitsForHiddenWithWebGpu(
      model,
      values.subarray((sequenceLength - 1) * model.config.hiddenSize),
      state,
    ),
  };
}

async function logitsForHiddenWithWebGpu(
  model: ArchonBrowserModel,
  hidden: Float32Array,
  state: VerifiedLinearState,
): Promise<Float32Array> {
  const normalized = rmsNorm(
    hidden,
    1,
    model.config.hiddenSize,
    requiredFloatTensor(model, "final_norm.weight"),
    model.config.rmsNormEpsilon,
  );
  const logits = await verifiedLinear(
    normalized,
    1,
    model.config.hiddenSize,
    model.config.vocabularySize,
    requiredTensor(model, "token_embedding.weight"),
    state,
  );
  state.finalLogitsMaxAbsoluteDifference =
    state.lastProjectionMaxAbsoluteDifference;
  state.finalLogitsMaxRelativeDifference =
    state.lastProjectionMaxRelativeDifference;
  return logits;
}

async function stepWithWebGpu(
  model: ArchonBrowserModel,
  tokenId: number,
  caches: LayerCache[],
  state: VerifiedLinearState,
): Promise<Float32Array> {
  let values = buildEmbeddingRows(
    [tokenId],
    requiredTensor(model, "token_embedding.weight"),
    model.config,
  );
  for (let layer = 0; layer < model.config.layers; layer += 1) {
    const names = blockNames(layer);
    const cache = caches[layer];
    if (cache.length >= model.config.contextLength) {
      throw new Error("Generation would exceed the configured context length.");
    }
    const position = cache.length;
    const normalized = rmsNorm(
      values,
      1,
      model.config.hiddenSize,
      requiredFloatTensor(model, names.attentionNorm),
      model.config.rmsNormEpsilon,
    );
    const query = await verifiedLinear(
      normalized,
      1,
      model.config.hiddenSize,
      model.config.attentionHeads * model.config.headDimension,
      requiredTensor(model, names.query),
      state,
    );
    const key = await verifiedLinear(
      normalized,
      1,
      model.config.hiddenSize,
      model.config.keyValueHeads * model.config.headDimension,
      requiredTensor(model, names.key),
      state,
    );
    const layerValue = await verifiedLinear(
      normalized,
      1,
      model.config.hiddenSize,
      model.config.keyValueHeads * model.config.headDimension,
      requiredTensor(model, names.value),
      state,
    );
    applyRotary(
      query,
      1,
      model.config.attentionHeads,
      position,
      model.config.headDimension,
      model.config.ropeBase,
    );
    applyRotary(
      key,
      1,
      model.config.keyValueHeads,
      position,
      model.config.headDimension,
      model.config.ropeBase,
    );
    const offset = position * model.config.keyValueHeads * model.config.headDimension;
    cache.keys.set(key, offset);
    cache.values.set(layerValue, offset);
    cache.length += 1;
    const attended = causalAttentionStep(query, cache, model.config);
    const projected = await verifiedLinear(
      attended,
      1,
      model.config.hiddenSize,
      model.config.hiddenSize,
      requiredTensor(model, names.attentionOutput),
      state,
    );
    values = addResidual(values, projected);
    values = addResidual(
      values,
      await feedForwardWithWebGpu(model, values, 1, names, state),
    );
  }
  return logitsForHiddenWithWebGpu(model, values, state);
}

export async function generateLocalOutputWithWebGpu(
  model: ArchonBrowserModel,
  prompt: string,
  options: WebGpuGenerationOptions = {},
): Promise<{ result: LocalGenerationResult; report: WebGpuGenerationReport }> {
  const startedAt = performance.now();
  const maxGeneratedTokens =
    options.maxGeneratedTokens ?? model.maxGeneratedTokens;
  if (
    !Number.isInteger(maxGeneratedTokens) ||
    maxGeneratedTokens < 1 ||
    maxGeneratedTokens > model.maxGeneratedTokens
  ) {
    throw new RangeError(
      "Per-run generation cap must be between one and the verified model cap.",
    );
  }

  let backend = options.backend ?? null;
  let ownedBackend = false;
  let createError: string | null = null;
  if (backend && !backend.isAvailable) {
    createError = backend.unavailableReason ?? "The WebGPU backend is no longer available.";
    backend = null;
  }
  if (!backend) {
    if (!options.backend) {
      try {
        backend = await WebGpuLinearBackend.create();
        ownedBackend = true;
      } catch (error) {
        createError =
          error instanceof Error ? error.message : "WebGPU initialization failed.";
      }
    }
  }
  const state = createVerifiedLinearState(backend, createError);
  try {
    const promptIds = encodePrompt(model, prompt);
    const { caches, logits: initialLogits } = await prefillWithWebGpu(
      model,
      promptIds,
      state,
    );
    let logits = initialLogits;
    const tokenIds: number[] = [];
    let finishReason: LocalGenerationResult["finishReason"] = "cap";
    for (let index = 0; index < maxGeneratedTokens; index += 1) {
      const tokenId = argmax(logits);
      if (tokenId === model.tokenizer.eosId) {
        finishReason = "eos";
        break;
      }
      tokenIds.push(tokenId);
      if (index + 1 < maxGeneratedTokens) {
        logits = await stepWithWebGpu(model, tokenId, caches, state);
      }
    }
    if (finishReason !== "eos") {
      finishReason =
        model.tokenizer.kind === "byte-bpe" ? "max_new_tokens" : "cap";
    }
    const text = decodeOutput(model, tokenIds);
    if (text === null) finishReason = "invalid_output";
    const result = Object.freeze({
      tokenIds: Object.freeze(tokenIds),
      text,
      finishReason,
      tokenCount: tokenIds.length,
    });
    const generationWallMs = performance.now() - startedAt;
    const backendStatus =
      state.backendStatus === "active" && state.dispatchCount > 0
        ? "actual-dispatch-parity-passed"
        : state.backendStatus === "unavailable"
          ? "unavailable"
          : "cpu-fallback";
    const report: WebGpuGenerationReport = Object.freeze({
      backendStatus,
      actualBackend:
        state.dispatchCount > 0 && state.backendStatus === "active"
          ? model.quantization === "float32"
            ? "WGSL FP32 matrix projections · remaining transformer operations on JavaScript CPU"
            : "Packed INT8 rowwise weights decoded to FP32 in WGSL · remaining transformer operations on JavaScript CPU"
          : "JavaScript CPU reference",
      fallbackReason: state.fallbackReason,
      initializationMs: state.initializationMs,
      compiledPipelineCount: backend?.compiledPipelineCount ?? 0,
      pipelineCompileMs: state.timings.pipelineCompileMs,
      inputUploadMs: state.timings.inputUploadMs,
      weightUploadMs: state.timings.weightUploadMs,
      dispatchWaitMs: state.timings.dispatchWaitMs,
      readbackMs: state.timings.readbackMs,
      dispatchCount: state.dispatchCount,
      weightTileCount: state.weightTileCount,
      verifiedProjectionCount: state.verifiedProjectionCount,
      maxAbsoluteDifference: state.maxAbsoluteDifference,
      maxRelativeDifference: state.maxRelativeDifference,
      finalLogitsMaxAbsoluteDifference:
        state.finalLogitsMaxAbsoluteDifference,
      finalLogitsMaxRelativeDifference:
        state.finalLogitsMaxRelativeDifference,
      maxTransientBufferBytes: state.maxTransientBufferBytes,
      tolerance: WEBGPU_LINEAR_TOLERANCE,
      cachedWeightBufferBytes: Math.max(
        state.maxCachedWeightBufferBytes,
        backend?.cachedWeightBufferBytes ?? 0,
      ),
      generationWallMs,
    });
    return { result, report };
  } finally {
    if (ownedBackend) backend?.destroy();
  }
}

function argmax(values: Float32Array): number {
  let bestIndex = 0;
  let bestValue = values[0];
  for (let index = 1; index < values.length; index += 1) {
    if (values[index] > bestValue) {
      bestIndex = index;
      bestValue = values[index];
    }
  }
  return bestIndex;
}

function mergeBpePair(
  tokens: readonly number[],
  left: number,
  right: number,
  merged: number,
): number[] {
  const output: number[] = [];
  for (let index = 0; index < tokens.length; ) {
    if (
      index + 1 < tokens.length &&
      tokens[index] === left &&
      tokens[index + 1] === right
    ) {
      output.push(merged);
      index += 2;
    } else {
      output.push(tokens[index]);
      index += 1;
    }
  }
  return output;
}

function encodePrompt(model: ArchonBrowserModel, prompt: string): number[] {
  if (typeof prompt !== "string" || prompt.trim().length === 0) {
    throw new Error("Enter a non-empty prompt before running the local model.");
  }
  assertWellFormedUtf16(prompt);
  const encoded = new TextEncoder().encode(prompt);
  if (model.tokenizer.kind === "utf8-byte") {
    const withCue = new TextEncoder().encode(`${prompt}\nA:`);
    if (withCue.byteLength > MAX_PREFIX_BYTES) {
      throw new Error(
        `Prompt is over the ${MAX_PREFIX_BYTES - 3}-byte input limit.`,
      );
    }
    return [model.tokenizer.bosId, ...withCue];
  }
  let tokenIds = Array.from(encoded);
  for (const [left, right, merged] of model.tokenizer.merges) {
    tokenIds = mergeBpePair(tokenIds, left, right, merged);
  }
  if (tokenIds.length + 1 > model.config.contextLength) {
    throw new Error(
      `Prompt uses ${tokenIds.length + 1} tokens; the model context is ${model.config.contextLength}.`,
    );
  }
  return [model.tokenizer.bosId, ...tokenIds];
}

export function countLocalPromptTokens(
  model: ArchonBrowserModel,
  prompt: string,
): number {
  return encodePrompt(model, prompt).length;
}

function decodeOutput(
  model: ArchonBrowserModel,
  tokenIds: readonly number[],
): string | null {
  if (model.tokenizer.kind === "byte-bpe") {
    const outputBytes: number[] = [];
    for (const tokenId of tokenIds) {
      if (
        !Number.isInteger(tokenId) ||
        tokenId < 0 ||
        tokenId >= model.tokenizer.vocabularySize ||
        tokenId === model.tokenizer.bosId ||
        tokenId === model.tokenizer.eosId
      ) {
        return null;
      }
      outputBytes.push(...model.tokenizer.tokenBytes[tokenId]);
    }
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(
        new Uint8Array(outputBytes),
      );
    } catch {
      return null;
    }
  }
  const bytes = new Uint8Array(tokenIds.length);
  for (let index = 0; index < tokenIds.length; index += 1) {
    const tokenId = tokenIds[index];
    if (
      !Number.isInteger(tokenId) ||
      tokenId < 0 ||
      tokenId > 255
    ) {
      return null;
    }
    bytes[index] = tokenId;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function generateLocalOutput(
  model: ArchonBrowserModel,
  prompt: string,
  options: {
    readonly onFirstToken?: (durationMs: number) => void;
    readonly maxGeneratedTokens?: number;
    readonly onProfile?: (profile: LocalGenerationProfile) => void;
  } = {},
): LocalGenerationResult {
  const profileStartedAt = options.onProfile ? performance.now() : null;
  const elapsedSince = (start: number | null) =>
    start === null ? 0 : performance.now() - start;
  const runLimitValidationStartedAt = profileStartedAt;
  const maxGeneratedTokens =
    options.maxGeneratedTokens ?? model.maxGeneratedTokens;
  if (
    !Number.isInteger(maxGeneratedTokens) ||
    maxGeneratedTokens < 1 ||
    maxGeneratedTokens > model.maxGeneratedTokens
  ) {
    throw new RangeError(
      "Per-run generation cap must be between one and the verified model cap.",
    );
  }
  const runLimitValidationMs = elapsedSince(runLimitValidationStartedAt);
  const startedAt = performance.now();
  const promptStartedAt = options.onProfile ? performance.now() : null;
  const promptIds = encodePrompt(model, prompt);
  const promptValidationAndTokenizationMs = elapsedSince(promptStartedAt);
  const prefillStartedAt = options.onProfile ? performance.now() : null;
  const { caches, logits: initialLogits } = prefill(model, promptIds);
  const prefillMs = elapsedSince(prefillStartedAt);
  let logits = initialLogits;
  const tokenIds: number[] = [];
  let finishReason: LocalGenerationResult["finishReason"] = "cap";

  const decodeLoopStartedAt = options.onProfile ? performance.now() : null;
  for (let index = 0; index < maxGeneratedTokens; index += 1) {
    const tokenId = argmax(logits);
    if (index === 0) {
      options.onFirstToken?.(performance.now() - startedAt);
    }
    if (tokenId === model.tokenizer.eosId) {
      finishReason = "eos";
      break;
    }
    tokenIds.push(tokenId);
    if (index + 1 < maxGeneratedTokens) {
      logits = step(model, tokenId, caches);
    }
  }
  const decodeLoopMs = elapsedSince(decodeLoopStartedAt);

  if (finishReason !== "eos") {
    finishReason =
      model.tokenizer.kind === "byte-bpe" ? "max_new_tokens" : "cap";
  }
  const outputStartedAt = options.onProfile ? performance.now() : null;
  const text = decodeOutput(model, tokenIds);
  const outputValidationAndUtf8DecodeMs = elapsedSince(outputStartedAt);
  if (text === null) {
    finishReason = "invalid_output";
  }
  if (options.onProfile && profileStartedAt !== null) {
    options.onProfile(
      Object.freeze({
        runLimitValidationMs,
        promptValidationAndTokenizationMs,
        prefillMs,
        decodeLoopMs,
        outputValidationAndUtf8DecodeMs,
        totalMs: elapsedSince(profileStartedAt),
        inputTokenCount: promptIds.length,
        generatedTokenCount: tokenIds.length,
      }),
    );
  }
  return Object.freeze({
    tokenIds: Object.freeze(tokenIds),
    text,
    finishReason,
    tokenCount: tokenIds.length,
  });
}

export async function generateG4loGeometryFixture(): Promise<{
  denominator: number;
  replayDigest: string;
}> {
  const fixture = {
    label: "G4LO geometry fixture only — 3-4-5 displacement and replay",
    baseRevision: 4,
    proposalId: "fixture-displacement-345",
    reference: { x: 0, y: 0, t: 0, d: 0, a: 0, e: 0 },
    proposed: { x: 3, y: 4, t: 0, d: 0, a: 0, e: 0 },
    units: {
      x: "m",
      y: "m",
      t: "fixture-unit",
      d: "fixture-unit",
      a: "fixture-unit",
      e: "fixture-unit",
    },
    scales: { x: 1, y: 1, t: 1, d: 1, a: 1, e: 1 },
  } as const;
  const keys = ["x", "y", "t", "d", "a", "e"] as const;
  const normalizedDeltas = Object.fromEntries(
    keys.map((key) => [
      key,
      (fixture.proposed[key] - fixture.reference[key]) / fixture.scales[key],
    ]),
  );
  const denominator = Math.sqrt(
    keys.reduce((sum, key) => sum + normalizedDeltas[key] ** 2, 0),
  );
  const replayRecord = {
    fixture: fixture.label,
    baseRevision: fixture.baseRevision,
    proposalId: fixture.proposalId,
    normalizedDeltas,
    denominator,
  };
  const canonical =
    '{"baseRevision":4,"denominator":5,"fixture":"G4LO geometry fixture only — 3-4-5 displacement and replay","normalizedDeltas":{"a":0,"d":0,"e":0,"t":0,"x":3,"y":4},"proposalId":"fixture-displacement-345"}';
  const bytes = new TextEncoder().encode(canonical);
  const digestBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return {
    denominator,
    replayDigest: toHex(digestBuffer),
  };
}

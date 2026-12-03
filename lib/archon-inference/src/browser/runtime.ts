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
const TIED_ALIASES = {
  "output_projection.weight": "token_embedding.weight",
};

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

export interface ArchonBrowserModel {
  readonly tensors: ReadonlyMap<string, Float32Array>;
  readonly bundleSha256: string;
  readonly sourceCheckpointSha256: string;
  readonly seed: 11;
}

export interface LocalGenerationResult {
  readonly tokenIds: readonly number[];
  readonly text: string | null;
  readonly finishReason: "eos" | "cap" | "invalid_output";
  readonly tokenCount: number;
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
  });
}

function requiredTensor(model: ArchonBrowserModel, name: string): Float32Array {
  const value = model.tensors.get(name);
  if (!value) throw new Error(`Verified model is missing tensor ${name}.`);
  return value;
}

function linear(
  input: Float32Array,
  rowCount: number,
  inputWidth: number,
  outputWidth: number,
  weight: Float32Array,
): Float32Array {
  const output = new Float32Array(rowCount * outputWidth);
  for (let row = 0; row < rowCount; row += 1) {
    const inputOffset = row * inputWidth;
    for (let outputIndex = 0; outputIndex < outputWidth; outputIndex += 1) {
      const weightOffset = outputIndex * inputWidth;
      let sum = 0;
      for (let inputIndex = 0; inputIndex < inputWidth; inputIndex += 1) {
        sum = Math.fround(
          sum +
            input[inputOffset + inputIndex] *
              weight[weightOffset + inputIndex],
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
      1 / Math.sqrt(Math.fround(mean + RMS_NORM_EPSILON)),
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
): void {
  for (let row = 0; row < rowCount; row += 1) {
    const position = positionOffset + row;
    for (let head = 0; head < headCount; head += 1) {
      const baseOffset = (row * headCount + head) * HEAD_DIMENSION;
      for (let pair = 0; pair < HEAD_DIMENSION / 2; pair += 1) {
        const inverseFrequency = Math.fround(
          1 / Math.pow(ROPE_BASE, (pair * 2) / HEAD_DIMENSION),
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

function newLayerCaches(sequenceLength: number): LayerCache[] {
  return Array.from({ length: 2 }, () => ({
    keys: new Float32Array(CONTEXT_LENGTH * KEY_VALUE_HEADS * HEAD_DIMENSION),
    values: new Float32Array(CONTEXT_LENGTH * KEY_VALUE_HEADS * HEAD_DIMENSION),
    length: sequenceLength,
  }));
}

function buildEmbeddingRows(
  tokenIds: readonly number[],
  embedding: Float32Array,
): Float32Array {
  const output = new Float32Array(tokenIds.length * HIDDEN_SIZE);
  for (let row = 0; row < tokenIds.length; row += 1) {
    const tokenId = tokenIds[row];
    if (!Number.isInteger(tokenId) || tokenId < 0 || tokenId >= VOCABULARY_SIZE) {
      throw new Error("Prompt produced an out-of-range token ID.");
    }
    output.set(
      embedding.subarray(
        tokenId * HIDDEN_SIZE,
        (tokenId + 1) * HIDDEN_SIZE,
      ),
      row * HIDDEN_SIZE,
    );
  }
  return output;
}

function cachePrefill(
  cache: LayerCache,
  keys: Float32Array,
  values: Float32Array,
  sequenceLength: number,
): void {
  const width = KEY_VALUE_HEADS * HEAD_DIMENSION;
  cache.keys.set(keys.subarray(0, sequenceLength * width), 0);
  cache.values.set(values.subarray(0, sequenceLength * width), 0);
  cache.length = sequenceLength;
}

function causalAttentionPrefill(
  queries: Float32Array,
  cache: LayerCache,
  sequenceLength: number,
): Float32Array {
  const output = new Float32Array(sequenceLength * HIDDEN_SIZE);
  const groups = ATTENTION_HEADS / KEY_VALUE_HEADS;
  const scale = 1 / Math.sqrt(HEAD_DIMENSION);
  for (let position = 0; position < sequenceLength; position += 1) {
    for (let queryHead = 0; queryHead < ATTENTION_HEADS; queryHead += 1) {
      const queryOffset =
        (position * ATTENTION_HEADS + queryHead) * HEAD_DIMENSION;
      const keyValueHead = Math.floor(queryHead / groups);
      const scores = new Float32Array(position + 1);
      let maxScore = Number.NEGATIVE_INFINITY;
      for (let keyPosition = 0; keyPosition <= position; keyPosition += 1) {
        const keyOffset =
          (keyPosition * KEY_VALUE_HEADS + keyValueHead) * HEAD_DIMENSION;
        let dot = 0;
        for (let dimension = 0; dimension < HEAD_DIMENSION; dimension += 1) {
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
      for (let dimension = 0; dimension < HEAD_DIMENSION; dimension += 1) {
        let value = 0;
        for (let keyPosition = 0; keyPosition <= position; keyPosition += 1) {
          const valueOffset =
            (keyPosition * KEY_VALUE_HEADS + keyValueHead) * HEAD_DIMENSION;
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
): Float32Array {
  const output = new Float32Array(HIDDEN_SIZE);
  const groups = ATTENTION_HEADS / KEY_VALUE_HEADS;
  const scale = 1 / Math.sqrt(HEAD_DIMENSION);
  for (let queryHead = 0; queryHead < ATTENTION_HEADS; queryHead += 1) {
    const queryOffset = queryHead * HEAD_DIMENSION;
    const keyValueHead = Math.floor(queryHead / groups);
    const scores = new Float32Array(cache.length);
    let maxScore = Number.NEGATIVE_INFINITY;
    for (let keyPosition = 0; keyPosition < cache.length; keyPosition += 1) {
      const keyOffset =
        (keyPosition * KEY_VALUE_HEADS + keyValueHead) * HEAD_DIMENSION;
      let dot = 0;
      for (let dimension = 0; dimension < HEAD_DIMENSION; dimension += 1) {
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
    for (let dimension = 0; dimension < HEAD_DIMENSION; dimension += 1) {
      let value = 0;
      for (let keyPosition = 0; keyPosition < cache.length; keyPosition += 1) {
        const valueOffset =
          (keyPosition * KEY_VALUE_HEADS + keyValueHead) * HEAD_DIMENSION;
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
    HIDDEN_SIZE,
    requiredTensor(model, names.feedForwardNorm),
  );
  const gate = linear(
    normalized,
    rowCount,
    HIDDEN_SIZE,
    INTERMEDIATE_SIZE,
    requiredTensor(model, names.gate),
  );
  const up = linear(
    normalized,
    rowCount,
    HIDDEN_SIZE,
    INTERMEDIATE_SIZE,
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
    INTERMEDIATE_SIZE,
    HIDDEN_SIZE,
    requiredTensor(model, names.down),
  );
}

function prefill(model: ArchonBrowserModel, tokenIds: readonly number[]) {
  let values = buildEmbeddingRows(
    tokenIds,
    requiredTensor(model, "token_embedding.weight"),
  );
  const sequenceLength = tokenIds.length;
  const caches = newLayerCaches(sequenceLength);
  for (let layer = 0; layer < 2; layer += 1) {
    const names = blockNames(layer);
    const normalized = rmsNorm(
      values,
      sequenceLength,
      HIDDEN_SIZE,
      requiredTensor(model, names.attentionNorm),
    );
    const queries = linear(
      normalized,
      sequenceLength,
      HIDDEN_SIZE,
      ATTENTION_HEADS * HEAD_DIMENSION,
      requiredTensor(model, names.query),
    );
    const keys = linear(
      normalized,
      sequenceLength,
      HIDDEN_SIZE,
      KEY_VALUE_HEADS * HEAD_DIMENSION,
      requiredTensor(model, names.key),
    );
    const layerValues = linear(
      normalized,
      sequenceLength,
      HIDDEN_SIZE,
      KEY_VALUE_HEADS * HEAD_DIMENSION,
      requiredTensor(model, names.value),
    );
    applyRotary(queries, sequenceLength, ATTENTION_HEADS, 0);
    applyRotary(keys, sequenceLength, KEY_VALUE_HEADS, 0);
    cachePrefill(caches[layer], keys, layerValues, sequenceLength);
    const attended = causalAttentionPrefill(
      queries,
      caches[layer],
      sequenceLength,
    );
    const projected = linear(
      attended,
      sequenceLength,
      HIDDEN_SIZE,
      HIDDEN_SIZE,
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
      values.subarray((sequenceLength - 1) * HIDDEN_SIZE),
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
    HIDDEN_SIZE,
    requiredTensor(model, "final_norm.weight"),
  );
  return linear(
    normalized,
    1,
    HIDDEN_SIZE,
    VOCABULARY_SIZE,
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
  );
  for (let layer = 0; layer < 2; layer += 1) {
    const names = blockNames(layer);
    const cache = caches[layer];
    if (cache.length >= CONTEXT_LENGTH) {
      throw new Error("Generation would exceed the configured context length.");
    }
    const position = cache.length;
    const normalized = rmsNorm(
      values,
      1,
      HIDDEN_SIZE,
      requiredTensor(model, names.attentionNorm),
    );
    const query = linear(
      normalized,
      1,
      HIDDEN_SIZE,
      ATTENTION_HEADS * HEAD_DIMENSION,
      requiredTensor(model, names.query),
    );
    const key = linear(
      normalized,
      1,
      HIDDEN_SIZE,
      KEY_VALUE_HEADS * HEAD_DIMENSION,
      requiredTensor(model, names.key),
    );
    const layerValue = linear(
      normalized,
      1,
      HIDDEN_SIZE,
      KEY_VALUE_HEADS * HEAD_DIMENSION,
      requiredTensor(model, names.value),
    );
    applyRotary(query, 1, ATTENTION_HEADS, position);
    applyRotary(key, 1, KEY_VALUE_HEADS, position);
    const offset = position * KEY_VALUE_HEADS * HEAD_DIMENSION;
    cache.keys.set(key, offset);
    cache.values.set(layerValue, offset);
    cache.length += 1;
    const attended = causalAttentionStep(query, cache);
    const projected = linear(
      attended,
      1,
      HIDDEN_SIZE,
      HIDDEN_SIZE,
      requiredTensor(model, names.attentionOutput),
    );
    values = addResidual(values, projected);
    values = addResidual(values, feedForward(model, values, 1, names));
  }
  return logitsForHidden(model, values);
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

function encodePrompt(prompt: string): number[] {
  if (typeof prompt !== "string" || prompt.trim().length === 0) {
    throw new Error("Enter a non-empty prompt before running the local model.");
  }
  assertWellFormedUtf16(prompt);
  const encoded = new TextEncoder().encode(`${prompt}\nA:`);
  if (encoded.byteLength > MAX_PREFIX_BYTES) {
    throw new Error(
      `Prompt is over the ${MAX_PREFIX_BYTES - 3}-byte input limit.`,
    );
  }
  return [BOS_ID, ...encoded];
}

function decodeOutput(tokenIds: readonly number[]): string | null {
  const bytes = new Uint8Array(tokenIds.length);
  for (let index = 0; index < tokenIds.length; index += 1) {
    const tokenId = tokenIds[index];
    if (!Number.isInteger(tokenId) || tokenId < 0 || tokenId > 255) {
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
): LocalGenerationResult {
  const promptIds = encodePrompt(prompt);
  const { caches, logits: initialLogits } = prefill(model, promptIds);
  let logits = initialLogits;
  const tokenIds: number[] = [];
  let finishReason: LocalGenerationResult["finishReason"] = "cap";

  for (let index = 0; index < MAX_GENERATED_BYTES; index += 1) {
    const tokenId = argmax(logits);
    if (tokenId === EOS_ID) {
      finishReason = "eos";
      break;
    }
    tokenIds.push(tokenId);
    if (index + 1 < MAX_GENERATED_BYTES) {
      logits = step(model, tokenId, caches);
    }
  }

  const text = decodeOutput(tokenIds);
  if (text === null) {
    finishReason = "invalid_output";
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

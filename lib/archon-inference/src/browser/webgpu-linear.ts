export const WEBGPU_LINEAR_TOLERANCE = Object.freeze({
  absolute: 1e-4,
  relative: 1e-4,
});

export const WEBGPU_LINEAR_LIMITS = Object.freeze({
  maxOutputElements: 1_000_000,
  maxWeightElements: 16_777_216,
  maxTransientBytes: 32 * 1024 * 1024,
});

export type WebGpuLinearWeight =
  | Float32Array
  | {
      readonly kind: "rowwise-int8";
      readonly values: Int8Array;
      readonly scales: Float32Array;
    };

export type WebGpuLinearTimings = {
  pipelineCompileMs: number;
  inputUploadMs: number;
  weightUploadMs: number;
  dispatchWaitMs: number;
  readbackMs: number;
};

export type WebGpuLinearResult = {
  output: Float32Array;
  timings: WebGpuLinearTimings;
  transientBufferBytes: number;
  weightTileCount: number;
};

type GpuBufferLike = {
  destroy(): void;
  mapAsync(mode: number): Promise<void>;
  getMappedRange(): ArrayBuffer;
  unmap(): void;
};

type GpuQueueLike = {
  writeBuffer(
    buffer: GpuBufferLike,
    bufferOffset: number,
    data: ArrayBuffer | ArrayBufferView,
  ): void;
  submit(commandBuffers: unknown[]): void;
  onSubmittedWorkDone(): Promise<void>;
};

type GpuShaderModuleLike = object;
type GpuComputePipelineLike = {
  getBindGroupLayout(index: number): object;
};
type GpuBindGroupLike = object;
type GpuComputePassLike = {
  setPipeline(pipeline: GpuComputePipelineLike): void;
  setBindGroup(index: number, bindGroup: GpuBindGroupLike): void;
  dispatchWorkgroups(x: number, y?: number, z?: number): void;
  end(): void;
};
type GpuCommandEncoderLike = {
  beginComputePass(): GpuComputePassLike;
  copyBufferToBuffer(
    source: GpuBufferLike,
    sourceOffset: number,
    destination: GpuBufferLike,
    destinationOffset: number,
    size: number,
  ): void;
  finish(): unknown;
};

type GpuDeviceLike = {
  readonly limits: Record<string, number>;
  readonly queue: GpuQueueLike;
  readonly lost: Promise<{ message: string }>;
  createShaderModule(descriptor: { code: string }): GpuShaderModuleLike;
  createComputePipelineAsync(descriptor: {
    layout: "auto";
    compute: { module: GpuShaderModuleLike; entryPoint: string };
  }): Promise<GpuComputePipelineLike>;
  createBuffer(descriptor: {
    size: number;
    usage: number;
    mappedAtCreation?: boolean;
  }): GpuBufferLike;
  createBindGroup(descriptor: {
    layout: object;
    entries: Array<{ binding: number; resource: { buffer: GpuBufferLike } }>;
  }): GpuBindGroupLike;
  createCommandEncoder(): GpuCommandEncoderLike;
  pushErrorScope(filter: "validation" | "out-of-memory"): void;
  popErrorScope(): Promise<{ message: string } | null>;
  destroy(): void;
};

type GpuAdapterLike = {
  readonly limits: Record<string, number>;
  requestDevice(descriptor?: object): Promise<GpuDeviceLike>;
};

type GpuApiLike = {
  requestAdapter(options?: { powerPreference?: "low-power" | "high-performance" }): Promise<GpuAdapterLike | null>;
};

type GpuWeightBuffers = {
  readonly weight: GpuBufferLike;
  readonly scales?: GpuBufferLike;
  readonly byteLength: number;
};

const BUFFER_USAGE = {
  mapRead: 0x0001,
  copySrc: 0x0004,
  copyDst: 0x0008,
  uniform: 0x0040,
  storage: 0x0080,
} as const;
const MAP_MODE_READ = 0x0001;
const WORKGROUP_SIZE = 64;
const F32_SHADER = `
struct Params {
  row_count: u32,
  input_width: u32,
  output_width: u32,
  output_start: u32,
  row_start: u32,
  _pad0: u32,
  _pad1: u32,
  _pad2: u32,
}
@group(0) @binding(0) var<storage, read> input_values: array<f32>;
@group(0) @binding(1) var<storage, read> weights: array<f32>;
@group(0) @binding(2) var<storage, read_write> output_values: array<f32>;
@group(0) @binding(3) var<uniform> params: Params;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let column = params.output_start + gid.x;
  let row = params.row_start + gid.y;
  if (column >= params.output_width || row >= params.row_count) { return; }
  var sum: f32 = 0.0;
  for (var k: u32 = 0u; k < params.input_width; k = k + 1u) {
    sum = sum + input_values[row * params.input_width + k] *
      weights[(column - params._pad0) * params.input_width + k];
  }
  output_values[row * params.output_width + column] = sum;
}
`;
const INT8_SHADER = `
struct Params {
  row_count: u32,
  input_width: u32,
  output_width: u32,
  output_start: u32,
  row_start: u32,
  _pad0: u32,
  _pad1: u32,
  _pad2: u32,
}
@group(0) @binding(0) var<storage, read> input_values: array<f32>;
@group(0) @binding(1) var<storage, read> packed_weights: array<u32>;
@group(0) @binding(2) var<storage, read> scales: array<f32>;
@group(0) @binding(3) var<storage, read_write> output_values: array<f32>;
@group(0) @binding(4) var<uniform> params: Params;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let column = params.output_start + gid.x;
  let row = params.row_start + gid.y;
  if (column >= params.output_width || row >= params.row_count) { return; }
  var sum: f32 = 0.0;
  for (var k: u32 = 0u; k < params.input_width; k = k + 1u) {
    let weight_index = (column - params._pad0) * params.input_width + k;
    let word = packed_weights[weight_index / 4u];
    let shift = (weight_index % 4u) * 8u;
    let byte_value = (word >> shift) & 255u;
    var signed_value = i32(byte_value);
    if (signed_value >= 128) { signed_value = signed_value - 256; }
    let weight_value = f32(signed_value) * scales[column - params._pad0];
    sum = sum + input_values[row * params.input_width + k] * weight_value;
  }
  output_values[row * params.output_width + column] = sum;
}
`;

function now(): number {
  return globalThis.performance?.now?.() ?? Date.now();
}

function alignedBytes(byteLength: number): number {
  return Math.max(4, Math.ceil(byteLength / 4) * 4);
}

function ensureFinite(values: Float32Array, label: string): void {
  for (let index = 0; index < values.length; index += 1) {
    if (!Number.isFinite(values[index])) {
      throw new RangeError(`${label} contains a non-finite value at index ${index}.`);
    }
  }
}

export function validateFiniteLinearValues(
  values: Float32Array,
  label: string,
): void {
  ensureFinite(values, label);
}

export function validateLinearRequest(
  input: Float32Array,
  rowCount: number,
  inputWidth: number,
  outputWidth: number,
  weight: WebGpuLinearWeight,
  limits: {
    readonly maxStorageBufferBindingSize: number;
    readonly maxComputeWorkgroupsPerDimension: number;
  },
): void {
  if (
    !Number.isSafeInteger(rowCount) ||
    !Number.isSafeInteger(inputWidth) ||
    !Number.isSafeInteger(outputWidth) ||
    rowCount < 1 ||
    inputWidth < 1 ||
    outputWidth < 1
  ) {
    throw new RangeError("Matrix dimensions must be positive safe integers.");
  }
  if (input.length !== rowCount * inputWidth) {
    throw new RangeError("Input values do not match the declared matrix dimensions.");
  }
  const weightCount = outputWidth * inputWidth;
  const outputCount = rowCount * outputWidth;
  if (
    !Number.isSafeInteger(weightCount) ||
    weightCount > WEBGPU_LINEAR_LIMITS.maxWeightElements ||
    !Number.isSafeInteger(outputCount) ||
    outputCount > WEBGPU_LINEAR_LIMITS.maxOutputElements
  ) {
    throw new RangeError("Matrix exceeds the bounded WebGPU experiment size.");
  }
  if (weight instanceof Float32Array) {
    if (weight.length !== weightCount) {
      throw new RangeError("F32 weights do not match the declared matrix dimensions.");
    }
    ensureFinite(weight, "F32 weights");
  } else {
    if (
      weight.kind !== "rowwise-int8" ||
      weight.values.length !== weightCount ||
      weight.scales.length !== outputWidth
    ) {
      throw new RangeError("INT8 weights or row scales do not match the declared dimensions.");
    }
    ensureFinite(weight.scales, "INT8 row scales");
    if (weight.scales.some((scale) => scale <= 0)) {
      throw new RangeError("INT8 row scales must be positive.");
    }
  }
  ensureFinite(input, "Input values");
  const inputBytes = alignedBytes(input.byteLength);
  const outputBytes = alignedBytes(outputCount * 4);
  if ([inputBytes, outputBytes].some(
    (size) => size > limits.maxStorageBufferBindingSize,
  )) {
    throw new RangeError("An input/output buffer exceeds this adapter's storage binding limit.");
  }
  if (limits.maxComputeWorkgroupsPerDimension < 1) {
    throw new RangeError("The adapter cannot dispatch compute workgroups.");
  }
}

export class WebGpuLinearBackend {
  private readonly weightBuffers = new WeakMap<object, GpuWeightBuffers>();
  private readonly pipelines = new Map<string, Promise<GpuComputePipelineLike>>();
  private cachedWeightBytes = 0;
  private lostReason: string | null = null;
  private readonly memoryCapBytes: number;
  private readonly storageBindingLimit: number;
  private readonly workgroupLimit: number;
  private readonly deviceBufferLimit: number;

  private constructor(
    private readonly device: GpuDeviceLike,
    readonly initializationMs: number,
    memoryCapBytes: number,
  ) {
    this.memoryCapBytes = memoryCapBytes;
    this.storageBindingLimit = Math.min(
      device.limits.maxStorageBufferBindingSize ?? 0,
      memoryCapBytes,
    );
    this.deviceBufferLimit = Math.min(
      device.limits.maxBufferSize ?? 0,
      memoryCapBytes,
    );
    this.workgroupLimit = device.limits.maxComputeWorkgroupsPerDimension ?? 0;
    device.lost.then((info) => {
      this.lostReason = info.message || "The WebGPU device was lost.";
      this.destroyCachedWeights();
    }).catch((error: unknown) => {
      this.lostReason = error instanceof Error ? error.message : "The WebGPU device was lost.";
    });
  }

  static async create(options: { readonly memoryCapBytes?: number } = {}): Promise<WebGpuLinearBackend> {
    const started = now();
    const memoryCapBytes =
      options.memoryCapBytes ?? WEBGPU_LINEAR_LIMITS.maxTransientBytes;
    if (
      !Number.isSafeInteger(memoryCapBytes) ||
      memoryCapBytes < 128 ||
      memoryCapBytes > WEBGPU_LINEAR_LIMITS.maxTransientBytes
    ) {
      throw new RangeError("WebGPU app memory cap must be between 128 bytes and 32 MiB.");
    }
    const gpu = (globalThis as typeof globalThis & { navigator?: { gpu?: GpuApiLike } })
      .navigator?.gpu;
    if (!gpu) throw new Error("WebGPU is unavailable in this browser or worker.");
    const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) throw new Error("No WebGPU adapter is available.");
    const device = await adapter.requestDevice();
    if (
      !Number.isSafeInteger(device.limits.maxStorageBufferBindingSize) ||
      !Number.isSafeInteger(device.limits.maxBufferSize) ||
      !Number.isSafeInteger(device.limits.maxComputeWorkgroupsPerDimension) ||
      !Number.isSafeInteger(device.limits.maxComputeWorkgroupSizeX) ||
      !Number.isSafeInteger(device.limits.maxComputeInvocationsPerWorkgroup)
    ) {
      device.destroy();
      throw new Error("The WebGPU device did not expose required buffer and dispatch limits.");
    }
    const backend = new WebGpuLinearBackend(
      device,
      now() - started,
      memoryCapBytes,
    );
    if (
      backend.storageBindingLimit < 4 ||
      backend.deviceBufferLimit < 32 ||
      backend.workgroupLimit < 1 ||
      (device.limits.maxComputeWorkgroupSizeX ?? 0) < WORKGROUP_SIZE ||
      (device.limits.maxComputeInvocationsPerWorkgroup ?? 0) < WORKGROUP_SIZE
    ) {
      backend.destroy();
      throw new Error("The WebGPU adapter limits are too small for the bounded matrix tests.");
    }
    return backend;
  }

  get isAvailable(): boolean {
    return this.lostReason === null;
  }

  get unavailableReason(): string | null {
    return this.lostReason;
  }

  get cachedWeightBufferBytes(): number {
    return this.cachedWeightBytes;
  }

  get compiledPipelineCount(): number {
    return this.pipelines.size;
  }

  get limits(): {
    readonly maxBufferSize: number;
    readonly maxStorageBufferBindingSize: number;
    readonly maxComputeWorkgroupsPerDimension: number;
    readonly maxComputeWorkgroupSizeX: number;
    readonly maxComputeInvocationsPerWorkgroup: number;
  } {
    return {
      maxBufferSize: this.device.limits.maxBufferSize ?? 0,
      maxStorageBufferBindingSize:
        this.device.limits.maxStorageBufferBindingSize ?? 0,
      maxComputeWorkgroupsPerDimension:
        this.device.limits.maxComputeWorkgroupsPerDimension ?? 0,
      maxComputeWorkgroupSizeX:
        this.device.limits.maxComputeWorkgroupSizeX ?? 0,
      maxComputeInvocationsPerWorkgroup:
        this.device.limits.maxComputeInvocationsPerWorkgroup ?? 0,
    };
  }

  async linear(
    input: Float32Array,
    rowCount: number,
    inputWidth: number,
    outputWidth: number,
    weight: WebGpuLinearWeight,
  ): Promise<WebGpuLinearResult> {
    if (this.lostReason) throw new Error(this.lostReason);
    validateLinearRequest(input, rowCount, inputWidth, outputWidth, weight, {
      maxStorageBufferBindingSize: this.storageBindingLimit,
      maxComputeWorkgroupsPerDimension: this.workgroupLimit,
    });
    const outputCount = rowCount * outputWidth;
    const outputBytes = outputCount * Float32Array.BYTES_PER_ELEMENT;
    const inputBytes = alignedBytes(input.byteLength);
    const baseTransientBytes = inputBytes + outputBytes * 2 + 32;
    if (
      baseTransientBytes > this.memoryCapBytes ||
      baseTransientBytes > this.deviceBufferLimit
    ) {
      throw new RangeError("Input/output buffers exceed the bounded WebGPU memory budget.");
    }
    const timings: WebGpuLinearTimings = {
      pipelineCompileMs: 0,
      inputUploadMs: 0,
      weightUploadMs: 0,
      dispatchWaitMs: 0,
      readbackMs: 0,
    };
    const quantized = !(weight instanceof Float32Array);
    const pipelineKey = quantized ? "int8-rowwise" : "f32";
    const pipeline = await this.getPipeline(pipelineKey, timings);
    if (this.lostReason) throw new Error(this.lostReason);
    const inputBuffer = this.device.createBuffer({
      size: inputBytes,
      usage: BUFFER_USAGE.storage | BUFFER_USAGE.copyDst,
    });
    const outputBuffer = this.device.createBuffer({
      size: outputBytes,
      usage: BUFFER_USAGE.storage | BUFFER_USAGE.copySrc,
    });
    const parameterBuffer = this.device.createBuffer({
      size: 32,
      usage: BUFFER_USAGE.uniform | BUFFER_USAGE.copyDst,
    });
    const readbackBuffer = this.device.createBuffer({
      size: outputBytes,
      usage: BUFFER_USAGE.mapRead | BUFFER_USAGE.copyDst,
    });
    const ephemeralWeightBuffers: GpuBufferLike[] = [];
    let errorScopesOpen = false;
    let maxTransientBufferBytes = baseTransientBytes;
    let weightTileCount = 0;
    try {
      const uploadStarted = now();
      this.device.queue.writeBuffer(inputBuffer, 0, input);
      this.device.queue.writeBuffer(
        parameterBuffer,
        0,
        new Uint32Array([rowCount, inputWidth, outputWidth, 0, 0, 0, 0, 0]),
      );
      await this.device.queue.onSubmittedWorkDone();
      timings.inputUploadMs += now() - uploadStarted;
      if (this.lostReason) throw new Error(this.lostReason);

      const maxRowsPerDispatch = this.workgroupLimit;
      const weightBytesPerRow = inputWidth * (quantized ? 1 : 4);
      const scalesBytesPerRow = quantized ? 4 : 0;
      const weightBufferBudget = Math.min(
        this.storageBindingLimit,
        this.deviceBufferLimit,
        this.memoryCapBytes - this.cachedWeightBytes - baseTransientBytes,
      );
      const maxRowsPerWeightBuffer = Math.floor(
        weightBufferBudget /
          (weightBytesPerRow + scalesBytesPerRow),
      );
      if (maxRowsPerWeightBuffer < 1) {
        throw new RangeError("One output row exceeds the adapter's weight-buffer limit.");
      }
      const maxColumnsPerDispatch = Math.min(
        this.workgroupLimit * WORKGROUP_SIZE,
        maxRowsPerWeightBuffer,
      );
      let dispatchElapsedMs = 0;
      this.device.pushErrorScope("validation");
      this.device.pushErrorScope("out-of-memory");
      errorScopesOpen = true;
      for (
        let outputStart = 0;
        outputStart < outputWidth;
        outputStart += maxColumnsPerDispatch
      ) {
        const columnsInDispatch = Math.min(
          maxColumnsPerDispatch,
          outputWidth - outputStart,
        );
        const weightBuffers = await this.getWeightBuffers(
          weight,
          inputWidth,
          outputStart,
          columnsInDispatch,
          baseTransientBytes,
          timings,
        );
        weightTileCount += 1;
        if (!weightBuffers.cached) {
          ephemeralWeightBuffers.push(weightBuffers.weight);
          if (weightBuffers.scales) ephemeralWeightBuffers.push(weightBuffers.scales);
        }
        const chunkTransientBytes =
          baseTransientBytes +
          (weightBuffers.cached ? 0 : weightBuffers.byteLength);
        if (
          this.cachedWeightBytes + chunkTransientBytes > this.memoryCapBytes
        ) {
          throw new RangeError("Chunked model and temporary buffers exceed the memory budget.");
        }
        maxTransientBufferBytes = Math.max(
          maxTransientBufferBytes,
          chunkTransientBytes,
        );
        const bindings = quantized
          ? [
              { binding: 0, resource: { buffer: inputBuffer } },
              { binding: 1, resource: { buffer: weightBuffers.weight } },
              { binding: 2, resource: { buffer: weightBuffers.scales! } },
              { binding: 3, resource: { buffer: outputBuffer } },
              { binding: 4, resource: { buffer: parameterBuffer } },
            ]
          : [
              { binding: 0, resource: { buffer: inputBuffer } },
              { binding: 1, resource: { buffer: weightBuffers.weight } },
              { binding: 2, resource: { buffer: outputBuffer } },
              { binding: 3, resource: { buffer: parameterBuffer } },
            ];
        const bindGroup = this.device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: bindings,
        });
        const weightStart = weightBuffers.cached ? 0 : outputStart;
        const dispatchStarted = now();
        for (let rowStart = 0; rowStart < rowCount; rowStart += maxRowsPerDispatch) {
          const rowsInDispatch = Math.min(maxRowsPerDispatch, rowCount - rowStart);
          const params = new Uint32Array([
            rowCount,
            inputWidth,
            outputWidth,
            outputStart,
            rowStart,
            weightStart,
            0,
            0,
          ]);
          this.device.queue.writeBuffer(parameterBuffer, 0, params);
          const computeEncoder = this.device.createCommandEncoder();
          const pass = computeEncoder.beginComputePass();
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, bindGroup);
          pass.dispatchWorkgroups(
            Math.ceil(columnsInDispatch / WORKGROUP_SIZE),
            rowsInDispatch,
          );
          pass.end();
          this.device.queue.submit([computeEncoder.finish()]);
        }
        await this.device.queue.onSubmittedWorkDone();
        dispatchElapsedMs += now() - dispatchStarted;
        if (!weightBuffers.cached) {
          weightBuffers.weight.destroy();
          if (weightBuffers.scales) weightBuffers.scales.destroy();
          ephemeralWeightBuffers.length = 0;
        }
      }
      const allocationError = await this.device.popErrorScope();
      const dispatchError = await this.device.popErrorScope();
      errorScopesOpen = false;
      timings.dispatchWaitMs += dispatchElapsedMs;
      if (allocationError || dispatchError) {
        throw new Error(
          allocationError?.message ??
            dispatchError?.message ??
            "WebGPU reported a compute dispatch error.",
        );
      }
      if (this.lostReason) throw new Error(this.lostReason);

      const readbackStarted = now();
      const copyEncoder = this.device.createCommandEncoder();
      copyEncoder.copyBufferToBuffer(outputBuffer, 0, readbackBuffer, 0, outputBytes);
      this.device.queue.submit([copyEncoder.finish()]);
      await readbackBuffer.mapAsync(MAP_MODE_READ);
      const output = new Float32Array(readbackBuffer.getMappedRange().slice(0));
      readbackBuffer.unmap();
      ensureFinite(output, "WebGPU matrix output");
      timings.readbackMs += now() - readbackStarted;
      ensureFinite(output, "WebGPU output");
      if (this.lostReason) throw new Error(this.lostReason);
      return {
        output,
        timings,
        transientBufferBytes: maxTransientBufferBytes,
        weightTileCount,
      };
    } catch (error) {
      const allocationError = errorScopesOpen
        ? await this.device.popErrorScope().catch(() => null)
        : null;
      const validationError = errorScopesOpen
        ? await this.device.popErrorScope().catch(() => null)
        : null;
      errorScopesOpen = false;
      const reason = validationError?.message ?? allocationError?.message;
      throw new Error(
        reason ??
          (error instanceof Error ? error.message : "WebGPU matrix dispatch failed."),
      );
    } finally {
      inputBuffer.destroy();
      outputBuffer.destroy();
      parameterBuffer.destroy();
      readbackBuffer.destroy();
      for (const buffer of ephemeralWeightBuffers) buffer.destroy();
    }
  }

  destroy(): void {
    this.destroyCachedWeights();
    this.device.destroy();
    this.lostReason ??= "The WebGPU backend was closed.";
  }

  private async getPipeline(
    key: string,
    timings: WebGpuLinearTimings,
  ): Promise<GpuComputePipelineLike> {
    let pipelinePromise = this.pipelines.get(key);
    if (!pipelinePromise) {
      const started = now();
      this.device.pushErrorScope("validation");
      let scopeOpen = true;
      try {
        const module = this.device.createShaderModule({
          code: key === "f32" ? F32_SHADER : INT8_SHADER,
        });
        pipelinePromise = this.device.createComputePipelineAsync({
          layout: "auto",
          compute: { module, entryPoint: "main" },
        });
        this.pipelines.set(key, pipelinePromise);
        const pipeline = await pipelinePromise;
        const error = await this.device.popErrorScope();
        scopeOpen = false;
        timings.pipelineCompileMs += now() - started;
        if (error) {
          this.pipelines.delete(key);
          throw new Error(`WGSL validation failed: ${error.message}`);
        }
        return pipeline;
      } catch (error) {
        if (scopeOpen) await this.device.popErrorScope().catch(() => null);
        this.pipelines.delete(key);
        timings.pipelineCompileMs += now() - started;
        throw error;
      }
    }
    return pipelinePromise;
  }

  private async getWeightBuffers(
    weight: WebGpuLinearWeight,
    inputWidth: number,
    outputStart: number,
    outputCount: number,
    baseTransientBytes: number,
    timings: WebGpuLinearTimings,
  ): Promise<GpuWeightBuffers & { readonly cached: boolean }> {
    const key = weight instanceof Float32Array ? weight : weight;
    const existing = this.weightBuffers.get(key);
    if (existing) return { ...existing, cached: true };
    const rawWeight = weight instanceof Float32Array ? weight : weight.values;
    const fullWeightBytes = alignedBytes(rawWeight.byteLength);
    const fullScaleBytes =
      weight instanceof Float32Array ? 0 : alignedBytes(weight.scales.byteLength);
    const fullBytes = fullWeightBytes + fullScaleBytes;
    const fullWeightFits =
      fullWeightBytes <= this.storageBindingLimit &&
      fullWeightBytes <= this.deviceBufferLimit &&
      fullScaleBytes <= this.storageBindingLimit &&
      fullScaleBytes <= this.deviceBufferLimit &&
      fullBytes + this.cachedWeightBytes + baseTransientBytes <=
        this.memoryCapBytes;
    const selectedStart = outputStart * inputWidth;
    const selectedEnd = (outputStart + outputCount) * inputWidth;
    const selectedWeight = rawWeight.subarray(selectedStart, selectedEnd);
    const selectedScales =
      weight instanceof Float32Array
        ? undefined
        : weight.scales.subarray(outputStart, outputStart + outputCount);
    const weightBytes = fullWeightFits
      ? fullWeightBytes
      : alignedBytes(selectedWeight.byteLength);
    const scaleBytes = selectedScales
      ? fullWeightFits
        ? fullScaleBytes
        : alignedBytes(selectedScales.byteLength)
      : 0;
    const totalBytes = weightBytes + scaleBytes;
    if (
      totalBytes > this.storageBindingLimit ||
      (!fullWeightFits &&
        this.cachedWeightBytes + totalBytes > this.memoryCapBytes)
    ) {
      throw new RangeError("A chunked weight buffer exceeds the adapter or memory limit.");
    }
    const started = now();
    const weightBuffer = this.device.createBuffer({
      size: weightBytes,
      usage: BUFFER_USAGE.storage | BUFFER_USAGE.copyDst,
    });
    const scalesBuffer = weight instanceof Float32Array
      ? undefined
      : this.device.createBuffer({
          size: scaleBytes,
          usage: BUFFER_USAGE.storage | BUFFER_USAGE.copyDst,
        });
    const weightToUpload = fullWeightFits ? rawWeight : selectedWeight;
    const scalesToUpload = fullWeightFits
      ? weight instanceof Float32Array
        ? undefined
        : weight.scales
      : selectedScales;
    const paddedWeightBytes = new Uint8Array(weightBytes);
    paddedWeightBytes.set(
      new Uint8Array(
        weightToUpload.buffer,
        weightToUpload.byteOffset,
        weightToUpload.byteLength,
      ),
    );
    this.device.queue.writeBuffer(weightBuffer, 0, paddedWeightBytes);
    if (scalesBuffer && scalesToUpload) {
      this.device.queue.writeBuffer(scalesBuffer, 0, scalesToUpload);
    }
    await this.device.queue.onSubmittedWorkDone();
    const result = {
      weight: weightBuffer,
      scales: scalesBuffer,
      byteLength: totalBytes,
      cached: fullWeightFits,
    };
    if (fullWeightFits) {
      this.weightBuffers.set(key, result);
      this.cachedWeightBytes += totalBytes;
    }
    timings.weightUploadMs += now() - started;
    return result;
  }

  private destroyCachedWeights(): void {
    // WeakMap entries cannot be enumerated, so device destruction releases them.
    this.cachedWeightBytes = 0;
  }
}

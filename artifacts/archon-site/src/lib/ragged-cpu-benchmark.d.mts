export type RaggedBenchPreset = "canonical" | "december-13" | "custom";
export type RaggedBenchDtype = "int8" | "fp32";
export type RaggedBenchOperation = "sum" | "mean" | "max";

export const RAGGED_BENCH_SEED: number;
export const RAGGED_BENCH_TOLERANCE: number;
export const RAGGED_BENCH_MAX_BUFFER_BYTES: number;
export const RAGGED_BENCH_WIDTHS: readonly number[];
export const RAGGED_BENCH_WARM_RUNS: readonly number[];
export const RAGGED_BENCH_OPERATIONS: readonly RaggedBenchOperation[];

export interface RaggedBenchSpec {
  readonly preset: RaggedBenchPreset;
  readonly sequenceLengths: readonly (readonly number[])[];
  readonly featureWidth: number;
  readonly dtype: RaggedBenchDtype;
  readonly maxPatchLength: number;
  readonly seed: number;
  readonly patchCount: number;
  readonly totalRows: number;
  readonly maxObservedPatchLength: number;
  readonly bytesPerValue: number;
  readonly offsets: readonly number[];
  readonly sequenceOffsets: readonly number[];
  readonly storage: {
    readonly packedValueBytes: number;
    readonly patchOffsetBytes: number;
    readonly sequenceOffsetBytes: number;
    readonly denseValueBytes: number;
    readonly denseMaskBytes: number;
    readonly packedFormulaBytes: number;
    readonly denseFormulaBytes: number;
    readonly packedRepresentationBytes: number;
    readonly denseRepresentationBytes: number;
    readonly paddingRows: number;
  };
}

export interface RaggedBenchInput {
  readonly spec: RaggedBenchSpec;
  readonly values: Int8Array | Float32Array;
  readonly offsets: Uint32Array;
  readonly sequenceOffsets: Uint32Array;
  readonly segments: readonly { readonly startRow: number; readonly rowCount: number }[];
  readonly denseValues: Int8Array | Float32Array;
  readonly mask: Uint8Array;
  readonly packedRepresentationBytes: number;
  readonly denseRepresentationBytes: number;
  readonly excludedReductionOutputBytes: number;
}

export function createRaggedBenchSpec(
  preset: RaggedBenchPreset,
  custom?: {
    sequences?: number;
    patchesPerSequence?: number;
    maxPatchLength?: number;
    featureWidth?: number;
    dtype?: RaggedBenchDtype;
  },
): RaggedBenchSpec;
export function validateRaggedBenchSpec(spec: unknown): RaggedBenchSpec;
export function validateRaggedOffsets(
  offsets: number[] | Uint32Array,
  sequenceOffsets: number[] | Uint32Array,
  totalRows: number,
  patchCount: number,
): true;
export function prepareRaggedBenchInput(spec: unknown): RaggedBenchInput;
export function reducePacked(input: RaggedBenchInput, operation: RaggedBenchOperation): Float32Array;
export function reduceDense(input: RaggedBenchInput, operation: RaggedBenchOperation): Float32Array;
export function reduceScalarOracle(input: RaggedBenchInput, operation: RaggedBenchOperation): Float32Array;
export function maxAbsDifference(left: ArrayLike<number>, right: ArrayLike<number>): number;
export function runRaggedCpuBenchmark(
  input: RaggedBenchInput,
  operation: RaggedBenchOperation,
  warmRuns: 1 | 10 | 50,
  now?: () => number,
): {
  readonly seed: number;
  readonly operation: RaggedBenchOperation;
  readonly coldRunCount: 1;
  readonly warmRuns: number;
  readonly measurements: readonly {
    readonly id: "ragged" | "dense";
    readonly label: string;
    readonly coldMilliseconds: number;
    readonly warmMedianMilliseconds: number;
    readonly warmRunCount: number;
    readonly oracleDifference: number;
    readonly withinFp32Tolerance: boolean;
    readonly exactScalarParity: boolean;
  }[];
  readonly storage: {
    readonly packedBytes: number;
    readonly denseBytes: number;
    readonly denseMinusPackedBytes: number;
    readonly packedReductionPercent: number | null;
    readonly formulaPackedBytes: number;
    readonly formulaDenseBytes: number;
    readonly packedValueBytes: number;
    readonly patchOffsetBytes: number;
    readonly sequenceOffsetBytes: number;
    readonly denseValueBytes: number;
    readonly denseMaskBytes: number;
    readonly excludedOutputBytesPerRun: number;
    readonly breakEvenD: number | null;
    readonly breakEvenInterpretation: string;
  };
};

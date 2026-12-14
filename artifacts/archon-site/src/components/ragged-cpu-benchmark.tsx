import { useMemo, useState } from "react";
import {
  createRaggedBenchSpec,
  prepareRaggedBenchInput,
  RAGGED_BENCH_OPERATIONS,
  RAGGED_BENCH_SEED,
  RAGGED_BENCH_TOLERANCE,
  RAGGED_BENCH_WARM_RUNS,
  RAGGED_BENCH_WIDTHS,
  runRaggedCpuBenchmark,
  type RaggedBenchDtype,
  type RaggedBenchOperation,
  type RaggedBenchPreset,
} from "@/lib/ragged-cpu-benchmark.mjs";

type BenchmarkResult = ReturnType<typeof runRaggedCpuBenchmark>;
type CustomSettings = {
  sequences: number;
  patchesPerSequence: number;
  maxPatchLength: number;
  featureWidth: number;
  dtype: RaggedBenchDtype;
};

const initialCustom: CustomSettings = {
  sequences: 4,
  patchesPerSequence: 4,
  maxPatchLength: 16,
  featureWidth: 32,
  dtype: "fp32",
};

const numberFormatter = new Intl.NumberFormat("en-US");

function bytes(value: number) {
  return `${numberFormatter.format(value)} bytes`;
}

function duration(value: number) {
  if (value < 0.001) return "<0.001 ms (below timer resolution)";
  return `${value.toFixed(3)} ms`;
}

function describeError(error: unknown) {
  return error instanceof Error ? error.message : "The benchmark could not run.";
}

export function RaggedCpuBenchmark() {
  const [preset, setPreset] = useState<RaggedBenchPreset>("canonical");
  const [custom, setCustom] = useState(initialCustom);
  const [operation, setOperation] = useState<RaggedBenchOperation>("sum");
  const [warmRuns, setWarmRuns] = useState<1 | 10 | 50>(10);
  const [result, setResult] = useState<BenchmarkResult | null>(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);

  const preview = useMemo(() => {
    try {
      return {
        spec: createRaggedBenchSpec(preset, custom),
        error: "",
      };
    } catch (cause) {
      return { spec: null, error: describeError(cause) };
    }
  }, [preset, custom]);

  const runBenchmark = async () => {
    setError("");
    setResult(null);
    setRunning(true);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    try {
      if (!preview.spec) throw new RangeError(preview.error || "The selected workload is invalid.");
      const prepared = prepareRaggedBenchInput(preview.spec);
      setResult(runRaggedCpuBenchmark(prepared, operation, warmRuns));
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setRunning(false);
    }
  };

  const updateCustom = <K extends keyof CustomSettings>(
    key: K,
    value: CustomSettings[K],
  ) => setCustom((previous) => ({ ...previous, [key]: value }));

  return (
    <section
      id="ragged-bench"
      tabIndex={-1}
      className="mx-auto max-w-[1120px] scroll-mt-32 px-5 pb-10 md:px-12"
      aria-labelledby="ragged-bench-title"
      data-testid="ragged-bench"
    >
      <div className="rounded-sm border border-morgan-cyan/70 bg-morgan-panel p-5 sm:p-7">
        <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
          Local JavaScript · CPU reference
        </p>
        <h2 id="ragged-bench-title" className="mt-2 text-2xl font-bold sm:text-3xl">
          Ragged vs. Dense CPU Reference Bench
        </h2>
        <div className="mt-4 border-2 border-morgan-yellow bg-[#0b0e11] p-4 text-base font-bold leading-7 text-morgan-yellow sm:p-5" role="note" data-testid="ragged-bench-disclaimer">
          JS CPU reference only · not WASM SIMD, not WebGPU, not physical iPhone telemetry.
        </div>
        <p className="mt-3 max-w-4xl text-sm leading-6 text-morgan-muted">
          This browser-only benchmark creates deterministic inputs locally. It
          makes no benchmark network calls. Both reducers receive the same
          generated values: packed values with validated <code>Uint32</code>{" "}
          offsets, and dense padded values with a validity mask. Input generation
          and layout conversion are outside the timed reducer calls. A local,
          deterministic MathCore-style preflight validates offsets, dimensions,
          and caps before large typed-array allocations; it is not a connection
          to G4LO's MathCore implementation.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="grid gap-2 text-sm font-semibold" htmlFor="ragged-bench-preset">
            Workload preset
            <select
              id="ragged-bench-preset"
              className="min-h-12 w-full border border-morgan-line bg-morgan-page px-3 py-2 text-morgan-ink"
              value={preset}
              data-testid="select-ragged-bench-preset"
              onChange={(event) => {
                setPreset(event.currentTarget.value as RaggedBenchPreset);
                setResult(null);
                setError("");
              }}
            >
              <option value="canonical">Canonical lengths [3, 5, 2, 7] · INT8 d=1</option>
              <option value="december-13">December 13 dimensions · FP32 d=64</option>
              <option value="custom">Custom bounded workload</option>
            </select>
          </label>

          <label className="grid gap-2 text-sm font-semibold" htmlFor="ragged-bench-operation">
            Reduction
            <select
              id="ragged-bench-operation"
              className="min-h-12 w-full border border-morgan-line bg-morgan-page px-3 py-2 text-morgan-ink"
              value={operation}
              data-testid="select-ragged-bench-operation"
              onChange={(event) => {
                setOperation(event.currentTarget.value as RaggedBenchOperation);
                setResult(null);
              }}
            >
              {RAGGED_BENCH_OPERATIONS.map((item) => (
                <option key={item} value={item}>{item[0]!.toUpperCase() + item.slice(1)}</option>
              ))}
            </select>
          </label>
        </div>

        {preset === "custom" && (
          <fieldset className="mt-4 border border-morgan-line p-4">
            <legend className="px-2 font-semibold">Custom bounds · fixed seed {RAGGED_BENCH_SEED}</legend>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="grid gap-1 text-sm font-semibold" htmlFor="ragged-custom-sequences">
                Sequences · 1–8
                <input
                  id="ragged-custom-sequences"
                  type="number"
                  min="1"
                  max="8"
                  step="1"
                  value={Number.isFinite(custom.sequences) ? custom.sequences : ""}
                  data-testid="input-ragged-custom-sequences"
                  onChange={(event) => updateCustom("sequences", event.currentTarget.valueAsNumber)}
                  className="min-h-11 w-full border border-morgan-line bg-morgan-page px-2 text-morgan-ink"
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold" htmlFor="ragged-custom-patches">
                Patches per sequence · 1–8
                <input
                  id="ragged-custom-patches"
                  type="number"
                  min="1"
                  max="8"
                  step="1"
                  value={Number.isFinite(custom.patchesPerSequence) ? custom.patchesPerSequence : ""}
                  data-testid="input-ragged-custom-patches"
                  onChange={(event) => updateCustom("patchesPerSequence", event.currentTarget.valueAsNumber)}
                  className="min-h-11 w-full border border-morgan-line bg-morgan-page px-2 text-morgan-ink"
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold" htmlFor="ragged-custom-max-length">
                Max rows per patch · 1–64
                <input
                  id="ragged-custom-max-length"
                  type="number"
                  min="1"
                  max="64"
                  step="1"
                  value={Number.isFinite(custom.maxPatchLength) ? custom.maxPatchLength : ""}
                  data-testid="input-ragged-custom-max-length"
                  onChange={(event) => updateCustom("maxPatchLength", event.currentTarget.valueAsNumber)}
                  className="min-h-11 w-full border border-morgan-line bg-morgan-page px-2 text-morgan-ink"
                />
              </label>
              <label className="grid gap-1 text-sm font-semibold" htmlFor="ragged-custom-width">
                Feature width d
                <select
                  id="ragged-custom-width"
                  value={custom.featureWidth}
                  data-testid="select-ragged-custom-width"
                  onChange={(event) => updateCustom("featureWidth", Number(event.currentTarget.value))}
                  className="min-h-11 w-full border border-morgan-line bg-morgan-page px-2 text-morgan-ink"
                >
                  {RAGGED_BENCH_WIDTHS.map((width) => <option key={width} value={width}>{width}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-semibold" htmlFor="ragged-custom-dtype">
                Value type
                <select
                  id="ragged-custom-dtype"
                  value={custom.dtype}
                  data-testid="select-ragged-custom-dtype"
                  onChange={(event) => updateCustom("dtype", event.currentTarget.value as RaggedBenchDtype)}
                  className="min-h-11 w-full border border-morgan-line bg-morgan-page px-2 text-morgan-ink"
                >
                  <option value="int8">INT8 · 1 byte/value</option>
                  <option value="fp32">FP32 · 4 bytes/value</option>
                </select>
              </label>
            </div>
            <p className="mt-3 text-xs leading-5 text-morgan-muted">
              At most 8 sequences × 8 patches per sequence, 64 rows per patch,
              4,096 total rows, and a 16 MiB combined-buffer cap.
            </p>
          </fieldset>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_13rem] sm:items-end">
          <label className="grid gap-2 text-sm font-semibold" htmlFor="ragged-bench-warm-runs">
            Warm runs after one cold run
            <select
              id="ragged-bench-warm-runs"
              className="min-h-12 w-full border border-morgan-line bg-morgan-page px-3 py-2 text-morgan-ink"
              value={warmRuns}
              data-testid="select-ragged-bench-warm-runs"
              onChange={(event) => {
                setWarmRuns(Number(event.currentTarget.value) as 1 | 10 | 50);
                setResult(null);
              }}
            >
              {RAGGED_BENCH_WARM_RUNS.map((count) => (
                <option key={count} value={count}>{count} warm {count === 1 ? "run" : "runs"}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="min-h-12 border border-[#B8C76F] bg-[#B8C76F] px-4 py-3 font-bold text-[#0B0E11] hover:brightness-110 focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#B8C76F] disabled:cursor-wait disabled:opacity-70"
            onClick={runBenchmark}
            disabled={running || Boolean(preview.error)}
            data-testid="ragged-bench-run"
          >
            {running ? "Running local CPU…" : "Run local CPU benchmark"}
          </button>
        </div>

        <p className="mt-3 text-sm leading-6 text-morgan-muted" data-testid="ragged-bench-preview">
          {preview.error
            ? `Input rejected before buffers are allocated: ${preview.error}`
            : `${preview.spec!.sequenceLengths.length} sequences · ${preview.spec!.patchCount} patches · ${numberFormatter.format(preview.spec!.totalRows)} rows · d=${preview.spec!.featureWidth} · ${preview.spec!.dtype.toUpperCase()} · fixed seed ${preview.spec!.seed}`}
        </p>
        {preset === "december-13" && (
          <p className="mt-2 border-l-4 border-morgan-cyan bg-morgan-blue/30 p-3 text-sm leading-6">
            Same documented dimensions and seed, with freshly regenerated
            deterministic row values. The original archived row fixture was not
            recovered, so this is not an exact reproduction of the December 13
            sample or its reported timing.
          </p>
        )}

        {error && (
          <p className="mt-3 border-l-4 border-morgan-coral bg-[#211419] p-3 text-sm font-semibold text-morgan-ink" role="alert" data-testid="ragged-bench-error">
            Input rejected: {error}
          </p>
        )}

        {result && preview.spec && (
          <div className="mt-5 space-y-4" data-testid="ragged-bench-results" aria-live="polite">
            <div className="grid gap-3 sm:grid-cols-2">
              {result.measurements.map((measurement) => (
                <article key={measurement.id} className="border border-morgan-line bg-morgan-page p-4">
                  <h3 className="font-code text-sm uppercase tracking-[.1em] text-morgan-cyan">{measurement.label}</h3>
                  <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-sm">
                    <dt>Representation bytes</dt><dd className="text-right font-semibold">{bytes(measurement.id === "ragged" ? result.storage.packedBytes : result.storage.denseBytes)}</dd>
                    <dt>Cold · one run</dt><dd className="text-right font-semibold">{duration(measurement.coldMilliseconds)}</dd>
                    <dt>Warm · median of {measurement.warmRunCount}</dt><dd className="text-right font-semibold">{duration(measurement.warmMedianMilliseconds)}</dd>
                    <dt>Max difference vs scalar oracle</dt><dd className="text-right font-semibold">{measurement.oracleDifference.toExponential(2)}</dd>
                    <dt>Exact scalar parity</dt><dd className="text-right font-semibold">{measurement.exactScalarParity ? "Yes" : "No"}</dd>
                  </dl>
                </article>
              ))}
            </div>

            <section className="border border-morgan-line p-4" aria-labelledby="ragged-bench-storage-title">
              <h3 id="ragged-bench-storage-title" className="font-semibold">Storage comparison for this run</h3>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[minmax(12rem,.7fr)_1fr]">
                <dt>Dense minus packed</dt><dd>{bytes(result.storage.denseMinusPackedBytes)} {result.storage.denseMinusPackedBytes >= 0 ? "saved by packed representation" : "extra packed storage"}</dd>
                <dt>Dense-byte reduction</dt><dd>{result.storage.packedReductionPercent?.toFixed(1) ?? "N/A"}%</dd>
                <dt>Patch-only formula count</dt><dd>{bytes(result.storage.formulaPackedBytes)} packed vs {bytes(result.storage.formulaDenseBytes)} dense; sequence offsets and dense mask excluded.</dd>
                <dt>Full input representation</dt><dd>{bytes(result.storage.packedBytes)} packed incl. patch/sequence offsets vs {bytes(result.storage.denseBytes)} dense incl. validity mask.</dd>
                <dt>Break-even feature width</dt><dd>{result.storage.breakEvenD === null ? result.storage.breakEvenInterpretation : `d = ${result.storage.breakEvenD.toFixed(2)}; ${result.storage.breakEvenInterpretation}`}</dd>
                <dt>Excluded from representation count</dt><dd>Typed-array reduction output per invocation: {bytes(result.storage.excludedOutputBytesPerRun)}. Runtime/allocator overhead and temporary JavaScript objects are not measured as memory.</dd>
              </dl>
            </section>
            <p className="text-sm leading-6 text-morgan-muted">
              Timing uses this browser’s JavaScript CPU wall clock. One cold
              reducer call is timed once; the selected 1, 10, or 50 warm calls
              are timed separately and summarized by their median. Output-buffer
              allocation is inside the timed call; workload generation,
              conversion and layout allocation are outside it. No total process
              memory measurement is made. FP32 parity tolerance is ≤{" "}
              {RAGGED_BENCH_TOLERANCE}; exact zero is reported when observed.
            </p>
          </div>
        )}

      </div>
    </section>
  );
}

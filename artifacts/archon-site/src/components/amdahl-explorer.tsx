import { useState } from "react";
import { calculateAmdahlSpeedup } from "@/lib/amdahl-law.mjs";

function formatSpeedup(value: number): string {
  return Number.isFinite(value) ? `${value.toFixed(2)}×` : "No finite cap";
}

export function AmdahlExplorer() {
  const [runtimePercent, setRuntimePercent] = useState(50);
  const [kernelSpeedup, setKernelSpeedup] = useState(4);
  const runtimeFraction = runtimePercent / 100;
  const { totalSpeedup, maximumTotalSpeedup } = calculateAmdahlSpeedup(
    runtimeFraction,
    kernelSpeedup,
  );

  return (
    <section
      id="amdahl-explorer"
      className="rounded-lg border border-morgan-line bg-[#0b0e11] p-5 text-[#f4f4f4] sm:p-6"
      aria-labelledby="amdahl-explorer-title"
      data-testid="amdahl-explorer"
    >
      <p className="font-code text-xs uppercase tracking-[.14em] text-[#fff28a]">
        Hypothetical limits
      </p>
      <h3
        id="amdahl-explorer-title"
        className="mt-2 font-editorial text-2xl text-white"
      >
        Amdahl’s law explorer
      </h3>
      <p id="amdahl-assumptions-note" className="mt-2 max-w-3xl text-sm leading-6">
        Set assumptions for the fraction of a workload that could be sped up and
        the speedup of that part. These controls do not run or change an Archon
        model, and they do not use measured Archon runtime shares or kernel
        speedups.
      </p>

      <fieldset className="mt-5 grid gap-5 sm:grid-cols-2">
        <legend className="sr-only">Hypothetical Amdahl law assumptions</legend>
        <label className="grid gap-2 text-sm font-semibold">
          <span className="flex items-baseline justify-between gap-3">
            <span id="amdahl-runtime-fraction-label">
              Runtime fraction optimized
            </span>
            <output
              className="font-mono text-[#fff28a]"
              data-testid="amdahl-runtime-fraction-value"
            >
              {runtimePercent}%
            </output>
          </span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            aria-labelledby="amdahl-runtime-fraction-label"
            value={runtimePercent}
            onChange={(event) =>
              setRuntimePercent(Number(event.currentTarget.value))
            }
            aria-describedby="amdahl-assumptions-note"
            aria-valuetext={`${runtimePercent} percent of the hypothetical runtime`}
            className="min-h-11 w-full accent-[#b8c76f] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#fff28a]"
            data-testid="input-amdahl-runtime-fraction"
          />
          <span className="text-xs font-normal text-[#c9d3d8]">
            The remaining {100 - runtimePercent}% is unchanged.
          </span>
        </label>

        <label className="grid gap-2 text-sm font-semibold">
          <span className="flex items-baseline justify-between gap-3">
            <span id="amdahl-kernel-speedup-label">Kernel speedup</span>
            <output
              className="font-mono text-[#fff28a]"
              data-testid="amdahl-kernel-speedup-value"
            >
              {kernelSpeedup.toFixed(1)}×
            </output>
          </span>
          <input
            type="range"
            min="1"
            max="20"
            step="0.5"
            aria-labelledby="amdahl-kernel-speedup-label"
            value={kernelSpeedup}
            onChange={(event) =>
              setKernelSpeedup(Number(event.currentTarget.value))
            }
            aria-describedby="amdahl-assumptions-note"
            aria-valuetext={`${kernelSpeedup.toFixed(1)} times faster for the hypothetical kernel`}
            className="min-h-11 w-full accent-[#b8c76f] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#fff28a]"
            data-testid="input-amdahl-kernel-speedup"
          />
          <span className="text-xs font-normal text-[#c9d3d8]">
            Assumed speedup for only the selected fraction.
          </span>
        </label>
      </fieldset>

      <div
        className="mt-6 grid gap-3 sm:grid-cols-2"
        aria-live="polite"
        aria-atomic="true"
        data-testid="amdahl-results"
      >
        <div className="rounded border border-[#546a76] bg-[#10212b] p-4">
          <p className="text-sm font-semibold">Hypothetical total speedup</p>
          <output
            className="mt-1 block font-mono text-2xl text-[#fff28a]"
            data-testid="amdahl-total-speedup"
          >
            {formatSpeedup(totalSpeedup)}
          </output>
        </div>
        <div className="rounded border border-[#546a76] bg-[#10212b] p-4">
          <p className="text-sm font-semibold">Limit if that part became infinitely fast</p>
          <output
            className="mt-1 block font-mono text-2xl text-[#fff28a]"
            data-testid="amdahl-maximum-speedup"
          >
            {formatSpeedup(maximumTotalSpeedup)}
          </output>
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-[#c9d3d8]">
        Formula: total speedup = 1 / ((1 − p) + p / s), where p is the selected
        runtime fraction and s is the selected kernel speedup. Results are
        hypothetical bounds—not measured Archon results or a prediction that a
        kernel can reach the selected speedup.
      </p>
    </section>
  );
}

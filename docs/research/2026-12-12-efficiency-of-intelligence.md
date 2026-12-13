# Efficiency of Intelligence — December 12, 2026
## Website copy
How much reliable intelligence can we produce within a finite computational and energy budget?
Archon investigates two equally necessary objectives: improving what a language model learns and improving how efficiently it performs computation. Measure useful, verifiable output against time, memory and energy, not parameter count or prediction loss alone.

**Battery is Truth.** The goal is a model that produces more reliable answers within a constrained physical device budget.

## Parallel research tracks
A: Learning — finish eleven-seed frozen 600-step baseline (11,22,33,44,55,66,77,88,99,110,121); reproduce seed 55; investigate errors using development data only; compare training duration, learning rate, balanced examples and explicit unknown examples.
B: Computation — direct UTF-8, fixed patches, novelty vs true Shannon entropy, ragged tensors, CPU/WASM SIMD/WebGPU parity and resource budgets. Both tracks are required. Integrate with Anchor/MathCore/ProofGate/Ledger/human authorization, then evaluate INT8 and physical offline iPhone.
Preserve frozen historical held-out results. Use fresh locked test only after selection. No claim of improvement until measured across seeds.

## Proposed extended training
Eleven seeds, checkpoints at 600, 900, 1200, 1800, 2400 steps: 55 evaluations, 26,400 total training steps if each run continues under one consistent schedule. Preserve optimizer/RNG state and distinguish changed schedules from exact reproduction. At reported seed55 13.272 seconds per 600 steps, linear estimate 583.968 seconds (~9m44s), excluding overhead, not a phone benchmark. Complete baseline first; do not tune on historical held-out set.

## Metrics
A = correct answers / total answers.
P = correct complete pairs / total pairs.
U = invented unknown values / unknown cases.
E = correct complete answers / elapsed seconds.
M = correct complete answers / peak memory MiB.
B = correct complete answers / joules consumed.
Define complete answer unit consistently; publish numerator, denominator, workload, raw vs guarded outputs, device/runtime and measurement method. Undefined denominators or unavailable measurements are N/A, not zero. Peak memory ratio is a workload-specific proxy, not throughput. Separate training and inference. Report accuracy and coverage alongside efficiency to avoid rewarding abstention or tiny workloads. Energy requires measured or explicitly calibrated joules; battery percentage and elapsed time are proxies only. Record brightness, audio, concurrent workload, thermal state, battery start/end, repetitions and idle baseline; never infer joules from percentage alone.

## Replit website implementation
Add an accessible “Efficiency of Intelligence” explainer on the homepage and link to Device Lab for methodology. Show two equally necessary tracks converging on guarded offline phone inference. Display formulas with plain-language labels and units, proposed vs measured badges/text, and N/A for unavailable metrics. Optional calculator with clearly labeled illustrative inputs, no fabricated measurements. Use existing C64 palette, high contrast, responsive phone layout, keyboard access, reduced motion, static readable content without JS. Preserve Bigfoot and pink moth. Do not imply benchmark success, actual SIMD/GPU execution or phone validation before evidence. Add tests for zero denominator, missing energy, narrow viewport and contrast. Reconcile existing master handoff and ragged tensor specs; no main merge or deploy without authorization.

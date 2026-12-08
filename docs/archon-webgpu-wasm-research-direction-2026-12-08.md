# Archon browser compute research direction — 8 December 2026

## Status

**Research checkpoint only. No WASM or WebGPU inference backend is implemented
by this proposal. Do not publish it as a performance result.**

The central research question is:

> Can a bunch of little AIs working together do the job of one big AI without
> burning as much electricity?

This checkpoint proposes a staged comparison of browser compute backends and
later, bounded multi-model experiments. It does not claim that quantization,
GPU execution, multiple small models, or local inference saves energy. It does
not claim iPhone WebGPU support or physical iPhone results.

## Current implementation inspected

The browser inference path runs in a JavaScript Web Worker. Its reference
backend uses JavaScript typed arrays and floating-point operations. The
experimental INT8 bundle stores quantized weights, but the runtime dequantizes
them for floating-point computation; it is not native INT8 compute.

As of this checkpoint, the repository has no WebGPU/WGSL inference backend and
no WebAssembly inference backend. Existing browser timings and host comparisons
remain tied to their recorded browser or host environments; they do not
establish GPU acceleration, native low-bit arithmetic, phone performance, or
energy savings.

## Backend research matrix

| Backend | Status | Storage and arithmetic to report |
| --- | --- | --- |
| JavaScript CPU · FP32 reference | Implemented reference | Model tensors and outputs use `Float32Array`; projection multiplies and adds use JavaScript `Number`, with accumulation rounded by `Math.fround`. Preserve this path as the baseline and fallback; do not imply it is a native WGSL or WASM kernel. |
| JavaScript CPU · INT8 stored weights | Implemented experiment | INT8 weight storage, then dequantization and floating-point operations. Report the quantization scales and the dequantized arithmetic; do not call it native INT8 compute. |
| WebAssembly CPU | Optional future fallback | Not implemented. Each build must state whether its kernels use scalar F32, SIMD F32, or actual integer arithmetic. “WASM” alone does not identify the arithmetic. |
| WebGPU · INT8 weight storage, floating-point WGSL | Proposed | Store packed INT8 weights, unpack/apply scales in WGSL, and perform floating-point operations. This is not native INT8 compute. |
| WebGPU · packed INT8 DP4a | Optional, feature-gated research | Use only when the browser exposes `packed_4x8_integer_dot_product`; detect support and report it. Otherwise fall back. The extension supplies packed 8-bit dot-product operations; it is not universal across browsers or devices. |
| WebGPU · packed INT4 storage | Optional future experiment | Pack 4-bit values, then explicitly unpack or expand them to 8-bit lanes for a supported DP4a path, or dequantize to floating point. This is not native INT4 compute. |

**WASM is not required for WebGPU.** A JavaScript application can submit WGSL
shaders through WebGPU. WASM remains a separate possible CPU backend or fallback.

## Proposed staged experiment

All backend comparisons must use the same pinned model artifact and hash,
tokenizer, input cases, decoding settings, and task rubric. Record the actual
backend and arithmetic used for each run, along with feature-detection results
and any fallback reason.

1. Keep the existing JavaScript CPU FP32 reference unchanged.
2. Keep the JavaScript CPU INT8-storage/dequantized-F32 path as a separate
   comparison.
3. If justified by the baseline, prototype a WASM CPU path and state its actual
   scalar, SIMD, floating-point, or integer arithmetic.
4. Prototype WebGPU INT8 weight storage with floating-point WGSL operations.
5. Evaluate packed INT8 DP4a only when the optional feature is available; test
   the fallback on unsupported implementations.
6. Treat packed INT4 as a separate storage experiment. Test nibble packing,
   sign extension, expansion, scales, zero points, rounding, saturation, and
   output parity. Do not label expansion to 8-bit lanes as native INT4.
7. Start with one model on one device. Only after comparable single-device
   results, propose two models on one device, then two physical devices,
   specialization, and a bounded mesh. Treat communication, coordination,
   synchronization, retries, and idle work as part of the cost.

## Measurements and acceptance boundaries

For each run, record model storage bytes, peak memory where exposed, time to
first output, throughput, task quality, workload identity, model and tokenizer
hashes, runtime/browser/device, and actual backend. A backend name is not
evidence that its intended arithmetic executed.

Physical runs may additionally record battery observations, external
temperature, network transfer, coordination overhead, and infrastructure costs
where measurable. Label operation counts, elapsed time, battery percentage,
and timing estimates as proxies; they are not joules. Report total energy per
correctly completed task only when positive energy in joules was actually
measured and task quality is comparable. Include network and infrastructure
costs in the accounting boundary where they can be measured; otherwise mark
them unknown.

Any future G4LO energy-aware router should consider measured efficiency and
quality, available resource budgets, and human authorization—not speed alone.
That routing policy is a research direction, not an implemented capability.

No claim of lower energy, higher quality, native INT4, or iPhone GPU support is
allowed without matching evidence from the relevant physical device and
workload. Physical iPhone testing, Safari/WebGPU compatibility, energy, battery,
and thermal results remain pending.

## References

- [W3C WebGPU Shading Language (WGSL)](https://gpuweb.github.io/gpuweb/wgsl/)
- [MDN: WGSLLanguageFeatures](https://developer.mozilla.org/en-US/docs/Web/API/WGSLLanguageFeatures)
- [Chrome for Developers: DP4a built-in functions support in WGSL](https://developer.chrome.com/blog/new-in-webgpu-123)

## Related INT4 checkpoint

The separate [8 December INT4 research direction](research/archon-int4-research-directions-2026-12-08.md)
adds existing-model controls, independent Archon precision experiments, nibble
packing, and theoretical raw-weight sizes. It preserves this backend matrix;
neither checkpoint implements a new inference backend.

# Dynamic-length ragged tensors — 2026-12-12
Status: proposed research; no implementation or measured speedup. Companion to 2026-12-12-byte-patching-runtime-roadmap.md and master handoff.

## Representation
For patch lengths [3,5,2,7], pack 17 bytes/feature rows into contiguous values with offsets [0,3,8,10,17]. Dense padded baseline uses 28 slots (39.29% fewer value slots before metadata/alignment). For feature width d and scalar size b, packed storage = 17*d*b + 5*offset_bytes versus dense 28*d*b, excluding allocator overhead. Batch sequence offsets separately prevent cross-document attention. Byte offsets are not Unicode character indices. Preserve exact UTF-8 roundtrip; individual byte patches may split code points; decode only complete stream or use incremental strict decoder.

## Contract
Offsets integer, monotone, start 0, end values length; nonempty patches, explicit empty sequence policy, bounded lengths/counts/total bytes, checked integer arithmetic. Reject malformed metadata before dispatch. Causal segmentation uses only information available at boundary; no future or target leakage. Preserve positional semantics, masks and sequence isolation. Distinguish ragged local byte computation from global patch representations; a patch-level transformer can still require padding across batches.

## Runtime
Implement reference pack/unpack and segment reductions first. Compare dense masked, packed offsets, length-bucketed and hybrid approaches with identical weights and inputs. WASM SIMD contiguous inner dimension with scalar tail; WebGPU storage buffers with explicit offsets, bounds and alignment, dispatch buckets or segmented kernels, no assumed native ragged tensor support. Compare CPU reference and GPU outputs within declared tolerances; fallback on unsupported backend/device loss. Account for gather/scatter, metadata, dispatch, divergence, transfers, padding and peak allocation. Do not assume fewer slots means lower latency or energy.

## Acceptance fixtures
Lengths [3,5,2,7], singleton, empty batch, max length, invalid offsets, overflow, mixed Unicode, multibyte boundary, randomized pack/unpack, causal isolation, dense-vs-packed numerical parity, SIMD tail, GPU fallback, resource cap rejection. Benchmark variable length distributions with fixed seed, warm/cold runs, bytes/sec, peak memory, total latency and physical phone observations. Keep eleven-seed baseline frozen; no quantization or training changes authorized by this document. Entropy proposes patch boundaries; deterministic validation checks structure, not semantic truth.

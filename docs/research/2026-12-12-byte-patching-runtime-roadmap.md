# Archon research checkpoint — 2026-12-12

Status: proposed research, not implemented. No Replit credits required for this documentation change.

## Freeze first
Preserve original six-seed held-out results and eleven-seed plan (11,22,33,44,55,66,77,88,99,110,121). Seed 55 remains investigative baseline, not production. Reproduce it and complete validation-only comparisons before quantization. Do not tune on historical held-out data; reserve a fresh final test set.

## Research tracks
- Direct UTF-8: strict byte input and output, existing baseline.
- Fixed byte patches: compare patch lengths under matched compute and parameter budgets.
- BLT-inspired dynamic patches: use causal next-byte entropy to allocate patch boundaries; compare against fixed patches and conventional token baseline. Reference: https://arxiv.org/abs/2412.09871 and https://github.com/facebookresearch/blt . Patches scaling better than tokens is an empirical hypothesis for Archon, not a universal guarantee.
- Shannon entropy: H=-sum(p_i log2 p_i), with 0 log2 0=0; 256 byte outcomes imply maximum 8 bits. Test normalization, uniform and degenerate distributions, causal boundaries, UTF-8 reconstruction, patch length bounds and deterministic replay. Entropy is not correctness.
- SIMD (WebAssembly SIMD where supported): benchmark scalar versus vectorized kernels, verify numerical parity and fallback.
- WebGPU: feature-detect, benchmark initialization, transfers, dispatch, memory and steady-state throughput against CPU/SIMD; handle unsupported devices and device loss; no claim of physical iPhone support without testing.
- Mathematical boundaries: separate exploratory hybrid patch policy with explicit structured/math boundaries; compare with entropy-only policy without leaking answers or future bytes.
- INT8: after baseline investigation, compare F32 and INT8 on matched inputs and checkpoints; preserve raw outputs, quantization configuration and hashes.
- Anchor/MathCore: independently validate syntax, arithmetic, evidence and pair consistency; distinguish unknown from zero. Probability proposes, MathCore validates, Ledger remembers, Human authorizes. Log raw and guarded results separately.

## Evidence and device acceptance
Report bits per byte, bytes/sec, exact answers, complete pairs, missing-value errors, parameter count, compute budget, memory, latency, device/backend, thermal and battery observations. Compare matched data, budgets and seeds; report overhead and failures. Use development data for selection; final untouched test only after freezing choices. Test offline on physical iPhone with controlled and concurrent workloads, reduced motion and bounded device resources. No deployment, training or architecture changes authorized by this checkpoint. Keep large artifacts out of Git and document reproduction/storage boundaries.

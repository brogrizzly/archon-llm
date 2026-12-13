# Ragged tensor acceptance review — 2026-12-12
Owner supplied a Node ESM acceptance suite importing ragged-tensor.mjs and ragged-tensor-v0.json. This document records its contract and review, not the verbatim source or a test execution. Status NOT RUN; locate original source and dependencies before claiming results.

## Existing 14 fixtures
01 canonical lengths [3,5,2,7], offsets, sequence offsets, storage stats; 02 singleton; 03 empty batch short circuit before GPU; 04 max length; 05 invalid offsets; 06 checked u32 addition and storage overflow; 07 mixed Unicode; 08 split multibyte UTF-8; 09 seeded Mulberry32 randomized roundtrip; 10 causal segmentation and sequence prefix isolation; 11 dense/packed reduction parity; 12 vector-width/tail parity; 13 mocked no-adapter and device-loss fallback; 14 patch count, feature width and buffer caps.
Expected exports: DEFAULT_CONTRACT, RAGGED_ERRORS, checkedAddU32, checkedStorageBytes, computeStorageStats, validateRagged, packRagged, unpackRagged, decodeRaggedUtf8Stream, densePadFromRagged, segmentReduceRagged, segmentReduceDense, causalSegmentBytes, causalSequencePrefixReduce, dispatchRaggedReduce.
Run node ragged-tensor.test.mjs once source and JSON fixture are available; nonzero exit on failure.

## Strengthen before acceptance
- Causality: compare all completed prefix boundaries in both directions; require nonzero eligible comparisons; test many suffix mutations and within-sequence future perturbations. Test independent sequence isolation at feature width >1.
- SIMD: current parity tests do not establish actual SIMD execution. Add independent scalar oracle, actual WASM SIMD backend identity and tail coverage.
- WebGPU: mocks are fallback-only. Add real adapter parity, validation before dispatch, device-loss recovery and explicit skip on unsupported hardware.
- Storage: account for both offset tables, alignment, temporary buffers and peak allocation. Canonical u8 values alone save 11 slots but 5 u32 patch offsets add 20 bytes; no net savings in that simplified comparison. State dense metadata assumptions.
- UTF-8: malformed/truncated input, overlong encodings, BOM policy, sequence boundary reset; no silent replacement or cross-document completion.
- Resource caps: validate before runtime allocation; reject unsafe integer inputs, invalid contract overrides, dtype mismatch, unsupported reductions and nonfinite float inputs under explicit policy. Validate original numbers before typed-array coercion.
- Harness: validate fixture schema, unique IDs and exact required set; record seed, runtime, backend, SHA and observed results. No test count as evidence of pass.
- Keep historical eleven-seed model investigation independent; no training/quantization/deployment authorized.
See master handoff and ragged tensor spec. Reconcile any existing implementation before adding duplicate files.

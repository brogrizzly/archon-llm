# Ragged reference source review — 2026-12-12
All three source components were supplied in conversation: reference module, JSON fixtures, Node acceptance harness. This checkpoint is a source review only, not a verbatim source archive or execution result.

The reference explicitly uses BigInt multiplication and UINT32_MAX byte ceiling; fixture 06 is consistent with this policy. Canonical fixture storage excludes sequence metadata by design; runtime cap includes both tables. With two sequences, canonical packed totals are 49 bytes u8 and 4384 bytes f32 d64, excluding alignment; dense values alone 28 and 7168.

## Required hardening
1. causalSegmentBytes implements novelty 1-count/prefixLength, not Shannon entropy or learned BLT surprisal. Name accordingly; enforce input type, threshold and patch length limits. Preserve causal semantics and distinguish final flush from committed boundaries.
2. Four-wide JS unrolling is not verified WASM SIMD. GPU backend is injected interface only. Validate GPU output type, shape, finite values and parity before claiming backend success.
3. decodeRaggedUtf8Stream currently decodes across sequence boundaries; reset decoder per sequence or reject multi-sequence input. Preserve BOM explicitly and reject non-u8/d!=1. Avoid unnecessary copies.
4. densePadFromRagged allocates potentially enormous padded buffers without preflight cap; reduction outputs and unpack copies also require aggregate budget checks. Metadata arrays allocated before cap in packRagged. Limit sequence count and validate overrides before allocation.
5. Reject unknown dtype/op, mismatched b and typed array, nonfinite values, coercion of invalid byte values, invalid contract overrides and array-like impostors. Resolve optional seqOffsets inconsistency in prefix reduction; define empty patch/sequence semantics.
6. Add independent maxTotalRows fixture, nonvacuous causal checks, real SIMD/GPU evidence, malformed UTF8 and allocation guards. Fixture JSON pasted with missing opening brace/quote; restore syntax explicitly.
7. Preserve supplied original source separately when available as files; run exact baseline before changes and report SHA, runtime, results, then harden in separate commit. Do not claim 14/14 pass without execution. No model training, quantization, main merge or deployment authorized.

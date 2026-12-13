# Ragged V0 CPU Reference — Reconstructed Baseline & Hardening Evidence (2026-12-12)

**Branch:** `research/ragged-cpu-v0` (reconciled from local `research/direct-utf8-investigation` and `origin/research/direct-utf8-investigation` `a3ffce544cc6ed2592b15c932264642f07f4283`)
**Status:** CPU-only reconstructed reference and hardening implemented and tested; WASM SIMD, WebGPU, and physical iPhone measurements remain `UNSUPPORTED / SKIPPED` or `PENDING`.
**Provenance:** The three original chat-supplied source files (`ragged-tensor.mjs`, `ragged-tensor-v0.json`, `ragged-tensor.test.mjs`) were not found in the workspace or any fetched Git ref. This implementation is an explicit spec-driven **reconstruction** based on `2026-12-12-ragged-tensor-spec.md`, `2026-12-12-ragged-acceptance-review.md`, and `2026-12-12-ragged-reference-source-review.md`, not an exact reproduction of that missing source.

## Commits & Artifact Digests

- **Reconstructed baseline commit (14 fixtures):** `c48b527337e4eee6d021316c790185a673f6c17d`
- **Hardening & representation comparison commit:** `b7acf34ebab2eed266a3cfcad302287b279a8883`
- **Reference version:** `0.2.0-hardened-reconstruction`
- **Runtime:** `node 24.24.0 (linux/x64)`
- **Source SHA-256 (`lib/archon-inference/src/ragged-tensor.ts`):** `8dcce01ea3256bf47fc7f3a8c5944495ece17f39a23572e40795410e0a576162`
- **Fixtures SHA-256 (`lib/archon-inference/test/fixtures/ragged-tensor-v0.json`):** `bd44238245094867568409409a81bee0891a7752f847f709c310d59cdf50b309`

## Contract Summary

- Offsets: `Uint32Array` with `BigInt` checked byte arithmetic rejecting values above `0xFFFFFFFF`.
- Patches & batches: empty patches rejected (`EMPTY_PATCH`); empty batch allowed and short-circuits before adapter dispatch; empty sequences allowed by default or rejected when `allowEmptySequences: false`.
- Resource caps: `maxPatchLength = 65536`, `maxPatchCount = 65536`, `maxSequenceCount = 65536`, `maxTotalRows = 1048576`, `maxFeatureWidth = 4096`, `maxBufferBytes = 128 MiB`, `simdLaneBytes = 16`, `assumedStorageAlignmentBytes = 256` (assumption only, subject to device limits), `numericalTolerance = 1e-5`.
- Canonical `[3, 5, 2, 7]` storage stats (offsets `[0, 3, 8, 10, 17]`, sequence offsets `[0, 2, 4]`, excluding allocator overhead and alignment padding):
  - `u8, d=1`: patch-only `37` vs dense `28` bytes; full packed (with sequence offsets) `49` vs `28` bytes.
  - `f32, d=64`: patch-only `4372` vs dense `7168` bytes; full packed `4384` vs `7168` bytes.

## Fixture-by-Fixture Acceptance Results (`ragged-tensor.test.ts`)

All 14 deterministic fixtures plus schema/contract uniqueness check: **15/15 PASS** (CPU reference).

| Fixture | Description | Outcome |
| --- | --- | --- |
| `01-canonical-lengths` | `[3,5,2,7]`, offsets `[0,3,8,10,17]`, sequence offsets `[0,2,4]`, storage `37/49 vs 28` and `4372/4384 vs 7168` | PASS |
| `02-singleton` | Single sequence, single 1-byte patch | PASS |
| `03-empty-batch` | Empty batch allowed; short-circuits before adapter dispatch | PASS |
| `04-max-length` | 65,536 rows passes; 65,537 rejects (`RESOURCE_LIMIT`) | PASS |
| `05-invalid-offsets` | Rejects non-zero start, decreasing offsets, wrong end, empty patches | PASS |
| `06-u32-overflow` | `BigInt` checked u32 add and storage byte multiplication reject above `0xFFFFFFFF` | PASS |
| `07-mixed-unicode` | Mixed ASCII, Latin, CJK, and emoji UTF-8 roundtrip | PASS |
| `08-split-emoji` | 4-byte emoji split across two patches decodes per sequence; isolated half rejects | PASS |
| `09-randomized-roundtrip` | 64 deterministic Mulberry32 pack/unpack roundtrips (`u8` and `f32`) | PASS |
| `10-causal-isolation` | Causal byte-novelty segmentation and per-sequence prefix isolation | PASS |
| `11-dense-packed-parity` | Dense vs packed `sum`, `mean`, `max` parity within `1e-5` | PASS |
| `12-vector-width-tail-parity` | Scalar vs 16-byte-chunked JS unrolled reductions across widths `[1,3,4,5,7,17]` | PASS |
| `13-mock-gpu-fallback` | Mocked no-adapter and device-loss adapters fall back to CPU reference | PASS |
| `14-resource-caps` | Rejects over-cap patch count, feature width, and buffer byte limits | PASS |

## Hardening Results (`ragged-tensor-hardening.test.ts`)

All 7 hardening suites: **7/7 PASS**.

- Strict contract override key validation, dtype/op checks, array-like impostor rejection, and non-finite `f32` rejection.
- Independent `maxTotalRows` enforcement where patch length, patch count, and buffer bytes are all within cap.
- Pre-allocation budget checks for dense expansion, unpack aggregate copies, and sequence offset metadata.
- Isolated per-sequence strict UTF-8 decoding (cross-sequence split emoji and overlong encodings rejected), explicit BOM policy (`preserve` vs `reject`), and explicit empty-sequence policy.
- Nonvacuous causal boundary stability verified across 4 distinct suffix mutations with >= 2 interior committed boundaries (distinguishing committed boundaries from final flush, and labeling byte novelty as `causal-byte-novelty-fraction` rather than Shannon or learned predictive entropy), plus multi-feature (`featureWidth = 4`) per-sequence prefix isolation.
- Injected GPU adapter output validation rejecting wrong type, wrong shape, `NaN`, and parity drift (`> 1e-5`) with CPU fallback; valid injected mock adapter passes with measured `maxAbsDiff = 0`.
- Independent scalar oracle (`scalarOracleSegmentReduce`) over raw nested sequences verified against packed scalar, JS unrolled, dense masked, and length-bucketed CPU representations (`maxAbsDiff = 0 <= 1e-5` across `sum`, `mean`, `max`).

## Representation Comparison & Backend Status

Workload: 8 sequences x 8 patches (64 patches, 1,000 rows, `f32`, `featureWidth = 64`, `256,000` input value bytes, seed `20261212`, 25 warm iterations on `node 24.24.0 (linux/x64)`):

| Representation | Backend label | Allocated bytes | `maxAbsDiff` vs oracle | Warm latency (ms, mean op) |
| --- | --- | --- | --- | --- |
| Packed scalar | `cpu-scalar-reference` | `256,296` | `0` | `0.240` |
| Packed JS unrolled | `cpu-unrolled-js` (not WASM SIMD) | `256,296` | `0` | `0.237` |
| Dense masked | `cpu-dense` | `526,336` | `0` | `0.567` |
| Length-bucketed | `cpu-bucketed` | `322,534` | `0` | `0.239` |

Unsupported / skipped backends (explicitly not claimed):
- `wasm-simd`: **UNSUPPORTED / SKIPPED** — no compiled WASM SIMD ragged kernel exists in this CPU-only checkpoint.
- `webgpu`: **UNSUPPORTED / SKIPPED** — no WebGPU adapter exposed in this Node.js runtime environment; mocked adapters test fallback and output validation only.
- Physical iPhone battery, thermal, and timing observations: **PENDING**.

## Eleven-Seed Evidence Preservation

Existing eleven-seed evidence was verified without retraining, tuning, or touching held-out data:
- `./.pythonlibs/bin/python -m evals.evidence.eleven_seed_study check` -> `ready`, `heldout_test_used: false`.
- `./.pythonlibs/bin/python -m evals.evidence.eleven_seed_study verify-manifest --manifest evals/evidence/direct-utf8-11-seed-results-manifest.json` -> `verified` (`46` artifacts in ignored `archon/runs/`).
- `bash scripts/evidence/verify-evidence-hashes.sh` -> `verified` (`26` artifacts, `13` sources, `3` splits, held-out digest-verified only).
- Seed 55 remains the investigative baseline only; historical six-seed held-out scores remain frozen; fresh final test remains reserved. Structural ragged validation does not establish G4LO semantic truth.

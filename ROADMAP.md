# Roadmap

This roadmap separates definition work from implementation so the code does
not silently decide the math.

## December 27 consolidation status

The [27 December consolidation report](docs/research/2026-12-27-consolidation-sprint.md)
records the reconciled research baseline, source commits, task/PR status, tests,
and remaining blocks. Keep the December 25 AMC-002 and December 27 Stage 05 v0.2
documents as proposals; neither is execution-authorized.

| Status | Checklist item |
| --- | --- |
| **Verified source record** | Preserve the December 16 BPE diagnostic (0/100 exact; 77/100 raw completion agreement) separately from the direct-UTF-8 validation (395/528). |
| **Proposed** | Review AMC-002 only after AMC-001-OF-001; keep the Stage 05 v0.2 uncertainty and event contract as a separate synthetic proposal. |
| **Blocked** | Do not execute AMC-001 until exact trusted owner authorization and independently verified aggregate worker-tree resource containment exist. |
| **Locked** | Keep the 55-checkpoint / 26,400-step queue, final holdout, and parameter-scaling work untouched. |
| **Incomplete** | Finish the remaining website task review and physical iPhone/Safari/VoiceOver validation separately; browser coverage is not device evidence. |

This checklist does not authorize AMC training, architecture scaling, final
holdout access, or deployment. Existing regression tests may exercise bounded
synthetic fixtures and the explicitly authorized PWA smoke path. The December
19 research and testing record remains the historical protocol and mechanics
evidence.

## Current research plan — 13 December 2026

See the dated [research checkpoint](docs/research/2026-12-13-archon-research-checkpoint.md)
for full methods, hashes, failure records, and limits. Lead with two equal tracks:

- **Learning:** the eleven-seed report is frozen-validation evidence only
  (395/528 exact answers, 132/264 complete pairs, two numeric unknown-value
  outputs). The archived artifacts verify Seed 55's completed 600-step
  investigative reproduction; a separate baseline retraining is not verified.
  Its historical held-out score remains 7/10 and was not retested.
- **Computation:** the reconstructed JavaScript CPU ragged reference passed
  15/15 fixtures and 7/7 hardening suites; one defined workload used 256,296
  packed vs. 526,336 dense bytes. No WASM SIMD, real WebGPU, full-model energy,
  or physical iPhone result is established.
- **Queued, not launched:** proposed direct-byte checkpoint slots at 600, 900,
  1,200, 1,800, and 2,400 steps across eleven seed plans; proposed matched
  hybrid/non-hybrid runs for seeds 77, 88, 99, 101, and 111. Fix corpus, newly
  locked held-out evaluation, parameter budget, learning rate, training budget,
  and quantization method within each pair; document architectural differences.
- **Device gate:** use the D001 manual iPhone notebook only for actual
  observations. Prioritize verified offline inference, persistent weights,
  download integrity, reproducible training, and accessibility. Missing or
  zero measurement denominators are N/A; do not infer energy or device results.

## Foundation

- [x] Establish the Archon and Anchor names and their relationship.
- [x] Create a public project overview and transparent initial model card.
- [x] Record the supplied G4LO formula and separate it from proposed runtime rules.
- [ ] Define the problem Archon is intended to solve.
- [ ] Resolve Anchor's `Pi`, numerator interpretation, coordinate encodings,
  scales, and threshold policy; review the executable specification.
- [ ] Select an initial architecture and explain how it uses Anchor.

## First reproducible prototype

- [x] Use PyTorch for a reproducible CPU pilot; full-scale GPU hardware remains
  unselected and must be benchmarked separately.
- [x] Implement Anchor with reference tests.
- [x] Implement a small, reproducible Archon prototype with an independent
  tokenizer and random initialization.
- [x] Document tokenizer, pilot data declaration, training recipe, and
  full-scale compute limits.
- [x] Evaluate the pilot on held-out data and publish measured limitations.

## Next pilot: direct UTF-8 bytes

Plan: [UTF-8 byte direction](docs/utf8-byte-direction.md).
Research protocol: [four-arm BPE/byte study](docs/four-arm-byte-research-protocol.md).

- [x] Select direct UTF-8 bytes as the next representation direction.
- [x] Implement and test a versioned codec with strict framing and UTF-8 decoding.
- [ ] Complete the first physical iPhone acceptance before implementing or
  running the next research experiment.
- [ ] Train a separate byte-model pilot from random initialization while
  preserving the BPE pilot as the reproducible baseline.
- [ ] Compare held-out results, sequence lengths, memory, latency, and energy
  with declared measurement limits.
- [ ] Validate local inference on the first target device using the
  [staged device plan](docs/archon-first-device-validation.md).
- [ ] Reassess quantization, resources, and parameter counts before making
  larger-model or release claims.

## Staged pilot testing

Plan: [Archon pilot test matrix](docs/archon-pilot-test-matrix.md).

Keep the BPE next-token pilot and direct UTF-8 count-answer pilot as separate
experiments. The current small synthetic count task does not measure general
language ability.

| Test thread | Current coverage and next evidence gate |
| --- | --- |
| Repeatability | Seeded training and a pinned golden exist. The golden now also repeats the same prompt and checks identical raw output and finish reason. |
| Prompt changes and held-out examples | Frozen test pairs remain the benchmark; a separately frozen 3 → 0 → missing-count probe now checks a changed prompt with box 8 retained. Score it only as narrow count extraction. |
| Input boundaries | Empty, malformed UTF-8, repetitive text, reserved token IDs, output limits, and context limits have unit coverage. Additional pending tokenizer/CLI cases remain tracked separately. |
| Stopping and cancellation | EOS, token-cap, context-stop, and user cancellation are tested. The website browser suite also checks worker termination and no automatic restart after a simulated hidden-page event; physical iOS suspension still needs device evidence. |
| Offline-runtime parity | The public BPE browser runtime matches the host PyTorch output on two frozen prompts and runs from saved model files in an offline Chromium tab. Full 20-case parity and iPhone Safari parity remain unverified. |
| Device and resource measurements | Missing/stale resource data defers admission in existing tests. Phone latency, memory, temperature, battery, and airplane-mode behavior require actual device measurements; tests must not simulate these readings. |

## Website delivery and phone acceptance

- [x] Build-time generation pins `build-info.json` and checks the public
  Safetensors sizes and hashes; model weights remain outside the app-shell cache.
- [x] Browser acceptance checks cover JSON build info, binary download hashes,
  offline shell launch, persistent model storage, corrupt-save rejection, and
  background worker termination.
- [x] Historical 4 December production audit: build `76fbdddbef74`, pinned
  model downloads, offline relaunch, corrupted-file rejection, and simulated
  background stop were checked in Chromium.
- [x] 7 December workspace release server now routes `/math/` to the static
  guide, returns JSON build identity, serves the manifest as
  `application/manifest+json`, and verifies model binary sizes and SHA-256.
- [x] Workspace Chromium audit rechecked offline relaunch, local model loading,
  corrupted saved-file recovery, background stop, and release metadata. The
  service worker precaches only static reader pages/core assets; lab modules
  cache when requested, and weights stay outside the automatic cache.
- [ ] Publish the reviewed checkpoint and repeat endpoint, download, manifest,
  and full browser PWA checks against the actual public URL. The production
  deployment remains behind the current workspace.
- [ ] Complete Safari Home Screen, airplane-mode relaunch, VoiceOver, background
  suspension, storage-recovery, and device-budget checks on the owner's iPhone.
  Browser storage can still be evicted even when IndexedDB survives a tab reload.
- [ ] Implement and validate a memory-efficient INT8 compute kernel. INT8 file
  storage currently dequantizes to floating point before inference; do not
  claim integer compute or energy savings.
- [ ] Keep any neural parameter-delta or adapter format as future research.
  Require exact architecture, tokenizer, and base-checkpoint compatibility,
  provenance, resource accounting, safety review, and independent evaluation
  before proposing it; G4LO state `WeightDelta` is not a model-weight delta.
- [x] Implement and regression-test the bounded Dynamic Patching V0.1 Device
  Lab experiment in the workspace. It is not published; its indexed local
  evidence log and browser approval are not authenticated ProofGate or Anchor
  Ledger controls.
- [ ] Measure energy per generated token on actual target hardware. Keep this
  primary efficiency goal separate from model-file size and battery percentage.

## Backpropagation research

Specification and stage ledger:
[Backpropagation Lab V0.1](docs/backpropagation-lab-v0.1.md).
Complete reproducible record:
[Stages 01–07 research protocol](docs/research/archon-backpropagation-stages-01-07-v0.1.md).

- [x] Add a software-only scalar calculus fixture with `y=3w`, `L=(3w-12)^2`,
  `dL/dw=18w-72`, exact `1/18` and `1/9` rate boundaries, governed rejection,
  and an explicitly unguarded educational view.
- [x] Keep the candidate scalar delta separate from immutable baseline bytes;
  discard by rereading and hash-verifying the baseline rather than subtracting.
- [x] Add an illustrative scalar INT8 quantize/dequantize preview with declared
  scale, zero point, rounding, and saturation; no model weights are quantized.
- [x] Stage 02: execute the specified two-weight analytic fixture, four matched
  regimes, both masks, finite-difference checks and 50-unit evaluation budget.
  This is not a neural-network chain-rule or model-quality run.
- [x] Stage 03: implement a proposed six-coordinate update-governance mapping
  and test its one-/two-weight toy gates. Do not call it canonical G4LO S.
- [x] Stage 04: implement hash-bound immutable F32 analytical patch artifacts,
  defensive payload copies, canonical composition and drift checks. No trained
  model delta was created.
- [x] Stage 05: implement finite toy proof, separate human approval, in-memory
  activation, interrupted-write recovery and hash-verified rollback. Not
  integrated with production ProofGate or Anchor's persistent Ledger.
- [x] Stage 06: implement signed INT8 patch-storage cases, saturation guards,
  recalibration and bounded lattice search. Arithmetic remains dequantized F32;
  model-level/native-INT8 compatibility is not tested.
- [x] Stage 07: implement bounded resource preflight/accounting and execute the
  finite matched Pareto comparison. Operation counts are software proxies;
  physical time, energy, memory, battery and thermal readings are unknown.
- [ ] Physical iPhone acceptance: repeat the documented profile with actual
  device observations and accessibility checks. Battery observations are not
  direct energy; thermal change requires instrumentation.

## Historical proposal: four controlled arms — 8 December 2026

Protocol: [Four-arm BPE and direct-byte research](docs/four-arm-byte-research-protocol.md).
Sources and goals: [Research Review 001](docs/research-review-001.md).

**Status at that date:** Documentation only. This earlier proposal predates the
current seed-validation and CPU-reference evidence above. No experiment in the
current proposed hybrid queue has been launched.

- [ ] Continue reducing measured energy per generated token on target devices.
  Report energy per completed task separately; do not infer energy from model
  size, file size, or battery percentage.
- [x] Preserve the earlier BPE agreement results, direct-byte seed failures,
  four arm definitions, and measurement requirements in a research protocol.
- [ ] Complete physical iPhone acceptance before research implementation.
- [ ] Pre-register rights-cleared matched data, splits, task templates, seeds,
  model/parameter budgets, and compute budgets.
- [ ] Diagnose prior direct-byte failures by task family against the 9/10
  held-out complete-pair target.
- [ ] Run BPE F32, BPE INT8, direct UTF-8 F32, and direct UTF-8 INT8 as paired
  arms; report neural-only and MathCore-assisted outcomes separately.
- [ ] Report actual device resource measurements and distinguish weight
  storage from dequantized floating-point and genuine quantized computation.
- [ ] Do not scale toward the proposed 2B candidate as part of this sprint.

## INT4 research checkpoint — 8 December 2026

Checkpoint:
[INT4 research directions](docs/research/archon-int4-research-directions-2026-12-08.md).
The Evidence page includes the same dated research direction and an educational
two-nibble packing example plus theoretical raw weight-size table.

**Status:** Documentation and a no-download educational explainer only. No
INT4 Archon model weights, inference backend, large model, license review, or
physical-device result was produced. Preserve the direct UTF-8 seed failures
and existing CPU/WebGPU checkpoint.

- [x] Record separate existing-model controls and independent Archon-model
  research tracks, including unverified candidate stacks and supplied examples.
- [x] Preserve the 54,096-parameter direct UTF-8 scores (5/10, 2/10, 3/10 against
  9/10; cause unknown) and the 94,528-parameter BPE pilot as distinct controls.
- [x] Add accessible, no-JavaScript nibble-packing and theoretical FP32/FP16/
  INT8/INT4 raw-storage explanations without downloading or quantizing models.
- [ ] Verify exact model/runtime compatibility, provenance, versions, and
  licenses before adopting any candidate control.
- [ ] Compare each pilot's same checkpoint across FP32, FP16, INT8, and INT4,
  with pre-registered group sizes, scales, zero points, mixed precision, and
  W4A16 behavior.
- [ ] Measure quality, storage overhead, peak memory, prefill/decode timing,
  actual arithmetic, cancellation/background behavior, and thermal effects.
- [ ] Measure joules per correctly completed task on physical hardware only
  where actual energy instrumentation is available; keep proxy measurements
  separate.
- [ ] Complete physical iPhone/Safari and VoiceOver acceptance before any
  device-performance or energy claim.

## Open release

- [ ] Review dataset, dependency, and model-weight licenses.
- [ ] Select or reject the candidate architecture after design review.
- [ ] Acquire and review a broad rights-cleared corpus and provisioned,
  benchmarked GPU resources for any full-scale pretraining.
- [ ] Add reproducible training and inference instructions.
- [ ] Publish versioned specifications, code, and any releasable artifacts.

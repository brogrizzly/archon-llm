# December 19 Research and Testing

**Status:** Active implementation roadmap with isolated, verified mechanics;
model training, hybrid architecture, public deployment and physical-device
validation remain pending. Morgan Software Company research convention.
No Replit credits or service calls used for this checkpoint.

**Base:** [33e4df3](https://github.com/brogrizzly/archon-llm/commit/33e4df396aa73e5eb991d49d9dd937788b76f1c9).
The [AMC-001 preflight PR #6](https://github.com/brogrizzly/archon-llm/pull/6)
is merged. The [six-seed update PR #7](https://github.com/brogrizzly/archon-llm/pull/7)
was open when inspected. This change is independent of that PR; reconcile
both non-destructively before execution. No assumption about Replit state.

## Objective

Make Archon correct before scaling or claiming quantization efficiency.
In parallel investigate whether a BLT-inspired byte-patch architecture and
explicit G4LO validation reduce work or incorrect accepted answers. Neither
research track alters Anchor semantics or grants state authority.

| Existing evidence | Observed | Limitation |
| --- | --- | --- |
| Dec 16 accuracy | 0/100 each F32, INT8-stored, block-only INT8 | diagnostic not final test |
| Dec 16 agreement | 77/100 F32 vs INT8-stored sequences | agreement not correctness |
| Dec 17 paired run | 0/100 in both arms across 3 seeds, at 80 and 300 steps | low loss did not imply correctness |
| Dec 17 abstention | 59/60 unknown prompts emitted numbers (math arm step 300) | separate failure metric |
| Direct UTF-8 | 395/528 exact, 132/264 complete pairs | frozen validation on another task |
| AMC-001 | 221 synthetic rows; 47 focused tests in prior preflight | no optimizer or inference |
| Hybrid | 5 planned seed pairs, no hybrid runs | earlier non-hybrid records not interchangeable |

Sources: [Dec 16](2026-12-16-correctness-and-consolidation-checkpoint.md),
[Dec 17](2026-12-17-bpe-correctness-pilot-results.md),
[Dec 13](2026-12-13-archon-research-checkpoint.md),
[AMC-001](2026-12-19-archon-micro-correctness-tuning.md).

## Track A: Archon Micro correctness

| Work item | GitHub/ChatGPT implementation | Replit validation | Gate |
| --- | --- | --- | --- |
| A01 fixture/scorer | Complete in PR #6; retain all hashes | reproduce fixture bytes and 100-prompt exact-overlap check | verified mechanics |
| A02 seed cohorts | PR #7, 44/55/66 development; 77/88/99 replication | verify separate cohort config and budget | merge/reconcile pending |
| A03 input/label preparation | Implemented here: one fixture per row, full vs suffix mask, EOS supervision, no dev rows | check torch tensor parity, loss ignore_index, gradient mask and causal isolation | Python mechanics verified |
| A04 runner | Reuse existing ArchonDecoder, codecs and save_checkpoint conventions; isolated research runner, CPU deterministic, bounded fresh-state seeds | test checkpoint resume, interruption, loss finite, shapes, real param count, reproducibility, authorization denial | pending PyTorch |
| A05 manual workflow | Draft workflow design, public synthetic data only, CPU, explicit dispatch, no secret or deployment privileges, fail closed | verify runner and registered config prior to any manual dispatch | pending |
| A06 overfit | Frozen 16-case batch, 16/16 actual complete answers per seed/arm; 500 proposed step ceiling | run only after explicit registration, approval and device-gate review | locked |
| A07 generalization | Frozen dev pair/template/length axes; no final holdout or adaptive replication tuning | score raw EOS completions, errors, exact integer validity, tokens and steps | locked |
| A08 scale | Evaluate 250K Seed only after correctness evidence; 500/2K/10K candidate budgets with fair LR controls | exact paired accuracy and runtime/memory report | locked |
| A09 quantization | same verified F32 source vs INT8-stored and block-only | accuracy delta, bytes, dequantized vs true integer compute | locked |

Proposed matrix: two existing codecs × two objectives × six seeds = 24
trained candidates, 12 per cohort. At 500 steps maximum per candidate:
12,000 proposed steps total, not authorized. Do not treat a passing unit
test as model accuracy or a replication cohort as final blinded data.

### A03 mechanics now implemented

Use existing codec encode; let full framed sequence be
BOS, prompt, space, answer, EOS. If prefix length is P and full length is L,
inputs x[i]=full[i], labels y[i]=full[i+1], i=0..L-2. For suffix-only
supervision, mask y[i] for i<P-1 to -100, preserving prediction of the first
suffix symbol from the final prompt token. Mask all trailing padding labels.
EOS is a valid trailing input pad ID; causal attention prevents real tokens
from viewing future pad positions. The runner must still verify tensor
causality and ignore_index=-100. No truncation, no packing across record
boundaries, no development rows or arbitrary caller-provided target values.

Example: Q: 1 + 2 =, newline, A: followed by space + 3 + EOS. Three suffix
labels (space, digit, EOS) are supervised; prompt tokens are not included in
the suffix-only objective. All labels are token IDs, not physical units.
The preflight builds [16,64] and [85,64] arrays, using the same inputs for
both objectives. Future model output is [batch,64,vocab], with loss averaged
over nonignored labels in nats/token, not over padding.

| Codec | Overfit labels full/suffix | Train labels full/suffix |
| --- | --- | --- |
| Pinned BPE | 256 / 48 | 1,389 / 284 |
| Existing UTF-8 | 280 / 48 | 1,419 / 284 |

These counts are verified batch mechanics, not optimizer steps or learning.

## Track B: Hybrid BLT/G4LO

Retain Dec 13 seeds 77, 88, 99, 101, 111 and fresh same-seed controls.
The earlier 77/88/99 direct-byte records are non-hybrid and cannot be
reused as matched controls without compatible protocol. Seeds 101/111
have no hybrid results. The proposed new four-arm design:

| Arm | Representation | Validation | Separate neural training? |
| --- | --- | --- | --- |
| H-A | direct UTF-8 baseline | none | yes |
| H-B | BLT-inspired learned patch/latent path | none | yes |
| H-C | H-A byte-identical outputs | independent bounded G4LO/MathCore review | no |
| H-D | H-B byte-identical outputs | independent bounded G4LO/MathCore review | no |

Five seeds × four analysis conditions = 20 conditions, up to 10 distinct
trained models, not 20 retrainings. Across both tracks: 44 comparison
conditions, up to 34 distinct trained models; no hybrid training budget
has been selected. Use the same rights-cleared data, fresh initialization
controls, scope, raw-byte exposure and declared parameter/compute budget.
Report actual token/patch count, parameter count and training work; do not
claim equal compute just from equal steps. Independent validation never
changes the raw model completion or gets final scoring labels.

| Work item | GitHub/ChatGPT implementation | Replit validation | Gate |
| --- | --- | --- | --- |
| H01 | Read/reuse existing ragged CPU reference and fixed/novelty implementation from Dec 13 | reproduce exact matched fixtures; distinguish novelty from entropy | pending |
| H02 | Implement isolated Shannon entropy boundary reference (this change) | compare fixed distributions, prefix-only boundaries, caps, Unicode reconstruction and nonfinite rejection | verified mechanics |
| H03 | Specify causal byte probability estimator; no future byte/target leakage; freeze min/max length, threshold and end policy | predictor causal perturbation tests and prefix parity | pending |
| H04 | Specify learned byte local encoder, patch pooling, latent causal transformer and local autoregressive decoder; compare fixed/novelty/entropy | verify shape/gradient, masks/latency, no lookahead, exact byte reconstruction and actual parameter cap | pending |
| H05 | Add bounded review adapter for existing G4LO-supported geometry only; no invented general formulas, Pi or numerator semantics | independent fixture scoring, reject-all/always-answer/always-abstain controls, raw digest parity; no writing ledger or calling real tools | pending |
| H06 | Freeze five-seed paired training plan, genuine architecture delta and resource caps | register and seek human approval; compare raw output and accepted outcomes separately | locked |
| H07 | Quantize validated checkpoint and profile phone | real D001 readings; no energy inference from model size | locked |

### H02 mechanics now implemented

The isolated reference consumes at most 256 bytes with patch size 1–32.
Predictive entropy in bits is -sum over 256 next-byte classes of p log2(p).
Given a callback with only the consumed prefix, cut *before* the next byte
when entropy >= threshold and minimum length reached; force at maximum.
EOS/end is final boundary. Byte spans can bisect UTF-8 code points and must
reconstruct original bytes exactly before decoding. Do not claim causality of
an arbitrary learned external predictor merely because the callback receives
a prefix; later tests must establish estimator/latent causality.

Synthetic worked example: 8 bytes, min 1, max 4, threshold 4 bits.
One-hot p is 0 bits and produces lengths [4,4]; uniform p is 8 bits and
produces eight length-1 patches. Inputs are bytes and 256 probabilities;
output is ordered [start,end) byte spans with boundary reasons. No trained
entropy estimator, latent transformer, GPU, real G4LO invocation, or
performance advantage was demonstrated.

## GitHub implementation order

1. Maintain current research and engineering evidence and immutable controls.
2. Review PR #7, this independent PR and any Replit drift; no force updates.
3. Complete A04 trainer and pure/torch contract tests before any workflow.
4. Prepare a manually dispatched CPU-only GitHub workflow (not an automated
   continuous training service). Freeze exact config, dependencies, artifact
   retention, wall time and step caps; explicit human approval. No deployment
   credentials, secret logging or user data. Verify actual hosted policy/limits.
5. Implement H01/H03/H04 in bounded research branches, H05 using existing
   supported deterministic math only. Keep any runtime changes opt-in and
   separate from existing public checkpoint and product state.
6. Use the [existing ablation registry](../../evals/ablation/registry.json)
   rather than another governance engine. ABL-0001 is not unlocked; record
   separate candidate contracts for new research after review.
7. Hand reviewed commits to Replit for independent tests, including actual
   PyTorch runner, website and physical iPhone prerequisites. No training before
   the separate registered approval and documented device-gate decision.

## Replit validation handoff

| Gate | Required check |
| --- | --- |
| R0 | Verify remote, branch, HEAD, clean/dirty state and divergence; reconcile PR #7 and this PR without losing workspace edits. |
| R1 | Reproduce hashes and run the focused suites below; run root pnpm test/build/typecheck only when approved scope permits prior partition tests; otherwise report not run. |
| R2 | Install/check pinned CPU PyTorch in an isolated environment and verify runner tests: exact parameter counts, same-seed reproducibility, shifted labels, causal attention, protected fixture isolation, fail-closed budgets and interruption/resume. |
| R3 | Add research tables to existing Evidence/Labs page and no-JS reader; align legal/privacy text, light/day and low-glare themes, larger text, red relief if present, focus, reduced motion, 44px controls, portrait/landscape mobile and offline behavior. Preserve release metadata and pinned weights. |
| R4 | Actual iPhone D001: Safari Home Screen, offline launch, verified weight load, VoiceOver, interruptions, available resource telemetry; unknown physical energy stays null. |
| R5 | Only after human approval and a registered budget: execute selected A06/H06 research runs; no access to final holdout or locked queues. Record exact commands/exit codes, seed/checkpoint/fixture SHA-256, actual steps/tokens, raw model metrics separate from assisted dispositions; verify sync and review before deployment. |

A failed or blocked check is a finding. Record it and stop on drift, budget
breach or unknown authorization, not an invitation to fabricate results.

## Dec 19 verified evidence

Reference sources: existing archon/micro_correctness.py, tokenizer.py,
pinned tokenizer JSON, December 13 patch proposal and current roadmap.
Changed code: archon/micro_training_batch.py, archon/hybrid_patch_reference.py
and corresponding test modules; ROADMAP.md and this dated plan; two
aggregate JSON preflights and external hash manifest. No model/runtime/site
or legal files altered here. Existing fixture and result artifacts unchanged.

Expected: identical input batches across loss objectives, correct
label shift and masking including EOS, rejection of wrong records/oversized
inputs, exact byte reconstruction and finite bounded entropy fixtures.
Observed: all focused checks passed; the aggregate evidence matches the
worked examples. No model imports, optimizer, inference, or G4LO authority.

Commands (Python 3.12.16, isolated pinned repository source):

- python3 -m unittest archon.tests.test_hybrid_patch_reference archon.tests.test_micro_training_batch archon.tests.test_micro_correctness archon.tests.test_tokenizer_boundaries archon.tests.test_tokenizer_contract archon.tests.test_tokenizer_stream_protocol archon.tests.test_utf8_byte_codec -v — 63 tests passed, 16 new plus 47 existing; zero failures. Assertion count not reported.
- python3 -m py_compile archon/micro_training_batch.py archon/hybrid_patch_reference.py archon/tests/test_micro_training_batch.py archon/tests/test_hybrid_patch_reference.py — passed.
- python3 -m archon.micro_training_batch — completed aggregate evidence.
- python3 -m archon.hybrid_patch_reference — completed aggregate evidence.

[Batch preflight](artifacts/2026-12-19-research-and-testing/micro-batch-preflight.json)
and [patch preflight](artifacts/2026-12-19-research-and-testing/hybrid-patch-preflight.json).
[External SHA-256 manifest](artifacts/2026-12-19-research-and-testing/sha256-manifest.json)
omits its own hash.

Full root suite/build not run: direct Git TLS previously failed, selected
sources only, PyTorch not installed; root includes existing test-partition
work outside this scope. Replit not accessed; no preview build identity.
Actual accuracy, model memory, latency, battery, energy, thermal, physical
iPhone, deployment and replication results are null/unverified. No final
holdout inspected, no 55-checkpoint/hybrid queue unlock, no 2B approval.

**Decision:** advance both implementation tracks without Replit credit usage.
Human retains registration, training, sync and deployment authority.

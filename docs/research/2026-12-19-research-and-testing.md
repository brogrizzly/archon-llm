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

## Research direction: Quantum Needle of Edge AI

**Owner's mission:** Build the smallest practical intelligence capable of
delivering verifiable, resource-efficient results at the edge, under human
authority. Minimum intelligence. Maximum precision. Battery is truth.
Assimilate before you accumulate.

“Quantum Needle” is the project's research metaphor for computational
precision and density. It does not describe quantum hardware, quantum
algorithms, quantum advantage, a proven product capability, or a new model
release. The aim is narrow, dependable competence on ordinary consumer
hardware, not general-purpose scale for its own sake. A smaller candidate
that achieves the same independently measured correctness with less resource
use is preferable; this is a falsifiable research hypothesis, not a finding.

| Conventional scaling emphasis | Quantum Needle research emphasis |
| --- | --- |
| Increasing parameter count | Minimum viable parameter budget |
| Broad knowledge | Defined task competence and abstention |
| Cloud execution | Local-first consumer-device research |
| More computation | Correct answers per unit of resource |
| Probabilistic answers alone | Independent deterministic evaluation and bounded validation |
| Resource use as secondary | Battery, memory and thermal limits as design constraints |

### Architecture research boundary

Study the existing direct UTF-8 path and a BLT-inspired adaptive patch path
as alternatives, then evaluate compact Archon Micro probabilistic proposals.
MathCore independently validates only its supported scope; ProofGate enforces
documented authorization boundaries; Ledger records approved evidence and
humans retain final authority. This is the intended conceptual arrangement,
not an implemented hybrid system or a change to Anchor mathematics, real G4LO
product, or public inference path. Never count a deterministic correction
or rejection as a correct raw neural answer.

### Measurement contract

Report raw exact task accuracy and independently verified assisted outcomes
separately; include JSON validity, abstention sensitivity and false abstention,
coverage, accepted-correct and accepted-incorrect counts. Report per-seed
values, sample counts, variation, task level and OOD operand/template split.
Keep development, replication and untouched final partitions distinct.
Never publish or persist private prompts or raw outputs beyond existing
approved artifact policy.

| Resource/correctness measure | Definition and units |
| --- | --- |
| Exact accuracy | correct raw completions / eligible prompts; include denominator and percent |
| Accuracy per million parameters | raw accuracy in percentage points / (actual parameter count / 1,000,000) |
| Accuracy per MB | raw accuracy in percentage points / (measured model-file bytes / 1,000,000); state encoding and include runtime footprint separately |
| Correct answers per joule | exact correct raw completions / directly measured energy in joules for the declared workload |
| Time per correct answer | total timed workload seconds / correct raw completions; report individual latency distribution separately |
| Memory and thermal | observed peak bytes, measurement method, physical surface or sensor temperature when available; never substitute model-file size for peak memory |
| Training exposure | optimization steps, unique examples, total tokens/bytes and supervised labels; distinguish training from inference resource measurements |

Missing or zero denominators are N/A; missing physical or device readings
are null/unknown, not zero. State device, runtime, workload, warm/cold cache,
instrumentation and uncertainty; no energy claim from parameter count,
elapsed time or storage size. Report baseline and candidate under equivalent
conditions, including failures, abstention and rejected outputs. Raw and
assisted resource measurements use separately declared workloads.

Synthetic worked example (illustration only, not an Archon result):
a 250,000-parameter candidate answering 50/100 correctly has 50% raw exact
accuracy and 200 percentage points per million parameters. If its measured
file size were 1,000,000 bytes, its accuracy density would be 50 percentage
points/MB. If 100 prompts consumed a measured 25 J over 20 s, the ratios
would be 2 correct answers/J and 0.4 s/correct answer. No such measurements
are asserted for Archon. These density ratios complement, never replace,
absolute correctness, workload and coverage.

### Refinement gates — no calendar deadlines

Advance based on reproducible evidence and human review, not scheduled
dates. Keep the Dec 19 title as a checkpoint identity only.

1. Reconcile repository state and validate the isolated runner; establish the
   16/16 overfit sanity gate before authorizing generalization experiments.
2. Compare pinned BPE and direct UTF-8 under both full and answer-only loss.
   Retain development seeds 44/55/66 and replication seeds 77/88/99;
   track actual exposure. Separate formatting, arithmetic and abstention;
   establish simple arithmetic first, then JSON, supported geometry and
   insufficient-information cases. Reserve OOD operand ranges and templates.
3. Treat raw diagnostic milestones 0 → 10 → 50 → 90 → 99 correct out of 100
   as proposed targets, not results, automatic approvals, or final-test
   criteria. Tune learning rates fairly across parameter budgets, freeze
   configurations before replication, and preserve failures. If a gate fails,
   investigate instead of adding parameters.
4. Run controlled direct-byte vs learned BLT-inspired research using
   77/88/99/101/111; compare unassisted and independently reviewed outputs
   without additional retraining for review-only arms. Establish patch and
   latent causality, actual resource costs and supported MathCore behavior.
5. Once a meaningful trained F32 correctness floor (proposed 50/100 diagnostic)
   is reached and verified, compare matched F32, INT8-stored and block-only
   INT8 checkpoints. Quantization agreement alone is not quality or efficiency.
6. Validate the selected candidate on actual iPhone hardware through D001.
   Publish measured, commit-linked evidence and website tables only after
   release, privacy and accessibility checks. Keep physical measurements
   unknown until observed. Keep the 2B candidate unapproved.

Conserve Replit credits: GitHub/ChatGPT implementation and bounded verification
first; Replit independently validates reviewed commits and executes only
registered, explicitly authorized runs when available. No date or duration
is assigned to any gate; failing or blocked gates remain open.

This direction addendum is documentation only: no model changes, new
experimental results, legal/privacy certification, or deployment. Its
hypothesis and metric definitions are proposed; the existing 63-test
mechanical result below is historical, not a rerun for this addendum.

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


## Website infographic — owner-selected December 19 revision

The owner selected the revised explanatory Quantum Needle graphic for the
December 19 website checkpoint. It is saved as a first-party, static website
asset: [archon-quantum-needle-dec19.webp](../../artifacts/archon-site/public/assets/archon-quantum-needle-dec19.webp).
Use the existing Evidence/Labs and no-JavaScript research reader placement
during Replit validation; do not replace prior historical graphics.

- Browser asset path: `/assets/archon-quantum-needle-dec19.webp`.
- 2560 × 1712 pixels, lossless WebP, 2,969,166 bytes, SHA-256
  `a6d29db71693cc7ae2dc905ab6e3d16ea31914d23218554e908352903c8cc6e1`.
- Original Runway asset task `f2295662-9abd-45c2-93aa-ec97ce3434af`;
  original PNG SHA-256 `02daf957be58b671eb6625ca379eb54e4847fe32dfd9b3789d47719dee8f2622`.
  Conversion validated with exact RGB pixel parity; no visual edits.
- Suggested alt text: “December 19 Archon Quantum Needle research poster:
  historical zero-correct diagnostic, answer-only training, proposed hybrid
  byte patching and independent validation, seed controls and verified
  software tests.” Provide the visible adjacent summary below, link to full
  research tables, responsive width and a full-size image link. Avoid making
  embedded small print the only accessible evidence; preserve low-glare,
  daylight, text size, keyboard focus and reduced-motion preferences.
- Editorial note: the image is conceptual, not a precise dataflow diagram.
  Both raw-direct and learned adaptive-patch alternatives feed Archon Micro
  first, then the raw model proposal is independently checked by supported
  MathCore rules; the printed arrows should not be read as a path bypassing
  model inference. A worked arithmetic example illustrates supervision,
  not a model-generated answer. Quantization comparison can begin at the
  proposed 50/100 diagnostic floor, subject to separate approval; 90/99
  remain aspirational milestones.

Accessible summary: the historical 94,528-parameter pilot scored 0/100
exact in F32 and both INT8 variants. 77/100 sequence agreements did not prove
correctness. The research compares pinned BPE and direct UTF-8, full and
answer-only causal loss, frozen overfit and OOD tests. The proposed hybrid
compares direct bytes and learned entropy-based patches with and without
independent review; 44 comparison conditions encompass 34 distinct model
candidates and 10 review-only conditions. 63 focused mechanics tests passed
in the prior checkpoint; no new training or hybrid performance is claimed.
The earlier 395/528 exact score is from a different direct-byte counting
task. Physical iPhone, energy and latency measurements remain pending.

This commit registers the static asset and text handoff only. The website
page, production deployment, full repository build and runtime behavior
are unchanged and were not tested. Validate layout, all text/metrics,
accessibility and local asset load before publication; no remote Runway
URL or external request is required by the eventual site.

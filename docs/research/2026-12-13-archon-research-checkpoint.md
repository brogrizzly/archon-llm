# Archon research checkpoint — 13 December 2026

**Status:** Dated evidence and proposed work queue. No training was launched and
no website publish or GitHub push was performed for this checkpoint.

This checkpoint leads with current evidence and the next controlled studies.
Results from 4 December remain historical baselines and are retained where they
support comparisons. This note does not replace or rewrite those records.

## 14 December 2026 inference-profile addendum

**Status:** Existing public BPE paths were profiled; no training or optimization
was performed.

**Falsifiable question:** Would accelerating a ragged segment reducer improve
the current public model's inference latency? **Null hypothesis:** it cannot
improve this path unless inference calls that reducer. Code tracing and the
bounded profile found no ragged segment reduction in either public BPE runtime.
The browser path uses prompt tokenization, transformer prefill, and cached
autoregressive steps. The independent Python path recomputes the model over the
full context per token and grows the token tensor with `torch.cat`. Device Lab
JSON patches are not supplied to either runtime. There is no evidence that a
ragged reduction is on the current inference critical path, so a ragged-kernel
optimization is not justified by this profile.

The fixed `g4lo-01` input used the same pinned 94,528-parameter source checkpoint
and tokenizer in the host-side JavaScript runtime and independent Python CPU
path. Both public F32 and INT8-stored JavaScript bundles and Python produced the
same 16-token output hash, `ed0ccc952310b909d2aec382b31811acb7153c5745e043174d62e1fd0fb5ebd7`.
That is one poor-output agreement check, not a correctness or quality result.
Five warm runs on one host showed JavaScript total medians of 21.18 ms (F32) and
20.44 ms (INT8-stored); Python's warm total median was 19.45 ms, with 18.43 ms
in model forward calls. The first cold Python model materialization/finite check
took 373.43 ms, but model construction, state-dict copy, and finite checks are
combined. Host Node timings are not browser or device measurements. One cold
sample per JavaScript candidate varied enough that it is not used to rank them.
Detailed stage boundaries, byte counts, hashes, and reproduction commands are
in the [14 December addendum to the public BPE pilot](../public-bpe-quantization-pilot.md#14-december-2026-profile-addendum).

The homepage Amdahl explorer now computes the formula from explicit adjustable
assumptions only; it uses no measured Archon runtime fraction or speedup. This
does not constitute a bottleneck result. A standalone WASM SIMD experiment is
blocked because no WASM-targeting compiler/toolchain is available in this
workspace. No compiled SIMD result, WebGPU ragged kernel, physical-device
measurement, training result, or energy result is claimed. The existing
eleven-seed validation file and Seed 55 historical artifacts are untouched.

The inference test suite passed 123/123 checks, including malformed, duplicate,
extra-field, wrong, non-finite, overflow, and unauthorized MathCore cases. A
forged receipt with a `NaN` candidate value is now explicitly rejected during
deterministic replay. These are bounded software-fixture checks, not a proof of
general mathematical correctness or model reliability.

Current workspace browser checks passed all four primary routes at 390 px and
1,440 px with JavaScript enabled and disabled. The targeted ragged-browser test
also passed both presets, exact scalar parity, zero benchmark network requests,
direct iPhone-guide navigation, and reported no browser errors. The full PWA
test reached user-triggered local model generation but then failed at
`offline rollback restores the immutable baseline runtime cap`; that offline
rollback check is not passing evidence. The actual output was a poor repetitive
16-token completion. No physical iPhone was tested.

## 14 December 2026 ablation engine addendum

Added a standard-library-only JSON registry and deterministic validator for
five unproven Archon/G4LO hypotheses. The synthetic decision engine separates
the hypothesis assessment from `STOP` / `UNLOCK` / `ITERATE` engineering gates;
`UNLOCK` means human review eligibility only. Canonical config hashes bind
authorization metadata, and local append-only event chains are verifiable but
not tamper-proof.

ABL-0001 is a draft comparing existing small-model raw output with the same
output plus independent MathCore validation, linked to H001 and H004. Its model,
dataset, prompts, seeds, runtime, hardware, backend, budgets, and measured
outputs remain unavailable and are represented as null. No execution was
authorized or run. Proposed thresholds are written down but still require human
review and registration. The 11-seed report remains unchanged; no held-out
records were opened and the 55-checkpoint queue remains locked. See the
[Ablation Engine v0.1 protocol](./2026-12-14-ablation-engine-v0.1.md).

## Current evidence at a glance

| Area | Verified result | Scope and limit |
| --- | --- | --- |
| Original direct UTF-8 held-out test | Seed 11: 5/10 complete pairs; seed 22: 2/10; seed 33: 3/10 | Historical scores on the frozen synthetic test; none reached the 9/10 target. |
| Extended historical test | Seeds 44, 55, 66: 4/10, 7/10, 4/10 | Historical held-out scores; none reached the target. |
| Seed 55 artifact reproduction | The workspace manifest marks a 600-step CPU investigative baseline reproduction completed; start checkpoint, selected checkpoint, and selection record SHA-256 match historical artifacts exactly. | Validation loss 0.0672544613480568; held-out test was not used. This does not verify a separate baseline retraining or a fresh test score. |
| Eleven-seed report | 395/528 exact raw answers; 132/264 complete answer pairs; 2 numeric outputs for unknown values | Frozen 48-record validation split only; used during checkpoint selection; `heldout_test_used=false`. It is not a held-out test or a generalization result. |
| Ragged tensor CPU reference | 15/15 acceptance fixtures; 7/7 hardening suites; 256,296 packed bytes vs. 526,336 dense bytes | Reconstructed, specification-driven JavaScript CPU reference for the exact workload below. Not full-model inference, an energy measurement, or an iPhone result. |

### Direct UTF-8 held-out history

| Seed | Complete pairs correct / 10 | Status |
| ---: | ---: | --- |
| 11 | 5 | Historical held-out score |
| 22 | 2 | Historical held-out score |
| 33 | 3 | Historical held-out score |
| 44 | 4 | Historical held-out score |
| 55 | 7 | Historical held-out score; no new held-out retest |
| 66 | 4 | Historical held-out score |

### Eleven-seed validation report

The report evaluates 48 frozen validation records per seed (24 paired tasks),
not the historical held-out set. Exact raw answer correctness, complete-pair
correctness, and numeric answers for unknown values remain distinct.

| Seed | Exact answers / 48 | Complete pairs / 24 | Numeric unknown outputs |
| ---: | ---: | ---: | ---: |
| 11 | 44 | 20 | 0 |
| 22 | 35 | 11 | 0 |
| 33 | 27 | 3 | 0 |
| 44 | 33 | 10 | 2 |
| 55 | 43 | 19 | 0 |
| 66 | 42 | 18 | 0 |
| 77 | 33 | 9 | 0 |
| 88 | 32 | 8 | 0 |
| 99 | 31 | 7 | 0 |
| 110 | 27 | 3 | 0 |
| 121 | 48 | 24 | 0 |
| **Total** | **395 / 528** | **132 / 264** | **2** |

The complete per-record outputs, including raw failures, are in
[`artifacts/archon-site/public/evidence/data/2026-12-13-eleven-seed-validation-results.json`](../../artifacts/archon-site/public/evidence/data/2026-12-13-eleven-seed-validation-results.json).
The 55 failure/correctness counts must not be converted into MathCore
acceptance, ProofGate rejection, abstention, or corrected-output counts.

### Seed 55 reproduction record

The local reproduction directory
`archon/runs/direct-utf8-seed55-reproduction-2026-12-12/` contains the manifest,
run outputs, and checkpoint files. The SHA-256 values below match the recorded
historical artifacts byte-for-byte:

| Artifact | SHA-256 |
| --- | --- |
| Start checkpoint | `a5d9871aac556ab37415780fcda6a6f027d6fc474b7aa06075a187fc517fa93a` |
| Selected checkpoint | `71b5e0fa9ec2033fec2bd4b0688b6ebeeac243c0d69767b0fbe592573b0d50c4` |
| Selection record | `efa7f82aefe228d1ac9a4336ab248d605426f79947123d8ccef9d417ef61e3e7` |

The run manifest and files verify that this 600-step investigative baseline
reproduction completed. Any separate baseline retraining remains proposed and
unverified. This is not new model-quality evidence: the historical held-out
score remains 7/10, and no fresh held-out test was run.
The public comparison record is
[`2026-12-13-seed55-reproduction-comparison.json`](../../artifacts/archon-site/public/evidence/data/2026-12-13-seed55-reproduction-comparison.json).

## Proposed learning studies — not run

### Three-seed validation gate — proposed, not approved

**Hypothesis:** A single preregistered intervention can improve each selected
seed on the frozen validation suite while meeting the aggregate exact-answer
and complete-pair thresholds with zero numeric answers for unknown values.
**Null:** The intervention does not satisfy every required condition. The
decision rules below are a proposed screening protocol, not evidence that any
intervention works.

Select three seed roles from the immutable 11-seed validation record only:
Seed 55 is fixed; rank all 11 seeds by complete pairs ascending, exact answers
ascending, numeric unknown errors descending, then seed ID ascending. The middle
rank is **Seed 44**; the low rank is **Seed 33**. The selected set is therefore
55, 44, and 33. Their recorded validation baselines are:

| Seed role | Seed | Exact answers / 48 | Complete pairs / 24 | Numeric unknown outputs |
| --- | ---: | ---: | ---: | ---: |
| Fixed historical anchor | 55 | 43 | 19 | 0 |
| Deterministic median | 44 | 33 | 10 | 2 |
| Deterministic low | 33 | 27 | 3 | 0 |

This is a post hoc, validation-selected sample. The same validation split
informed earlier checkpoint selection; choosing a low observed seed creates
selection bias and makes regression toward the mean likely. A three-seed result
is a pilot gate, not a confirmatory test or a population estimate.

For non-horizon interventions, compare matched same-seed controls at the same
training horizon and change only one independent variable. Freeze preprocessing,
corpus, evaluation records, run budget, checkpoint-selection rule, and scoring
before the run. Select checkpoints using validation only. Do not open, score,
or tune against held-out records. Horizon changes require their own matched
comparison and may not be combined with another intervention in one result.

The synthetic decision engine uses aggregate counts across the three seeds
(144 exact-answer opportunities and 72 complete-pair opportunities). It first
checks hard stops, before evaluating any possible pass:

1. **STOP:** fewer than 112 exact answers, fewer than 42 complete pairs, or
   any numeric output for an unknown value.
2. **STOP:** Seed 55 loses any exact answer or complete pair from its immutable
   baseline, or any selected seed loses more than two exact answers or more
   than two complete pairs.
3. **PASS:** at least 122/144 exact answers, at least 54/72 complete pairs,
   zero numeric unknown outputs, and both exact answers and complete pairs
   strictly improve for every selected seed.
4. **INCONCLUSIVE:** every other outcome, including missing or malformed
   metrics, a one- or two-unit regression in seed 33 or 44, or results between
   the hard-stop and pass thresholds. Inconclusive does not unlock training.

The engine tests use synthetic counts only. Raw model accuracy, independent
MathCore validation, ProofGate rejection/abstention, and corrected outputs are
separate measures; the 11-seed record contains only raw model outputs and does
not report the other outcomes. The 55-checkpoint continuation remains locked
until this protocol is explicitly approved and a compute budget is approved.

### Checkpoint queue

For the eleven direct-byte seed plans (11, 22, 33, 44, 55, 66, 77, 88, 99, 110,
121), the proposed checkpoints are 600, 900, 1,200, 1,800, and 2,400 steps:
55 seed/checkpoint slots through 2,400 steps, or 26,400 cumulative steps if all
slots represent full training budgets. Existing artifacts must be reconciled
before any continuation; this is a queue, not an authorization to launch.

Keep optimizer state, RNG state, run configuration, and selection criteria
explicit. The historical held-out set must remain untouched for checkpoint
selection. Report all failures and retain historical score tables.

### Matched hybrid and non-hybrid experiment

Plan G4LO-hybrid / BLT-inspired training for seeds **77, 88, 99, 101, and 111**,
with a same-seed non-hybrid control for each. Before starting, preregister and
hold constant within each pair:

- corpus, source rights, preprocessing, and train/validation split;
- a newly locked held-out evaluation set and its scoring rules;
- parameter budget and tokenizer/representation boundaries;
- learning rate, optimizer, training budget, and checkpoint-selection policy;
- quantization method and measurement environment.

Write down the architectural differences as the independent variable. Existing
direct-byte validation runs for seeds 77, 88, 99, 110, and 121 are non-hybrid
runs, not hybrid results. Reuse them as controls only after confirming exact
protocol compatibility. Seeds 101 and 111 have no results established here.

## Computation evidence and proposals

The ragged CPU evidence is a reconstruction from a specification because the
original three ragged source files were absent from the research branch. The
recorded workload was 8 sequences × 8 patches (64 patches, 1,000 rows, float32,
feature width 64, seed 20261212, 25 warm iterations, Node 24.24.0, Linux x64).
For this workload:

| CPU implementation | Peak allocated bytes | Maximum absolute difference | Mean latency |
| --- | ---: | ---: | ---: |
| Packed scalar | 256,296 | 0 | 0.240 ms |
| JavaScript unrolled | 256,296 | 0 | 0.237 ms |
| Dense | 526,336 | 0 | 0.567 ms |
| Bucketed | 322,534 | 0 | 0.239 ms |

The unrolled implementation is JavaScript CPU code, **not WASM SIMD**. No
compiled WASM SIMD ragged kernel was tested. No real WebGPU adapter/kernel was
tested; mocked fallback checks are not GPU evidence. The 15/15 and 7/7 suite
counts apply to the reconstructed reference only. The complete method and
limitations are recorded on the `research/ragged-cpu-v0` line in
[`2026-12-12-ragged-cpu-reference-evidence.md`](https://github.com/brogrizzly/archon-llm/blob/research/ragged-cpu-v0/docs/research/2026-12-12-ragged-cpu-reference-evidence.md).

Compare three patch policies without collapsing their meanings:

1. **Fixed patch length:** deterministic byte-length baseline.
2. **Byte novelty:** causal novelty-fraction boundaries, not Shannon entropy or
   learned predictive uncertainty.
3. **Shannon entropy:** proposed causal byte-probability rule; not implemented
   by the ragged CPU reference.

## Proposed pipeline roles and current implementation boundary

- A **probabilistic model** proposes text or candidate values. Browser-local BPE
  inference and the direct-byte training/evaluation code exist, but this does
  not implement the proposed hybrid system or establish general capability.
- **UTF-8 dynamic patching** is proposed research. Existing Dynamic Patching
  V0.1 is a separate BPE data-only/local-control experiment; it is not the
  proposed learned or entropy-based UTF-8 patcher.
- **Independent MathCore** should recompute supported mathematical outputs.
  Existing geometry fixtures are bounded software checks, not an integrated
  MathCore path for the direct-byte evaluation.
- **ProofGate** should reject candidates that fail declared checks and require
  appropriate authority. Direct-byte evaluation did not use it; the site’s toy
  demonstrations are not production ProofGate.
- A durable **Ledger** should record authorized state changes. The direct-byte
  report is not a state ledger, and the browser’s local demonstration journals
  are not Anchor’s persistent Ledger.

Do not merge raw model accuracy, MathCore validation, ProofGate rejection,
model abstention, or corrected outputs into one score. None of the latter four
was measured in the eleven-seed training report.

The frozen prompt-sensitivity fixture uses three synthetic count prompts:
known count, zero count, and a missing-count premise with an unrelated number
still present. Its tests use scripted model tokens or patched inference
responses; these are parser/fixture checks, not an evaluation of a trained
model's ability to reject fake premises.

## D001 iPhone device evidence plan

The existing website now has a mobile-friendly, manual D001 evidence notebook
and user-triggered JSON export. It is a recorder, not an inference runner, sensor
collector, persistent database, or uploader. No physical iPhone results are
recorded. Compare verified F32 and experimental INT8-stored model files only
when their actual hashes, loading state, workload, and arithmetic are known.
INT8 storage does not imply native INT8 computation.

Record where available: training history; device/OS/browser; model hashes;
workload; observed CPU/SIMD/GPU backend; elapsed time; processed bytes and
bytes/second; peak memory; raw correct complete answers; independent MathCore
results; ProofGate rejections; model abstentions; corrected outputs; manual
battery percentage; ambient and surface readings; energy instrument/method and
measured joules; and notes. Missing or zero denominators produce **N/A** for
correct complete answers per second, per MiB, or per measured joule. Never
invent measurements. USB input energy is not internal battery consumption;
surface temperature is not processor temperature; battery percentage is not
joules.

Priorities remain actual offline inference, persistent weights, download
integrity, reproducible training, and accessibility, followed by reproducible
phone measurements. Keep browser tests separate from physical iPhone/Safari,
airplane-mode, VoiceOver, battery, thermal, and energy evidence.

## Rights, authorization, and synchronization at checkpoint time

The owner previously authorized public CC0 redistribution of the 49-card
project-authored source and derived weights. That authorization is scoped to
those materials; it is not blanket permission for future sources or weights.
Human authorization remains required before state changes. Training and
publishing were not authorized by this checkpoint.

As checked on 13 December 2026, GitHub `main` and
`site/december-12-audit` both pointed to `8cafb59a83a60ddabbe520092b58dda2f79acfd6`.
The local website branch included local-only commits beyond those refs. The
public build-info endpoint reported `1331101d8477`; the canonical Bigfoot social
asset returned HTTP 200. Those checks do not make the current workspace changes
part of that production build. No push or publish was performed for this
checkpoint. Recheck the exact refs and build identity before making future
synchronization or production claims.

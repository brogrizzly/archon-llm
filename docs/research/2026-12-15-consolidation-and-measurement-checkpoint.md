# Archon consolidation and measurement checkpoint — 15 December 2026

**Status:** Evidence consolidation and proposed tests only. No model training,
physical-device measurement, G4LO integration, deployment, or queue unlock was
performed. This extends the existing research record; it does not create another
engine or commit to a production architecture.

## What this checkpoint consolidates

Keep the existing routes and dated records. The 4 December results remain
historical where they support comparisons. The eleven-seed report remains frozen
validation evidence only: 395/528 exact raw answers, 132/264 complete pairs,
and two numeric answers for unknown values. It informed checkpoint selection and
is not a new held-out result. Seed 55's historical held-out score remains 7/10;
its archived 600-step investigative reproduction matches the recorded hashes,
but no new held-out score or separate baseline retraining is established.

The proposed continuation remains 55 seed/checkpoint slots through 2,400 steps
and 26,400 cumulative steps under the recorded schedule. The queue stays locked
pending a separately approved preregistration and compute budget.

## Existing component and duplication audit

This audit distinguishes code present in the Archon checkout from names used to
describe intended roles. It does not copy the separate G4LO repository.

| Area | What exists in this checkout | Reuse boundary |
| --- | --- | --- |
| Anchor | `lib/anchor-core` exports `AnchorCore`, authorization helpers, a G4LO displacement fixture, vault, and `FileAnchorLedger`. | Real local code, but not the browser inference pipeline. `FileAnchorLedger` uses Node filesystem and crypto APIs; do not import it into the browser worker without a separate compatibility review. |
| MathCore | The One Triangle fixture has a bounded local geometry calculation; `lib/anchor-core` also exposes a displacement fixture. | These are checkable software fixtures, not the separate G4LO `MathCore.validateProposal` or a general mathematical verifier. |
| ProofGate | One Triangle has local candidate gates, approval states, and tests. | These are fixture substitutes, not the G4LO ProofGate or an integrated Archon action gate. No standalone G4LO ProofGate source is present here. |
| Ledger | Anchor has a file-backed encrypted ledger implementation. One Triangle and the Ablation Engine have separate local demonstration/hash-chain records. | Do not duplicate or conflate them. The browser demonstration ledger is not Anchor's persistent Ledger; neither is wired into public BPE inference. |
| Watch | Manual device fields exist in the D001 recorder. | No Watch implementation or physical sensor bridge is present in this checkout. Battery and temperature fields are user-entered observations, not telemetry. |

The 8 December interface review documented a separate G4LO source inspection at
that time. Its repository is not part of this checkout, so this checkpoint does
not establish that those APIs have remained unchanged or are currently
compatible. Confirm a current source revision and contract before attempting
reuse. The current architecture requires no new component vocabulary to state
these limits.

The public BPE runtime does not invoke the ragged segment reducer. The existing
14 December profile used the same pinned 94,528-parameter checkpoint, tokenizer,
and `g4lo-01` input for F32 and INT8-stored. It ran under Node 24.24.0 on Linux
x64, not in a browser or phone. Both JavaScript candidates and the independent
Python path emitted the same hash for one deliberately poor 16-token output;
that is agreement, not correctness.

| JavaScript stage | F32 | INT8-stored |
| --- | ---: | ---: |
| Verified load total | 25.09 ms | 7.44 ms |
| Warm prefill median | 14.40 ms | 13.39 ms |
| Warm decode-loop median | 7.08 ms | 6.98 ms |
| Warm prompt validation/tokenization median | 0.03 ms | 0.03 ms |
| Warm output validation/UTF-8 decode median | 0.03 ms | 0.02 ms |
| Warm total median | 21.18 ms | 20.44 ms |

The 0.74 ms total-median difference is based on five warm runs; no uncertainty
analysis establishes a meaningful speedup. One cold generation per format
(64.28 ms F32 and 62.52 ms INT8-stored) is too little evidence to rank them.
Retained tensor arrays were 378,112 bytes and 100,864 bytes respectively; these
payload totals exclude temporary allocations, metadata objects, worker
transfers, and peak process memory. INT8-stored weights still dequantize for
floating-point model operations.

The independent Python profile measured a 19.45 ms warm total median, including
18.43 ms in model forward calls. Prompt validation, tokenization, input tensor
initialization, argmax/output decoding, and sequence growth were separately
recorded at 0.16, 0.14, 0.01, 0.16, 0.10, and 0.32 ms. Sixteen `torch.cat`
calls added 6,080 bytes of output-tensor payload, not a peak-memory value. Its
373.43 ms cold model construction, state-dict copy, and finite-check stage was
combined; those costs cannot be separated from this measurement.

The browser path tokenizes the prompt, runs transformer prefill, then uses
cached autoregressive steps. The Python path calls the full model for each
token. Device Lab JSON patches do not enter either path. Since neither path
calls the ragged reducer, there is no evidence it is on the current critical
path. Defer ragged, SIMD, and WebGPU optimization until profiling shows a
relevant operation on the actual inference path. The full dated measurement
method is in the [public BPE profile](../public-bpe-quantization-pilot.md#14-december-2026-profile-addendum).

## D001 physical iPhone baseline protocol

The existing Device Lab recorder remains the only tool for this protocol. Its
version 2 JSON record adds a manual offline result, cold/warm phase and trial
number, and paired output-agreement counts. It does not run inference, read
sensors, save records automatically, upload data, or authenticate the person
entering a result.

1. **Prepare offline files.** While online, select and verify the exact F32 and
   INT8-stored files, record both SHA-256 hashes, and save the files locally.
   Disconnect from the network before the trial. Mark offline completion only
   after the fixed workload succeeds without network access. Do not download
   files during an offline trial.
2. **Freeze the workload.** Use the same prompt set, decoding settings, output
   limits, model hashes, and comparison rubric for both storage formats. Record
   the actual device, OS, browser, runtime/backend, and workload identifier.
   Alternate the format order where practical and record the order in notes.
3. **Keep raw repetitions.** Export one JSON record per trial. Collect at least
   three cold relaunches and three warm runs for each format. A cold trial starts
   after closing and reopening the browser/app; a warm trial repeats in the same
   loaded session. Use the trial phase and index fields. Retain failed and
   interrupted attempts.
4. **Report quality separately.** Record raw expected-answer correctness and
   exact F32/INT8 output matches as separate counts. Agreement is not accuracy.
   Leave memory blank unless the browser exposes a defensible measurement.
5. **Report variability.** For each format and phase, report the raw samples,
   median, and range; label the repetition count. These small samples have no
   performance pass threshold and do not establish statistical significance.
6. **Do not infer energy.** Elapsed time and battery percentage are coarse
   observations, not joules. Do not convert battery change or USB input energy
   into internal battery consumption. Enter measured joules only when a direct
   instrument and method are available; otherwise leave the field blank.

No physical iPhone result is recorded by this checkpoint. The owner must execute
the protocol and export the evidence. Browser checks cannot substitute for that
work.

## Proposed matched learning and validation work

The existing five-seed proposal remains **not registered, not authorized, and
not run**: 77, 88, 99, 101, and 111. Each candidate contrast needs a same-seed
non-hybrid control. Within each pair, freeze the corpus and rights, preprocessing,
train/validation/newly locked held-out splits, model and parameter budget,
context, optimizer, learning rate, step budget, checkpoint-selection rule,
quantization method, and evaluation environment. Change one listed factor at a
time; do not tune on held-out records.

| Contrast | Single planned change |
| --- | --- |
| BPE control vs. fixed UTF-8 byte patches | Token/patch representation; keep the other training and evaluation settings fixed. |
| Fixed byte patches vs. causal byte-novelty patches | Patch-boundary rule only. Novelty is not Shannon entropy. |
| Byte-novelty patches vs. proposed Shannon-entropy patches | Boundary score/rule only. Shannon-entropy patching is not implemented. |

The exact hybrid architectural changes, patch definitions, and matched controls
must be preregistered before execution. A candidate that changes more than one
factor cannot support a single-variable conclusion.

Separately, compare a fixed set of **identical raw model outputs** before and
after a compatible external G4LO validation step. Hold prompts, outputs,
ground-truth labels, and generation settings constant. Score raw model
correctness independently; record validator accept/reject dispositions without
feeding oracle labels to the runtime validator. Validator rejection is not
learned abstention and does not rewrite the raw output. No compatible external
G4LO validation integration is available in this checkout.

Preregister at least these separate outcomes:

- exact raw answers and complete pairs;
- appropriate and unnecessary model abstentions;
- false numeric answers for unknown values;
- incorrect answers accepted and correct answers rejected by validation;
- runtime and peak memory only when measured with a defined method.

Preserve per-seed and per-case results and failures. Compare paired differences
with a preregistered uncertainty method; do not invent significance or combine
the outcomes into an unregistered score. Keep the historical 11-seed validation
records and all held-out data isolated from the proposed tests.

## Counted model is not a measured footprint

The proposed 2,013,399,040-parameter candidate remains counted but untrained and
unapproved. Raw weight-only arithmetic is:

| Assumed representation | Calculation | Theoretical raw weight bytes |
| --- | --- | ---: |
| F32 | 2,013,399,040 × 4 bytes | 8,053,596,160 B (7.500496 GiB) |
| One-byte values | 2,013,399,040 × 1 byte | 2,013,399,040 B (1.875124 GiB) |

These are arithmetic estimates, not exported files or measured memory. They
exclude headers, scales, metadata, optimizer state, activations, context/KV
storage, runtime copies, and allocator overhead. The one-byte estimate does not
claim that a trained or native-INT8 model exists.

## Verification and remaining decisions

The recorder and page changes were tested with synthetic form inputs and static
route checks. Those tests do not represent a phone run, training result, or G4LO
integration. No new dependency or research engine was added. No training was
launched; no held-out data was opened; no physical device was measured; no
deployment was triggered.

Human decisions still needed:

1. Approve the exact paired training configurations, newly locked evaluation
   split, scoring rules, preregistration, and compute budget before any run.
2. Provide or confirm the current G4LO source revision and compatible
   MathCore/ProofGate/Watch contracts before code reuse or integration.
3. Run the D001 protocol on the actual iPhone and supply the exported records
   before reporting physical performance, offline acceptance, memory, or energy.

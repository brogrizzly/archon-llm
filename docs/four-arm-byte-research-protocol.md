# Four-arm BPE and direct-byte research protocol

**Status:** Proposed protocol only. No experiment was run or implemented as
part of this documentation checkpoint. Physical iPhone acceptance is the next
priority and is a prerequisite to research implementation.

**Scope:** Diagnose the small direct-UTF-8 pilot and compare representation and
weight-storage choices without increasing model size, changing the website
runtime, or making a general language-capability claim.

**Research context:** [Research Review 001](research-review-001.md) summarizes
the owner-supplied proposal, its cited literature, and the limits on transferring
literature or device claims to Archon. The source citations are in
[`works-cited.md`](works-cited.md). This protocol's primary efficiency objective
is measured energy per generated token; energy per completed task is reported
separately. Neither may be inferred from file size or battery percentage.

**Historical production checkpoint (4 December 2026):** `76fbdddbef746345c23cb3cc39f01be6d10bf4c4`
The production identity and browser checks from that date are recorded in the
[public BPE quantization report](public-bpe-quantization-pilot.md) and
[first-device validation plan](archon-first-device-validation.md).

**7 December release status:** the workspace build has corrected `/math/`
routing, manifest MIME, and reader-shell caching, and its Chromium checks pass.
Those changes have not been published or checked against production. Physical
iPhone acceptance remains the priority before the proposed research runs.

## Questions this study must answer

1. Why did the three existing direct-byte seeds miss the predeclared **9/10
   exact held-out-pair target**?
2. Under matched data and documented model/compute budgets, how does a raw
   UTF-8-byte path compare with the existing BPE scientific control?
3. How much does INT8 weight storage change output agreement, model-file size,
   runtime memory, and measured device resources?
4. Does deterministic MathCore assistance improve the task results, and what
   changes relative to neural-only output?

The small synthetic task is not a test of general language ability. Do not
present any score here as evidence of broad reasoning, safety, or production
quality.

## Evidence to preserve before new work

- The direct UTF-8 evidence pilot's selected checkpoints scored **5/10** for
  seed 11, **2/10** for seed 22, and **3/10** for seed 33. These are complete
  held-out pair scores; none reached the 9/10 target. The prior runs remain
  historical evidence and must not be overwritten.
- The public 94,528-parameter BPE pilot's original host comparison had **19/20**
  raw completions in agreement between F32 and experimental INT8. The expanded
  five-family suite had **77/100** in agreement and 23 changed outputs.
  Agreement is not correctness: the comparison does not say which output is
  better.
- The public F32 and experimental row-wise INT8 bundles are **384,120 bytes**
  and **108,472 bytes** respectively. These sizes measure stored files only.
- The 94,528-parameter public BPE model is a smoke-test pilot. The proposed
  **2,013,399,040-parameter** candidate remains untrained and unapproved. This
  research sprint must not scale the model.

## Priority gate: finish physical iPhone acceptance first

Do not start training, a new benchmark run, or model/runtime implementation
until the owner completes the physical-device acceptance in the
[first-device plan](archon-first-device-validation.md). That acceptance must
cover the published Home Screen web app, model-file selection and readiness,
airplane-mode relaunch, local inference, interruption/recovery, VoiceOver, and
available device resource measurements. This order prevents research work from
displacing the pending user acceptance.

The December 4 production audit verified valid JSON build-info, both pinned
model downloads, Chromium app-shell caching, explicit model storage in
IndexedDB, offline reload and inference, corrupted-model rejection/recovery,
and a simulated hidden-page worker stop. It ran in Chromium 155 at 390 × 844
CSS pixels, using a temporary local browser profile. The service worker cached
14 first-party app-shell files and did not cache model weights. The simulated
hidden-page event stopped the worker at 0/100 runs; it is not an iOS operating
system suspension test. The live `manifest.webmanifest` response is
`text/plain`. Safari Home Screen installation, VoiceOver, real background
suspension, thermal behavior, and physical battery/energy measurements remain
open.

## Controlled arms

Run all arms on the same frozen task records and split, with the same seed
roster and recorded architecture and compute limits:

| Arm | Text representation | Weight format | Required interpretation |
| --- | --- | --- | --- |
| A — BPE F32 | Existing learned byte-pair tokenizer | F32 | Scientific/control baseline |
| B — BPE INT8 | Same BPE tokenizer and same seed-specific F32 weights, converted deterministically | Row-wise INT8 storage | Compare against A; state whether inference dequantizes to floating point |
| C — direct UTF-8 F32 | Raw byte IDs `0`–`255` plus versioned explicit control symbols; no learned merges or subword tokenizer | F32 | Direct-byte representation arm |
| D — direct UTF-8 INT8 | Same direct-byte tokenizer and same seed-specific F32 weights, converted deterministically | Row-wise INT8 storage | Compare against C; state whether inference dequantizes to floating point |

Freeze the exact control-symbol inventory, IDs, framing, byte limits, and
decoder behavior before training. Direct UTF-8 means input bytes map directly
to byte IDs; it must not silently learn or apply subword merges. Keep the BPE
tokenizer intact as the scientific control.

For each pre-registered seed, train the F32 BPE and direct-byte checkpoints
separately, then derive each INT8 file from its matching F32 checkpoint. This
paired conversion isolates weight-storage effects from training-seed effects.
If actual integer arithmetic is later implemented, report it as a separate
compute-path result rather than relabeling the present storage-only INT8 arm.

## Data, splits, seeds, and budgets

- Use one rights-cleared corpus and frozen task set for all arms. Record source,
  license/provenance, file digest, preprocessing, and exact raw bytes. Do not
  introduce private or newly sourced records without separate rights review.
- Keep training, validation, and held-out records disjoint. Split by source
  record and task-template family so close paraphrases or generated variants
  cannot cross splits. Freeze the split and scoring keys before training.
- Re-run at least three pre-registered seeds using the same seed roster for the
  BPE and byte checkpoints. The earlier seeds 11, 22, and 33 remain immutable
  historical runs; any rerun receives a new run identifier and full record.
- Pre-register matched parameter-count and training-compute budgets for the
  BPE and direct-byte F32 arms. If exact equality is infeasible because sequence
  expansion changes work, set a shared ceiling, state the matching rule, and
  report actual work and parameter counts per arm rather than implying equal
  cost.
- Before starting, publish in the protocol record each arm's architecture,
  trainable parameter count, context limit, output limit, optimizer, training
  steps/tokens, total compute budget, and stopping rule. Do not increase model
  size. INT8 exports retain their F32 source checkpoint and conversion record.
- Match the underlying examples and raw-byte exposure. Do not equate BPE tokens
  with UTF-8 bytes or claim equal compute from equal step counts. Report actual
  sequence expansion and training/inference work for each representation.
- Do not inspect held-out results to choose prompts, seeds, stopping points,
  checkpoints, or thresholds. Select checkpoints using validation only.

## Failure diagnosis and task matrix

Report every held-out example's ID, task family, expected answer, raw output,
finish reason, limit/error status, seed, checkpoint digest, tokenizer, and arm.
Preserve exact strings before any normalization. Classify outcomes as correct,
incorrect, context-limited, invalid-input rejection, or runtime error. The
primary end-to-end success rate counts a context limit or runtime failure as a
non-success; conditional accuracy on completed generations may be reported
only as a separate secondary measure.

Include frozen cases for:

1. Exact byte copying, including ASCII and valid multi-byte UTF-8.
2. Exact word copying.
3. Count extraction for values `1`–`5` and `1`–`20`.
4. Counting from arbitrary stated starts, not only from one.
5. Missing counts, where the expected response is `unknown`.
6. Valid multilingual examples, with the language and expected text recorded.
7. Malformed UTF-8 byte sequences, tested as strict input-boundary rejection.
   Do not score a rejected malformed sequence as a generated answer.
8. Context boundaries: a fitting input, the exact limit, and an input beyond
   the limit. Keep context-limited cases visible in the primary result.

For the existing failures, first separate copying, counting, missing-number,
multilingual, malformed-input, and context-limit errors. Inspect raw output,
EOS or token-limit finish reason, and whether the model copied a nearby number
instead of the requested count. Do not infer a cause from the aggregate 5/10,
2/10, or 3/10 score alone.

## Neural-only and MathCore-assisted reporting

Run and report two explicitly separate conditions:

- **Neural-only:** score the model's raw continuation using the frozen answer
  rule; do not silently repair, normalize, or replace the model response.
- **MathCore-assisted:** report the model parse, deterministic MathCore result,
  and final displayed answer as separate fields. Freeze the parser, accepted
  input schema, fallback behavior, and test cases before evaluation. Report
  parser failures and cases where assistance changes an incorrect answer.

MathCore assistance must be a separate condition and may not be described as
neural-model accuracy. Do not use this study to invent or resolve G4LO semantics:
the unresolved full formula, `Π`, and numerator remain open. No arm may write
to the Anchor ledger or invoke state-changing tools.

## Quantization and resource measurements

Keep these quantities separate in every report:

- **Compressed weight storage:** file bytes and on-disk format.
- **Dequantized floating-point inference:** INT8-stored weights converted to
  floating-point values before the forward pass; this is storage compression,
  not genuine INT8 computation.
- **Genuine quantized computation:** integer or lower-precision operations
  actually used by the measured forward pass, with kernel/runtime identified.
  Do not claim this for the existing dequantizing browser path.

Record per arm, seed, and device:

- bytes per second, characters per second, completed tasks per second, and
  model tokens per second; define warm-up, timing boundary, prompt/output sizes,
  EOS handling, and whether tokenization is included;
- sequence expansion, reported as model input tokens per raw UTF-8 byte and per
  character, with median and tail values on the frozen workload;
- model-file size, resident weight memory, peak attention/activation/workspace
  memory, and KV-cache memory, labeling measurements separately from estimates;
- device model, OS/runtime version, power state, ambient conditions when
  available, and the source/method for every resource reading.

Full-attention `O(n²)` is a theoretical operation-count relationship, not a
measured memory or energy result. Report the formula only with its assumptions;
measure actual memory and latency on the target device. Do not fabricate
temperature, battery, memory, or power readings. Battery percentage is not
energy. “Battery is truth” means prioritize real device evidence; report energy
per generated token only when a suitable measurement method is available.

## Decision and system boundaries

- **Triangle Doctrine:** preserve this owner-named constraint. Its definition
  and proof obligations are not specified in the current project documents;
  this protocol does not invent its vertices or claim the doctrine is tested.
  Obtain and freeze the owner's canonical definition before translating it
  into implementation or scoring gates.
- **Local Librarian and cloud reasoning:** preserve the Local Librarian as a
  local-only design role; this protocol does not claim it is a completed
  product capability. Any optional cloud reasoning requires explicit
  authorization and must be a separately identified experiment with its
  provider, data flow, and results disclosed. The four local arms use no cloud
  calls and have no silent cloud fallback.
- **ProofGate, Vault, Ledger, and human approval:** model output is not
  authorization. Keep validation, private-data handling, state persistence,
  and human approval separate from model scoring. ProofGate remains a proposed
  boundary here, not a validated control in these pilots. Existing Vault/Ledger
  code is prototype software, not proof of a production immutable ledger. An
  immutable ledger remains proposed, not proven. No research arm may commit a
  ledger change or bypass a human boundary.
- **G4LO:** the issue-specific formula remains unresolved. A simple counting
  MathCore helper, if specified, is not evidence for the full G4LO formula.
- **Scale and release:** no 2B training, model-size increase, public weight
  release, or deployment is part of this sprint.

## Required report before any next decision

Publish the frozen protocol and then, only after the physical acceptance gate,
report per-seed and aggregate results for all four arms, task-family failures,
neural-only versus MathCore-assisted results, hashes, data/split manifests,
parameter and compute budgets, storage and measured resources, exact commands,
and every deviation. Keep unavailable measurements explicitly unavailable.

**Assimilate before you accumulate.**

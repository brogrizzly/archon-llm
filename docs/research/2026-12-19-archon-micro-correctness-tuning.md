# Archon Micro — Correctness Tuning v0.1 (AMC-001)

**Status:** Draft; fixture/codec preflight verified, training not authorized or
run. This is a narrow research continuation, not a new model or deployment.

Base GitHub commit: [48bcaeb](https://github.com/brogrizzly/archon-llm/commit/48bcaeb3daf4d067c9c6e9cbedf0aff840f7dadc).
No change to existing model, codecs, inference, authority, license, queues or
public site. Replit was not used. Preview build identity: null.

## Why narrow the problem?

The [16 December baseline](2026-12-16-correctness-and-consolidation-checkpoint.md)
was 0/100 exact for F32, INT8-stored and block-only INT8, with 77/100 F32/INT8
sequence agreement. The [17 December paired pilot](2026-12-17-bpe-correctness-pilot-results.md)
also reached 0/100 at step 300 for every seed (44, 55, 66) and both prose and
math arms, on both diagnostic and development sets. Math-arm loss fell to
0.4919–0.5421 nats/token; 59/60 unknown development prompts received numeric
outputs at step 300. Across all 2,400 records, 46 generations failed UTF-8
validation. These are historical, not newly reproduced results.

Direct UTF-8's 395/528 exact frozen validation answers are from a separate
counting task, not a BPE comparison or final held-out score.

Hypothesis: a freshly initialized small model with minimal number recognition
and addition fixtures, explicit answer/EOS supervision and matching inference
framing can learn a small batch and later generalize to new operands/templates.
Failure to achieve 16/16 actual completed answers on the tiny training batch
within the eventually approved budget falsifies the mechanics gate for that
candidate. Passing is only memorization, not generalization.

## Curriculum and progression (proposals)

| Level | Task | Example | Scope |
| --- | --- | --- | --- |
| 1 | Number recognition | Identify 7 → 7 | AMC-001 |
| 2 | Addition | 3 + 4 → 7 | AMC-001 |
| 3 | Subtraction | 9 − 4 → 5 | Locked |
| 4 | Place value | 42 + 13 → 55 | Locked; a length probe is development only |
| 5 | JSON format | Structured answer | Locked |
| 6 | G4LO mathematics | Displacement (3,4) → 5 | Locked |
| 7 | Insufficient information | Missing operand → unknown | Locked |

| Candidate | Approximate unique parameters | Scope |
| --- | ---: | --- |
| Archon Micro | 94,528 | Frozen BPE baseline plus separate future candidates |
| Archon Seed | 250,000 | Proposed first scaling gate |
| Archon Sprout | 1,000,000 | Proposed |
| Archon Mini | 4,000,000 | Proposed |
| Archon Mobile | 16,000,000 | Proposed |
| 2B candidate | 2,013,399,040 | Unapproved and untrained |

| Later experiment | Proposed steps | Controls |
| --- | ---: | --- |
| Historical baseline | 80 | Historical prose; not a matched control |
| A | 500 | Narrow instruction training |
| B | 2,000 | Same preregistered distribution |
| C | 10,000 | Same distribution; overfit check |
| D | 10,000 | Approx. 250K; fair preregistered LR sweep |

These are candidate budgets, not permission to execute. Register actual
unique examples, total non-padding supervised tokens, answer tokens, repetitions,
optimizer steps, batch size, context, LR, peak memory and wall-time budgets.
Compare by matched examples and report differing token exposure and actual
parameter counts. LR selection uses development only, never final test.

| Historic 100-question accuracy | Status |
| --- | --- |
| 0/100 | Observed baseline |
| 10/100 | Learning milestone |
| 50/100 | Proposed minimum before a meaningful quantization accuracy comparison |
| 90/100 | Narrow competence target |
| 99/100 | Research target; not a reliability assurance |

The milestones are not results. AMC-001 development axes have their own
denominators; never convert them into the historical 100 score.

## Codec audit: evidence changes the design

The exact pinned tokenizer hash is
`46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137`.
It has 62 merge pieces, **zero containing ASCII digits**. The existing
UTF-8 codec and BPE both encode "123" as [256,49,50,51,257].
No new single-digit codec is needed for this initial ablation. The existing
codecs differ in prose merges and vocabulary, so codec comparison is not
an isolated place-value claim.

| Codec | Vocabulary | Train next-token labels per pass | Answer suffix labels per pass |
| --- | ---: | ---: | ---: |
| Pinned BPE | 320 | 1,389 | 284 |
| Existing UTF-8 byte | 258 | 1,419 | 284 |

All 221 rows passed round-trip, prompt-prefix alignment and 64-token context
preflight for both codecs; 118/221 complete framed sequences were identical.
This is tokenization evidence, **not model generation**. With a tied
embedding/head, the 258-vocab candidate's estimated count is
94,528 − (320 − 258) × 64 = 90,560. Verify actual model instance before training.

## Generated data and independent reference

All fixtures are project-authored synthetic integer inputs, with deterministic
labels from the local exact-integer reference (not a production MathCore API).
No model produces labels, no raw private prompt or output logging, no runtime
validator or authorization invoked.

For operands a,b in [0,99], recognition y=a and addition y=a+b. For example
a=3, b=4, y=7 (dimensionless integer). Each input has a category and one/two
integer operands, an ASCII prompt, a canonical target string, and source label.
A training sequence is BOS, prompt, space, target, EOS; context ≤64 IDs.
The generator checks that inference prefix tokens are unchanged by adding the
answer. Future trainer must mask prompt labels for the answer-only arm and
separately compare full next-token loss. The proposed loss is mean negative
log probability over the selected next-token labels (nats/token).
No optimizer or model tensor is instantiated in this preflight.

| Split | Rows | Purpose |
| --- | ---: | --- |
| Overfit | 16 | 8 recognition / 8 addition; intentionally included in training |
| Training | 85 | 10 recognition; 75 ordered addition cases in 40 unordered groups |
| Dev pair | 25 | 15 unseen unordered addition groups; excludes commuted training pairs |
| Dev template | 85 | Same operands, alternate question wording |
| Dev length | 10 | Unseen two-digit operands, same equation template |
| Final | Not generated | Separate future blinded custody; no access |

The 221 count is rows, not unique across all partitions: the overfit rows
intentionally repeat training prompts. Recognition dev tests wording rather
than novel digit identities. Repeated numeric targets across splits are
necessary for bounded arithmetic and do not imply copied prompts. Development
labels are published and cannot be considered a secret final test. The exact framed/unframed prompt overlap check found zero overlaps between
85 unique training prompts and the 100 public historical diagnostics. This
is not a semantic-duplicate audit; do not train on those diagnostics.

Scoring: valid complete canonical unsigned ASCII integer (ASCII whitespace
trimmed), EOS required. Exact compares the entire string to its expected
target. Invalid UTF-8, malformed, truncated, noncanonical or missing outputs
must remain incorrect in the denominator. JSON rate and unknown/abstention
accuracy are null for AMC-001, not zero. Later score JSON validity, correct
arithmetic, correct abstention, false abstention and numeric hallucination
separately. Keep standalone and assisted outcomes separate. The December 16
historical scorer is unchanged.

## Execution gate (draft, not runnable)

The [draft config](../../archon/configs/amc-001-draft.json) explicitly denies
execution. Proposed first mechanics matrix is two existing codecs × two
objective arms (full vs answer suffix) × six seeds, staged in two cohorts:
44/55/66 for development, 77/88/99 for replication. Fixed seed
paired initialization within identical vocabulary/architecture; across different
vocabularies report actual counts and match backbone where possible.
Proposed cap 500 steps per arm/seed, batch and LR still to be registered.
This yields 12 runs and 6,000 maximum steps per cohort (24 runs and 12,000
maximum steps total), all draft, not execution authorization. Replication
seeds use fresh initialization and the same frozen protocol after separate
human review; do not select or tune hyperparameters on replication scores.
Record every seed and arm, including failures, and report cohorts separately.
These seed IDs apply to AMC-001 only and do not unlock the historical hybrid
queue or access any held-out records. The replication cohort is not a blinded
data test; separate final holdout custody is still required.

19 December amendment: the owner requested seeds 77, 88, 99 for the new work.
The initial preflight commit is retained unchanged in history:
[85d0994](https://github.com/brogrizzly/archon-llm/commit/85d0994022ed2c912693fef2349cf5b452e8b8f6).
Only draft config, research text and the external hash manifest are changed.
A standard-library config consistency check verified unique seeds, disjoint
cohorts, matrix arithmetic, and execution/holdout locks. No application tests
or training were run for this documentation/config amendment.

There is no promotion until every selected candidate's 16/16 criterion and actual
development results reviewed. No model weights, training runner or queue
unlocks are included here.

After a meaningful F32 accuracy floor, compare F32 vs rowwise INT8-stored vs
block-only INT8; native integer arithmetic not implied. iPhone D001 latency,
memory, battery and thermal evidence are unmeasured.

Research rationale: [Teaching Arithmetic to Small Transformers](https://arxiv.org/abs/2307.03381)
and [Training Compute-Optimal Large Language Models](https://arxiv.org/abs/2203.15556).
Neither predicts a success threshold for this tiny model.

## Show-your-work: verification on 19 December

- Reference: existing archon/tokenizer.py and pinned tokenizer JSON,
  unchanged. New source: archon/micro_correctness.py; new test:
  archon/tests/test_micro_correctness.py and archon/audit_micro_historical_overlap.py; draft config and this document.
- Exact commands on Python 3.12.16, selected source materialized from pinned
  GitHub commit (nine unchanged baseline blobs independently matched):
  - `python3 -m unittest archon.tests.test_micro_correctness -v` — 14/14 pass.
  - `python3 -m unittest archon.tests.test_micro_correctness archon.tests.test_tokenizer_boundaries archon.tests.test_tokenizer_contract archon.tests.test_tokenizer_stream_protocol archon.tests.test_utf8_byte_codec -v` — 47 tests passed (14 new + 33 existing), no skips; runner does not count assertions.
  - `python3 -m py_compile archon/micro_correctness.py archon/tests/test_micro_correctness.py archon/audit_micro_historical_overlap.py` — passed.
  - `python3 -m archon.micro_correctness --output-dir docs/research/artifacts/2026-12-19-amc-001` — 221 rows generated; second fresh-directory generation compared identical byte-for-byte.
  - `python3 -m archon.audit_micro_historical_overlap` — 100 public historical prompts, 85 unique training prompts, 0 exact overlap (including unframed prompts); source pin verified, no final holdout.
- Expected: deterministic fixtures, nonoverlapping commutative groups, separate
  development axes, valid framing, no execution; observed: all preflight checks
  passed, zero optimizer steps and zero inference calls. Raw model outputs:
  not generated. MathCore and ProofGate: not invoked.
- Full root test/build not run: direct Git clone failed certificate verification,
  no full workspace or PyTorch dependency here; root test includes prior
  training/test partition execution, outside this no-holdout draft. Replit was
  not invoked; no site build or physical device result.
- Accuracy, JSON validity, abstention, device runtime, peak memory, energy,
  battery, thermal and iPhone acceptance: null. Test wall clock is not model
  performance. No new model checkpoint/weight hash; code/fixture SHA-256 values
  appear in the external manifest. No final holdout generated/accessed.
- [Preflight artifact](artifacts/2026-12-19-amc-001/preflight.json),
  [external hashes](artifacts/2026-12-19-amc-001/sha256-manifest.json).
- Human next decision: review and explicitly approve a frozen training
  budget only after runner tests and data-boundary checks. ABL-0001,
  55-checkpoint queue, hybrid queue, 2B candidate, deployment remain unchanged.

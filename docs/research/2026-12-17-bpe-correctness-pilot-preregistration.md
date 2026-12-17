# 17 December 2026 — BPE correctness pilot preregistration

**Status:** Registered before optimizer execution  
**Experiment:** `BPE-CORRECTNESS-2026-12-17-001`, revision 1  
**Registration time:** 2026-12-17 16:55:16 UTC  
**Workspace base:** `423901079d83e6a94bb426cd844ec7ee7a2885bf`  
**GitHub main at registration:** `4a79ffb2588c661d999c77a9c5056dea77043e92`  
**Frozen config SHA-256:** `b4bdab80af9fb1d595de291f2393c81a2975fac3bf7c6d485e9bdac9c0a1a0e7`

The user explicitly authorized this bounded pilot. That authorization is recorded
against the exact config hash above. It does not authorize the locked 55-checkpoint
queue, direct-UTF8 held-out access, the hybrid seed queue, more than 300 steps per
arm and seed, GPU or quantized runs, deployment, publication, or a GitHub push.

## Problem and hypotheses

The unchanged public BPE diagnostic scored 0/100 exact answers for F32 and
INT8-stored outputs, while the two variants agreed on 77/100 complete outputs.
Its saved audit marks `heldout_test_used: false` and classifies the suite as
diagnostic validation, not untouched final-test data. Its fixed scorer compares
the entire normalized completion to the independent fixture answer; it does not
extract an answer span.

**Primary hypothesis:** paired math-curriculum training will reach an
unweighted mean of at least 25 exact answers out of 100 across seeds 55, 44, and
66 on the unchanged historical diagnostic at step 300.

**Primary null:** the three-seed mean is below 25/100 at step 300. A result below
the threshold falsifies the preregistered target for this pilot. It does not
prove that all math curricula fail.

**Paired control question:** at each registered step, compare the math arm with
the original-prose arm from the identical initial state for each seed. Report
per-seed differences and pooled counts. With three seeds, treat differences as
descriptive; do not claim statistical significance or generalization.

## Fixed design

- **Architecture:** existing 94,528-parameter, two-layer BPE pilot; hidden width
  64, intermediate width 128, four query heads, two key/value heads, head
  dimension 16, context 64, vocabulary 320.
- **Starting state:** fresh random initialization for each seed; each paired
  arm receives an exact copy of that seed's same initial tensor state. The
  historical Seed 7331 checkpoint is pinned as the source of architecture and
  tokenizer, not used as a training initialization.
- **Tokenizer and framing:** pinned `archon-byte-bpe-v1` tokenizer, SHA-256
  `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137`.
  Training uses BOS/content/EOS sequences. Generation uses the existing
  `generate_text` path, which encodes the prompt with BOS and removes prompt
  EOS before greedy continuation.
- **Arms:** 500 deterministic math examples (100 each: addition, subtraction,
  multiplication, triangle area, and insufficient-information recognition)
  versus the original 50-document prose training partition. The original
  validation/test text is not scored or used for gradient updates.
- **Development data:** new 100-case curriculum set, 20 per category. It is
  disjoint from training by operand ranges and prompt templates. The operation
  families necessarily match the requested development categories; the
  sub-templates and operands do not. Historical prompt strings and numeric
  targets are excluded from the training records.
- **Steps:** one continuous 300-step run per arm and seed, with frozen
  evaluations at steps 80 and 300. No early stopping or checkpoint selection.
- **Optimization:** AdamW, learning rate `0.001`, weight decay `0.01`, gradient
  norm clip `1.0`, batch size 8, context 64, one CPU thread, deterministic
  algorithms. Each optimizer step sees `8 × 64 = 512` target tokens; each arm
  sees 40,960 targets at step 80 and 153,600 at step 300.
- **Decode:** greedy argmax, no temperature or sampling, at most 16 new tokens.
  Historical prompts retain the existing 64-token context boundary; the new
  curriculum prompts are prechecked to leave room for all 16 generation tokens.
- **Budget:** CPU only, 1,800 maximum optimizer steps total, 1,800 seconds wall
  clock, and the container's observed 8 GiB memory ceiling. No concurrent arm
  training, INT8 comparison, or accelerator work.

## Data and provenance

The generated fixture files are frozen by these byte-level SHA-256 hashes:

| Split | Cases | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| Math training | 500 | 112,685 | `c354467f7a91ce40673ddbe121cdae1cef337dfbb482fb5db6fdcdb8cf57c2e1` |
| Curriculum development | 100 | 17,710 | `bab32050f1d973469306ee042e9afc847f9902a1b521175663487f2a5b8fd6f1` |
| Historical cases regenerated from unchanged verifier source | 100 | n/a | `779fed2568b8035635d5cdaa05f4fa2013ac836bc36713a505bad66f09a444b9` |

The pinned source model file is 387,241 bytes with SHA-256
`34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`.
The baseline manifest hash is
`551dd47d4923290bf5ecdfeb429accbc457039c73bd8d7abb129e26bfe275832`.
The baseline pilot config hash is
`a98ecaa3c0f1a970b30e6fd9a8055baa332824acc0d438d382b9e6bd84e1fc3f`.
The original prose corpus and its frozen training-partition digests are
`843dec3e3e1b2dbb2a80437c34e4c19afa4ef1f73e5868eb8ec02e70a25632d8` and
`c2fa01daff2a9e0b273ca8126b9524aaebbd9d7e87ea5caf044463145cdfbbc4`.

The existing TypeScript MathCore computes triangle-area labels for the geometry
category. The workspace does not expose general addition, subtraction,
multiplication, or missing-information MathCore operations. Those fixture
labels therefore use deterministic exact-integer formulas and fixed
insufficient-information cases in the isolated generator; they are not claimed
as calls to a production MathCore arithmetic API. No language model generates
training targets.

## Scoring and dispositions

The existing scorer is unchanged. Its contract is NFKC normalization, trim,
casefold, trim leading/trailing punctuation, collapse whitespace, then exact
`Decimal` equality for numeric strings or exact normalized-string equality
otherwise. It scores the complete output; it does not extract a substring.
Synthetic positive/negative scorer checks passed before registration.

Raw inference receives only the prompt. The expected answer is not supplied to
generation. Raw completions, model abstention, numeric outputs for unknown
cases, and post-hoc reference dispositions are recorded separately. These
post-hoc dispositions are research scoring, not production MathCore, ProofGate,
or execution authority. The existing BPE 0/100 artifact and all direct-UTF8
historical evidence remain unchanged.

## Measurements and reporting

At both steps, report every seed and arm on both the historical diagnostic and
new curriculum development set:

- raw exact counts/rates and per-category counts;
- unknown-category numeric outputs and model abstentions;
- post-hoc `PASS` / `REJECT` / `ABSTAIN` counts, separate from raw correctness;
- last-20-step mean training loss in nats per target token;
- elapsed evaluation and total wall time;
- checkpoint file bytes and SHA-256 for steps 80 and 300;
- paired math-minus-prose correctness deltas per seed and pooled.

The primary target is the mean number correct per seed at step 300 on the
historical 100-case diagnostic. The new curriculum benchmark is a separate
development result and does not replace, rewrite, or silently redefine the
historical 0/100 record.

## Worked example and equations

For the development geometry case with right-triangle vertices
`A=(0,0)`, `B=(2000,0)`, `C=(0,3000)`, the existing MathCore determinant
equation gives

\[
\text{area}=\frac{|(B_x-A_x)(C_y-A_y)-(B_y-A_y)(C_x-A_x)|}{2}
=\frac{|2000\cdot3000|}{2}=3{,}000{,}000.
\]

The generated training sequence has token IDs with shape `[sequence]`; one
training batch has inputs and targets `[8,64]`; the model logits have shape
`[8,64,320]`. Cross-entropy is measured in nats per next-token target:

\[
\mathcal{L}=-\frac{1}{N}\sum_{i=1}^{N}\log p_\theta(t_i\mid t_{<i}).
\]

An optimizer step consumes 512 target tokens. The exact-answer denominator is
100 prompts per evaluation, not token count.

## Pre-run checks

- `./.pythonlibs/bin/python -m unittest archon.tests.test_math_correctness_pilot -v`
  — 8 tests passed: original scorer normalization, non-held-out historical
  scope, dataset balance and disjointness, context limits, geometry references,
  unknown abstention, and state hashing without NumPy.
- `./lib/archon-inference/node_modules/.bin/tsx archon/generate_math_correctness_data.ts docs/research/artifacts`
  — generated 500 training and 100 development records with the hashes above.
- `validate_inputs` — all 13 registered source-code hashes, input artifacts,
  historical `heldout_test_used: false` flag, 0/100 F32 baseline, data
  partitions, pinned checkpoint/tokenizer, CPU and memory budgets passed.
  This was a no-training preflight.

No training has been run before this registration. No direct-UTF8 held-out
record, locked queue, deployment, or GitHub push was accessed or changed.

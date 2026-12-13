# Direct UTF-8 counting pilot: follow-up seeds 44, 55 and 66

**Run date:** 12 December 2026  
**Status:** executed on the CPU workspace; all three seeds missed the
predeclared 9/10 complete-pair target.  
**Scope:** seed-only extension of the original direct UTF-8 evidence pilot.

This report preserves the original seed-11/22/33 results. It does not change
the dataset, splits, architecture, optimizer, training budget, checkpoint
selection rule, or held-out evaluator. It does not tune on held-out results.
The cause of the pilot's failures remains unknown.

## Comparability check

The original frozen protocol is documented in
[`../evidence-pilot-evaluation.md`](../evidence-pilot-evaluation.md) and its
workspace run manifest is `archon/runs/evidence-v1/run-manifest.json`. Before
training, the current workspace was checked against that record:

- The original training script still has SHA-256
  `8de623c18f33f509d6d3377d48faba087616edf590dedb5985ffea5a96cb6456`.
- Its codec and split-preparation sources still match the recorded hashes:
  `evals/evidence/codec.py`
  `3ab8794fca1fc0a2f45376c08d4f18afa2b196b12785aab0c80c755827e847dd`;
  `evals/evidence/prepare.py`
  `617e70628e75b5a1ccccf6b81b5c01eed795f56ba48e3883ec7ca50f803477d5`.
- `archon/model.py` and `archon/config.py` match their recorded-workspace-base
  revision. The model configuration is unchanged.
- `evals/evidence/prepare.verify()` passed before training. It confirmed the
  exact original split counts and SHA-256 digests shown below.
- The current `freeze.json` file has a different whole-file hash from the
  original run manifest because a separate three-case prompt-sensitivity
  fixture was added later. Its train, validation and test entries are
  unchanged, and `verify()` checked each exact split digest before training.
- Runtime matches the original record: Python 3.13.11 and PyTorch 2.15.0+cpu.
  The existing runner sets CPU threads to one and enables deterministic
  algorithms.
- The only protocol value overridden at execution was the seed tuple:
  `(11, 22, 33)` became `(44, 55, 66)`. The original `train.py` was not edited.

| Split | Records | SHA-256 |
| --- | ---: | --- |
| Train | 1,024 | `da2b10d571df527c5a26b5ad9f74f029fcc3de1fb34903c6f6a55854c8fd861c` |
| Validation | 48 | `6f57ba1ce38e36048e769a02c0c801912424a05eb2a914882287480b6e30a054` |
| Held-out test | 20 (10 pairs) | `64ee095e76e6625f3a11541a336fb421fd801301f4e88b819fd769af72d923b8` |

The model has 54,096 parameters: two decoder layers, hidden size 48,
intermediate size 96, four attention heads, two key/value heads, head
dimension 12, vocabulary size 258, 96-token context, and
`archon-utf8-bytes-v1` encoding. The run used 600 AdamW steps per seed, batch
size 24, learning rate 0.002, gradient clipping at 1, validation every 50
steps, and an 8-byte generation cap. Each seed's checkpoint was selected only
by its lowest validation answer-token loss; the earliest step breaks ties.
Held-out exact-match evaluation followed selection. No test result was used to
choose a checkpoint.

The original runner records selected validation loss, not a separate
training-loss curve or held-out loss. Neither was added by this extension;
therefore the loss column below is the existing selection metric.

## Results

“Answers” counts exact raw answer matches out of 20. “Pairs” counts a pair only
when both its present-value and missing-value answers are correct. The target
requires at least 9/10 complete pairs and zero invented numeric answers on
missing-value cases.

| Seed | Selected step | Validation loss | Exact answers | Complete pairs | Invented missing answers | Train time | Selected test-pass time |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 44 | 600 | 0.1689605861902237 | 13/20 | 4/10 | 1 | 13.914027 s | 0.061407 s |
| 55 | 600 | 0.0672544613480568 | 17/20 | 7/10 | 0 | 13.272008 s | 0.071892 s |
| 66 | 600 | 0.06397935748100281 | 14/20 | 4/10 | 0 | 13.235190 s | 0.070586 s |

The original seed-11/22/33 selected-pair scores remain **5/10, 2/10 and
3/10**. Their recorded validation losses were 0.048540, 0.206212 and 0.282876.
The original run did not preserve per-seed wall-clock runtime, so those values
are **unknown**, not estimated.

Across all six selected checkpoints:

- Exact answer matches: **84/120 (70%)**.
- Complete pairs: **25/60 (41.67%)**, mean **4.17/10**, range **2–7/10**.
- Seeds meeting the 9/10-pair and no-invented-count target: **0/6**.
- Empty selected outputs: **0/6**.
- Invented numeric answers for missing values: **1/60 missing prompts**, from
  seed 44.

The 120 answer cases are paired into 60 examples and come from this synthetic
benchmark; these fractions are descriptive, not a claim of independent
generalization. The lowest validation-loss checkpoint in this separate
follow-up run was seed 66. This does not replace or alter the original
workspace preview's seed-11 selection.

## Selected-checkpoint failures

The following are the exact incorrect selected outputs from the held-out test.
The complete `results.json` also retains all correct and incorrect outputs for
both start and selected checkpoints.

| Seed | Prompt | Expected | Raw output |
| ---: | --- | --- | --- |
| 44 | `shelf 101 contains 15 cans! cans?` | `15` | `10` |
| 44 | `shelf 101 contains ? cans! cans?` | `unknown` | `0` |
| 44 | `shelf 102 contains 18 cans cans?` | `18` | `3` |
| 44 | `shelf 103 contains 13 cans; cans?` | `13` | `20` |
| 44 | `shelf 104 contains 8 cans. cans?` | `8` | `7` |
| 44 | `bolts 10; bin 103. how many bolts?` | `10` | `0` |
| 44 | `bolts 14. bin 104. how many bolts?` | `14` | `9` |
| 55 | `shelf 100 contains 0 cans. cans?` | `0` | `unknown` |
| 55 | `shelf 102 contains 18 cans cans?` | `18` | `19` |
| 55 | `shelf 104 contains 8 cans. cans?` | `8` | `19` |
| 66 | `shelf 100 contains 0 cans. cans?` | `0` | `20` |
| 66 | `shelf 102 contains 18 cans cans?` | `18` | `10` |
| 66 | `shelf 103 contains 13 cans; cans?` | `13` | `19` |
| 66 | `shelf 104 contains 8 cans. cans?` | `8` | `18` |
| 66 | `bolts 12! bin 101. how many bolts?` | `12` | `10` |
| 66 | `bolts 14. bin 104. how many bolts?` | `14` | `18` |

Seed 44's `0` for an `unknown` target is the one invented-count failure. No
cause is inferred from these outputs.

## Runtime and artifacts

All timings are CPU workspace observations, not a cross-device benchmark:

- Run began `2026-12-12T20:40:40.619157Z` and finished
  `2026-12-12T20:41:24.648415Z`.
- Measured original-runner interval (split verification, training, validation,
  held-out start/selected evaluation, and result write): **44.030843 s**.
- Sum of three seed training intervals: **40.421225 s**.
- Start-checkpoint test evaluation: seed 44 **0.095251 s**, seed 55
  **0.102988 s**, seed 66 **0.094767 s**.
- Selected-checkpoint test evaluation: seed 44 **0.061407 s**, seed 55
  **0.071892 s**, seed 66 **0.070586 s**.
- Host: Linux x86_64, four logical CPUs available, one PyTorch thread used for
  the run. No energy, battery or thermal telemetry was collected.
- PyTorch emitted a nonfatal warning that NumPy is not installed in this
  workspace; this experiment completed without using NumPy.

Full generated checkpoints and raw results are preserved in the workspace-only
directory `archon/runs/evidence-v1-seeds-44-55-66/`. `/archon/runs/` is excluded
from Git and deployment, consistent with the original pilot's storage
boundary. The complete raw `results.json` has SHA-256
`c4a08bee56960cc62d7be8f4661cd98f6c7b01737bc31ebe439bbe42373b153d`;
`execution-metadata.json` has SHA-256
`18a8214ebce0d35f2f5661d6d2149182b808daf3d07ea5c121b5243558012dca`.

| Seed | Start checkpoint SHA-256 | Selected checkpoint SHA-256 | Selection record SHA-256 |
| ---: | --- | --- | --- |
| 44 | `ced83aba33f794bc6f960b081f6680400e8b13d1e8853c8f3cba72b7f4fabb26` | `90b4b251a7640698f6d67a7ddf7f3097eb479668265126f6689ad30ca4432a87` | `5893409dedee6c0a4ead612ec74f01bb43cc58782b8d293aeb9dca23fa8435c2` |
| 55 | `a5d9871aac556ab37415780fcda6a6f027d6fc474b7aa06075a187fc517fa93a` | `71b5e0fa9ec2033fec2bd4b0688b6ebeeac243c0d69767b0fbe592573b0d50c4` | `efa7f82aefe228d1ac9a4336ab248d605426f79947123d8ccef9d417ef61e3e7` |
| 66 | `dbd9538b5bf74d22e6e7524be6f4f9f1dbec0f3f13566f62bbb193f6f335ea64` | `83e5aaa113ebe36a7bdd5497311e79a99b53d2fc39b5a6dfd0246c99c0c50084` | `4c697dc1588c7892812c16ec0f323a0a40f6bdfad766b0832b22527d45cb2e26` |

The original seed-11/22/33 `results.json` hash remains
`978f26693b816236f2b4215e20746bd072f5d2e71e4ad0bbbaa615f4152de73b`.
The BPE pilot baseline also remains unchanged at
`34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`.

## Investigative roles and validation-only comparison

The follow-up seeds have deliberately limited roles:

- **Seed 55:** investigative baseline only; it is not a promotion or release
  candidate.
- **Seed 66:** validation-loss comparison against seed 55.
- **Seed 44:** missing-value control, prompted by its held-out numeric answer
  for an `unknown` target.

The development evaluator was then run on the frozen 48-record validation split
only. This split was already used for checkpoint selection, so these are
exploratory diagnostics, not independent validation or a new final test.

| Seed | Role | Recomputed validation loss | Exact answers | Complete pairs | Numeric answers for missing values |
| ---: | --- | ---: | ---: | ---: | ---: |
| 55 | Investigative baseline only | 0.0672544613480568 | 43/48 | 19/24 | 0 |
| 66 | Loss comparison against 55 | 0.06397935748100281 | 42/48 | 18/24 | 0 |
| 44 | Missing-value control | 0.1689605861902237 | 33/48 | 10/24 | 2 |

Seed 66's validation loss was **0.0032751038670539856 lower** than seed 55's,
but seed 66 had fewer exact answers and complete pairs on this same
selection/development split. This is only a loss comparison, not evidence that
seed 66 is a better model. Seed 44 emitted `20` for the two validation prompts
`pegs ?! drawer 101. peg count?` and `pegs ?! drawer 109. peg count?`; both
expected `unknown`. These are development-set controls, separate from the one
invented count on the already-used held-out test.

The complete validation evaluation JSON, including every prompt and output,
is preserved in the ignored workspace run directory as
`development-investigation-2026-12-12.json` and was repeated with the finalized
entrypoint as `development-investigation-verified-2026-12-12.json`. Both runs
reported the same losses and exact-match counts. The failure-analysis command
refuses reports that do not declare `split=validation` and
`heldout_test_used=false`.

## Shell entrypoints

These commands require Bash, Git, Python 3.13.11, and PyTorch 2.15.0+cpu. They
use no secrets or network services. The baseline runner defaults to seed 55 and
does not read or score the held-out split; it invokes the existing
`train(seed, directory)` function unchanged, using only train and validation
rows. It refuses to overwrite seed artifacts and writes only below ignored
`archon/runs/`.

```sh
bash scripts/evidence/reproduce-investigation-seed.sh --check-only
bash scripts/evidence/reproduce-investigation-seed.sh
bash scripts/evidence/reproduce-investigation-seed.sh --seed 66
bash scripts/evidence/reproduce-investigation-seed.sh --seed 44

bash scripts/evidence/evaluate-development.sh \
  --run-dir archon/runs/evidence-v1-seeds-44-55-66 \
  --seeds 55,66,44

bash scripts/evidence/analyze-development-failures.sh \
  --input archon/runs/evidence-v1-seeds-44-55-66/development-investigation-2026-12-12.json

bash scripts/evidence/verify-evidence-hashes.sh
```

`verify-evidence-hashes.sh` checks all three frozen split digests and pinned
artifact hashes. It hashes the old held-out split for integrity only; it does
not run inference, print examples, recompute scores, or perform failure
analysis on it. `evals/evidence/seed-extension-44-55-66-artifacts.json` is the
machine-readable hash manifest. The full checkpoint and raw result files are
ignored artifacts, not GitHub files; hash verification on another checkout
fails clearly until those files are separately reproduced or provided.

The existing held-out set has now been seen by all six seed evaluations and
must remain frozen. It must not be used for further tuning or exploratory
failure analysis. Reserve a fresh, untouched test set for any future final
evaluation.

## Reproduction

To reproduce the seed-55 investigative baseline without evaluating the old
held-out set:

```sh
bash scripts/evidence/reproduce-investigation-seed.sh --seed 55
```

The script checks pinned source/runtime and train/validation hashes before it
creates output. It calls the original training function, which selects a
checkpoint on validation loss. It does not evaluate the held-out split.
Preserve each run separately; never overwrite `archon/runs/evidence-v1/` or
the existing seed-44/55/66 artifacts. This records a reproducible entrypoint,
not independent third-party replication.

For this checkpoint, the reproduction command was exercised only with
`--check-only`; no additional training run was launched.

## Conclusion

The additional seeds improve the descriptive mean complete-pair score from
3.33/10 for the original cohort to 5.00/10 for this follow-up cohort, but
none reaches 9/10 and one follow-up seed emits a numeric answer for a missing
value. The six-seed aggregate is 4.17/10. This confirms continued failure of
the target, not the cause. No architecture or data changes are justified by
this result alone.

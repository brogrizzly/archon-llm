# Direct UTF-8 evidence pilot

**Status:** six CPU runs completed across the original and follow-up seed
cohorts; experimental preview is workspace-only. This is a narrow supervised
extraction trial, not a general-purpose model.

## Frozen experiment

The training work follows `brogrizzly/archon-llm` branch
`eval/short-prompt-pairs` at commit
`099d1a04e9aba51aac3325ad753fd192c298d793`. It uses project-authored synthetic
paired records under MIT, data seed 1202, and frozen family-disjoint splits:

| Split | Answer records | SHA-256 |
| --- | ---: | --- |
| Train | 1,024 | `da2b10d571df527c5a26b5ad9f74f029fcc3de1fb34903c6f6a55854c8fd861c` |
| Validation | 48 | `6f57ba1ce38e36048e769a02c0c801912424a05eb2a914882287480b6e30a054` |
| Test | 20 (10 pairs) | `64ee095e76e6625f3a11541a336fb421fd801301f4e88b819fd769af72d923b8` |

Each pair asks for one count, once when present and once when absent. Zero is
included; missing values target the literal `unknown`. Whole wording families
are reserved for validation and test. No podcast prompts, short-prompt probes,
private archive, or manual training material were used.

The candidate is a 54,096-parameter, two-layer decoder using the separately
versioned `archon-utf8-bytes-v1` codec. Three fresh CPU initializations used
seeds 11, 22 and 33, 600 training steps per seed, batches of 24, a 96-token
context, and an 8-byte generation cap. Training loss covers answer bytes and
terminating EOS only. Each selected checkpoint is the lowest validation
answer-token loss for that seed, with earliest step as the tie-breaker. The
workspace preview selects seed 11 because its validation loss was lowest.

Runtime: Python 3.13.11, PyTorch 2.15.0+cpu. The existing public BPE checkpoint
was not changed; its SHA-256 remains
`34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`.

## Measured held-out results

An answer is correct only when the trimmed raw output exactly matches its
expected answer. A complete pair requires both answers to be correct.

| Seed | Selected step | Validation answer loss | Start answers | Start pairs | Selected answers | Selected pairs | Selected empty | Invented count on missing |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 11 | 600 | 0.048540 | 0/20 | 0/10 | 15/20 | 5/10 | 0 | 0 |
| 22 | 500 | 0.206212 | 0/20 | 0/10 | 12/20 | 2/10 | 0 | 0 |
| 33 | 350 | 0.282876 | 0/20 | 0/10 | 13/20 | 3/10 | 0 | 0 |

Selected complete-pair scores have a mean of **3.33/10**, range **2–5/10**.
The predeclared first-pass target was at least 9/10 complete pairs and no
invented count on a missing-value case. All three original seeds avoided
invented counts, but **0/3 met the accuracy target**.

The follow-up seeds 44, 55 and 66 were run with the same frozen splits,
architecture, training loop, budget, selection rule and held-out evaluator.
They scored 4/10, 7/10 and 4/10 complete pairs; seed 44 also produced a numeric
answer for one missing-value prompt. **0/3 follow-up seeds met the target.**
Across all six seeds, the selected checkpoints answered 84/120 individual
items correctly and completed 25/60 pairs (mean 4.17/10, range 2–7); **0/6
met the 9/10-pair target with no invented missing count**. The pair score is
the primary predeclared criterion; this aggregate is not a claim about
independent examples or generalization.

The follow-up's exact per-seed losses, measured runtimes, checkpoint hashes,
failed outputs and reproduction command are recorded in
[`research/direct-utf8-followup-seeds-44-55-66-2026-12-12.md`](research/direct-utf8-followup-seeds-44-55-66-2026-12-12.md).

The cause of the missed target is unknown. The recorded dimensions and scores
do not establish a mechanism. A dated checkpoint lists testable hypotheses and
proposed controlled ablations without treating them as findings:
[`research/direct-utf8-pilot-postmortem-2026-12-08.md`](research/direct-utf8-pilot-postmortem-2026-12-08.md).

All 20 start-state outputs per seed were `::::::::` and stopped at the
8-byte cap: no correct answers or complete pairs, but no empty outputs. The
selected held-out outputs stopped at EOS; the complete raw prompts, expected
answers, outputs and per-answer finish/correctness values are retained for
every start and selected checkpoint in `archon/runs/evidence-v1/results.json`.
`run-manifest.json`, all six weight files, three selection records, and split
hashes are stored alongside it in the workspace. A copy is included in the
owner-authorized CC0 reproducibility release; `/archon/runs/` itself remains
excluded from Git and deployment.

## Manual preview smoke check

The saved validation-selected seed 11 checkpoint was loaded through the same
inference handler used by the experimental UI. Three fresh synthetic prompts
were run:

| Case | Expected | Raw answer | Finish |
| --- | --- | --- | --- |
| Known count, 12 eggs | `12` | `unknown` | EOS |
| Zero pins | `0` | `unknown` | EOS |
| Missing tile count | `unknown` | `unknown` | EOS |

This demonstrates that the endpoint is running saved weights and preserves
the finish status. It also confirms the model still fails the two present-count
examples. The UI exposes this as an experiment, not a usable assistant.

This report concerns the synthetic experiment only; it does not include or
replace the separate 49-record BPE manual-corpus results documented in
`i-chin-ching-corpus-pilot.md` and bundled in the same reproducibility release.

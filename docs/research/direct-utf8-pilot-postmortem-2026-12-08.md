# Direct UTF-8 counting pilot: results, unknowns, and proposed tests

**Date:** 8 December 2026  
**Status:** Research checkpoint. The cause of the missed target is unknown. The
items below are hypotheses and proposed tests, not findings or established
mechanisms.

## What the recorded experiment says

The separate, project-authored synthetic counting pilot has 54,096 parameters
and uses the `archon-utf8-bytes-v1` codec. Its run manifest records a two-layer
decoder with hidden size 48, intermediate size 96, four attention heads, two
key/value heads, head dimension 12, vocabulary size 258, and context length 96.
The output cap was eight bytes. These are recorded configuration values, not an
explanation for the scores.

Three fresh CPU runs used seeds 11, 22, and 33. Checkpoints were selected using
the lowest validation answer-token loss for each seed, with the earliest step
winning ties. The frozen synthetic test split contained 20 answers arranged as
10 present/absent pairs. The evaluator trims the generated answer and then
requires exact equality with the expected string. A pair counts as correct only
when both answers in that pair are correct.

| Seed | Exact answers | Complete pairs | Predeclared pair target |
| ---: | ---: | ---: | ---: |
| 11 | 15/20 | 5/10 | 9/10 |
| 22 | 12/20 | 2/10 | 9/10 |
| 33 | 13/20 | 3/10 | 9/10 |

None of the three seeds met the target. Their complete-pair mean was 3.33/10
(range 2–5/10). All three avoided inventing a numeric count for missing-value
cases. The sample is small and task-specific; it does not establish broad
language ability, a general failure mode, or an energy result.

The source evaluation report, model card, training/evaluation code, and
reproducibility release are linked from the Research & testing page. The
workspace run manifest and per-case `results.json` preserve configuration,
hashes, raw outputs, and grading records; those working files are not served
directly by the website.

## Why it missed the target

**We do not know.** The measured scores show that this particular setup missed
its predeclared threshold. They do not identify a cause. The following are
testable hypotheses only:

1. Byte segmentation and tracking Unicode characters, record boundaries, or
   item boundaries may make some examples harder.
2. The pilot's residual-stream or attention-head capacity may be too narrow for
   the task. This is not inferred from the recorded dimensions alone.
3. Producing an exact count may impose a burden that a small next-byte model
   handles poorly.
4. Strict paired grading may amplify per-answer misses; ten pairs and variation
   across three seeds may also make the observed scores unstable.
5. Length extrapolation or positional effects may affect some prompts or
   generated answers.
6. Training data, optimization settings, checkpoint selection, or interactions
   among them may matter.

None of these explanations has been isolated or shown to have caused the
observed result. In particular, the existence of UTF-8 support does not show
that Unicode handling caused an error.

## Scoring and length cautions

If two answers had equal accuracy `p` and their errors were independent, the
probability that both answers in a pair were correct would be `p²`. Those
assumptions have not been established for this dataset, so do not use `p²` to
explain or predict these observed pair scores.

UTF-8 byte length divided by BPE token length is not a fixed conversion factor.
It varies with language, script, and content. Any representation comparison
must report the actual sequence lengths for the same examples instead of
applying a universal ratio.

## Proposed controlled ablations

Keep the original failed results as the baseline. Pre-register the scoring and
selection rules, use matched data splits and compute budgets where applicable,
and publish failures as well as improvements.

1. Report exact correctness per question as well as complete-pair correctness.
2. Compare ASCII and multibyte UTF-8 examples while holding task structure and
   answer expectations fixed.
3. Ablate explicit record, item, and answer boundaries.
4. Report quality by input and output length buckets; test context and position
   limits separately.
5. Add more independent seeds and more held-out examples before drawing
   conclusions about variance.
6. Compare a compact BPE model and direct UTF-8 model at matched parameter and
   compute budgets, with the same frozen workload and grading.
7. Compare direct UTF-8 generation with deterministic count extraction through
   MathCore and independent validation. Treat this as a proposed system
   experiment, not an existing MathCore integration or a guaranteed improvement.

For any comparison claiming efficiency, report measured energy per correctly
completed task only when joules were actually measured and task quality is
comparable. Otherwise keep elapsed time, operation counts, battery observations,
and other proxies separate and mark energy unknown.

> **Don't spend electricity predicting what you can calculate.**

This is a research principle, not evidence that deterministic calculation
currently uses less energy. Compare the full cost of generation, calculation,
validation, retries, and data movement.

BLT dynamic patching remains an unimplemented research candidate. If it is
tested later, measure its training and inference costs, patch-selection and
coordination overhead, memory, quality, and quantization compatibility. It is
not an explanation for the current pilot result.

## Source record

- [`evidence-pilot-evaluation.md`](../evidence-pilot-evaluation.md) — frozen
  splits, selection rule, exact scores, and limitations.
- [`model-card.md`](../model-card.md) — model status and evidence boundary.
- [`evals/evidence/train.py`](../../evals/evidence/train.py) — training,
  checkpoint selection, and exact-answer/pair grading.
- [`evals/evidence/prepare.py`](../../evals/evidence/prepare.py) — synthetic
  split construction and verification.
- [`archon/tests/test_evidence_pilot.py`](../../archon/tests/test_evidence_pilot.py)
  — regression checks for the frozen splits and request boundary.
- [`owner-authorized reproducibility release`](https://github.com/brogrizzly/archon-llm/releases/download/owner-authorized-pilot-2026-12-03/owner-authorized-pilot-2026-12-03.zip)
  — archived run artifacts and evidence, including the direct UTF-8 pilot.

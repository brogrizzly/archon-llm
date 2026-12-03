# Archon model card

**Status:** independent pipeline pilot and three-seed synthetic evidence
experiment completed; no approved Archon v0.0 base model or general-purpose
model exists.

## Overview

- **Name:** Archon
- **Model type:** independently trained language-model project
- **Mathematical foundation:** Anchor; no Anchor operator is inferred or used
  by the pilot's language-model loss. The historical Euclid reference and
  project-source credit are scoped in [`works-cited.md`](works-cited.md).
- **Extended pilot:** 2-layer causal Transformer, 94,528 trainable parameters
- **Large architecture:** proposed candidate only; 2,013,399,040 parameters
  verified by formula and implementation-graph accounting, not approved or
  trained
- **Original smoke-test artifact:** preserved at
  [`../archon/checkpoints/pilot-smoke-test/`](../archon/checkpoints/pilot-smoke-test/)
  under CC0 1.0; this is not a production or general-purpose model release
- **Extended pilot artifact:** the run outputs are available in the
  owner-authorized CC0 reproducibility release; the
  [`checkpoint README`](../archon/checkpoints/extended-cpu-pilot/README.md)
  records its limits and download location
- **Separate evidence pilot:** a 54,096-parameter, direct UTF-8 supervised
  experiment is included in the owner-authorized CC0 reproducibility release;
  its synthetic data is MIT-licensed and it is not the BPE baseline or a model
  release

## Intended use

The pilot is for validating tokenizer training, random initialization,
next-token training, checkpoint recovery, deterministic splits, and held-out
measurement. It is not suitable for general-purpose chat, decision-making, or
state-changing workflows.

## Training data and process

The pilot uses 63 original short passages written for this repository. The
project owner confirmed public release of the corpus and derived pilot
artifacts under CC0 1.0; see
[`../archon/data/README.md`](../archon/data/README.md). It uses no external
pretraining data and no other model's weights, tokenizer, configuration, or
distillation outputs.

The deterministic split used by the reported run contains 50 training, 6
validation, and 7 test passages. The byte-level BPE tokenizer was trained only
on the training partition (target and achieved vocabulary: 320). Model weights
were initialized from a fixed random seed. The objective is mean next-token
cross entropy. The report records the corpus digest and split digests,
configuration, seed, software versions, optimizer, steps, and hardware.

## Measured pilot evaluation

The extended run used the same 94,528-parameter architecture as the smoke
test, but trained for 2,000 optimizer steps. It completed on CPU in 19.49
seconds in the recorded environment. Its held-out test result on 405 target
tokens was:

- Cross entropy: **9.1720 nats/token**
- Perplexity: **9,624.11**

Validation cross entropy was 61.5292 nats/token before training and 9.7899
after 2,000 steps (329 target tokens). The earlier 80-step smoke-test run
reported a lower held-out test cross entropy of 4.9526 nats/token and
perplexity of 141.55. The extended run therefore did not improve the held-out
score. Neither tiny measurement demonstrates useful language capability or
generalization; they are diagnostics on the authored fixture only.

The prior smoke-test measurement on 405 test target tokens was:

- Cross entropy: **4.9526 nats/token**
- Perplexity: **141.55**

Validation cross entropy at the start of the run was 61.5292 nats/token and
after 80 optimizer steps was 4.9924 nats/token. These measurements only show
that the small pipeline executed on its synthetic fixture. They are not
benchmarks of language ability and must not be used to claim generalization.

## Experimental direct UTF-8 evidence pilot

The independent, synthetic extraction experiment used three fresh CPU runs
(seeds 11, 22 and 33), 600 steps per run and a frozen 10-pair / 20-answer
test split. The validation-selected checkpoint per seed scored 5/10, 2/10 and
3/10 complete pairs respectively (15/20, 12/20 and 13/20 exact answers).
Mean selected complete-pair score was 3.33/10, with a range of 2–5/10. No
selected run invented a count on the missing-value cases, but none met the
predeclared 9/10 accuracy threshold.

The selected seed-11 checkpoint is included in the owner-authorized CC0
reproducibility release as well as the unpublished, read-only workspace
preview. Its 54,096 parameters, frozen split hashes,
selection steps/losses, start-versus-selected metrics, all per-case outputs,
and weight digests are recorded in
[`evidence-pilot-evaluation.md`](evidence-pilot-evaluation.md) and the
reproducibility release. The existing CC0 BPE checkpoint is unchanged. These
synthetic results do not represent the separate 49-record manual-corpus pilot,
whose results are documented in `i-chin-ching-corpus-pilot.md`; they do not
establish reliable count extraction or generalization.

Run settings, hashes, checkpoints, and limitations are in
[`pilot-evaluation.md`](pilot-evaluation.md). The full-scale architecture,
corpus, and compute plan remain unselected; see
[`archon-v0-pretraining-plan.md`](archon-v0-pretraining-plan.md).

## Limitations and risks

- The tiny authored corpus does not represent a broad language distribution.
- The public CC0 BPE smoke-test checkpoint and experimental direct UTF-8
  evidence checkpoint are separate artifacts and previews. The latter is
  limited to 96 context tokens and eight generated bytes; its test result is
  below the predeclared target. Neither is a production or general-purpose
  inference service. There is no production or quantized checkpoint.
- No safety, truthfulness, instruction-following, or domain-quality evaluation
  has been conducted.
- Anchor's `Pi` operator, numerator semantics, and any role in a model objective
  remain unspecified.
- Full 2B pretraining requires a broad rights-cleared corpus and separately
  provisioned and benchmarked GPU resources. No such run occurred here.
- The extended pilot's held-out result was worse than the 80-step smoke test.
  Do not select this checkpoint as a base model or infer that extra steps
  improved capability.
- Do not use pilot outputs to make decisions or modify persistent state.

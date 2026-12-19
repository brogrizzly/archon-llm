# Archon Micro — Correctness Tuning v0.1

**Date:** 19 December 2026  
**Status:** Research proposal only · not preregistered · not run  
**Scope:** Small-model correctness curriculum and staged comparison design

## Historical baseline to preserve

The public Archon BPE pilot remains the 94,528-parameter Seed 7331 model:
2 transformer layers, width 64, 4 attention heads, vocabulary 320, and 80
next-token training steps on project-authored prose. The historical training
configuration used batch size 8 and context length 64. It is a prose
continuation pilot, not instruction-tuned.

The 16 December diagnostic used 100 fixed synthetic numeric prompts. F32 and
INT8-stored weights each scored **0/100 exact numeric answers**; raw F32 and
INT8-stored completions agreed on **77/100** prompts. Agreement is not accuracy.
This set is diagnostic validation, not an untouched final test. The full source
record is
[`2026-12-16-correctness-and-consolidation-checkpoint.md`](2026-12-16-correctness-and-consolidation-checkpoint.md);
the public website section is
[`#december-16-correctness-audit`](../../artifacts/archon-site/public/evidence/index.html#december-16-correctness-audit).
The public 100 prompts must remain outside all future training data.

## Research question and hypothesis

**Question:** Can a small, preregistered synthetic curriculum teach the existing
BPE pilot to return correctly formatted arithmetic and uncertainty responses,
before any attempt to scale the model or quantize/device-optimize it?

**Falsifiable hypothesis:** With the model, tokenizer, prompt framing, optimizer,
data split, batch size, and number of seen examples held fixed within each
comparison, curriculum-trained arms will improve model-only exact answer
accuracy over matched prose-only controls on a development split that is
disjoint by prompt template and operand family. The hypothesis is falsified if
the preregistered curriculum arms do not exceed their matched controls under
the preregistered scoring rule, or if the result does not reproduce across the
three preregistered seeds.

This is a proposal, not evidence that the hypothesis is true. Seed identities,
exact dataset sizes, batch size, optimizer details for the new arms, and stopping
rules remain unset and must be preregistered before any training. No model was
trained, no weights were changed, and no held-out data was accessed for this
proposal.

## Proposed curriculum

| Level | Proposed learning content |
| --- | --- |
| 1 | Number recognition |
| 2 | Addition and subtraction |
| 3 | Multiplication and division |
| 4 | Comparisons and missing values |
| 5 | Structured JSON responses |
| 6 | G4LO mathematical formulas |
| 7 | Recognizing insufficient information |

MathCore may generate synthetic examples and independently score outputs. It
must not provide answers to model-only inference or expose the answer key to the
runtime. Any MathCore-assisted disposition is reported separately from raw
model-only accuracy and from the separate assisted result.

## Proposed parameter ladder

| Proposed name | Approximate parameters | Status |
| --- | ---: | --- |
| Archon Micro | 94,528 | Existing historical BPE baseline |
| Archon Seed | ~250,000 | Proposed first successor; architecture not specified |
| Archon Sprout | ~1,000,000 | Proposed research scale |
| Archon Mini | ~4,000,000 | Proposed research scale |
| Archon Mobile | ~16,000,000 | Proposed research scale |

All successor counts are approximate targets, not implemented or trained
models. The 2,013,399,040-parameter candidate remains separate, counted, and
untrained.

## Proposed controlled pilot candidates

| Arm | Proposed training budget | Comparison |
| --- | ---: | --- |
| Historical baseline | 80 steps | Existing prose next-token pilot; historical reference, not a matched control |
| A | 500 steps | Curriculum versus a matched prose-only control |
| B | 2,000 steps | Curriculum versus a matched prose-only control |
| C | 10,000 steps | Curriculum versus a matched prose-only control |
| D | 10,000 steps at ~250,000 parameters | Proposed first successor versus its matched prose-only control |

The 500, 2,000, and 10,000 step budgets and the ~250,000-parameter successor
are proposed values, not results. Within each comparison, match synthetic data,
batch size, number of seen examples, tokenizer/framing, optimizer and training
steps as applicable. Arm D intentionally changes parameter count; report that
as a separate scaling contrast, not as a one-variable learning-method result.
Include a tiny-batch overfit check as a pipeline diagnostic; its batch/sample
count is intentionally unset and must be fixed before preregistration.

Use three preregistered seeds whose identifiers are selected before a run.
Record exact parameter counts; source-data and weight hashes; tokenizer,
prompt framing, decoding and scoring versions; and split manifests. Split by
template and operand family so paraphrases or operand variants from one family
cannot cross from training into development or final holdout. Keep a separate,
untouched final holdout reserved; its examples are not to be opened during this
proposal or pilot development.

## Proposed correctness milestones

| Milestone | Model-only exact answers | Status |
| --- | ---: | --- |
| Observed historical baseline | 0/100 | Measured 16 December 2026 diagnostic |
| First learning milestone | 10/100 | Proposed target, not a promise |
| Meaningful improvement | 50/100 | Proposed target, not a promise |
| Narrow competence target | 90/100 | Proposed target, not a promise |
| Reliability research target | 99/100 | Proposed target, not a promise |

For a fixed eligible set of \(N\) examples, exact accuracy is
\[
\mathrm{accuracy}=\frac{\#\text{exact model-only answers}}{N}.
\]
For example, 10 correct answers out of 100 eligible prompts is 10/100 = 0.10
(10%). This arithmetic example does not predict a training outcome. Abstention,
unsupported numeric answers, independent rejection, and MathCore-assisted
results are separate counts and must not be folded into this numerator.

## Rationale and scope

The proposal is motivated by *Teaching Arithmetic to Small Transformers*
([ICLR 2024 paper](https://arxiv.org/abs/2307.03381)) and the Chinchilla
compute-optimal study ([Hoffmann et al.](https://arxiv.org/abs/2203.15556)).
These papers motivate controlled small-model and data/compute questions; they
do not guarantee Archon performance, an optimal budget, or a scaling law for
this pilot.

**Order of work if separately authorized:** correctness first; parameter
scaling second; quantization and physical-device measurement only after
correctness has been examined. Physical iPhone acceptance, energy, battery,
and thermal measurements remain unknown. Battery percentage and elapsed time
are not joules.

## Show-your-work record

- **Assumptions:** exact scorer semantics, answer normalization, tokenizer
  framing, decoding settings, data manifests, optimizer, batch size, step
  budgets, and three seed identifiers must be frozen in a separate
  preregistration. Do not infer missing values from the historical run.
- **Input/output shapes and units:** for the existing inference path, one prompt
  is BPE token IDs shaped `[1, L]`, where `1 ≤ L ≤ 64` tokens; each next-token
  logits vector is `[1, 320]`. Historical training used batches of 8 and
  sequences bounded by 64 tokens. New-arm batch size and exact sequence lengths
  are not selected. Training steps are optimizer-step counts; parameter counts
  are scalars; accuracy uses eligible prompt counts. No runtime, memory, energy,
  or device values were measured.
- **Reference:** the existing host verifier and frozen 16 December checkpoint
  are historical references. The independent expected-answer scorer must remain
  outside model-only inference.
- **Changed paths:** the proposal itself changes no model behavior, training
  code, or weights. Its presentation is added to the responsive React Evidence
  route and the static no-JavaScript Evidence page; the dated proposal and
  regression checks are `docs/research/2026-12-19-archon-micro-correctness-tuning-v0.1.md`,
  `artifacts/archon-site/src/components/micro-correctness-proposal.tsx`,
  `artifacts/archon-site/src/App.tsx`,
  `artifacts/archon-site/public/evidence/index.html`,
  `artifacts/archon-site/scripts/test-micro-correctness-proposal.mjs`,
  `artifacts/archon-site/scripts/test-pwa-preview.mjs`, and
  `artifacts/archon-site/package.json`. Other 19 December accessibility polish
  remains a separate presentation change.
- **Verification:** document and source hashes, exact website checks, and the
  dirty preview build identity are listed in the public
  [19 December implementation manifest](../../artifacts/archon-site/public/evidence/data/2026-12-19-theme-disclosure-manifest.json).
  Verify its separate digest in
  [`2026-12-19-theme-disclosure-manifest.sha256`](../../artifacts/archon-site/public/evidence/data/2026-12-19-theme-disclosure-manifest.sha256).
  Proposal-specific tests verify the four tables and their labels; they do not
  run or validate a model.
- **Limitations and human decisions:** there are no measured results for any
  proposed arm. A separate human-approved preregistration, explicit budget,
  seed selection, data/split hashes, scoring contract, and training authorization
  are required before a run. This proposal does not unlock the 55-checkpoint /
  26,400-step queue or the hybrid seeds, access held-out data, train, change
  weights, publish a model, or authorize deployment.


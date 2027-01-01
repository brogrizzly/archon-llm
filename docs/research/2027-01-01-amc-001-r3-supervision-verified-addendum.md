# Archon LLM — AMC-001 Post-R4 research addendum 01

**Date:** January 1, 2027  
**Status:** Source-verified clarification; future experiment proposed, not authorized.  
**Parent:** Archon_2027-01-01_AMC-001_Post-R4_Masked_Supervision_v0.1.md

## Finding: R3 already used masked supervision

Read-only inspection of pinned GitHub governance revision `fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1` confirms that R3 already used `IGNORE_INDEX = -100` and the objective `answer-suffix-only-including-eos`. The batch preparation masks prompt targets and trailing padding, uses shifted next-token inputs/labels, asserts prefix alignment, and keeps input arrays identical between the two objective arms within each codec. The R3 runner selects the masked suffix objective, checks label count, then applies mean cross-entropy with `ignore_index=IGNORE_INDEX`. The supervised suffix includes the separator space, answer digits and EOS. Exact R3 observed batch accounting is 280 nonpadding input tokens, 48 supervised labels and 264 raw text bytes across 16 frozen rows.

This resolves the parent document's open question about whether R3 already used masked loss. The proposed new experiment is **boundary-aligned digit-plus-EOS supervision**, not the first implementation of `ignore_index=-100`.

## Revised mathematical comparison

For s = [BOS, prompt, separator, answer, EOS, PAD...], predict y_i = s_(i+1) from x_i = s_i. Keep the input stream fixed within codec wherever exact token-boundary alignment supports that design.

- Existing R3 suffix objective: supervise separator + answer + EOS; prompt excludes separator at inference.
- Proposed boundary-aligned objective: place the separator in the inference prefix and mask the separator target as well as prompt targets; supervise answer + EOS only. Validate codec boundaries and label alignment independently.
- Full valid-sequence objective remains a distinct comparator; both arms ignore padding. A comparison including all three distinct masks is a separate proposed extension and requires its own registration and budget; do not silently expand the original 2x2 factorial budget.

Under direct UTF-8, removing the one separator target per row gives an expected 48 - 16 = 32 supervised labels for the same 16-row fixture. This is a derived prediction, not a newly measured batch result. Validate with a model-free label oracle before any registration. BPE token merges may alter counts or invalidate exact prefix boundaries; check separately.

## Research sequence

1. Preserve frozen R3, scorer and original paired R4 contract. R4 remains a prompt-framing inference experiment, not retraining.
2. Once independently authorized, observe R4's registered outcome before deciding whether a changed objective is useful. A prompt-framing recovery does not prove that a newly trained mask is superior.
3. Before future training, extend/model-free test the existing batch builder for an explicit separator-as-prefix objective; compare exact shifted labels for all 16 frozen rows, codec boundary parity, unchanged inputs within codec, padding and EOS. Do not repeat existing verification merely to claim novelty.
4. If justified by R4, preregister the masked boundary comparison, comparator objectives, seed locks, budget, score, and independent accounting. Maintain development/replication/held-out isolation and existing no-scaling/curriculum gates.

## Sources (read-only source verification)

- https://github.com/brogrizzly/archon-llm/blob/fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1/archon/micro_training_batch.py
- https://github.com/brogrizzly/archon-llm/blob/fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1/archon/r3_seed55_trial.py#L957-L1000
- Parent January 1 post-R4 proposal and R4 execution-readiness record.

No code changes, tests, model loads, inference, training, held-out access, deployment or remote repository writes performed for this addendum. All authorization and containment blockers remain in force.

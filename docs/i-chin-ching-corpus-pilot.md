# I Chin Ching corpus pilot

**Checkpoint November 27, 2026.** The personal-study materials now include a
49-card printable deck, a solo Pa Kua circle-walking reference, and six
photographed source pages. The next practice milestone is making the physical
cards and capturing all 49 numbered card images. Those images support
source review and recall. Physical form and recall have their own practice log.

The Archon experiment is a proposal. The checked transcription, explicit
split loader, run manifest, and measured results are pending. This pilot uses
the existing byte-BPE architecture as a controlled starting point. The
[direct UTF-8 byte direction](utf8-byte-direction.md) remains the project
roadmap.

## Source and corpus

Review the numbered entries against Section 5, pages 5-4 through 5-7 of the
Chinese Shao-Lin Center manual. Page 5-3 provides chapter context. Create one
UTF-8 text record per numbered entry. Keep the printed name and verified
description where present. Join entry 21 across its page break, preserve the
references from 10 to 3, 11 to 8, and 12 to 10, and record entry 49 as name-only.

Record entry ID, source page, source image identifier, reviewer, review date,
cross-references, and assigned split in a companion manifest. Keep editorial
card cues and personal notes separate from the verified transcription.
Maintain photos and source text in the private working materials while
publication rights are unresolved. The public fixture's CC0 declaration
applies to the project-authored fixture.

## Proposed version 1 split

| Use | Entry IDs | Count |
| --- | --- | ---: |
| Train | 1–5, 7–13, 15–18, 20–22, 24–26, 28–29, 31–33, 35–38, 40 | 32 |
| Validation | 6, 14, 19, 23, 27, 30, 34, 39 | 8 |
| Final test | 41–49 | 9 |

The split groups the linked entries in training and reserves the last nine
for final evaluation. Some final entries are sparse, so scores describe
prediction on this particular slice of the manual.

## Implementation and run plan

1. Add an explicit-split input mode to the [corpus loader](../archon/data_pipeline.py)
   and [trainer](../archon/train.py). Preserve the existing fixture workflow.
   The current fractional loader puts 49 unique records into groups of
   39, 4, and 6. Check that the explicit mode sees every ID from 1 through 49
   exactly once, preserves the assignments above, and rejects overlaps.
   Exercise this path on project-authored fixture data.
2. Freeze and hash the verified split files. Fit the tokenizer only on the
   32 training records. Take the starting settings from the
   [CPU pilot config](../archon/configs/pilot.json). Use seed 7331, a byte-BPE
   vocabulary target of 320, a 64-token context, batch size 8, learning rate
   0.001, weight decay 0.01, one CPU thread, and 80 optimizer steps. Record
   the effective configuration and realized vocabulary size.
3. Save a distinct step-0 checkpoint and select step 80 in advance for the
   final comparison. Use validation for progress checks. Fix token boundaries
   before evaluation and apply the same rule to both checkpoints. The current
   trainer concatenates encoded records, so support scoring within each held-out
   entry and pool the resulting token counts and loss sums. Record the
   parameter count, code commit, Python and PyTorch versions, hardware, and
   SHA-256 digests for the corpus files, tokenizer, and checkpoints.
4. Once the protocol and checkpoint selection are fixed, evaluate steps 0
   and 80 on the same nine final records. Report the target count and loss
   for each entry, the pooled loss, perplexity, and the difference between
   checkpoints. Any revision based on these results belongs to a new
   experiment.

## Evaluation math

With eight windows and 64 target tokens per window, each step scores
8 × 64 = 512 predictions. Across 80 steps that is 40,960 predictions.
A window can repeat, and the training source still contains 32 entries.

For a target token with assigned probability p, its loss is −ln(p).
Add that loss over all evaluated targets and divide by the number of targets
to get the mean loss in nats per token. This weights each token equally
when entries differ in length. Perplexity is exp(mean loss). Improvement
is step-0 loss minus step-80 loss. A change from 4.0 to 3.5 would be an
improvement of 0.5 nats per token. These numbers are illustrative.

A separate open-page reading check can ask whether entry 49 includes a
description. Score the answer against the supplied page. The language-model
metrics measure text prediction. Personal recall and any review of posture
form remain part of the practice record.

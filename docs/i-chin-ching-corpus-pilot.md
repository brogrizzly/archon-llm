# I Chin Ching corpus pilot

**December 1, 2026.** All 49 printed card fronts were reviewed in 17 photographs. Misaligned insets in the printed deck were bypassed by transcribing the numbered entries directly from the four original posture pages. The assistant-reviewed private inputs contain 32 training, eight validation and nine final test records. The source is the Chinese Shao-Lin Center manual; public release rights for the text and photos remain unresolved.

## Run the prepared pilot

Extract the private input archive at the repository root. Its files belong under the already ignored `archon/runs/cards-input/`. The existing explicit loader accepted the files. The train-only tokenizer produced 320 vocabulary entries and 1,752 / 541 / 457 framed tokens. The combined corpus fingerprint is `5df4e19a60f5b4d01cf9823fa409ce57ec73510314c9e6c5eb6b230f9d18e172`.

```sh
python -m archon.train --config archon/configs/i-chin-ching.json --run-dir archon/runs/cards-v1
```

Use a new run directory. This config saves the actual initialized checkpoint under `step-0/` and evaluates both checkpoints within individual test entries. Read `paired_test` in `evaluation.json` for per-entry and pooled scores, improvement, and checkpoint fingerprints. EOS is scored and BOS supplies context. The final pool contains 457 − 9 = 448 target positions. The legacy packed test score is reported separately.

A two-step synthetic smoke run exercised checkpoint creation and paired scoring with deliberately reversed file order. The independent CPU reproduction below supersedes the initial pre-run status. This is the BPE experiment; the direct-byte codec and quantization are separate milestones.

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

1. Configure the [explicit split input](../archon/README.md#supply-an-explicit-corpus-split)
   with the exact IDs above. The loader checks each file against its declared
   IDs and rejects overlaps. Confirm that the config covers IDs 1 through 49
   exactly once. The original fixture still uses the fractional mode.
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

## Independent CPU run, 1 December 2026

The prepared private corpus completed 80 optimizer steps in the Codex CPU environment. The corpus fingerprint matched the one above. The 94,528-parameter model scored 448 within-entry targets across nine held-out entries. Initial and final pooled losses were 62.701323 and 4.460003 nats per token, respectively, an improvement of 58.241320. Final perplexity was 86.488. Step zero was random initialization. These aggregate results describe next-token prediction on this split. Replit execution is tracked separately.

## Replit three-seed CPU replication, 3 December 2026

The prepared BPE pilot was run for 80 optimizer steps from three independent initializations on CPU with PyTorch 2.15.0. Each row reports pooled next-token loss and perplexity over the same 448 held-out target tokens. The private archive, records, fingerprints, per-entry scores, and checkpoints are not included here; these are aggregate metrics only.

| Seed | Step-0 loss | Step-0 perplexity | Final loss | Final perplexity | Loss improvement |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 7331 | 62.701323 | 1.701527e27 | 4.460004 | 86.488 | 58.241320 |
| 7332 | 61.082835 | 3.372393e26 | 4.776219 | 118.655 | 56.306616 |
| 7333 | 62.147411 | 9.778618e26 | 4.832189 | 125.485 | 57.315222 |
| Mean across seeds | — | — | 4.689470 | 110.209 | 57.287719 |

Seed 7331 had the lowest final validation loss (4.373357 nats per token) and is the validation-selected run. The mean perplexity is the arithmetic mean of the three seed-specific perplexities. These results describe this narrow held-out text-prediction task only; they are not a general language-quality or model-readiness result. Redistribution rights for the source and derived weights remain unresolved, and no private weights are published.

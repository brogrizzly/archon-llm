# I Chin Ching corpus pilot handoff

**Release status:** The owner confirmed public redistribution rights and
authorized CC0 1.0 release of the source and derived weights on 3 December 2026.
The complete source and training archive is published in the
[owner-authorized reproducibility release](https://github.com/brogrizzly/archon-llm/releases/tag/owner-authorized-pilot-2026-12-03).
This records the owner's statement; it is not an independent legal review.
Automated tests continue to use project-authored synthetic records only.

## Reading the results

Think of covering the next piece of text in a passage. The model assigns a
probability to each possible continuation, then we uncover what the author
actually wrote. A **token** is one such piece. The pilot’s tokenizer can group
bytes into common chunks, so a word can span several tokens.

Of the 49 manual entries, 32 supplied practice material (**training**), eight
helped choose a run (**validation**), and nine were set aside for the final
score (**test**). Those nine entries supplied 448 next-token predictions.
Each **seed** gave the model a different random starting point. All three
runs used the same entries and made 80 updates to their adjustable numbers.

In the table below, read across one row. **Loss** measures the penalty for
assigning too little probability to the actual next token. For seed 7331,
loss fell from 62.70 before training to 4.46 afterward. **Perplexity** expresses
the same result on another scale. Lower values on either scale mean better
predictions on these same texts. The final perplexity of 86.488 is a score,
not a percentage of correct answers. Answering questions about a passage would
require a separate test.

## Public handoff record

The public handoff specifies 49 numbered records, assigned to 32 training,
eight validation, and nine final test records. It identifies the source as the
Chinese Shao-Lin Center manual. The owner subsequently confirmed public
redistribution rights for this release and selected CC0 1.0 for the source and
derived weights. The archive includes the supplied input package, explicit
splits, manifests, training outputs, and evaluation reports.

The handoff's prepared config is
[`../archon/configs/i-chin-ching.json`](../archon/configs/i-chin-ching.json).
Its original pending marker is superseded by the completed runs summarized
below.

## Paired scoring protocol

Each explicit split is UTF-8 JSON Lines with records shaped as
`{"id": 1, "text": "A non-empty record."}`. The loader checks the declared IDs
and rejects duplicate IDs, duplicate text, missing IDs, unexpected IDs,
malformed JSON, and invalid UTF-8. It preserves file order and records a
SHA-256 digest for each split.

Paired mode scores each test entry separately, including its BOS-to-EOS
framing, against both the saved step-0 checkpoint and the final checkpoint.
The pooled loss is the sum of per-entry loss totals divided by the total number
of predicted target tokens; perplexity is the exponential of that mean loss.
Improvement is step-0 loss minus final loss. These metrics describe only the
configured test records and are not a general language-capability benchmark.

The synthetic integration test creates its own temporary records, exercises
training and resume, checks the exact split digests, and verifies that paired
scores retain the test-record file order. It does not open or reference the
private input directory.

## Release and run results

The owner confirmed that public redistribution rights are cleared and
authorized this source and its derived weights under CC0 1.0 on 3 December
2026. The downloadable archive contains the source, transcripts, per-entry
evaluation, logs, and checkpoints. It is a reproducibility package, not a
production model or website asset. This is an owner-provided rights statement,
not an independent legal opinion.

Three independent initializations used the same prepared 80-step BPE settings
and the same 448 held-out target tokens. The table summarizes all 448 predictions. The release archive includes the
detailed evaluation for each entry.

| Seed | Step-0 loss | Step-0 perplexity | Final loss | Final perplexity | Loss improvement |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 7331 | 62.701323 | 1.701527e27 | 4.460004 | 86.488 | 58.241320 |
| 7332 | 61.082835 | 3.372393e26 | 4.776219 | 118.655 | 56.306616 |
| 7333 | 62.147411 | 9.778618e26 | 4.832189 | 125.485 | 57.315222 |
| Mean across seeds | — | — | 4.689470 | 110.209 | 57.287719 |

Seed 7331 had the lowest final validation loss (4.373357 nats per token) and
was selected by validation, not by the held-out test. Mean perplexity is the
arithmetic mean of the three seed-specific perplexities. These measurements
describe this narrow held-out text-prediction task, not general language
quality. The release archive provides the underlying records for audit and
reproduction; the aggregate metrics remain summarized here.

## Evaluation math reference

For any paired test set, if entry \(i\) has \(n_i\) predicted targets and mean
loss \(\ell_i\), pooled loss is
\[
\ell_{\mathrm{pooled}} =
\frac{\sum_i n_i \ell_i}{\sum_i n_i}.
\]
Perplexity is \(\exp(\ell_{\mathrm{pooled}})\). This token-weighted calculation
prevents short and long entries from receiving equal weight when their target
counts differ.

## Source

This protocol was adapted from the public Archon LLM pilot handoff through
[commit `3209075`](https://github.com/brogrizzly/archon-llm/commit/3209075f050d4e25b09695f2ebfc3c586f987d84).

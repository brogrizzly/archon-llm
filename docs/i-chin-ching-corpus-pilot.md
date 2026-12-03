# I Chin Ching corpus pilot handoff

**Workspace status:** The owner-authorized private pilot completed three
80-step CPU runs on 3 December 2026. Only pooled aggregate metrics are recorded
here and on GitHub. The source archive, transcripts, split fingerprints,
per-entry scores, logs, and checkpoints remain in ignored private workspace
storage. The source and derived-weight redistribution rights remain unresolved.
Automated tests continue to use project-authored synthetic records only.

## Public handoff record

The public handoff specifies 49 numbered records, assigned to 32 training,
eight validation, and nine final test records. It identifies the source as the
Chinese Shao-Lin Center manual and notes that public release rights for the
transcription and photos remain unresolved. The private materials are expected
under the ignored `archon/runs/cards-input/` directory and are not included in
this repository.

The handoff's prepared config is
[`../archon/configs/i-chin-ching.json`](../archon/configs/i-chin-ching.json).
Its original pending marker is superseded by the completed private runs
summarized below.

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

## Private source handling and run results

The handoff records that public release rights for its source transcription and
photos remain unresolved. The owner authorized this private training use; that
does not authorize redistribution of source material or model weights. Keep the
archive, transcripts, per-entry evaluation, logs, and checkpoints outside Git
and served assets.

Three independent initializations used the same prepared 80-step BPE settings
and the same 448 held-out target tokens. Values below are pooled within-entry
next-token metrics; no per-entry results or fingerprints are published.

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
quality. The public GitHub update contains only these aggregate results.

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

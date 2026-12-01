# I Chin Ching corpus pilot handoff

**Workspace status:** The December 1 public handoff describes a private corpus
and records earlier checks. This workspace update does not access those input
files or run the manual experiment. The manual training run remains pending.
The paired-scoring verification in this workspace uses only project-authored
synthetic records; those fixture results are not manual-corpus results.

## Public handoff record

The public handoff specifies 49 numbered records, assigned to 32 training,
eight validation, and nine final test records. It identifies the source as the
Chinese Shao-Lin Center manual and notes that public release rights for the
transcription and photos remain unresolved. The private materials are expected
under the ignored `archon/runs/cards-input/` directory and are not included in
this repository.

The handoff's proposed config is
[`../archon/configs/i-chin-ching.json`](../archon/configs/i-chin-ching.json).
Its `handoff_status` is `pending-owner-run`. No optimizer updates on those
private inputs were performed as part of this workspace update.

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

## Private source handling and run decision

The handoff records that public release rights for its source transcription and
photos remain unresolved. Keep those materials in the private working
directory. Do not add them to the public repository or use them for this
workspace verification.

**Run decision:** the private 80-step training run is intentionally pending.
Do not launch it from this workspace until the owner separately requests it
and confirms the input location and data-use basis. The existing project-authored
synthetic pilot remains the safe source for automated tests.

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

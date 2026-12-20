# AMC-001-OF-001 — Single 16-example overfit sanity check

**Status:** Proposed; not owner-authorized; not run  
**Checkpoint base:** `74649bc37dae124ede66b24f5b93693fbf8da1f3`  
**Registration:** [`registration.json`](artifacts/2026-12-20-amc-001-overfit/registration.json)  
**Frozen input:** [`overfit.jsonl`](artifacts/2026-12-19-amc-001/overfit.jsonl), SHA-256
`046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c`

## Question and scope

**Question:** Can the existing 90,560-parameter direct-UTF-8 Archon configuration
memorize the exact 16 small synthetic examples when trained with answer-only
causal loss?

This is one engineering sanity check using development seed 44. It is not a
comparison against BPE, not a test of generalization, not evidence of model
superiority, and not a new public model. Replication seeds 77/88/99, the wider
development plan, all final holdout data, the locked 55-checkpoint queue, the
unapproved 2B candidate, public weights, and deployment are outside scope.
The frozen public 100-prompt diagnostic remains unchanged.

## Candidate and fixed inputs

| Item | Preregistered value |
| --- | --- |
| Candidate | `AMC-001-OF-001`, one condition only |
| Seed | 44, development cohort; fresh initialization |
| Codec | Existing direct UTF-8 byte codec, vocabulary 258 |
| Model | Existing 2-layer, width-64, 4-head configuration; 90,560 parameters |
| Examples | All 16 rows in the existing frozen `overfit.jsonl`; no generated or edited examples |
| Objective | Answer-suffix-only next-token loss, including the terminal EOS label |
| Optimizer | AdamW; learning rate 0.001; weight decay 0; gradient-norm clip 1.0 |
| Batch | All 16 rows, in frozen order, every optimizer step; no sampling or replacement |
| Context | 64 tokens; one example per row; no truncation or cross-row attention |
| Device | CPU; one thread |
| Randomness | Python and PyTorch seed 44; deterministic algorithms required |
| Step ceiling | 500 optimizer updates maximum |
| Evaluation | Steps 0, 25, 50, 100, 250, 500; stop at first passing gate |
| Runtime/memory ceilings | 600 seconds wall time; 2,147,483,648 bytes peak RSS |

The registration pins the exact fixture, original AMC manifest, tokenizer source,
and model configuration manifest. The external validation manifest pins the
registration, report, implementation and test source. The output checkpoint must
be fresh, private to this candidate, and carry the exact registration digest,
seed, codec, objective, split digest, step and state hash. Its expected hash is
**null** until an authorized run produces it.

## Loss and worked example

For each prompt, the training sequence is `BOS, prompt, space, answer, EOS`.
If the prompt prefix has length \(P\), the model input is \(X_i=s_i\) and the
next-token target is \(Y_i=s_{i+1}\). Answer-only loss masks prompt targets with
`-100` and averages cross-entropy over the suffix:

\[
L=-\frac{1}{N}\sum_{i:Y_i\ne -100}\log
\frac{\exp Z_{i,Y_i}}{\sum_v\exp Z_{i,v}}.
\]

The loss unit is nats per supervised token. For `Q: 1 + 2 =\nA:` with answer
`3`, the three supervised targets are the separator space, `3`, and EOS.
Expected answers are not passed to generation; they are used only afterward by
the independent exact scorer. MathCore supplies no answers and is not invoked.

The batch shape is `[16, 64]` integer token IDs and `[16, 64]` labels containing
token IDs or `-100`; model logits have shape `[16, 64, 258]` in floating-point
arithmetic. These are token counts and tensor dimensions, not bytes, joules, or
measured runtime.

## Acceptance and reporting

At each fixed evaluation step, call the existing greedy UTF-8 decoder once for
each frozen prompt, with at most 16 generated tokens. A pass requires **16/16**
outputs to be the exact canonical integer answer and to terminate with EOS.
Scoring is strict: no substring extraction, coercion, or whitespace repair.
Report independent counts for canonical integer format, EOS vs non-EOS
termination, generation exceptions, and exact complete answers. Do not persist
raw completions in the summary. Do not substitute MathCore-assisted scores.

If all 16 pass at a scheduled checkpoint, stop there. If the cap is reached
without passing, record a failed sanity gate; do not increase steps, change the
learning rate, restart, or select another seed under this registration.
Non-finite loss/gradient/weights, a changed artifact digest, resource-cap breach,
unexpected split access, or interruption stops the candidate. Partial state may
be kept only in the ignored candidate run directory with provenance and hashes.

## Isolation and current blockers

The new overfit scorer reads only the frozen 16-row JSONL and its matching entry
in the existing external manifest; it does not call the all-split builder. Its
contract tests replace generation with synthetic mocks. No model generation,
training step, or optimizer update was performed for this preregistration.

The existing runner does not yet enforce the proposed wall-time or peak-RSS
ceilings. Its broad draft authorization is also a local editable JSON assertion,
not an authenticated owner identity. Therefore this registration is
**preflight-valid but not execution-ready**. Both limits must be enforced by a
reviewed runner/supervisor change, and a trustworthy external authorization must
be recorded before any candidate call.

## Owner authorization procedure

No approval has been inferred from this proposal or its implementation. The
minimum next approval is an explicit owner decision in the authenticated Replit
conversation that names:

- registration ID `AMC-001-OF-001`;
- the full SHA-256 of the frozen `registration.json`;
- seed 44, direct UTF-8, the frozen 16-example split, answer-only loss;
- ceilings of 500 steps, 600 seconds, and 2,147,483,648 bytes peak RSS;
- permission, if affirmative, for this one training run and its scheduled
  model-only evaluations.

The reviewer must verify that the approved digest and caps exactly match the
committed registration. A local `human_approved` boolean or editable JSON field
is not sufficient. This approval would not authorize the 24-run AMC campaign,
development/OOD evaluations, replication seeds, hybrid work, final holdout,
queue unlock, public model changes, deployment, or publication.

## Verification record

Exact synthetic contract commands and outcomes, registration and source hashes,
and the commit-linked checkpoint are recorded in
[`checkpoint.json`](artifacts/2026-12-20-amc-001-overfit/checkpoint.json) and
[`sha256-manifest.json`](artifacts/2026-12-20-amc-001-overfit/sha256-manifest.json).
No training or real inference result is present in those records.

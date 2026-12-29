# Stage 05 Retention-Constrained Pareto Selector — Review Record

Date: 2026-12-29
Status: bounded synthetic code review; no model selection or training decision
Branch: `research/2026-12-29-stage-05-pareto`
Source checkpoint: `48d8a0352504e2815504a7285ac87b42143f7ff4`
Local safety snapshot observed during review: `ff88dba466843bf826690bd9b5ffa8fb012ac72a`

## Scope and safety

This pass reviewed the selector added on the named research branch, tightened
fail-closed telemetry and scope handling, expanded its focused contract tests,
and reapplied the pure selector to the already-existing Stage 05 four-arm JSON.
It did not run the four-arm fixture or any optimizer, model, inference, training,
export, held-out evaluation, database mutation, website edit, or deployment.
It added no dependencies.

GitHub `main`, PR #12, and PR #14 were not modified or merged. The local
`gitsafe-backup/main` reference moved to `ff88dba`; that is a local safety
snapshot, not evidence of a GitHub update. The named remote branch was at
`48d8a0352504e2815504a7285ac87b42143f7ff4` when fetched. This review record is
not the final commit identity; use the branch HEAD reported with the review PR.

Before any remote write, read-only GitHub checks showed `main` at
`6c023c3fbbd3a05612ca4f32007401437a6b2b96`, PR #14 open/draft at
`7e71f298cab4885c19c42d1b241ab0155c0093d4`, and PR #12 still open/draft at
`97899b1aa639ee6738c2ac76e8aaf68f6f4ee488`. No open PR used the Pareto branch.
The repository reported zero GitHub Actions workflows, zero workflow runs, and
zero webhooks; the source branch has no `.github/workflows` path. The workspace
Run button maps to the website-only task, not to model evaluation, training, or
publishing. Deployment metadata reported the existing public deployment with a
successful build; it exposes no in-progress indicator. The new draft review is
stacked on PR #14's branch so it does not repeat PR #14's changes.

The configured Website-only workflow started during workspace activity and
finished. Its startup trigger is not established here. It is a managed
environment event, not a model or deployment result; no root test/build,
evaluation, training, or deployment workflow was launched by this review.

## Selector contract reviewed

The selector accepts only finite nonnegative numeric values and rejects booleans,
strings, NaN, infinities, and overflowing integer conversions. It rejects every
duplicate candidate ID, applies retention and all configured numerical gates
before Pareto dominance, and sorts frontier/rejection output deterministically.
An enabled resource gate requires both a matching caller-supplied resource
protocol label and the required value. The label is not independent proof of
comparable measurement.

An active uncertainty or update-risk gate rejects a missing scalar. The selector
does not validate certificates, receipts, provenance, trusted identity, or
execution authorization. The reported risk field means the maximum caller-
reported per-update proxy

$$R_{\max}=\max_t\frac12\sum_iF_i(\theta_{t,i}-\theta_{t-1,i})^2.$$

It is not a forgetting guarantee. A complete four-dimensional frontier uses
prior loss, new loss, energy, and peak memory; it is separate from the
provisional two-dimensional loss-only frontier.

The retention cap reuses the existing registered value `0.16`. The fixed
four-row prior validation fixture at analytic anchor `theta*=(0,0)` has loss
`0.0225`; therefore the corresponding anchor-relative slack is `0.1375`.
The selector did not choose or tune this threshold.

## Existing four-arm evidence

Input: `docs/research/artifacts/2026-12-29-stage05-ewc-rollback/four-arm-results.json`
Input SHA-256: `990b6764f32b8cd7d7e8a006749f6d1e923674f9c65cb877f9c62a8af24b24fa`
Fixture: `stage05-fixed-four-arm-synthetic-v1`, SHA-256
`2a186bee85ca629b343090865269bf6bd50f1b37d193af7a861192d4643fa56b`,
seed `20261229`, 12 attempts per arm.

| Arm | Existing method | Accepted / attempted | Rollbacks | Prior loss | New-task loss |
|---|---|---:|---:|---:|---:|
| A | AdamW baseline | 12 / 12 | 0 | 0.35038631648766905 | 0.10968186543487196 |
| B | AdamW + standard EWC, lambda 4 | 12 / 12 | 0 | 0.3367606229949435 | 0.11769946602594343 |
| C | AdamW + deterministic snapshot rollback | 7 / 12 | 5 | 0.14258296077446436 | 0.30882916887475603 |
| D | AdamW + EWC + deterministic snapshot rollback | 7 / 12 | 5 | 0.14146411483380725 | 0.3106229660191241 |

These are toy squared-loss measurements from one seed, not model accuracy,
generalization, or evidence that EWC or rollback improves Archon. A/B and C/D
were not mixed: the selector compares only within matched accepted-update
strata (12 and 7 respectively).

## Bounded grid reanalysis

The 18-cell review grid was fixed before running the selector over the old
records, but after the four-arm outcomes already existed. It is a deterministic
post hoc selector review, not a prospective experiment preregistration:

- `lambda ∈ {0, 4, 8}`; existing candidate arms cover 0 and 4 only.
- `tau ∈ {0.005, 0.01}`; recorded `B=0.0012` is below both values.
- `rho ∈ {0.0015, 0.003, 0.006}`; existing records include configured limits
  for rollback arms but do not include the per-update `R_t` values.

All 12 cells with existing arm records therefore select **no candidate** when
the active `rho` gate is enforced. A/B are independently rejected by the
existing `0.16` retention cap; C/D pass the loss and uncertainty limits but fail
closed because their per-update risk telemetry is absent. The six `lambda=8`
cells have no existing run and were not executed. `selection-results.json`
contains every grid cell, candidate/rejection mapping, and the exact null
selection outcomes.

As a separate provisional view only, with the `rho` gate explicitly inactive:

- The 12-accepted cohort has no eligible candidates because A and B exceed the
  retention cap.
- In the matched 7-accepted cohort, C and D are both nondominated: C has lower
  new-task loss, while D has lower prior-task loss. The declared tie-breaker
  selects C because it minimizes new-task loss first.
- This provisional selection is **not** a complete-gate recommendation.

No energy or peak-memory values exist, so there is no measured 4D frontier.
Energy, correctness-per-joule, physical memory, thermals, battery, exact-answer
accuracy, appropriate abstention, answerable coverage, and new-task exact
accuracy remain unknown. The stored `rho=0.003` limit is not a measurement of
`R_t`.

## Verification

Final focused command:

```text
./.pythonlibs/bin/python -m unittest archon.tests.test_stage05_pareto -v
Ran 14 tests
OK
```

The 14 named tests exercise numeric and rate validation, equality/outside
thresholds, missing active uncertainty/risk/resource telemetry, resource-scope
matching, duplicate IDs, deterministic reorderings, eligibility-before-
dominance, abstention/coverage constraints, accepted-count separation, and
distinct 2D/4D frontiers. An early run had two expectation failures: the resource
test expected a different first rejection reason, and the abstention test expected
the abstention threshold before the coverage gate. A later positional-compatibility
assertion had one mismatched test value. The final run passed after clarifying
gate ordering and aligning the test inputs; no assertions were weakened.

No full workspace suite, root build, browser/PWA run, or model workflow was
performed. Read-only deployment metadata showed the existing public deployment
with a successful current build and no in-progress state exposed; no live-route
behavior check or deployment change was made. The 19+14 focused test counts and
217 protected hashes from PR #14 are prior reported evidence, not rerun results
for this change.

## Evidence and next boundary

The machine-readable result is
`docs/research/artifacts/2026-12-29-stage05-pareto/selection-results.json`.
Its companion `manifest.json` records input/output/source hashes and the
protected-input check. The existing citations [1]–[5] remain in
`2026-12-29-stage-05-pareto.md`; this selector is not NSGA-II, AUGMECON, a
certified EWC method, global optimization, trusted authorization, or durable
transactional recovery.

Before any future claim of a selected configuration, the evidence needs
per-update risk values bound to the exact run, valid provenance and comparison
scope, and any required correctness/coverage and physical-resource measurements.
No model run or Archon parameter change is authorized by this review.

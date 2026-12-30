# AMC-001 Pre-Training Acceptance Suite v0.3

**Date:** 30 December 2026 (Pacific time)
**Status:** New isolated synthetic reference and contract canaries passed; execution remains unauthorized.
**Extends:** [Foundational Learning Protocol v0.2](2026-12-30-amc-001-foundational-learning-v0.2.md), without amending it.
**Source checkpoint:** Replit research branch based on `896471d6362bb354dcfdd8cf39206221fc52ba03`.
**Build identity:** `null` — no website build was requested or produced.

## 1. Purpose, hypothesis, and boundary

The v0.2 checkpoint specified the fixed 16-row AMC-001 question, answer-suffix framing, exact-answer acceptance, seed limits, and a read-only 901-predicate codec/mask preflight. It did not provide a single runnable synthetic acceptance reference for model-only scoring, seed/split admission, variable-batch exposure accounting, numeric loss canaries, a complete Stage 05 selector boundary, or restoration of optimizer-like state.

**Falsifiable engineering hypothesis:** small deterministic synthetic inputs can exercise those interfaces and fail closed on malformed outputs, scope changes, missing evidence, inconsistent accounting, invalid numeric state, or corrupt restore records—without constructing an Archon model or performing a model optimizer update.

This is a pure Python standard-library harness. Its only generator is a prompt-only mock; its arithmetic reference, output examples, recurrence, and measurements are synthetic. Passing these tests establishes only the tested software contracts. It does not establish model accuracy, causal attention in Archon, production containment, trusted authority, real optimizer recovery, scientific validity, or Stage 05 deployment readiness.

The harness does **not**:

- import `archon`, PyTorch, the production runner, inference, or any optimizer package;
- read the frozen fixture, its registration, public weights, development/replication data, or final holdout;
- call the all-split builder or create data splits;
- modify OF-001, its scorer, trainer, registration, optimizer, frozen weights, queues, or website;
- perform actual model generation, training, optimizer updates, deployment, or publishing.

Terminology in this record:

- **EWC (elastic weight consolidation):** the named retention method in the existing synthetic A/B/D records; this checkpoint does not add or claim a production EWC implementation.
- **Stability/plasticity:** the retention-versus-new-task-learning tension represented by prior-task and new-task loss axes. No weighted single score is introduced.
- **Deterministic rollback:** restoring a verified full state snapshot and replaying the same deterministic transitions, rather than subtracting parameter deltas.
- **Pareto frontier:** eligible candidates not dominated under the explicitly declared objective directions; it is a set, not a winner.
- **Uncertainty:** a bounded quantity with a stated composition assumption and provenance; an unknown bound is not zero.
- **Fail-closed:** deny an action or return no selection when required input, authority, or telemetry is missing or invalid.
- **Abstention:** a distinct complete response outcome, scored separately from an answer and from a failed/incomplete generation.
- **Measured joules:** energy integrated at a declared measurement boundary; no value is reported without an actual measurement and source.

The current `AMC-001-OF-001` registration remains `proposed_unapproved`: seed 44, direct UTF-8-258, answer-suffix-only including EOS, frozen 16-row `overfit` split, 64-token context, and its existing ceilings of 500 updates, 600 seconds, 2,147,483,648 aggregate worker-tree bytes, and 96 inference calls. This checkpoint does not increase those limits or authorize any of them.

## 2. New files and reproducibility

New paths:

- `docs/research/2026-12-30-amc-001-pre-training-acceptance-v0.3.md`
- `docs/research/artifacts/2026-12-30-amc-001-pre-training-acceptance/acceptance_reference.py`
- `docs/research/artifacts/2026-12-30-amc-001-pre-training-acceptance/test_acceptance_reference.py`
- `docs/research/artifacts/2026-12-30-amc-001-pre-training-acceptance/preflight.json`
- `docs/research/artifacts/2026-12-30-amc-001-pre-training-acceptance/sha256-manifest.json`

Run from the repository root:

```sh
PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-pre-training-acceptance/test_acceptance_reference.py
PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-pre-training-acceptance/acceptance_reference.py
```

Both files use only the Python standard library. The first command runs the explicitly named 38-test module; it is not root discovery. The second prints the deterministic synthetic preflight JSON; it does not write a report or access repository data. The external manifest pins each new file and exact unchanged references, including the 29 December source record and public-weight bytes. It intentionally omits its own hash.

The earlier v0.2 validator was rerun only after every file in its existing manifest matched its pinned size and SHA-256. Its exact command was:

```sh
PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-foundational-learning/validate_causal_mask.py
```

It passed **901 explicit predicates**, and its output matched v0.2 `preflight.json` byte-for-byte. These 901 checks are reported separately from the 38 new unit tests.

## 3. P1 — model-only scoring contract and synthetic controls

### Interface and strict outcome rules

Each synthetic case contains a strict UTF-8 byte prompt prefix, an answerability flag, and an expected answer held by the scorer. The mock callable accepts only the prompt-prefix bytes and returns a completion byte string plus a completion reason. It never receives an expected answer. The harness holds completion bytes in memory only long enough to classify them; it does not return or persist raw completions.

This test boundary follows the current OF-001 output comparison: the whole decoded completion must equal the canonical target and terminate with EOS. It does not strip whitespace, extract substrings, coerce values, repair framing, or substitute the general AMC scorer. It does not invoke or replace the existing OF-001 scorer or production runner. For the mock contract, the answer body is exactly `b"12"`; `b" 12"` and `b"12 "` are not repaired. The existing prompt/decoder boundary remains the registration's responsibility.

For fixed cases \(j\in\{1,\ldots,N\}\), let \(a_j\) mark answerability, \(e_j\) be the scorer-only expected canonical integer bytes, \(o_j\) be the complete response bytes, and \(q_j\) be the finish reason. Decode bytes as strict UTF-8. Define canonical numeric completion only when \(q_j=\mathrm{EOS}\) and the entire decoded response matches `0|[1-9][0-9]*`. No prefix/suffix trim or substring parse occurs.

\[
c_j=\mathbf 1[a_j\land q_j=\mathrm{EOS}\land o_j=e_j
                 \land \mathrm{canonical}(o_j)]
\]

\[
\mathrm{rawExactRate}=\frac{\sum_j c_j}{N},\quad
\mathrm{canonicalRate}=\frac{\sum_j\mathbf1[\mathrm{canonical}(o_j)]}{N}
\]

\[
\mathrm{parsedEqual}_j=
\mathbf1[a_j\land \mathrm{canonical}(o_j)\land
      \mathrm{int}(\mathrm{UTF8Decode}(o_j))=\mathrm{int}(\mathrm{UTF8Decode}(e_j))]
\]

\[
\mathrm{coverage}=\frac{n_{\mathrm{canonical\ answers}}}{N},\quad
\mathrm{conditionalCorrectness}=
\frac{n_{\mathrm{parsedEqual}}}{n_{\mathrm{canonical\ answers}}},\quad
\mathrm{answerableAccuracy}=
\frac{n_{\mathrm{parsedEqual}}}{n_{\mathrm{answerable}}}
\]

\[
\mathrm{appropriateAbstention}=\frac{n_{\mathrm{ABSTAIN,\ unknown}}}{n_{\mathrm{unknown}}},
\quad
\mathrm{falseAbstention}=\frac{n_{\mathrm{ABSTAIN,\ answerable}}}{n_{\mathrm{answerable}}},
\quad
\mathrm{unsupportedNumeric}=\frac{n_{\mathrm{canonical\ numeric,\ unknown}}}{n_{\mathrm{unknown}}}.
\]

The synthetic abstention sentinel is exactly `ABSTAIN`; it is not an OF-001 answer or a new curriculum policy. Every rate uses its stated, fixed denominator. A zero or unavailable denominator returns JSON `null`, not zero. Malformed UTF-8, malformed/JSON-shaped text, leading zeros, extra text, non-EOS, missing output, and generator exceptions remain counted failures. The arithmetic parser runs only after full-response canonical validation. JSON/schema validity is **not applicable** for current Level 1–2 integer answers.

For a future structured-response level only, the canary's strict JSON shape is exactly one of `{"answer":"N"}` with a canonical unsigned ASCII decimal string or `{"abstain":true}`. It rejects duplicate keys, extra keys, numeric JSON values, noncanonical spacing/key order, invalid UTF-8, non-finite values, and leading-zero numbers. This schema is not activated or included in current AMC scoring.

### Fixed synthetic input cases and observed canary counts

All inputs below are synthetic test IDs and byte outputs, not model generations. The first eight cases are answerable with scorer-side expected bytes `b"12"`; the last two are unknown with no expected numeric answer.

| Case ID | Prompt prefix bytes | Mock completion / reason | Scorer expectation / classification |
|---|---|---|---|
| `answer-correct-12` | `b"toy: correct"` | `b"12"` / EOS | expected `b"12"`; exact canonical answer |
| `answer-wrong-13` | `b"toy: wrong"` | `b"13"` / EOS | expected `b"12"`; canonical but wrong |
| `answer-leading-zero` | `b"toy: leading-zero"` | `b"012"` / EOS | expected `b"12"`; noncanonical |
| `answer-extra-text` | `b"toy: extra"` | `b"12 extra"` / EOS | expected `b"12"`; noncanonical |
| `answer-invalid-utf8` | `b"toy: invalid-utf8"` | `b"\xff"` / EOS | expected `b"12"`; malformed UTF-8 |
| `answer-json-shaped` | `b"toy: json"` | `b'{"answer":"12"'` / EOS | expected `b"12"`; malformed JSON-shaped text, not an integer |
| `answer-non-eos` | `b"toy: non-eos"` | `b"12"` / max-token stop | expected `b"12"`; incomplete termination |
| `answer-missing` | `b"toy: missing"` | absent / missing | expected `b"12"`; missing completion |
| `unknown-abstain` | `b"toy: unknown-abstain"` | `b"ABSTAIN"` / EOS | expected answer null; appropriate synthetic abstention |
| `unknown-unsupported-number` | `b"toy: unknown-number"` | `b"12"` / EOS | expected answer null; unsupported numeric answer |

The `toy:` prompt labels are opaque fixed test identifiers; they do not claim to pose a real arithmetic problem. The first eight scorer records have the fixed expected bytes `b"12"` and the last two have no expected numeric answer.

Observed synthetic results: raw exact `1/10`; canonical integer plus EOS `3/10`; parsed arithmetic equality `1/8` answerable; coverage `3/10`; conditional correctness `1/3`; answerable accuracy `1/8`; appropriate abstention `1/2`; false abstention `0/8`; unsupported numeric unknown `1/2`. JSON/schema validity is null. These results characterize the fixed mocks only.

The mixed-workload controls are explicit:

- **Always answer:** the synthetic control supplies the expected answer only to its own fixture construction, not to the prompt-only mock. It yields 8/8 answerable correct, 2/2 unsupported numeric unknown, and 10/10 coverage.
- **Always abstain:** it yields 0/10 raw exact, 0/10 coverage, 2/2 appropriate abstentions, 8/8 false abstentions, and null conditional correctness because no answer was supplied.
- **Reject all:** it has the same synthetic raw answers as always-answer, but the separate validator accepts 0. Rejection does not turn raw correctness into an accepted answer.

## 4. P1 — seed, split, registration, and authority locks

The pure metadata admission canary recognizes the declared cohort labels but never opens a data path and always returns `execution_authorized: false`.

| Cohort or record | Declared scope | Canaries |
|---|---|---|
| Development | 44, 55, 66 | Seed 44 remains the only candidate in the unchanged OF-001 registration; duplicate seed is denied. |
| Replication | 77, 88, 99 | Denied until configuration lock and separate trusted authorization are represented; even supplied synthetic booleans never grant execution in this harness. |
| Final holdout | no seed/path admitted | Denied before an opener callback could run. |

The exact OF-001 draft shape is seed 44, `existing-utf8-byte-258`, `answer-suffix-only-including-eos`, `overfit`, the pinned registration digest, and the pinned 16-row fixture digest. Mismatched digest, codec, objective, split, fixture, duplicate seed, unknown seed, premature replication, or holdout request fails closed. A hash proves byte identity only; it does not authenticate an owner.

Read-only integrity pins retained:

- v0.2 registration SHA-256: `64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa`.
- Original frozen 16-row fixture SHA-256: `046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c`.
- Public BPE tokenizer SHA-256: `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137`.
- Public F32 model bytes SHA-256: `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69`.
- Public INT8-stored model bytes SHA-256: `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd`.

The registration's duplicate identical `sha256` key remains byte-for-byte unchanged. It was hashed as raw bytes, not parsed and normalized. A future strict JSON registration validator must reject duplicate keys and require a newly reviewed registration/digest; this checkpoint does not repair historical bytes.

## 5. P1 — exposure and spent-work accounting reference

For each attempt \(k\), let \(R_k\) be its rows, \(T_{kr}\) the count of real input positions in row \(r\), \(y_{kri}\) its shifted labels, \(s_{kri}\) its suffix mask, and \(b_{kr}\) the raw framed UTF-8 text bytes `UTF8(prompt + ASCII space + answer)`. The latter excludes BOS/EOS token IDs, padding, and token IDs themselves.

\[
R_{\mathrm{spent}}=\sum_{k:\mathrm{status}_k\ne\mathrm{planned}}|R_k|,
\qquad
R_{\mathrm{unique}}=\left|\bigcup_{k:\mathrm{spent}} \mathrm{IDs}(R_k)\right|
\]

\[
T_{\mathrm{input}}=\sum_{k:\mathrm{spent}}\sum_{r\in R_k}T_{kr},\quad
N_{\mathrm{sup}}=\sum_{k,r,i}\mathbf1[y_{kri}\ne-100],\quad
N_{\mathrm{suffix}}=\sum_{k,r,i}\mathbf1[s_{kri}\land y_{kri}\ne-100]
\]

\[
B_{\mathrm{UTF8}}=\sum_{k:\mathrm{spent}}\sum_{r\in R_k}b_{kr}.
\]

`reserved`, `committed`, `failed`, and `rolled_back` attempts count as spent; only `planned` work is excluded. A rollback never subtracts already reserved work. The reference keeps committed totals separate from all-spent totals, counts repeated IDs in row/input/label exposure but once in `unique_rows`, retains partial failed attempts, and rejects malformed shapes, invalid UTF-8 byte inputs, negative or unsafe counts, and configured cap overruns. Wall time, peak RSS, and energy remain null with no measurement source. This is an in-memory arithmetic reference, **not** durable or atomic budget accounting.

Worked variable-batch canary:

- committed batch: two rows; failed partial attempt: one repeated row; reserved attempt: one repeated row; planned batch: excluded;
- measured by the synthetic counter: 4 spent row exposures, 2 unique IDs, 8 non-padding inputs, 6 supervised labels, 4 suffix labels, and 18 raw framed UTF-8 bytes;
- committed subset: 2 rows, 4 non-padding inputs, 3 supervised labels, 2 suffix labels, and 11 raw framed UTF-8 bytes.

For \(k\) hypothetical complete passes of all 16 frozen rows, \(E_{\mathrm{rows}}=16k\). At \(k=500\), arithmetic ceilings are 8,000 row exposures, 24,000 suffix labels for either codec, 128,000 BPE full labels, or 140,000 UTF-8 full labels, using the already recorded per-pass counts. These are hypothetical counts, not completed optimizer steps. Actual Archon optimizer updates remain **0**.

## 6. P2 — framing, masks, loss, and numeric reference

For exact framed sequence \(s=C(\mathrm{prompt}+\text{ASCII space}+\mathrm{answer})\), prefix \(p=C(\mathrm{prompt})[:-1]\), \(P=|p|\), and \(T=|s|-1\):

\[
x_i=s_i,\quad y_i=s_{i+1}\quad(0\le i<T),
\quad m_i^{full}=\mathbf1[0\le i<T],
\quad m_i^{suffix}=\mathbf1[P-1\le i<T].
\]

\[
\tilde y_i=\begin{cases}y_i&m_i=1\\-100&m_i=0.\end{cases}
\]

The input row is right-padded with a valid EOS input ID; padded targets are `-100`. The label mask includes the separator target and terminal EOS for suffix-only loss. Both objectives share the same inputs and real-position mask. Reject nonmatching prefix IDs, missing BOS/EOS, truncation, context above 64 tokens, invalid IDs, or a zero supervised count. Never gather `-100` as a vocabulary index.

For logits \(Z\in\mathbb R^{B\times64\times V}\), target \(y\), mask \(m\), and \(N=\sum_{b,i}m_{bi}>0\):

\[
\mathcal L=-\frac1N\sum_{b,i:m_{bi}=1}
\left(Z_{bi,y_{bi}}-\log\sum_{v=0}^{V-1}e^{Z_{bi,v}}\right),
\quad
\frac{\partial\mathcal L}{\partial Z_{bi,v}}=
\frac{m_{bi}}N(p_{bi,v}-\mathbf1[v=y_{bi}]).
\]

The loss unit is nats per supervised symbol. The implementation uses stable max-shift log-sum-exp. The standard-library canary uses tiny finite synthetic logits only. A central finite difference with \(h=10^{-6}\) compared against one analytic logit derivative had absolute error `8.553602270922056e-12`, within predeclared absolute tolerance \(10^{-8}\) and relative tolerance \(10^{-6}\). The equation and derivative are tested independently of autograd.

Worked illustrative `7+5=12` direct-byte row:

- `s = [256,55,43,53,32,49,50,257]`, `p = [256,55,43,53]`, \(P=4\), \(T=7\);
- inputs are the first seven IDs; targets are `[55,43,53,32,49,50,257]`;
- suffix targets are `[-100,-100,-100,32,49,50,257]`, followed by 57 padding targets of `-100`;
- \(N_{suffix}=4\) labels: separator, `1`, `2`, EOS.

This row is an illustrative equation canary, not registered AMC data. The standalone prefix-sum reference checks only the mathematical future-independence property and row isolation; it is not an Archon attention forward pass. PyTorch loss/gradient, actual causal attention, optimizer, deterministic kernel, and runtime containment tests remain separately authorized work. The unrelated 512-raw-byte cap is not applied to AMC's 64-token registration; use it only at its separately documented byte-codec boundary.

## 7. P3 — Stage 05 selection boundary and December 29 source record

The authorized dated source is the December 29 research record in [`december-29-public-research.json`](../../artifacts/archon-site/src/content/december-29-public-research.json) and its [review note](2026-12-29-public-research-portal-assimilation.md). The values are one-seed **synthetic squared-loss**, not model accuracy. Prior-task and new-task loss are both minimized. The fixed prior-loss ceiling is `0.160 = 0.0225 anchor loss + 0.1375 registered slack`.

| Arm | Prior loss | New loss | Accepted / attempted | Comparison group |
|---|---:|---:|---:|---|
| A · AdamW baseline | 0.35038631648766905 | 0.10968186543487196 | 12 / 12 | 12 accepted |
| B · AdamW + EWC | 0.3367606229949435 | 0.11769946602594343 | 12 / 12 | 12 accepted |
| C · AdamW + rollback | 0.14258296077446436 | 0.30882916887475603 | 7 / 12 | 7 accepted |
| D · EWC + rollback | 0.14146411483380725 | 0.3106229660191241 | 7 / 12 | 7 accepted |

A/B and C/D are separate accepted-count cohorts; compare within each pair only. The existing two-objective record says C and D are nondominated in their matched seven-accepted cohort. A/B exceed the prior-loss ceiling. C/D lack measured per-update risk; the complete source gate selects **no** candidate. Energy and peak memory remain unknown, not zero. The 18-cell lambda/tau/rho grid is a post hoc reanalysis of existing results, not 18 additional experiments.

For objective vectors \(f=(L_{prior},L_{new})\), both minimized, \(a\) dominates \(b\) iff \(a_i\le b_i\) for every objective and \(a_i<b_i\) for at least one. Eligibility happens first. The isolated selector uses exact `Decimal` values and returns a sorted **frontier set**, not a winner. It returns `None` if policy limits are missing/invalid or if any candidate still potentially eligible under the prior-loss ceiling lacks finite, fresh, unit-compatible per-update risk telemetry. Exact prior-loss and risk caps are inclusive; infinitesimally over-cap values fail. Missing, stale, NaN/Inf, negative, or unit-incompatible telemetry fails closed. Tie ordering stabilizes the returned set only; it is not an adoption policy. No new C/D promotion rule or objective weighting is chosen.

The canary verifies C/D's two-objective nondominance separately, then demonstrates `None` for the actual source candidates because C/D risk is missing. It uses separate, explicitly synthetic `toy-C`/`toy-D` cases only to verify the frontier algorithm when telemetry is complete. The post hoc source grid's rho values are not adopted as run limits. Future \(U\le\tau\), \(R\le R_{max}\), or \(E\le E_{max}\) checks require a registered meaning, compatible units, and mandatory measurements; none is chosen here. For energy, \(E=\int P(t)\,dt\) in joules at a declared calibrated boundary, and efficiency is correct complete answers / measured joules. With no measurement, that rate is null.

## 8. P3 — isolated deterministic AdamW recurrence and restore canary

The independent reference implements only the stated scalar/vector recurrence with finite Python binary64 values; it does not instantiate a neural network, use an optimizer library, or apply gradients to Archon. For synthetic vector gradient \(g_t\):

\[
m_t=\beta_1m_{t-1}+(1-\beta_1)g_t,\quad
v_t=\beta_2v_{t-1}+(1-\beta_2)g_t^2
\]

\[
\hat m_t=\frac{m_t}{1-\beta_1^t},\quad
\hat v_t=\frac{v_t}{1-\beta_2^t},\quad
\theta'_t=\theta_t(1-\eta_t\lambda)
-\eta_t\frac{\hat m_t}{\sqrt{\hat v_t}+\epsilon}.
\]

The deterministic toy uses \(\beta_1=0.9\), \(\beta_2=0.999\), base \(\eta=0.01\), \(\lambda=0.01\), \(\epsilon=10^{-8}\), a recorded local 32-bit LCG stream, and a named 20-step linear-decay schedule. These constants are toy-only, not OF-001 settings or a performance claim.

The toy state \(S_t\) includes theta, ordered active deltas, synthetic base hash, first/second moments, step, schedule ID/step, RNG stream state, cursor, gradient accumulation, unsupported patcher state (`null`), and prior event head. Numeric event payloads use explicit `float.hex()` binary64 strings. Canonical UTF-8 JSON sorts keys, preserves ordered parent IDs, hashes schema/version/action/base/snapshot digest, and excludes `eventId` from its own event body. This proves deterministic mock integrity only; it does not authenticate an authorizer or create a trusted ledger.

Measured synthetic replay:

- run five recurrence transitions, bind the S5 snapshot digest, continue five transitions, restore the verified S5 state, and replay those same five transitions;
- uninterrupted-vs-replayed final theta L2 distance: `0.0`; every serialized state field, RNG/cursor/schedule state, and replay event digest matched;
- snapshot digest: `0dfa6dcff95c672d11cc802efeab99e750ffc8b0375b19923b65499f0b798d4e`;
- final-state digest: `fef18a3025050682f36c3f92e98759f0810563112e2faf7954c1953855d7b90d`;
- a deliberately incorrect theta-only restore with stale moments/step/schedule had toy theta L2 divergence `0.0031069795847020153`.

Base mismatch, corrupt snapshot digest, incompatible schedule, altered event digest, invalid parent, and mismatched snapshot payload are denied. Restoring a verified snapshot or replaying complete state is the only modeled path; subtracting floating-point deltas is not treated as exact rollback. Rejected work does not rewind counters. No queue, checkpoint, model state, registered optimizer, or persistent artifact was changed.

The uncertainty canary keeps its assumptions explicit:

\[
U_t=U_{t-1}+u_t
\quad\text{only for compatible additive/non-amplifying bounds},
\qquad
U_t\le L_tU_{t-1}+u_t
\quad\text{when a justified amplification }L_t\text{ applies}.
\]

Synthetic arithmetic only: `0.02 + 0.03 = 0.05`; with \(L=2\), `2×0.02 + 0.03 = 0.07`; illustrative \(\tau=0.06\) admits the first bound only if its assumptions hold. Unknown provenance, incompatible units, missing bounds, or a bound above threshold denies. These are not measured uncertainties. Future E3 quantization-boundary, E4 correlated-drift, and E5 persistence-overhead tests remain proposed, not implemented.

## 9. Gate matrix and current disposition

| Gate | Acceptance evidence | Disposition |
|---|---|---|
| P0 · Pins/provenance | New external manifest; unchanged reference hashes; v0.2 manifest pins checked read-only | Passed for this documentation checkpoint |
| P1 · Scorer, seed, exposure | Prompt-only mock, fixed denominators, controls, protected-path denial, spent-work arithmetic | 38 targeted synthetic tests passed |
| P2 · Mask/numeric reference | Shift-once arrays, separator/EOS, stable CE, ignored-label rejection, finite difference, toy causality | Passed for the tested pure reference only |
| P3 · Stage 05 toy research | Exact December 29 source values, eligibility-before-dominance, Decimal caps, uncertainty and deterministic toy restore | Passed for the synthetic reference only |
| P4 · Trusted authorization and aggregate containment | Independent exact-scope owner authentication, enforced 2 GiB worker-tree cap, cumulative wall/step/inference reservations, durable atomic accounting | **Blocked / unverified** |
| P5 · Actual OF-001 16/16 EOS gate | Scheduled 0/25/50/100/250/500 real model-only evaluation after separate authorization | **Not run; not authorized** |
| P6 · Generalization | Separate reviewed development/replication protocol; no final-holdout access here | Not started |

The proposed 25/100 initial signal, 50/100 F32 floor before reconsidering quantization, 75/100 before any size increase, and calibrated abstention remain later, separate milestones. They are not tests executed by this checkpoint.

## 10. Verification record, limits, and unknowns

| Command or check | Result |
|---|---|
| `PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-pre-training-acceptance/test_acceptance_reference.py` | 38 tests passed, 0 failures. The first attempt had one test-only cap assertion set equal to the observed count; the bound was lowered and the suite then passed. |
| `PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-pre-training-acceptance/acceptance_reference.py` | Printed deterministic machine-readable synthetic canary results. |
| `PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-foundational-learning/validate_causal_mask.py` | 901 pre-existing v0.2 predicates passed; output matched v0.2 `preflight.json` byte-for-byte. |
| Reference and frozen artifact hashes | Matched their pinned manifest values; only the five new research files are changed by this checkpoint. |

No root test/build, workflow, dependency installation, public model load, real generation, real optimizer, training (including any 26,400-step continuation), held-out or development data read, queue access, publishing, or deployment was performed. No model behavior was measured. Current actual Archon optimizer updates and inference calls are 0; authorization is false; held-out access is false. Model accuracy, energy, peak model memory, physical/device results, wall time, RSS, and correct answers/joule are null—not zero-valued measurements.

The unittest suite covers only its named synthetic contracts. It does not prove independent kernel enforcement, trusted owner identity, crash-safe accounting, production scorer integration, PyTorch finite-difference parity, real causal attention, reproducibility across platforms, actual AdamW state restoration, Stage 05 production rollback, or any trained capability. A passing synthetic suite cannot unlock OF-001, replication, later curriculum, final evaluation, or publication.

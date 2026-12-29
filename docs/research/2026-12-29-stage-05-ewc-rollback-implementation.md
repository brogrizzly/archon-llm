# Stage 05 — synthetic causal rollback and EWC implementation

- **Date:** 29 December 2026
- **Status:** bounded synthetic reference implemented; no Archon model integration
- **Review branch:** `research/2026-12-29-stage-05-ewc-rollback`
- **Source checkpoint:** `bc68ea37fede6cd99c2a47e93d788b69afc6ac29`
- **Remote main at start:** `6c023c3fbbd3a05612ca4f32007401437a6b2b96`
- **Local preservation checkpoint:** `98bc1df0c81145e8d19459bd6b7b538c0db6a4cb`

## Scope and result

This implementation exercises Stage 05 mechanics with two-coordinate synthetic
fixtures only. It does not load, update, export, or infer with Archon weights;
does not read Archon train, validation, or held-out data; and does not modify the
website, training runner, workflow definitions, AMC gates, or private G4LO code.
The local in-process `ToyAuthority` is a replay-resistant test double within one
process, not trusted owner authentication or an execution authorization.

The named research branch was fetched and confirmed at the user-supplied
checkpoint `bc68ea37...`, directly based on remote `main` at `6c023c3f...`.
The workspace began clean on local `main` at `98bc1df0...`, three commits ahead
of remote `main` due to unrelated dependency/build records. A local checkpoint
ref preserves that checkout; this review branch was created from the named
research checkpoint and does not include those unrelated commits.

The 28 December Stage 05 reference and its 14 tests were reviewed on
`review/2026-12-28-research-infra-84` (`22a8eef6...`). Its isolated tests passed
14/14 in a temporary detached worktree. That branch, PR #12, and its workflow
changes were not modified or merged. This implementation carries forward the
integer-tick uncertainty example and boundary semantics in a new isolated
module, alongside the additional complete-state and EWC fixtures.

## Implemented mechanics

### Complete state and causal rollback

`archon/stage05_ewc_rollback.py` defines a completed-optimizer-step checkpoint.
Its canonical state includes:

- exact little-endian F64 parameter, Adam `m`, Adam `v`, and gradient-accumulator
  bytes; optimizer count and pinned optimizer configuration;
- scheduler step, current rate, and decay rule;
- RNG seed/state, sampler state, data manifest/split/cursor, and fixed patcher
  configuration;
- immutable base parameter bytes plus their SHA-256 and the active event
  lineage.

Canonical JSON sorts ASCII keys, permits only safe integers, booleans, null,
ASCII strings, arrays, and objects, and rejects duplicate keys, floats,
noncanonical encodings, invalid UTF-8, and negative zero. Binary floating-point
state is represented as lowercase hex over exact little-endian bytes. RNG
integers use fixed-width hex. Digests are domain-separated and bind the
transition inputs and parent-state hash; replay independently recomputes the
complete post-state hash.

Candidates are computed in isolation. Commit rechecks the current parent,
candidate digest, uncertainty gate, optional Fisher-risk gate, and exact
synthetic receipt. Snapshot restore reconstructs the entire state from canonical
bytes and verifies its digest. Rollback requires a registered snapshot from the
same immutable base whose active lineage is a prefix of the current lineage.
The restored state is exactly that snapshot; history remains in immutable
transition/rollback records. A discarded descendant is rejected and must be
re-executed from the restored ancestor. Attempt and uncertainty accounting
remain outside the restorable model-state snapshot.

This is in-memory deterministic replay only. It does **not** implement durable
prepare/commit storage, crash recovery, cross-process/cross-device replay,
external expected-head retention, signatures, or authentication.

### Stage 05 uncertainty gates

The carried-forward scalar fixture uses exact integer ticks of `10^-6`:

$$d_i = w_{after,i} - w_{before,i}, \qquad
u_{\Delta,i}=u_{before,i}+u_{after,i}, \qquad
U(C)=\sum_{i\in C}u_{\Delta,i}.$$

It requires `abs(d_i) > u_delta_i` and recomputes the full candidate sum against
the registered ceiling. Opposing signed changes do not cancel uncertainty.
Individual equality fails; equality at the cumulative ceiling passes that gate
only. The original synthetic example is reproduced: patch 001 has `+15,748`
ticks and `1,700` uncertainty ticks; patch 002 has `-10,000` and `3,800`.
The candidate sum is `5,500 > 5,000`, so patch 002 is rejected while patch 001
remains active. A boundary control at `5,000` passes; `5,001` fails.

For the full-state experiment, the separate uncertainty recurrence is

$$B_t = L_t B_{t-1} + u_t.$$

The fixed toy certificate uses `L=1`, `u=0.0001`, and the metric
`toy-parameter-l2-error-bound`; `B` advances for all 12 attempts, including
updates later rolled back. A missing, malformed, nonfinite, or mismatched
certificate fails closed. The fixture's `L` and `u` are assumptions supplied by
the test, not independently certified global bounds.

### EWC and risk metrics

For the synthetic new-task loss, the standard diagonal EWC objective and actual
gradient contribution are:

$$\mathcal L(\theta)=\mathcal L_{new}(\theta)+
\frac{\lambda}{2}\sum_iF_i(\theta_i-\theta_i^\star)^2,$$

$$\frac{\partial\mathcal L}{\partial\theta_i} =
\frac{\partial\mathcal L_{new}}{\partial\theta_i}
+\lambda F_i(\theta_i-\theta_i^\star).$$

The fixed toy anchor is `theta*=(0,0)`. The diagonal Fisher proxy is the mean
squared score for a fixed unit-variance Gaussian toy observation model:

$$F_i=\frac1N\sum_j\left(\frac{y_{j,i}-\theta_i^\star}{\sigma^2}\right)^2,
\qquad \sigma^2=1.$$

This produces `F=(0.0625, 0.0625)` from the synthetic prior-task training
fixture. It is not an Archon Fisher estimate or a certified forgetting bound.
The standard EWC penalty is distinct from the proposed per-update proxy

$$R_t=\frac12\sum_iF_i(\theta_{t,i}-\theta_{t-1,i})^2$$

and anchor-relative proxy

$$R_t^{anchor}=\frac12\sum_iF_i(\theta_{t,i}-\theta_i^\star)^2.$$

The rollback arms apply the predeclared per-update `rho=0.003` gate and then
check a fixed prior-task validation-loss ceiling of `0.16`. Neither proxy
certifies retention.

## Four-arm toy comparison

The fixed experiment uses seed `20261229`, a two-coordinate toy state, AdamW
(`lr=0.05`, `beta1=0.9`, `beta2=0.999`, `epsilon=1e-8`, zero weight decay),
12 attempts per arm, two synthetic tasks, and independent fixed training and
synthetic validation fixture digests. The prior-task anchor is the analytic
minimizer of its fixed squared-loss fixture; the code does not run an Archon
training job. A/B/C/D share the same initialization, new-task sample order,
optimizer, attempt budget, uncertainty rule, and validation fixtures:

| Arm | Method |
|---|---|
| A | AdamW baseline |
| B | AdamW plus standard EWC (`lambda=4`) |
| C | AdamW plus deterministic snapshot rollback |
| D | AdamW plus EWC and deterministic snapshot rollback |

| Arm | Attempts | Retained updates | Rolled back | Gate rejects | Prior validation loss | New-task validation loss |
|---|---:|---:|---:|---:|---:|---:|
| A | 12 | 12 | 0 | 0 | 0.3503863165 | 0.1096818654 |
| B | 12 | 12 | 0 | 0 | 0.3367606230 | 0.1176994660 |
| C | 12 | 7 | 5 | 0 | 0.1425829608 | 0.3088291689 |
| D | 12 | 7 | 5 | 0 | 0.1414641148 | 0.3106229660 |

These are descriptive outcomes from one declared seed. B modestly lowered the
prior-task loss relative to A while increasing the new-task loss. C and D
retained a lower prior-task loss by restoring five candidates each, with a
substantially higher new-task loss. This fixture does not establish that any arm
is better, that EWC prevents forgetting, or that rollback improves a real model.
Exact-answer correctness and abstention are not defined for this regression
fixture (`N/A`), not zero. No correctness-per-joule result exists.

Each arm's external uncertainty budget reached `0.0012`, including after
rollback. Candidate commit validation ran 12 times per arm. Canonical snapshot
bytes captured were `19,183` for A/B and `18,437` for C/D. These are serialized
fixture snapshot bytes, not peak memory. Three repeated whole-experiment
headless-host timings were `714,912,203`, `773,457,486`, and `736,905,595 ns`
(median `736,905,595 ns`, range `714,912,203–773,457,486 ns`). They are one
host's synthetic execution measurements, not a device benchmark.

The canonical evidence-object digest is
`sha256:b1ae2e7e7ffb6e2884b795e31039e263da4a1f485f9799f6e637c30c41280506`.
The detailed JSON contains fixture hashes, state and transition digests,
per-attempt outcomes, and explicit zero model counts. The evidence artifact has
no prompts or raw model outputs. `energyJoules` and `correctnessPerJoule` are
both `null`; physical validation is false.

## Verification and protected inputs

The new targeted suite passed **19/19** tests:

```text
./.pythonlibs/bin/python -m py_compile archon/stage05_ewc_rollback.py archon/tests/test_stage05_ewc_rollback.py
./.pythonlibs/bin/python -m unittest archon.tests.test_stage05_ewc_rollback -v
```

The separate 28 December reference suite passed **14/14** tests on its existing
review branch:

```text
./.pythonlibs/bin/python -m unittest archon.tests.test_stage05_uncertainty_reference -v
```

Coverage includes canonical parsing and digests, float inverse drift, full vs.
parameter-only Adam restoration, complete-state hashes, stale lineage and
descendant re-execution, exact snapshot rollback, interrupted in-memory
prepare/commit boundaries, one-time scoped synthetic receipts, uncertainty
recurrence/ceilings, EWC objective and gradient, Fisher estimation, risk gates,
the prior integer-tick example, deterministic four-arm results, privacy fields,
and null energy.

During implementation, focused tests first exposed unsigned-RNG serialization
and noncanonical floating-point JSON assumptions; these were replaced with
fixed-width integer hex and a restricted canonical JSON profile. After the
training/validation fixtures were separated, one expected rollback count was
corrected from six to the observed deterministic five in each rollback arm.
The final run passed without reducing the test scope.

Before/after SHA-256 comparison covered **217** tracked frozen inputs across
model checkpoints/tokenizers, corpus and evaluation data, research records,
PDFs, and website evidence. The protected-input manifest's aggregate digest
was `4a0821dc92835fc461d5b026abc0c58a025c4313dc227f7bc31b7a8b343c3f73`; all
217 tracked inputs matched after implementation. The pinned research addendum
SHA-256 is
`cffe6c218918c3fb13f73bdf872df53ecb5e19d8600d9663faca3aec92d47df6`.

This implementation ran no root `pnpm run test`, root build, model evaluation,
training, export, inference, Archon held-out evaluation, database operation,
deployment, or publish. No dependency was added. During the session the managed
environment independently started its existing **Website-only** workflow. Its
logs show site typecheck, static regression checks, portal build, and offline
package creation completed; existing public model inputs were hash-verified
read-only, with no export or model-file writes. Vite emitted existing script-tag,
runtime-CSS, and large-chunk warnings. Build-generated `dist` and offline ZIP
outputs are ignored; no website source file was changed by this implementation.
No model-evaluation, training, full-root, or release workflow started.

The managed deployment log also records an application-process startup at
`2026-12-29T13:01Z`: startup checks returned 500 from `/` and `/api` while
servers were starting, then `/api/healthz` returned 200. This implementation
did not invoke deployment or publish, and the log does not identify what
triggered that managed startup or establish that a live release changed.

After the initial local checkpoint, the owner independently confirmed `main`
at `6c023c3f...`, the research branch at `bc68ea37...`, and a successful
publication identified by deployment ID
`9e35e38b-3156-4ab1-a7c5-cbffeb398897`. That confirmation does not establish
the origin or timing of the earlier managed startup. Read-only checks found no
GitHub Actions workflow definitions, repository hooks, existing workflow runs,
or push/PR workflow runs for this branch. `.replit` configures the Project
button to run Website-only; model and deployment preflights are separate
manually named workflows. Replit's documentation does not describe a
GitHub-push/PR-triggered workflow or deployment; opening a PR does not merge or
deploy. Current deployment metadata reports an active published site with a
successful build; it does not expose a separate in-progress deployment field.

The branch was then pushed normally to
`1a89fefc50039fea530aae8918c5a7fcbc6a1bdb`, and separate draft PR #14 was
opened at https://github.com/brogrizzly/archon-llm/pull/14. The remote `main`
remained `6c023c3f...`; PR #12 remained open and unchanged. No merge, deployment,
or publish was performed. The managed Website-only checks and ambiguous startup
log remain recorded as limitations, not evidence that this research branch
caused a deployment.

## Limits and next gates

- The synthetic authority does not authenticate an owner or protect against a
  process that can rewrite memory. Hashes provide consistency checks, not
  signatures, identity, confidentiality, or tamper-proof storage.
- Rollback/replay is an in-memory synthetic reference, not durable crash-safe
  recovery. No transaction storage, external monotonic budget service, or
  independently enforced worker-tree resource containment is present.
- One fixed seed and tiny two-coordinate fixtures are not statistical evidence.
  The Fisher diagonal and uncertainty inputs are synthetic assumptions. They do
  not certify forgetting, global drift, model quality, or safe execution.
- Physical device behavior, iPhone/Safari, VoiceOver, battery, thermal behavior,
  and joules remain unknown. No Archon optimizer step, inference call, or
  held-out read occurred.
- AMC-001 and AMC-002 remain unauthorized. No training seeds were activated,
  no parameter scaling or 26,400-step continuation occurred, and no private
  G4LO implementation was exposed.

The next research gates are distinct:

1. A trusted owner authorizer bound to the exact registered action, state head,
   and candidate digest; the in-process test double does not authenticate anyone.
2. Operating-system-enforced aggregate resource limits covering the complete
   worker tree; application-level accounting is not containment.
3. A separately reviewed durable prepare/commit/recovery design with
   interruption evidence.

This synthetic lab satisfies none of those gates and does not authorize a model
experiment.

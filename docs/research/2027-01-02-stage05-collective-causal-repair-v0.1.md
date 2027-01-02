# Archon Stage 05 — Collective Causal Repair
**S05-CCR-001 / v0.1-draft · 2027-01-02**  
**Status:** unexecuted synthetic research proposal, not a result or production authorization.

## Hypothesis
A peer with compatible verified ancestry may provide an operation or weight delta that restores an accidentally degraded capability while retaining recipient-specific learning, under hard uncertainty, retention and resource constraints. A network advantage must beat the best available local alternative; local rollback may win.

## Boundaries
Three synthetic peers A/B/C share SHA-256-identified base W0. A fourth candidate is represented by incompatible, tampered or revoked payloads (not a live node). Use 2×2 and then 4×4 with explicit cross-block coupling. The G4LO implementation remains private; its 1–11 participant admission rule is not a mathematical limit and does not establish runtime count equivalence. R4, frozen artifacts, held-out restrictions and training authorization unchanged. No real optimizer, network, model, or hardware gate is exercised.

## Mathematical setup
Use exact rational arithmetic as oracle. W0=I. T is identity with T[1,0]=1, S has S[0,1]=2 (4×4 also S[2,1]=1), D has D[1,0]=-1, R has R[1,1]=2 (zero-based indexing).
A=T W0; C=T W0 C_extra where C_extra[0,1]=1. B clean=T W0 S R. B damaged=D T W0 S R.
Target: first column matches clean reference; retention: second column matches clean reference; full residual: Frobenius distance to independent closed-form reference. Exact squared errors are reported.
Noncommutativity is tested through TS != ST. The 4×4 case adds an explicit lower/upper block coupling; it is not a neural network.

Peer blend: W_trial = W_damaged + alpha*(W_A-W0) + beta*(W_C-W0).
Fixed coefficient grid {0,1/2,1}², norm-square ceiling 16; the exact target, retention and full residual gates must all pass. No tuning against model holdout. A diagnostic closest candidate cannot be activated when any gate fails.
The inner general research objective may optimize forgetting, retention, displacement, numerical uncertainty and calibrated energy/memory proxies. The outer Stage 05 gate remains independent, fail closed, and requires compatible units, registered scales, an SPD metric and known mandatory telemetry. No arbitrary reinterpretation of G4LO coordinates.

## Five comparison arms
1. Fixed peer linear blend (may fail).
2. Peer-assisted causal replay of a compatible target operation and recipient specialization.
3. Local rollback/replay (baseline).
4. Donor checkpoint replacement (may lose specialization).
5. Clean recomputation from W0 (reference; not model retraining).
The fixture assumes local records are available. Peer replay reuses recipient-specific operation provenance. It cannot establish a network advantage. A later registered availability experiment should remove access to local recovery artifacts, distinguish unavailable from corrupt, and meter peer transfer plus recomputation fairly.

## Security and privacy
Validate source and recipient lease, base/shape, payload derivation, capacity, missing ancestry, transitive source revocation, and immutable event ancestry. Revocation and accidental damage are distinct. Reject a revoked ancestor before candidate evaluation; preserve historical records. This toy ledger lacks signed identity/authorization, concurrent writes, durable storage, independent audit and data-level causal attribution. Fresh operations require independent proof and authorization in a real implementation; they cannot bypass revocations by relabeling. Sharing weight deltas is not private by default. Exact data unlearning requires equivalence to a specified clean reference under a defined protocol; SISA is one possible approach, not a necessary one.

## Resource accounting and verification
Report squared exact errors, candidate grid count, replay matrix multiplications and total ledger matrix multiplications. Count raw F32 (4N), INT8 (N), INT8+F32 scale (N+4) separately; metadata, transport, verification and checkpoint overhead are not included. Fixed INT8 scale 1/16 with out-of-range rejection; subquantum probe tests representability. Physical energy, peak RSS, network bytes and timing are unknown, never zero; no hardware claim. A later experiment must count search arithmetic, hashing, serialization, rejection, transfer and retries, use measured joules, peak memory and consistent inclusion scope, and compare to local rollback and clean recomputation. No total advantage claim from partial counters.

## Acceptance plan (pending)
- Syntax check; run in independent fresh processes after approval and compare full canonical digests.
- Independent exact oracle matches clean and both replay paths for each size; damaged state not equal.
- Explicitly characterize blend failure or success without relaxing individual eligibility gates.
- Negative tests: stale donor, stale recipient, excessive norm, altered payload, missing ancestry, revoked ancestor, transitive peer-source revocation.
- Confirm noncommutativity and cross-block effect; quantization error and range reporting; no inferred hardware numbers.
- Require separate availability and instrumentation tests before claiming any network advantage; synthetic mathematical eligibility is not deployment permission.

## Existing project context
Stage 05 v0.3.1, S05-MAT-002/S05-MAT-004, Jan 2 candidate review v0.2 plan, and AMU-001 proposals remain separate; this draft adds no proven capability.
Related prior research: McMahan et al., Federated Learning (2017), https://proceedings.mlr.press/v54/mcmahan17a.html ; Ilharco et al., Editing Models with Task Arithmetic (2023), https://arxiv.org/abs/2212.04089 . These are related lines of work, not evidence that CCR works.

**Verification status:** source syntax parsed only; no fixture execution, training, held-out access, or deployment. No GitHub change in this draft.

## Owner's clarification — reciprocal self-healing

The research intent is not a central "healer" or automatic sharing of all parameters. Each eligible runtime may both repair itself from its own verified history and propose recovery material to compatible peers; each recipient remains sovereign over acceptance. The network may preserve capabilities across independently evolving runtimes. Shared learning and collective repair are related but distinct from local rollback. A runtime that loses a capability may request bounded repair from one or more peers; a formerly repaired runtime can in turn assist another, subject to fresh authorization, compatible state and revocation checks. No peer is presumed healthy merely because it has a matching base or a majority vote.

The network hypothesis is falsifiable: under matched capability, retention, precision, privacy and availability constraints, reciprocal recovery should exceed the best available local baseline in useful recovery per total network resource cost, or recover a capability unavailable locally within the same registered budgets. A failure, higher cost, negative transfer or no advantage is a valid outcome. Shared data/gradient access, propagation of faulty updates, correlated failures, revocation convergence under partitions, incompatible model architectures, and unavailable recovery sources are open problems. If authority, current exclusion policy, applicable lineage, uncertainty, or required resource telemetry is unknown, defer or reject activation. The ledger is provenance, not proof of correctness. Do not restore intentionally excluded information. No autonomous cross-runtime parameter overwrite.

**Research shorthand:** distributed intelligence, collective resilience, individual sovereignty.

### Worked paper example (not executed)
For the dimensionless 2×2 case, the specified clean matrix is [[1,4],[1,6]], while the damaged matrix is [[1,4],[0,2]]. Applying A's base-relative delta [[0,0],[1,0]] would restore the first column but leave a second-column residual of 4, hence squared full residual 16. The local and peer replay arms are expected to reconstruct the clean matrix by explicit transforms instead. These are algebraic expectations, not observed harness results. In 4×4, the extra S[2,1]=1 produces the additional clean second-column entry 2.

### GitHub checkpoint scope
Parent: `95263dc32220be0c827aafaf08d68a7fd75e1941` (existing Stage 05 candidate review). Observed main: `8432e233915a04c3a2cdfe6a5fa443757644316d`. This branch adds the [archived exact draft source](artifacts/2027-01-02-stage05-ccr-v0.1/s05_ccr_lab.py) and [hash manifest](artifacts/2027-01-02-stage05-ccr-v0.1/sha256-manifest.json). See the adjacent [v0.3.1 proposal](2027-01-02-stage05-resource-bounded-reversible-learning-v0.3.md), [matrix lab](2027-01-02-stage05-synthetic-matrix-lab-v0.1.md) and [candidate review](2027-01-02-stage05-matrix-candidate-review-v0.2-plan.md). No source changes to them. No site or README change, no CI integration, and no training authorization. The draft source is unchanged from the saved review copy. Python syntax was parsed in the prior draft session, not executed; this checkpoint verifies bytes/tree only. Source uses assertions as synthetic checks, not production gates. Acceptance results are null.

Deferred, separately authorized reproduction command (NOT executed):

```sh
PYTHONDONTWRITEBYTECODE=1 python3 -B docs/research/artifacts/2027-01-02-stage05-ccr-v0.1/s05_ccr_lab.py
```

Run twice in fresh processes with identical pinned Python/environment, without optimized assertion removal. Record exits, full canonical outputs/digests, compare independent oracle and failures. Add independent negative cases for malformed shapes, source/exclusion closure, lease changes, concurrent/replayed proposals, unknown or exhausted resource limits, and local recovery unavailable before any integration. This is not a complete acceptance suite and no test count is claimed.

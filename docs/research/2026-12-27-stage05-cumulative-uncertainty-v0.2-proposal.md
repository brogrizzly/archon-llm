# Stage 05 — cumulative uncertainty and deterministic rollback

**Research proposal:** v0.2.0 (2026-12-27)  
**Disposition:** PROPOSED / NOT IMPLEMENTED / NOT EXECUTION-AUTHORIZED  
**Reviewed GitHub main:** `6db5e748c2baed794b738dbeba1bcf9eba3350df`  
**Scope:** new, isolated analytical fixture and event contract only. No model weights, training, inference, held-out access, website changes, or production authorization. Physical validation: false; energy, timing, thermal and memory results: null.

## 1. Problem and source review

The existing [Stages 01–07 specification](archon-backpropagation-stages-01-07-v0.1.md#stage-05--proof-gates-approval-activation-and-rollback) and [Lab v0.1](../backpropagation-lab-v0.1.md) establish a two-value F32 analytical patch exercise. The [implementation](../../lib/archon-inference/src/backprop-patch-research.ts) and its [tests](../../lib/archon-inference/test/backprop-patch-research.test.ts) have the following source-reviewed properties:

- Stage 04 hashes little-endian F32 payloads and sorted-key manifest metadata, copies payload bytes defensively, checks masks/scope and composes in canonical patch-ID order with Math.fround after each addition.
- Stage 05 computes baseline, solo and composed toy losses; requires exactly two patch artifacts and explicit local approval; prepares then atomically swaps the in-memory active list. Recovery restores the pre-activation list; rollback restores the previous active list rather than subtracting deltas. The existing tests contain assertions for all of those behaviors, including nonzero base byte integrity. These are historical tests, **not rerun here**.
- The current event type contains sequence, kind, patch IDs, detail and base hash; it does not contain event digests, parent links, an uncertainty budget, a revision/CAS ledger head or a replay-verifiable approval binding.
- The current promotion checks passing proof, base and patch IDs; it does not compare proof-bound payload/manifest digests. Different bytes with the same IDs are a proposed regression test, not an observed exploit. Recovery and rollback construct a restored list even when base verification is false; the new contract must quarantine on a base mismatch instead of reporting a successful restore.
- The existing proof requires precisely two patches and promotion replaces the active list. A one-patch activation followed by a second proposed addition is **not** a supported v0.1 transition. Do not alter the paired proof or silently reinterpret it. Create a separate sequential scalar fixture with its own version and controls; a future two-weight adaptation requires a separate spec.
- The scalar value 0.42 and deltas below are illustrative, not the existing two-weight base (2,1), not the 94,528-parameter pilot, and not measured uncertainty. Stage 06 distinguishes INT8 storage from dequantized F32 compute and does not implement quantized-patch activation/rollback.

The user's supplied decision-record concept names proposal_digest, base_state_revision, instance, schema_version, ledger_head and approval. This proposal uses camelCase wire equivalents. The exact cited white-paper edition was not available for independent verification in this review; no white-paper conformity claim is made. The signed delta means algebraic positive/negative displacement, not a cryptographic signature.

**Falsifiable hypothesis:** on fixed synthetic fixtures, an independent replay of a hash-linked event stream will reconstruct the same active/pending state and reject an over-budget candidate, without changing baseline bytes, even for reordered object keys and injected stale/invalid events. A passing uncertainty gate alone does not imply a passing task/retention proof, model improvement, numerical stability or security.

## 2. Arithmetic and units

For one dimensionless coordinate and each analytical patch i, define nominal signed delta d_i = w_after - w_before. Let u_before and u_after be nonnegative **absolute worst-case** error bounds in the same units; u_delta = u_before + u_after. The difference error is bounded by the triangle inequality. Across the candidate active set C, U(C) = sum(i in C) u_delta_i. This is conservative without an independence assumption; the bounds must themselves be valid, not standard deviations or observed tolerances taken as guarantees. Correlation cannot justify cancellation. If uncertainty provenance is missing or not a valid bound, reject. Do not silently use root-sum-square, average, or signed cancellation.

Require |d_i| > u_delta_i for every proposed nonzero coordinate and U(C) <= B for the candidate set. Equality at the per-patch gate fails; equality at the cumulative ceiling passes that gate only. Recompute from the whole exact candidate set (not from event-supplied totals); repeated attempts do not increase active uncertainty, and removing patches decreases it only by recomputation. Attempt/work counters remain monotonic, including rejected and interrupted work.

For this v0.2 fixture only, use exact integer ticks of 10^-6 dimensionless units, safe signed integers, explicit nonnegative bounds, and checked safe additions/subtractions; do not round float data silently into this representation. All event numeric weight and uncertainty fields are ticks, not IEEE F32 bytes. Require exact difference consistency and reject negative-zero lexical input, noninteger, nonfinite, overflow, missing or unknown values. A later F32 integration must account for exact decoded payload and accumulation rounding in its uncertainty proof (and reject unbounded error); it cannot treat these decimal examples as the actual F32 bits. No vector-wide aggregation is authorized by this proposal.

### Worked example (synthetic)

| Item | Before | After | Signed delta | uBefore | uAfter | uDelta |
|---|---:|---:|---:|---:|---:|---:|
| 001 | .420000 | .435748 | +.015748 | .000500 | .001200 | .001700 |
| 002 | .435748 | .425748 | -.010000 | .001200 | .002600 | .003800 |

Both individual gates pass. With B=.005000, active U=.001700, proposed U=.003800, candidate U=.005500 > B. Reject 002 without ever activating it; active list remains [001]. Net nominal candidate displacement is +.005748; it does not cancel uncertainty. A subsequent explicit toy rollback to the previously verified empty list restores .420000 and U=0.000000. Rejection alone does not require rolling back a still-valid patch.

For the proposed synthetic behavior control, use squared target loss (w - .44)^2 and absolute baseline drift <= .05; candidate loss must not exceed baseline loss and approval remains independent. For a restore proof use snapshot/base integrity and retention against the baseline, not an improvement requirement. Count one validation bundle for a proof that reaches these behavior checks; 002 fails uncertainty before a behavior bundle, so the illustrative trace charges two bundles (001 and restore). Pin these fixture-specific criteria and a maximum of 16 attempts / 16 validation units in the policy; other admission/integrity work is not measured by those counts.

Baseline for this fixture is the immutable canonical JSON integer weight record (not pilot bytes); hash its actual bytes. No claim that the existing F32 rollback has been newly exercised. A future F32 implementation must retain the raw little-endian base digest and exact payload identity.

## 3. Proposed event schema (wire contract v0.2.0)

This is a versioned field/type contract, not a deployed JSON Schema validator. Unknown fields, unsupported versions and missing required fields reject. Each event is an object with exactly the following fields; nullable fields are present with null when inapplicable. Arrays are bounded (max 16 patch refs, max 8 parents, max 128 events in this fixture), IDs are ASCII bounded (1–64 characters, [A-Za-z0-9._-]), digests are sha256: followed by 64 lowercase hex digits. A session reaching its limit stops admission; do not evict history or silently truncate. Reserve space for terminal/recovery evidence before preparing an activation.

| Field | Type / contract |
|---|---|
| eventId | digest of canonical event body without eventId |
| sequence | positive safe integer, genesis = 1, increases by one |
| parentEventIds | distinct prior digests, first is ledgerHead except genesis; remaining causal references sorted lexicographically |
| timestampUtc | fixed ASCII UTC YYYY-MM-DDTHH:mm:ssZ, valid date; evidence only, not ordering or authority |
| stage, instance, schemaVersion | exact stage-05-patch-rollback, stage05-scalar-uncertainty-fixture, 0.2.0 |
| ledgerHead | previous committed event digest; null only at genesis |
| action | OPEN, PROPOSE, PROOF_CHECK, APPROVE, PREPARE, ACTIVATE, REJECT, RECOVER, ROLLBACK |
| baseState | exact {baseStateRevision, baseWeightsSha256, storageFormat, computeMode}; this fixture uses toy-scalar-ticks-v1, actual immutable hash, INTEGER_TICKS, INTEGER_TICKS |
| policyDigest | digest of frozen fixture/scope/budget/tick scale and proof/counter policy; unchanged within session |
| proposalDigest | digest or null; binds baseState, instance, schemaVersion, policyDigest, scope, exact candidate ordered patch refs and proposed arithmetic; never a hash of an approval that refers back to it |
| patch | null or {patchId,targetWeightId,artifactDigest,wBefore,wAfter,delta,uBefore,uAfter,uDelta,exceedsUncertainty}; values in ticks; targetWeightId = toy.w0; artifactDigest binds immutable patch body excluding itself |
| activeBefore, candidate, activeAfter | arrays of {patchId,artifactDigest} in canonical ascending patch ID order; references must resolve to immutable admitted artifacts; candidate null only for OPEN |
| uncertainty | {activeUDelta,proposedUDelta,candidateUDelta,restoredUDelta,maxAllowedUDelta} ticks; restoredUDelta null unless successful restore; invalid/noncomputable derived values null, never zero |
| gateCheck | {status,failClosedReason,proofDigest}; status PASS/FAIL/NOT_APPLICABLE; reason is null for PASS/NOT_APPLICABLE; proofDigest nullable; binds exact ordered artifact bytes, fixture/thresholds, base/revision and policy |
| approval | {approved,mode,isProofGate,approvalEventId,approvedProposalDigest,approvedProofDigest,approvedLedgerHead}; approved boolean, mode lab-toy-approval or none, isProofGate always false; references nullable; APPROVE itself has approvalEventId null, later actions reference it |
| rollback | null or {targetEventId,removedPatchIds,rejectedPatchIds,restoredWeight,baseHashVerified,baseWeightsModified}; target is a prior verified snapshot; baseWeightsModified always false; restoredWeight null if verification fails |
| counters | {attempts,validationUnits}; nonnegative safe integers, nondecreasing and policy-bounded |

Approval is an explicit local button action scoped to the exact candidate, proof, policy and ledger head, not authenticated owner identity. APPROVE records the head it observed (the previous PROOF_CHECK); PREPARE must follow that approval directly and ACTIVATE must follow PREPARE directly, with the same bindings; no interleaving changes, no duplicate consumption. Rollback approval binds an independent restore proposal/target and the current head; no implied execution authority. No raw prompts, completions, private implementation, secrets or model tensors in events.

### Required transition semantics

- OPEN verifies a pinned immutable toy baseline and policy, starts empty active set; no approval. PROPOSE adds a tentative candidate without changing active state, verifies IDs/bytes/precision/scope/head and records the proposed digest.
- PROOF_CHECK recomputes budget and uncertainty plus independent toy behavior/retention and existing relevant safety gates. A failed check must be followed by a REJECT with a stable reason, e.g. CUMULATIVE_UNCERTAINTY_EXCEEDED; no approval or prepare permitted. Early admission failures can append a REJECT against the actual current head, with invalid derived fields null. Untrusted malformed bytes must not be canonicalized into a trusted proposal; minimal rejection metadata only.
- APPROVE requires passing exact proof; PREPARE stores candidate and previous verified snapshot in memory; ACTIVATE atomically commits active set plus event only if all bindings and base remain valid. Revalidate pending data immediately prior to swap. Stale head, duplicate activation, missing/wrong proof, same ID/different artifact, unsupported scope or missing authority fail closed.
- RECOVER discards pending work after interruption and restores the exact pre-prepare set, after verifying base, artifacts, snapshot and replay. ROLLBACK requires explicit separate toy restore approval, verified target snapshot, and reconstruction from immutable base and sorted retained patches (never subtract). Do not rewind head or counters. Repeated rollback to same target is a no-op rejection, not a toggle. On failed base/snapshot verification, quarantine the session, clear pending activation, refuse effective-weight use and record failure (do not claim restored weights). No success event on failed validation.
- One authoritative linear sequence per in-memory instance. Additional parent IDs document causal dependencies, never fork/merge authorization. Each parent must exist earlier in the same instance and match the referenced action/context; reject cycles, missing, future, duplicates or cross-instance references. Replay begins at known genesis and revalidates all hashes, transitions, immutable artifacts and counters; state is not trusted from exported fields. An append must compare the observed head with current head and atomically swap event+state. On stale contention, reject candidate; if logging that rejection, use current head and record attempted stale digest as causal/diagnostic metadata only if valid prior parent. No cross-tab durability or crash-safe storage is claimed.

### ROLLBACK example (illustrative JSON template, not a valid hashed event)

The prior REJECT for patch-002 is the ledger head's ancestor; approval of the restore proposal intervenes. Angle-bracket digest tokens must be replaced by actual computed digests; sequence and counters are hypothetical, not measured. The target OPEN event is the verified empty snapshot. Previous activation and rejection are causal parents in addition to the immediate approval (sort secondary parents by actual digest).

```json
{
  "eventId": "<computed-event-digest>",
  "sequence": 13,
  "parentEventIds": ["<restore-approval>", "<activation-001>", "<rejection-002>", "<open>"],
  "timestampUtc": "2026-12-27T16:17:00Z",
  "stage": "stage-05-patch-rollback",
  "instance": "stage05-scalar-uncertainty-fixture",
  "schemaVersion": "0.2.0",
  "ledgerHead": "<restore-approval>",
  "action": "ROLLBACK",
  "baseState": {
    "baseStateRevision": "toy-scalar-ticks-v1",
    "baseWeightsSha256": "sha256:0e33c4a9f2cd3e7eca1ff6cc654205792e2fe43755afebf5a30a13493a8dead6",
    "storageFormat": "INTEGER_TICKS",
    "computeMode": "INTEGER_TICKS"
  },
  "policyDigest": "<computed-policy-digest>",
  "proposalDigest": "<restore-proposal-digest>",
  "patch": null,
  "activeBefore": [{"patchId":"patch-001","artifactDigest":"<patch-001-digest>"}],
  "candidate": [],
  "activeAfter": [],
  "uncertainty": {
    "activeUDelta": 1700, "proposedUDelta": 0, "candidateUDelta": 0,
    "restoredUDelta": 0, "maxAllowedUDelta": 5000
  },
  "gateCheck": {"status":"PASS","failClosedReason":null,"proofDigest":"<restore-proof-digest>"},
  "approval": {
    "approved":true,"mode":"lab-toy-approval","isProofGate":false,
    "approvalEventId":"<restore-approval>",
    "approvedProposalDigest":"<restore-proposal-digest>",
    "approvedProofDigest":"<restore-proof-digest>",
    "approvedLedgerHead":"<restore-proof-event>"
  },
  "rollback": {
    "targetEventId":"<open>","removedPatchIds":["patch-001"],
    "rejectedPatchIds":["patch-002"],"restoredWeight":420000,
    "baseHashVerified":true,"baseWeightsModified":false
  },
  "counters":{"attempts":3,"validationUnits":2}
}
```

The earlier REJECT carries status FAIL, failClosedReason CUMULATIVE_UNCERTAINTY_EXCEEDED, candidateUDelta 5500, activeUDelta 1700 and unchanged activeAfter; rollback itself has PASS and null reason. This distinction avoids a failed candidate masquerading as a successful activation. A real sequence has all intervening transitions; template sequence/counters are placeholders for replay-derived values, not a trace. No proof result is implied by the arithmetic example.

## 4. Canonical hashing requirements

The proposed restricted canonical JSON profile uses ASCII-only strings (including keys), no control characters, no duplicate keys, no extensions, only bool/null/safe integer numbers, arrays and plain objects. Reject noncanonical negative zero, lone surrogates, non-integer/exponent lexemes, invalid UTF-8, unknown keys, sparse arrays, unsupported values and numeric overflow at parse/validation. Hash serialization: recursively sort ASCII object keys lexicographically; preserve array order; use JSON escaping for quote/backslash, base-10 integer decimal without leading zero, no whitespace or trailing newline, UTF-8 bytes without BOM. Producers normalize semantic unordered collections (secondary parents, patch refs) before hashing; validators reject incorrect ordering instead of silently changing hashed data. This narrow profile is not a claim of full RFC 8785 compliance. Existing Stage 04 canonical metadata and F32 hashes stay unchanged.

Use domain-separated digests: SHA-256(UTF8("archon.stage05.v0.2:" + type + "\n") || canonicalBytes), where type is event, policy, proposal, proof, artifact or base. Prefix output sha256:. For event hashing omit only eventId (no self-reference); for other records omit only their own digest field, bind every semantic input and reference. No mutable approval flags excluded. A timestamp change alters the digest; deterministic replay consumes recorded timestamps rather than generating new ones. Pin genesis/base/policy and externally retain a known trusted head for comparison. A synthetic reference hash was calculated in this documentation session with Python standard-library hashlib, not the lab: canonical base bytes `{"weightTicks":420000}` with the domain prefix `archon.stage05.v0.2:base\\n` (actual LF) yield `sha256:0e33c4a9f2cd3e7eca1ff6cc654205792e2fe43755afebf5a30a13493a8dead6`. This is a single computed reference vector; cross-language conformance remains untested. A local attacker can rewrite the entire chain; hashes are neither signatures nor authenticated authority, confidentiality or truth, and truncation cannot be detected without an external expected head. Do not call it a tamper-proof or persistent ledger.

## 5. Acceptance criteria (all future, not run)

| ID | Required test / expected result |
|---|---|
| U01 | Recompute 15748/1700 and -10000/3800 independently; second candidate 5500 > 5000, active remains first. |
| U02 | Absolute delta = uncertainty fails, signed negative delta with sufficient magnitude passes; cumulative exactly 5000 passes this gate only; +1 tick fails. |
| U03 | Missing/unknown/negative uncertainty, non-integer, invalid UTF-8, NaN/Infinity, negative zero, overflow, inconsistent fields reject; no partial swap. |
| U04 | Overlapping positive/negative deltas do not cancel uncertainty; recount whole set after replacement/removal; rejected duplicate does not inflate active budget. |
| U05 | Unknown bound provenance or unbounded F32 rounding rejects; uncertainty PASS plus loss/retention, mask, drift or budget FAIL cannot activate. |
| H01 | Independently reproduce canonical bytes/digests with two implementations; key-order change same digest; changed content/approval/payload/type different; duplicate keys rejected. |
| H02 | Corrupt payload, proposal, base, policy, proof, event digest or parent; reject invalid/missing/future/duplicate/cross-instance parents, forked/stale head, wrong genesis, truncation against expected head. |
| A01 | Require toy approval scoped to exact proof/candidate; reject changed payload under same ID, changed policy/revision, stale approval, reused approval, missing proof and duplicate activation. |
| R01 | Successful replay matches direct active/pending state and exact baseline bytes, signed nominal weights, uncertainty and monotone counters; replay does no model work. |
| R02 | Interrupt before/after prepare and before atomic swap; recover previous verified set, no partial activation; deterministic repeated replay. |
| R03 | Reject patch 002 then explicit rollback 001 to OPEN; retain rejection/approval history; verify base and previous snapshot; no subtraction, no counter reset. |
| R04 | Corrupt base/restore snapshot or missing artifact; quarantine, deny effective-weight use, no PASS restore; repeat rollback cannot toggle state. |
| R05 | Cap history/patch counts before work, reserve terminal events, reject stale/concurrent commits and budget overruns, preserve costs of failed attempts. |
| C01 | Existing paired Stage 04/05 and Stage 06 tests unchanged; new serial fixture has no inference-worker/model/training access; no native INT8 or real weight claims. |

Later implementation commands (not executed for this document): `pnpm --filter @workspace/archon-inference run typecheck`, `pnpm --filter @workspace/archon-inference run test`, `pnpm run test`, `pnpm run build`. Document exact counts, errors, commit/build, synthetic input digests, measured vs expected results; do not run any suite that would access restricted held-out data or launch training. Require an independently replayed test vector and negative controls before calling the proposed feature implemented.

## 6. Decision, restrictions and provenance

Documentation-only checkpoint. Existing public source/specification and test assertions were inspected on GitHub; no repository checkout, Replit workspace audit, lab execution, root regression, training, model generation, private-repository inspection, or held-out data access was performed. No runtime test pass count claimed for this proposal. No production deployment/build identity; Git commit supplied by the review branch. External SHA-256 manifest accompanies this proposal (does not hash itself). The prior dated PWA verification requirements still apply to subsequent material website changes; do not merge or deploy this proposal as a code change.

Keep all frozen model, seed and evidence artifacts unchanged; keep the 55-checkpoint/26,400-step continuation locked, final held-out test untouched, AMC-001-OF-001 and all replication runs unauthorized, no parameter scaling, no new dependencies, no private G4LO implementation or production ProofGate integration. See [AMC preregistration](2026-12-20-amc-001-overfit-preregistration.md), [show-your-work standard](2026-12-16-show-your-work-standard.md), and [repository governance](../../AGENTS.md). No inference, safety, correctness, efficiency, energy or novelty claim follows.

Version history: v0.2.0 proposal adds cumulative uncertainty, canonical event/lineage and restore semantics for a new synthetic fixture; leaves Stage 05 v0.1 implementation and historical evidence untouched. “Bounded reversible adaptation” is a working descriptive term, not a claim of novel research or learned adaptation.

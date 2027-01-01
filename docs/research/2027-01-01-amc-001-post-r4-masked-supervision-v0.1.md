# Archon LLM — AMC-001 Post-R4: Masked Supervision & Boundary Alignment v0.1

**Date:** January 1, 2027  
**Status:** Proposed research and future testing; not execution authorization.  
**Theme:** Boundaries & Governance — assimilate before you accumulate.

## 1. Evidence and baseline

R3 (90,560 parameters, seed 55, 500 updates) produced 0/16 strict exact completions and 16/16 separator-inclusive EOS completions on the frozen Levels 1–2 overfit fixture. This is representation-fit evidence, not generalization. The readiness record describes R3 loss per supervised suffix label; inspect its exact label mask before claiming that answer-only supervision is new or that R3 used full-sequence loss.

January 1 reported checkpoints: 24/24 pinned artifacts verified; 95/95 model-free checks passed (29 AMCA, 30 governance, 26 governance/containment, 10 adapter); separately, 18/18 reference transport tests reproduced. These suites overlap and must not be added. A 2 GiB cgroup configuration and zero-swap setting were verified; a disposable 64 MiB synthetic enforcement canary passed. This is not proof of escape-resistant production containment. No actual R4 model calls have been executed. The readiness-sprint reference checkpoint reported by Replit is `bc67da79c5239021a99f544de41de1db47693e81` (not independently checked live for this addendum).

## 2. Frozen R4 experiment — unchanged

R4 is inference only: one final frozen R3 checkpoint, seed 55, CPU FP32, greedy argmax, single thread, eval/inference mode, fresh context per attempt; zero optimizer steps. A = [BOS, UTF8(prompt)], B = [BOS, UTF8(prompt), 0x20]. In direct-byte encoding, BOS=256 and EOS=257. No answer leakage. Exactly 16 attempts per arm, paired in fixture order; fixed denominators, no retries. Existing caps and budgets remain unchanged (64 total tokens, 16 generated tokens including EOS, generic 512-byte cap, proposed wall ceiling 600 s). Strict success requires raw independently determined canonical ASCII integer followed by EOS, with no normalization. The registered clean paired framing result is specifically A strict 0/16, A separator-inclusive EOS 16/16, B strict 16/16. No alternative outcome silently changes this criterion.

## 3. Post-R4 decision matrix

| Observed outcome | Interpretation | Next step (proposed; do not execute automatically) |
|---|---|---|
| A strict 0/16, A separator-inclusive EOS 16/16, B strict 16/16 | Supports framing mismatch on this fixed checkpoint/fixture | Preserve R3; record the registered paired result; prepare independently registered supervision/codec factorial study. |
| B > A but B < 16/16 | Partial framing recovery; residual errors not yet attributable to capacity | Inspect raw digits, EOS, truncation, invalid UTF-8, arithmetic and format separately; audit masks; prepare factorial comparison. |
| A and B both fail (e.g. both 0/16) | Appending one space insufficient | Audit token stream, causal shift, labels, decode stop rules and training objective; single-seed diagnostic proposal before broader study; no scaling. |
| A and B both succeed | Framing is not a necessary condition in this run | Investigate mismatch with R3 and verify exact runtime, weights, scoring and provenance; not a clean registered paired pass. |
| A > B | Appended separator may harm performance | Inspect exact paired changes and boundaries; retain unchanged scorer and original controls. |
| Equal non-extreme scores or B succeeds with discrepant A control | No clean registered causal result | Report paired evidence as observed, investigate control discrepancy; no automatic promotion. |
| Any execution error, cap trip, non-finite output, ledger or integrity failure | Execution invalid/incomplete under registration | Fail closed; retain terminal attempt accounting, fixed denominators and permitted metadata; diagnose before any new separately authorized run. |

An outcome supports a hypothesis only on this fixture and checkpoint; it establishes neither generalization nor model-capacity limitations. No R4 outcome automatically authorizes training or real AMCA V1–V6.

## 4. Mathematical proposal: aligned masked supervision

Let s = [BOS, prompt, separator, answer, EOS, PAD...], x_i = s_i and y_i = s_(i+1). Define m_i in {0,1}; use y_i' = y_i when m_i=1 and -100 otherwise.

L(theta) = - sum_i m_i log p_theta(y_i | x_<=i) / sum_i m_i.

Reject empty supervised-label sets. Mask right padding in BOTH loss arms and ensure the actual causal attention and padding behavior are independently checked; loss masking is not attention masking. The full-sequence objective supervises all valid next-token positions (never padding). The masked objective supervises the explicitly declared suffix only. Exact label-count and alignment tests are required before fitting.

**Boundary distinction:** If the prompt prefix excludes the separator, supervising separator + answer + EOS trains the model to emit the separator first; that may conflict with the strict digit-only scorer. If the prefix includes the separator, supervise answer + EOS and ignore prompt/separator targets for answer-only loss. A separator-inclusive suffix is a different objective from answer-only. Register the framing and target mask together, use identical input streams across loss arms within a codec, and do not remove or strip generated whitespace in the strict scorer. Check whether BPE merges cross the boundary; a token spanning prompt and answer must not be silently counted as answer-only. If faithful boundary alignment cannot be achieved in the pinned codec, document the incompatibility before execution rather than changing the codec after observing results.

## 5. Proposed 2x2 development study

| Codec | Full valid-sequence loss | Aligned answer-only loss (-100) |
|---|---|---|
| Pinned 320-token BPE | F-BPE | M-BPE |
| Direct UTF-8 | F-UTF8 | M-UTF8 |

Within codec, use identical input sequences, fixture ordering, initial parameter tensors for matched seed, model architecture, optimizer, hyperparameters, runtime and comparison checkpoint schedule. Fresh initialization per run; no R3 continuation. Pin codec bytes, source/config hashes, token boundaries and answer-independent prompt construction. Across codecs, record vocabulary/embedding/parameter counts and architecture differences explicitly; do not imply parameter-matched or compute-matched comparisons unless demonstrated. No parameter scaling proposal; any unavoidable codec-dependent parameter difference is a confound to report/resolve before approval.

Development seeds 44, 55, 66; proposed maximum 500 updates per run; 4 x 3 = 12 separate runs and <=6,000 cumulative updates if all are independently registered and approved. A single-seed diagnostic (55) may precede the full study; its separate budget and accounting must be pinned in advance, no extra updates or repeat-until-pass. If no configuration reaches 16/16 strict, report failure at the ceiling. Any early stop schedule and selection rule must be preregistered. Replication seeds 77, 88, 99 and final holdout remain frozen/unread until configuration lock and separate authorization. Keep Levels 3–7 and AMC-002 closed; no 26,400-step continuation.

## 6. Further model-free test plan (proposed)

- [ ] P1: Exact fixture, codec and configuration hash parity; round-trip UTF-8 and BPE, including separator boundaries and invalid encodings.
- [ ] P2: Causal shift oracle for every row, exact raw prefix and no answer/EOS in the prompt.
- [ ] P3: Independently expected full and masked label arrays; right-padding ignored in both; nonempty supervised suffix; no off-by-one EOS or separator targets.
- [ ] P4: Within-codec input/matched-initialization equality; quantify cross-codec parameter and exposure differences.
- [ ] P5: Synthetic loss oracle verifies ignored logits do not contribute directly to masked cross-entropy; changing a valid supervised logit changes the objective; handle all-ignored and non-finite inputs fail closed.
- [ ] P6: Strict scorer reproducibility, independent arithmetic, EOS validity, invalid UTF-8, unexpected separator, truncation and literal raw completion; fixed denominator and errors remain visible.
- [ ] P7: R4 paired decision classifier: all rows of the decision matrix, including both-pass, reversed, partial, equal, discrepant control and terminal error outcomes.
- [ ] P8: Exact registration, authorization, split access denial, one-use durable reservation/settlement, crash recovery, no retries, aggregate containment and exit observability; synthetic verification only until gates allow more.
- [ ] P9: Exposure accounting, seed isolation, no unauthorized optimizer step, immutable baselines, configuration lock, and no unauthorized curriculum unlock.

No proposed test above has been run as part of this addendum.

## 7. Measurement and reporting contract

Record unique examples, input tokens, supervised labels, raw bytes, padding, step count, runtime version/fingerprint, parameter counts, objective denominators, strict complete exact answers /16, arithmetic /16, EOS validity /16, format validity /16, invalid outputs/errors, training/evaluation exposure separately, time and independently verified resource peaks. Keep seed-specific results and paired differences; do not replace failed seeds or change denominators. Energy is null unless physically measured (battery percentage is not joules). No held-out reads or predictions during development. Preserve artifacts and original R3 evidence; report failure as a valid result.

## 8. Authorization and integration

Before any real model work, reconcile exact source revisions/manifest pins and verify the normal gate; require owner authorization on canonical registration, independent replay-resistant attempt authority, supervisor-controlled escape-resistant worker isolation, and exact data scope. Review real R4 results before separately registering any training or AMCA execution. The January 1 production gate remains closed. No weights opened, model loading, inference, training, held-out access, deployment or GitHub/Replit modification was performed to create this addendum.

## 9. Internal provenance

- January 1 R4 execution-readiness report (saved research record); historical R4 prep GitHub `73a6ece7013ceb576a7ae7666f4544e677f91e9d` and governance `fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1`.
- January 1 independent AMCA reproduction report (59/59 standard-library model-free tests, distinct host evidence).
- January 1 Replit readiness-sprint and reference-transport summaries supplied by owner in conversation.
- Post-R4 decision matrix supplied by owner and revised proposal in this conversation. Its bracketed external reference numbers were not supplied with a bibliography and are not treated as verified citations.

Suggested repository destination for later reconciliation: `docs/research/2027-01-01-amc-001-post-r4-masked-supervision-v0.1.md` on a documentation-only research branch. Do not replace earlier records or alter the website/research execution branches without reconciliation.

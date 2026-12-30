# AMC-001 — Foundational Learning Protocol v0.2

**Date:** 30 December 2026 (Pacific time)  
**Status:** Owner-requested research checkpoint; proposals plus verified read-only synthetic preflight; **not authorized for execution**.  
**Source baseline:** GitHub main `f59e4db364d1e6b6b9e83a9e22b35c7cdf29ff3d`. Site/preview build identity: null (no site work).

## 1. Question and boundaries

Can an edge-scale, freshly initialized Archon learn the smallest approved integer task reliably before expanding capacity or difficulty? Hypothesis: answer-suffix supervision and verified causal framing enable a model to memorize the exact 16 registered examples within a strictly bounded run. An authorized candidate failing the complete-answer criterion at its cap falsifies that candidate's learning gate, not necessarily the architecture. Memorization is not generalization. Neither lower loss nor agreement between codecs demonstrates correctness.

The [December 19 AMC-001 proposal](2026-12-19-archon-micro-correctness-tuning.md) defines Level 1 recognition and Level 2 addition. Levels 3–7 remain locked: subtraction, place value, JSON formatting, bounded public G4LO-compatible mathematics (no private implementation), and insufficient information/abstention. The [December 25 hardening checklist](2026-12-25-amc-001-hardening-sprint-checklist.md) also describes a more finely staged *future* ladder (operator distinctions, etc.); this checkpoint preserves the original AMC-001 seven-level labels and records the other ladder as a possible refinement, not an automatic curriculum rewrite.

Historical context, not rerun today: 0/100 exact in the December 16 host diagnostic and December 17 paired pilot; 59/60 unknown prompts got numeric outputs in the latter's step-300 development evaluation. The 221 synthetic rows and 47 focused tests from December 19 are historical. The earlier 395/528 count-task frozen validation was a different experiment, not an AMC score or final holdout. The historical BPE pipeline is 94,528 parameters; the proposed matched direct-UTF-8 candidate is 90,560 under the existing tied 64-wide embedding/head assumption. Verify actual unique trainable counts before any run:

\[
P_{258}=94{,}528-(320-258)\times64=90{,}560.
\]

This is not a new parameter measurement or permission to change architecture.

## 2. Frozen data versus today's illustrative supplement

The original [16-row registered fixture](artifacts/2026-12-19-amc-001/overfit.jsonl) was fetched as exact bytes from GitHub; 3,192 bytes and SHA-256 `046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c` match the registration. It contains recognition 0,1,3,4,5,7,8,9 and eight single-digit additions, all with the existing Q/A framing. It is unchanged. It does **not** contain the illustrative carry example 7+5.

Today's [illustrative JSONL](artifacts/2026-12-30-amc-001-foundational-learning/illustrative-fixture.jsonl) has eight bare-number recognition prompts (0,3,7,9,10,14,25,42) and eight addition prompts (1+1,2+3,4+0,5+4,6+4,7+5,8+9,12+3), with expected canonical integer answers. This adds two-digit recognition, zero identity, carry, and a two-digit operand as *illustrations*. Every row says `illustrative-not-registered` and `training_authorized:false`. The file is not an AMC training split, replacement, benchmark, or approved unseen evaluation; do not add it to a runner or register it implicitly. Independent integer reference:

\[
r(a)=a,\qquad r(a,b)=a+b,\qquad 0\leq a,b\leq99,
\]

with unsigned canonical ASCII decimal serialization. Example: r(7,5)=12. The prompts/answers are dimensionless synthetic integers. Fixture generation, training, generation and scoring remain separate.

The existing [OF-001 registration](artifacts/2026-12-20-amc-001-overfit/registration.json) exact SHA-256 is `64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa`. Its raw bytes contain a duplicate identical `sha256` key under `artifact_inputs.amc_artifact_manifest`. This is a pre-existing pinned JSON interoperability defect; do not normalize or silently amend it. Resolve under a new reviewed registration/digest and strict-duplicate-key policy before any execution if required. No mismatch in the registered file's SHA-256 was observed.

## 3. Shifted labels, masking and loss

Let the codec C frame the exact text as s=C(prompt + ASCII space + answer), including BOS and EOS; prefix p=C(prompt) without EOS. Require s[0:P]=p for P=length(p); BPE may merge byte pieces, so derive the boundary from actual verified prefix IDs, not byte offsets. Let T=length(s)-1, x_i=s_i, y_i=s_{i+1} for 0<=i<T. Right pad to context 64 with valid EOS input IDs and ignored targets. Same inputs and real-position mask in both objectives within each codec. Causal attention requires no future or cross-row dependence; padded sites must not affect real-token results. Masking labels does not remove prompt representations or prevent gradients through them.

\[
m_i^{\mathrm{full}}=\mathbf 1[0\le i<T],\qquad
m_i^{\mathrm{suffix}}=\mathbf 1[P-1\le i<T],\qquad
\tilde y_i=\begin{cases}y_i&m_i=1\\-100&m_i=0.\end{cases}
\]

For batch index b and logits Z in [B,64,V], require N=sum(b,i)m_{bi}>0:

\[
\mathcal L=-\frac{1}{N}\sum_{b,i:m_{bi}=1}
\left(Z_{bi,y_{bi}}-\log\sum_{v=0}^{V-1}\exp Z_{bi,v}\right).
\]

Use numerically stable log-softmax; unit nats per supervised symbol. The direct logit gradient at a supervised site is

\[
\frac{\partial\mathcal L}{\partial Z_{bi,v}}=
\frac{m_{bi}}{N}\big(p_{bi,v}-\mathbf1[v=y_{bi}]\big).
\]

At ignored sites the direct loss contribution/gradient is zero; indirect prompt gradients are expected. Never gather a -100 label as a vocabulary ID. These are math specifications, not new autodiff evidence.

**Worked synthetic example:** bare direct-UTF-8 prompt `7+5`; complete IDs [256,55,43,53,32,49,50,257] (BOS,7,+,5,space,1,2,EOS). Input IDs [256,55,43,53,32,49,50]; shifted targets [55,43,53,32,49,50,257]; full labels same; suffix labels [-100,-100,-100,32,49,50,257] plus 57 padding labels -100. P=4, T=7, N_suffix=4. For illustrative uniform probability 1/258, loss = ln(258), approx 5.553 nats/supervised symbol. No logits computed. Actual registered prompts retain their existing Q/A format.

Batch B=16, context=64: token IDs, labels and real-position mask each [16,64]; logits [16,64,320] or [16,64,258]. IDs and counts dimensionless. Logits use F32 in the proposed controlled training experiment. Use an exact allowed path/fixture, no truncation, no silent coercion. Do not call global split builders for the isolated gate.

### Read-only observed preflight

| Dataset | Codec | Non-padding inputs / full labels per pass | Suffix labels per pass |
|---|---|---:|---:|
| Frozen 16 | BPE-320 | 256 | 48 |
| Frozen 16 | UTF-8-258 | 280 | 48 |
| Illustrative 16 | BPE-320 | 93 | 56 |
| Illustrative 16 | UTF-8-258 | 93 | 56 |

Pinned BPE SHA-256: `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137`. Inputs are identical across objectives within each codec; no claim of identical token counts across codecs. The validator compares actual registered batch arrays against an independent shifted-label construction and checks illustrative arrays separately (never passes them into the registered builder).

## 4. Experimental design and authority

Existing [single OF-001 preregistration](2026-12-20-amc-001-overfit-preregistration.md) is unchanged and remains the only first candidate proposed for separate approval: fresh seed 44, direct UTF-8-258, suffix-only, 90,560 parameters, all 16 frozen rows every step, AdamW LR .001, weight decay 0, gradient clip 1.0, context 64, CPU one thread, deterministic algorithms, 500 maximum updates, 600 cumulative wall seconds, 2 GiB enforced aggregate worker-tree memory, at most 96 inference calls. Evaluate at 0/25/50/100/250/500, stop first 16/16 or fail closed. No authorization or execution follows from today's record. A trusted owner decision bound to exact registration/digests and independently enforced aggregate resource containment are required. Fail closed on any mismatch, non-finite state, resource breach, missing authority, interruption, or unexpected split access. No retries, extensions, or automatic promotion.

Only after the single candidate and runner integrity are independently reviewed, a **proposed separate registration** may compare four conditions:

| Arm | Codec | Objective |
|---|---|---|
| A | pinned BPE-320 | full next-token |
| B | pinned BPE-320 | answer suffix including separator and EOS |
| C | direct UTF-8-258 | full next-token |
| D | direct UTF-8-258 | answer suffix including separator and EOS |

Fresh initialization; same exact frozen examples/order within the overfit matrix. Pair seeds within a matched codec/architecture; across vocabulary sizes match backbone where possible and report actual parameter counts. Proposed development seeds 44,55,66, then replication 77,88,99 only after configuration lock, separately approved. 4 arms x 3 seeds = 12 runs/cohort; 500 max updates/run -> 6,000 max/cohort, 12,000 total for two cohorts. These are arithmetic ceilings, not consent, and not additive permission to repeat OF-001. Decide explicitly whether a compatible separately authorized OF-001 result can fill D/44 or requires a new preregistered replication; no double-count or silently repeated run. Batch, schedules, actual aggregate time/memory/inference limits, and codec-specific generation budgets must be registered before execution; never exceed them.

Log metadata and aggregate counts only under existing governance, not raw model outputs or sensitive prompts. With rows R, optimizer steps k, real input lengths T_r and supervised lengths N_r:

\[
E_{\mathrm{rows}}=kR,\qquad E_{\mathrm{input}}=k\sum_r T_r,\qquad
E_{\mathrm{sup}}=k\sum_r N_r,\qquad
E_{\mathrm{UTF8bytes}}=k\sum_r|\mathrm{UTF8}(prompt_r+space+answer_r)|.
\]

Report actual exposure including any partial/reserved work under the durable accounting contract; above equations assume full batches, no missed/retried updates. At a purely hypothetical 500 complete steps, 16 rows yield 8,000 row exposures; frozen direct-byte suffix labels yield 24,000 supervised labels; full labels yield 140,000 versus BPE 128,000, while suffix BPE also yields 24,000. Distinguish unique rows (16), bytes, tokens, gradients, wall seconds, peak memory bytes, and inference work. No performance or training measurement is implied.

## 5. Correctness, development, scaling and abstention

Generation receives only the exact prompt prefix; never supply expected answer or use an external oracle to fill an output. Require greedy EOS within registered maximum 16 generated symbols and no generation exception. Preserve the registered strict OF-001 scorer; do not relax it or replace it with the general AMC scorer (which allows ASCII edge-whitespace trimming). Define exact raw completion including the required separator according to the registered decoder/output boundary, and report independently whether the fully parsed canonical integer equals r. No substring extraction, leading-zero acceptance, whitespace repair of registered scorer, or MathCore/ProofGate answer substitution. Any framing ambiguity must be fixed in a separate registration before execution.

\[
c_j=\mathbf1[\text{complete EOS, valid framing, canonical exact full answer, independent integer agreement}],\quad
C=\sum_{j=1}^{16}c_j,\quad A=C/16.
\]

Accept an arm only at C=16, A=1, by the scheduled checkpoint cap, with all integrity/authority gates satisfied. Every selected arm/seed must pass its registered mechanics gate for the matrix to pass; report failures rather than average them away. Pass is memorization only. Separately report wrong value, malformed, premature or missing EOS, max-token stop, invalid UTF-8, exception/missing output and termination counts; denom all cases. Independent arithmetic reference is not a production deterministic validator.

After separate authorization, use disjoint development commutative operand groups, unseen length ranges, alternate phrasings, and no semantic/exact overlap with training. Existing public development splits are not secret final tests; no development or final held-out access today. Don't conflate axis denominators with the historical 100-question diagnostic. Proposed future milestones on a fixed independently scored 100-question F32 workload: 25/100 initial signal, 50/100 intermediate floor before revisiting a quantization accuracy comparison, 75/100 before increasing model size. Existing 10/100 and 90/100/99/100 research targets remain historical proposals. Level 3–7 progression requires an explicitly registered development acceptance rule and human review, not automatic unlock from memorization. Focus on correctness and calibrated abstention before scaling; the 50K Nano and 2B cap are research directions, not work authorized here.

On a separately defined mixed-answerability workload report:
\[
\mathrm{coverage}=n_{answered}/n_{all},\quad
\mathrm{answered\ accuracy}=n_{correct,answered}/n_{answered},\quad
\mathrm{answerable\ accuracy}=n_{correct,answerable}/n_{answerable},
\]
\[
\mathrm{appropriate\ abstention}=n_{abstain,unknown}/n_{unknown},\quad
\mathrm{false\ abstention}=n_{abstain,answerable}/n_{answerable},\quad
\mathrm{unsupported\ numerical}=n_{numeric,unknown}/n_{unknown}.
\]

Specify answer/abstain/malformed policy and controls (always answer, always abstain, reject all); unmeasured or zero denominator -> null. Rejecting all answers is not correctness. Resource efficiency goal: correct complete answers / measured joule (answers/J), with energy E=integral P(t) dt in joules only with a calibrated declared measurement boundary. No inference from battery percentage, no energy or physical-iPhone claim.

## 6. Stage 05 compatibility — research only

Do not modify Stage 05, the production runner or the registered optimizer. See [Stage 05 cumulative uncertainty v0.2](2026-12-27-stage05-cumulative-uncertainty-v0.2-proposal.md). For hypothetical governed future adaptation, preserve complete restorable state S_t=(theta, base theta hash, ordered active patch IDs, optimizer moments and step, scheduler, gradient accumulation, RNG states, dataset order/cursor, BLT patcher state). A local error bound u_t alone does not bound cumulative error:

\[
U_t=U_{t-1}+u_t\quad\text{only under compatible additive/non-amplifying bounds},
\qquad U_t\le L_t U_{t-1}+u_t\quad\text{for justified amplification }L_t.
\]

Proposed activation requires all integrity, authority, resource and validation checks and U_t<=tau. Unknown/incompatible bounds fail closed. Example (illustrative same-unit uncertainty): .02+.03=.05; with amplification L=2, bound=2(.02)+.03=.07; threshold .06 admits only the first bound **if its assumptions hold**. No actual uncertainty or thresholds chosen. Distinguish bit-exact parameter restoration, full training-state restoration, and causal reconstruction. Restore verified committed snapshots or deterministic replay with full state and hash verification; inverse subtraction is not assumed exact, especially with quantization/optimizer coupling. Historical descendants remain immutable evidence and must be independently re-evaluated or recomputed on a new causal branch. Canonical event hash hashes schema-versioned deterministic canonical UTF-8 bytes (exclude eventId itself, bind ordered parentEventIds, action ACTIVATE/REVERT, base/target state and payload digests, policy/authorization references). Integrity hashes are not authentication. No new ledger or native G4LO integration.

## 7. Evidence, reproducibility and limitations

New paths: this proposal and the sibling artifact directory containing `illustrative-fixture.jsonl`, `validate_causal_mask.py`, `preflight.json`, `sha256-manifest.json`. Existing reference paths: `archon/micro_correctness.py`, `archon/micro_training_batch.py`, `archon/tokenizer.py`, the pinned BPE JSON, registered fixture/registration. Source blobs were materialized from GitHub main baseline for a minimal Python-only scratch reproduction. None were altered in the repository.

Run from repository root:

```sh
PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-foundational-learning/validate_causal_mask.py
```

Observed Python 3.12.16: **901 explicit check predicates passed**, 16 frozen and 16 illustrative rows, two codecs, two objectives, exact frozen batch parity, denial canaries for unregistered row/invalid objective/context/empty batch, eight generic AMC scorer canaries. Count is predicates, not 901 independent unit tests. Initial local validator suffix-decoding probe failed because strict UTF-8 requires BOS; corrected the probe to prepend BOS for decoding only, without changing training targets or repo codec. Final run passed. Scorer canaries target the generic AMC scorer only; no new OF-001-specific scorer, actual logits, gradients, causal attention runtime, optimizer, deterministic resume or containment test was performed. No developer/final split creation, access, or global preflight. No model inference, no optimizer updates, no MathCore or ProofGate invocation; no raw output generated/persisted; model accuracy, checkpoint, measured energy, actual runtime and peak memory, device/thermal behavior: null. No root test/build, dependencies, queue change, website change or deployment. No held-out access, 26,400-step continuation, frozen artifact edits, model scale-up or quantization.

[Machine-readable preflight](artifacts/2026-12-30-amc-001-foundational-learning/preflight.json) and [external hash manifest](artifacts/2026-12-30-amc-001-foundational-learning/sha256-manifest.json) bind the observed synthetic record and reference inputs. The manifest intentionally omits its own hash. The new Git commit identifies the record; no build identity or new model checkpoint exists.

**Next decision:** maintain AMC-001-OF-001 locked until the existing hardening checklist, strict registration review, authenticated owner authorization and independently enforced aggregate worker-tree resource containment pass. Today is a checkpoint, not permission to run.

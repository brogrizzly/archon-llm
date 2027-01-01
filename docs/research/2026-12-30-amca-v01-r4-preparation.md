# Archon Model Capability Assessment (AMCA) v0.1 — R4 preparation
Date: 2026-12-30 Pacific. **Proposal and model-free test evidence only.**

## Problem and design

R3 seed 55 used a 90,560-parameter direct UTF-8-258 CPU FP32 model.
The one actual exploratory run completed 500 updates: strict bare integer plus
EOS 0/16 at every checkpoint, diagnostic exact single ASCII space + answer +
EOS 16/16 by update 100, retained at 250 and 500. The registered strict gate
failed. Generalization, abstention, energy and hard 2 GiB containment were not
demonstrated. The private final weight hash was reported as
`023255df5336a38529c9b1c8befc19a2d2f7191fbbb2f1eb9b2e3432c064ad96`;
its bytes are not accessible or verified by this local preparation.

The user's Studio screenshots show part of a candidate AMCA module. They do
not contain the entire source, so this is an independently rewritten reference,
not an exact transcription and not a verified reproduction of Studio's six
reported suites. Visible defects: default separator `" => "` is not the trained
space, stripping completions would hide the observed raw difference, and a
missing output can be conflated with deterministic rejection. The new design
uses exactly byte 0x20, compares unmodified bytes and EOS, uses actual direct
UTF-8 prefix lengths with reserved generation capacity, refuses missing outcome
records, and distinguishes errors, invalid output UTF-8, deterministic rejections
and learned abstention. Runtime fingerprint has no assumed default.

## R4 — paired, inference-only proposal

Falsifiable question: Does supplying the trained separator in the prefix
change the strict completion result of the existing frozen final R3 weights?

The 16 frozen public overfit rows are eight recognition and eight addition;
do not replace them with illustrative 7+5 rows. Verify exact input fixture SHA
`046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c`
and the R3 registration/results provenance. Same model, final weights, CPU
FP32, seed 55, greedy argmax, one training-process thread (inference runtime
thread setting), max 16 generated tokens incl EOS. No optimizer, no retuning.

With the existing codec, byte IDs 0–255, BOS 256, EOS 257:
A prefix = [BOS, UTF8(prompt)]; B prefix = [BOS, UTF8(prompt), 32].
There is **no target or EOS in the prefix**. The B prefix adds exactly one
ASCII byte; no output is stripped. Preserve case order and pair A then B for
each case; 16 + 16 = 32 attempts, one each, no retries.
For the actual pinned fixture A uses 232 prompt bytes, 248 prefix tokens; B uses
248 bytes, 264 prefix tokens. Max prefixes are 17 and 18 tokens respectively.
Proposed conservative pre-admission reserve: 1 + len(UTF8(prompt variant)) +
16 <= 64; reject invalid UTF-8, empty prompts and the generic 512-byte cap too.
This is stricter than the existing decoder's possible context-limit termination;
it avoids truncation in this particular experiment.

For example, illustrative prompt 7+5 (not a frozen row) with no separator can
produce `" 12"` + EOS. That is arithmetic-correct and diagnostic separator-exact,
but fails the strict gate. If the prefix includes the space and the generated
completion is `"12"` + EOS, that is independently arithmetic-correct and strict
exact. Do not substitute expected answers in actual generation.

For each arm, report counts out of all 16: strict exact (bare canonical integer,
exact answer and EOS), raw text exact before EOS, numeric parse correspondence
against independently computed target, canonical integer format, EOS, error,
invalid UTF-8 and separator-inclusive diagnostic. A diagnostic numeric parser
permits ASCII spaces/tabs around a decimal number but never repairs strict
output. Report paired improved/worsened counts; raw bytes OR termination status
change count includes failures. A proposed successful framing test requires B
16/16 strict and A reproducing the R3 final A profile (0/16 strict and 16/16
exact single-space-plus-answer EOS). If B passes but A differs, report the
absolute result and control discrepancy, not clean causal attribution. If B
fails, report all misses; do not replay. 16/16 on the frozen training fixture
does not demonstrate generalization.

In a future separately reviewed adapter, pass only Attempt.prompt/prefix and
token limit to existing generate_text; do not pass Case or target. Reject missing
records and duplicated/reordered arm identities; every admitted attempted call
must return a completion or explicit generation-error record. Keep raw outputs
and token traces in memory only. Record aggregate metric counts, hashes, actual
runtime fingerprint, latency, sampled RSS, and unavailable metrics as null.
The optional on_step hook can collect only aggregate finite top-1 minus top-2
logit margins (units: logits; min/median and count, or null); not calibrated
probability of correctness. The reference does not implement that live hook.
Confirm weight bytes and hashes before/after; no checkpoint updates. Set eval
mode/inference mode. R3's one-use exception is consumed; it does not authorize
R4. Separately register exact reviewed adapter revision, obtain owner approval
and verify the normal execution gate or a separate explicit scoped amendment
and platform-compliant watchdog/monitoring constraints. Proposal only, no
production adapter or approved authorization token is present.

## AMCA follow-on capabilities (synthetic scorer tests only)

- A priori independent arithmetic reference from typed operands, optional
  diagnostic numerical parse, exact output and EOS separately. Cases with wrong
  frozen targets denied. No JSON checks at levels 1–2; all levels above 2
  denied until separately unlocked and specified.
- Typed semantic key (category, sorted operands) catches reverse addition and
  designated paraphrases across splits, not arbitrary language semantics.
  Algebraic property tests evaluate identity, commutativity and successor
  consistency separately from correct results. No new model diagnostic or holdout
  cases generated here; later lock split provenance and category quotas first.
- Determinism repeats compare same case/arm/runtime raw bytes plus termination;
  token equality null if trace unavailable. Not guaranteed across runtimes.
- Controls: always-answer, always-abstain, reject-all. End-to-end denominator
  includes all cases; admitted-only model denominator is explicit, and rejection
  is not abstention. Coverage = numeric responses / admitted answerable;
  strict accuracy when numeric = strict exact / numeric responses; false
  abstention = exact unknown+EOS / admitted answerable. Unanswerable false
  numeric (whole numeric output) and numeric-bearing (even malformed text with
  decimal digits; a conservative indicator, not necessarily a numerical claim)
  are reported separately. Unknown requires exact lowercase `unknown` + EOS in
  synthetic scorer canaries only; no actual Level 7 training or evaluation.
- Efficiency C/J and C/t only when actual positive measured joules or duration
  are provided; null for unavailable/zero denominator. Parameter count and
  weight storage bytes separate. Raw FP32 parameter storage for 90,560 is
  90,560 × 4 = 362,240 bytes, not actual file size or process memory.
  Offline completion rate separately measured; no battery-to-joules conversion.
- Seed 55 R4 only; generic development labels 44/55/66 never authorize a run.
  Replication 77/88/99 and final holdout locked; no held-back data accessed.

## Verification

Run from repository root:
`PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amca-v01/test_amca_v01_harness.py`
Python 3.12.16, 29/29 stdlib tests across V1–V6; no torch/model import, training,
actual inference, weight load, or external data read. Target-informed synthetic
mock responses deliberately mimic the hypothesized A/B outcome and are used
only to check the scoring harness, not as a model predictor. Negative controls
include one explicit B generation error (15/16 strict with denominator 16),
missing/reordered/mixed-runtime outcomes, wrong targets, invalid UTF-8, controls,
split lock, and missing/invalid telemetry. The mock A/B pass is not an actual
R4 result. See preflight.json, r4-proposal.json and external SHA-256 manifest.
Referenced base: GitHub main `38a51d26dcec3cbfa877742920f907396b219396`.
No production or historical code changed. No site work or Replit credits used.

# 17 December 2026 — BPE correctness pilot checkpoint

**Experiment:** `BPE-CORRECTNESS-2026-12-17-001`  
**Status:** Completed inside the registered CPU and step budgets; primary target not met  
**Registration:** revision 1 SHA-256 `b4bdab80af9fb1d595de291f2393c81a2975fac3bf7c6d485e9bdac9c0a1a0e7`; evaluation amendment revision 2 SHA-256 `f322f867838dc2aaa4f47687613a04b1805425e34061934e7856b937cbe039e6`  
**Run window:** 2026-12-17 17:08:10–17:08:49 UTC for the amended process; total active execution across both attempts was 58.5613 seconds  
**Initial workspace base commit:** `423901079d83e6a94bb426cd844ec7ee7a2885bf`  
**Local snapshot commit:** `04d591b51b3085846e7231c1894facae587f24af` (created 2026-12-17 16:59 UTC after attempt 1; revision-2 results and checkpoint docs remain uncommitted)  
**GitHub `origin/main` observed:** `4a79ffb2588c661d999c77a9c5056dea77043e92`; no push or deployment occurred

## Finding

The goal was a three-seed mean of at least 25/100 exact answers at step 300 on
the unchanged, explicitly non-held-out BPE diagnostic. The measured mean was
**0/100**: seeds 55, 44, and 66 each scored 0/100 in both the math-curriculum
and original-prose control arms. The goal was not met. The paired exact-count
difference was zero for each seed and zero on average.

The separate new 100-case curriculum development set also scored 0/100 for
every arm and seed at both step 80 and step 300. Lower next-token training loss
did not produce an exact answer on either development set. These observations
do not establish that training had no effect on other prompts; they falsify
this registered accuracy target for this small pilot.

The previous public host comparison remains a different result: F32 and
INT8-stored outputs agreed on 77/100 complete strings, while both scored 0/100
against the independent expected answers. Agreement is not correctness. The
historical model was the pinned Seed 7331 checkpoint; the present arms started
from fresh random initialization and did not use that checkpoint as a training
initialization.

## Registered method and worked example

The pilot used the existing 94,528-parameter, two-layer BPE model, pinned
tokenizer, BOS/content/EOS training framing, existing `generate_text` inference
path, and unchanged full-completion scorer. Per seed, both arms started from
the exact same fresh random state. The only changed training distribution was
math curriculum versus the existing prose training partition; structured
Q/A framing is part of that curriculum intervention, so this pilot cannot
separate content effects from formatting effects.

The math arm used 500 deterministic training examples: 100 each for addition,
subtraction, multiplication, triangle area, and insufficient-information
recognition. The separate synthetic development set has 100 cases, 20 per
category. Non-unknown numeric targets were disjoint between training and
development (400 unique training targets, 80 unique development targets, zero
overlap). Both splits use the class label `unknown` for their respective
missing-information examples; this is an intentional shared category label,
not a copied numeric answer.

The existing triangle MathCore computes the geometry labels. This checkout has
no general arithmetic MathCore API; addition, subtraction, multiplication,
and unknown fixtures therefore use deterministic exact-integer formulas and
fixed insufficient-information records in the research generator. This is not
claimed as production MathCore coverage. The language model did not generate
its training targets.

For a registered geometry example with a right triangle having legs 2,000 and
3,000 units, the deterministic area reference is

\[
\text{area}=\frac{|(B_x-A_x)(C_y-A_y)-(B_y-A_y)(C_x-A_x)|}{2}
=\frac{|2000\cdot3000|}{2}=3{,}000{,}000\text{ square units}.
\]

A training batch uses token IDs and targets shaped `[8, 64]`; logits are
`[8, 64, 320]`. Each update sees `8 × 64 = 512` next-token targets, or 40,960
targets by step 80 and 153,600 by step 300. The objective is mean
cross-entropy in nats per target token,
\[
\mathcal{L}=-\frac{1}{N}\sum_i\log p_\theta(t_i\mid t_{<i}).
\]
Answer accuracy is measured over 100 complete generated outputs, not tokens.

## Results

Each cell below is `exact / 100 per seed`. Every registered seed and arm was
evaluated at both steps on both development sets.

| Step | Dataset | Math curriculum, seeds 55 / 44 / 66 | Prose control, seeds 55 / 44 / 66 | Paired mean |
| ---: | --- | --- | --- | ---: |
| 80 | Historical diagnostic | 0 / 0 / 0 | 0 / 0 / 0 | 0 |
| 80 | New curriculum development | 0 / 0 / 0 | 0 / 0 / 0 | 0 |
| 300 | Historical diagnostic | 0 / 0 / 0 | 0 / 0 / 0 | 0 |
| 300 | New curriculum development | 0 / 0 / 0 | 0 / 0 / 0 | 0 |

At step 300, the math-arm last-20-step losses were 0.4919, 0.5421, and 0.5249
nats/token for seeds 55, 44, and 66. The prose-control losses were 2.2093,
2.3575, and 2.3845. At step 80, math-arm losses were 3.9400, 3.8168, and
3.8625; control losses were 6.3272, 6.0660, and 5.7230. Loss is not an
accuracy measure.

Across all 2,400 output records, 46 generations failed UTF-8 validation and
were recorded with `raw_output: null`, the failure code/message, and an
incorrect raw-exact result; no failures were removed from the denominator.
At step 300 the math arm had 24 such failures on the historical diagnostic,
versus 10 in the prose controls. The model abstained on 25 historical prompts
in the step-300 math arm; those prompts were not the registered unknown
category, and none scored exactly. On the new unknown category, the step-300
math arm emitted a numeric value for 59/60 unknown prompts and abstained on
0/60. At step 80 it emitted numeric values on 10/60 such prompts. The prose
control emitted numeric values on 0/60 unknown prompts at both steps.

For the new curriculum development set, every category scored 0/60 pooled
across seeds at each step. For the historical diagnostic, every original
prompt family scored 0/60 pooled across seeds at each step. Exact per-seed
raw completions, expected values, category metrics, dispositions, failures,
training losses, and checkpoint references are in the results JSON. One
actual step-80 example is:

- Prompt: `Q: 2001 + 4001 =` followed by the registered `A:` frame.
- Expected complete output: `6002`.
- Raw complete output: ` Give onle only the inte`.
- Score: incorrect under the existing full-completion contract.

## Interrupted first attempt and amendment

The first registered process completed 300 steps for seed 55's math arm and
recorded the step-80 evaluation. At step 300, greedy decoding emitted a BOS
token inside the BPE completion. The unchanged runtime correctly raised
`InferenceFailure` (`INVALID_GENERATED_TEXT`: “Generated output is not valid
complete UTF-8.”), so the first process stopped before step-300 evaluation.
The failure and both checkpoints were preserved. Revision 2 changed only the
research evaluator: it now records that runtime rejection as a failed
completion and continues through the remaining cases. It does not change
inference, token selection, decoding, or scoring.

Revision 2 resumed from the verified seed-55 math step-300 checkpoint. It
trained only the five unfinished arm/seed pairs: 1,500 additional steps.
Cumulative execution was exactly 1,800 optimizer steps and 58.5613 active
seconds, within the 30-minute and 1,800-step caps. The resumed run used one CPU
thread, PyTorch `2.15.0+cpu`, Python `3.13.11`, x86_64, four logical CPUs, and
an 8,589,934,592-byte cgroup memory ceiling. Reported peak RSS was 348,884
platform units; it is not converted to bytes because the result records the
platform-specific raw unit. No GPU, INT8, energy, battery, thermal, physical
iPhone, or held-out measurement was made.

The step-300 seed-55 math checkpoint came from revision 1; all other
step-80/300 checkpoints were written during revision 2. All twelve checkpoint
files were rehashed and matched their result records. The paired initial-state
hashes matched exactly for all three seeds.

## Failure and disposition separation

Raw model outputs are stored separately from the post-hoc reference
disposition. The runner did not pass expected answers to generation. The
historical scorer was not edited: it normalizes the entire output, then uses
exact `Decimal` equality for numeric strings or exact normalized text equality.
It does not extract answer spans.

The post-hoc `PASS` / `REJECT` / `ABSTAIN` counts are research-only fixture
scoring. **Production MathCore and ProofGate were not invoked.** An invalid
UTF-8 completion has no returned raw text in the existing inference API; it is
represented as null rather than reconstructed from unavailable token IDs.
This run does not establish a general abstention policy or runtime validator.

## Provenance and preserved evidence

The 100-case curriculum data hashes are:

| Artifact | Count | Bytes | SHA-256 |
| --- | ---: | ---: | --- |
| Training curriculum | 500 | 112,685 | `c354467f7a91ce40673ddbe121cdae1cef337dfbb482fb5db6fdcdb8cf57c2e1` |
| Curriculum development | 100 | 17,710 | `bab32050f1d973469306ee042e9afc847f9902a1b521175663487f2a5b8fd6f1` |
| Revision-2 full raw results | 2,400 completions | 1,646,272 bytes | `8908b55cd1ca8ea9c0f50d25d3601fadf56972f2f02789ffe23ad9a6f297b21d` |

The initial failed attempt remains separate at
`docs/research/artifacts/2026-12-17-bpe-correctness-pilot-results.json`,
SHA-256 `e581d0e6033d1af28363dbb287e747b1e37ac7b03b3b01df292e2f7988713abd`.
The revision-2 registration config SHA-256 is
`f322f867838dc2aaa4f47687613a04b1805425e34061934e7856b937cbe039e6`.

The pinned source checkpoint SHA-256 remains
`34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`; the
tokenizer remains `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137`.
The historical 16 December BPE audit artifact remains
`1250efb92fbbf038ec558a760578a5bb69b576db1c825615cda1eaee263e9c05`.
The frozen direct-UTF8 11-seed report and Seed 55 comparison hashes remain
`0337fd9f0bd1cb213639fa9edcd6feca9e2e46314945fa910fe333a0afde7dd4` and
`42ad6a4ac002156826f336336bbd1b44d17f7d9bf356c8806f3232b493cc51e4`.
Their frozen totals remain 395/528 exact, 132/264 complete pairs, and two
numeric unknown outputs. These records were not scored or rewritten for this
pilot. No direct-UTF8 held-out records were accessed; `heldout_test_used` is
false. The BPE prose control used only its frozen training partition for
gradient updates; its validation/test partitions were not evaluated.

## Checkpoints

| Seed / arm | Step 80 bytes / SHA-256 | Step 300 bytes / SHA-256 |
| --- | --- | --- |
| 55 / math | 1,160,053 / `63019eea29351cc64ef2d98ad18e9e165b08f01a3b3d4e3d8467820a33e29007` | 1,160,139 / `a53240cd26cc5055133169a07269425c7c58ce67bd1530fdd797ed9ae45143a2` |
| 55 / prose | 1,160,117 / `57960b851d63d5cbfef1583e6327eb20aac3de43b6838d01e620b673e0c06c91` | 1,160,203 / `e70aff4a3d94a989757036e85c15d1bd7ba9a39a39a68b06ca2e49b195c2dffe` |
| 44 / math | 1,160,053 / `16cc08c3655dcd0c7a7eb98accda393a81744a1281911529c92dfab33d6b78f3` | 1,160,139 / `db7021189b0a73df468c1a03ccd3ad27c14f13631d77ab63ea809627295bcb3b` |
| 44 / prose | 1,160,117 / `fa25fc9b3d939c13e013bdbd6e5f5ac47b33ea74768677b71ce2fb80fca9537a` | 1,160,203 / `3fa3463b36af6c02307d90dd7d3c48b5a673aa7583d3c1e69c2c54ddf1cda656` |
| 66 / math | 1,160,053 / `dd122b6de5a0b52a84821df4fa5e82d39c40190d0c80109a53ec564c57280bf3` | 1,160,139 / `b713a372708a0999a5233d72cce44e16dcd71adada8caa609e0cc11343e2f5d2` |
| 66 / prose | 1,160,117 / `a77c2c839cd6117a546f09441777ec33eefd3b50ef23027ae2581496cab13e1d` | 1,160,203 / `e190d5c056dd674d1cbabee3b0cb1d7e079255e4bdf3219942647f263d61ab98` |

## Files, commands, and verification

New research files:

- `archon/generate_math_correctness_data.ts`
- `archon/configs/bpe-correctness-pilot-2026-12-17.json`
- `archon/configs/bpe-correctness-pilot-2026-12-17-r2.json`
- `archon/run_math_correctness_pilot.py`
- `archon/tests/test_math_correctness_pilot.py`
- `docs/research/2026-12-17-bpe-correctness-pilot-preregistration.md`
- `docs/research/2026-12-17-bpe-correctness-pilot-amendment.md`
- `docs/research/artifacts/2026-12-17-bpe-correctness-pilot-registration.json`
- `docs/research/artifacts/2026-12-17-bpe-correctness-pilot-registration-r2.json`
- `docs/research/artifacts/2026-12-17-bpe-math-curriculum-train.jsonl`
- `docs/research/artifacts/2026-12-17-bpe-math-curriculum-dev.jsonl`
- `docs/research/artifacts/2026-12-17-bpe-correctness-pilot-results.json`
- `docs/research/artifacts/2026-12-17-bpe-correctness-pilot-results-revision2.json`

The existing inference implementation, BPE scorer, model architecture,
checkpoint, website routes, site tests, and direct-UTF8 artifacts were not
modified. There are no new dependencies.

Commands and outcomes:

- `./lib/archon-inference/node_modules/.bin/tsx archon/generate_math_correctness_data.ts docs/research/artifacts`
  — generated the registered 500/100 files with the hashes above.
- `./.pythonlibs/bin/python -m unittest archon.tests.test_math_correctness_pilot -v`
  — 9/9 pilot-specific checks passed after the invalid-output handling change.
- `timeout --signal=TERM --kill-after=15s 1800s ./.pythonlibs/bin/python -m archon.run_math_correctness_pilot --config archon/configs/bpe-correctness-pilot-2026-12-17.json --run-dir archon/runs/bpe-correctness-pilot-2026-12-17`
  — first attempt failed at step-300 evaluation after 300 optimizer steps;
  failure and checkpoints were preserved.
- `timeout --signal=TERM --kill-after=15s 1786s ./.pythonlibs/bin/python -m archon.run_math_correctness_pilot --config archon/configs/bpe-correctness-pilot-2026-12-17-r2.json --run-dir archon/runs/bpe-correctness-pilot-2026-12-17-revision2`
  — completed, exit code 0; 1,500 new steps, six complete arm/seed result
  records, 2,400 raw output records, cumulative 1,800 pilot steps.
- `./.pythonlibs/bin/python -m unittest archon.tests.test_math_correctness_pilot archon.tests.test_ablation_engine archon.tests.test_ablation_canaries archon.tests.test_seed_gate archon.tests.test_public_bpe_export archon.tests.test_tokenizer_boundaries archon.tests.test_tokenizer_contract archon.tests.test_tokenizer_stream_protocol archon.tests.test_utf8_byte_codec -v`
  — 87 tests passed, 0 failed, 0 skipped.
- `pnpm run typecheck` — passed across workspace libraries and configured TypeScript packages.
- `./.pythonlibs/bin/python -m py_compile archon/run_math_correctness_pilot.py archon/tests/test_math_correctness_pilot.py`
  and `git diff --check` — passed.

The full `pnpm run test` / complete Python discovery suite was not run: its
training-pipeline tests evaluate the existing prose test partition, outside
this pilot's registered development evidence. This avoids expanding the
no-held-out scope. No website build or browser preview test was run because
the website was not modified.

An external SHA-256 manifest in `docs/research/artifacts/` lists the result,
registration, source, data, historical-reference, and checkpoint hashes. It
does not include a self-hash. No publication, push, or deployment was made.

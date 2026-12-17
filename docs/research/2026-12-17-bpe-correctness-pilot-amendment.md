# 17 December 2026 — Pilot evaluation amendment

**Status:** Revision 2 registered before resuming  
**Experiment:** `BPE-CORRECTNESS-2026-12-17-001`  
**Initial config SHA-256:** `b4bdab80af9fb1d595de291f2393c81a2975fac3bf7c6d485e9bdac9c0a1a0e7`  
**Amended config SHA-256:** `f322f867838dc2aaa4f47687613a04b1805425e34061934e7856b937cbe039e6`  
**Registration time:** 2026-12-17 17:07:06 UTC

The initial registration recorded workspace base commit
`423901079d83e6a94bb426cd844ec7ee7a2885bf`. Replit created a local snapshot
commit `04d591b51b3085846e7231c1894facae587f24af` at 16:59 UTC after the
first failed attempt and before this amended run. Revision 2 retains the
original experiment base in its config; the run snapshot commit is recorded
separately here and in the final checkpoint. Neither commit was pushed.

## Why this amendment is needed

The first registered process completed 300 optimizer steps for seed 55's math
curriculum arm and saved the step-80 and step-300 checkpoints. Both step-80
evaluation sets completed with 0/100 raw exact answers. During step-300
historical evaluation, greedy generation selected a BOS token inside the output.
The existing decoder raised `InferenceFailure` (`INVALID_GENERATED_TEXT`) rather
than returning invalid UTF-8 text. The pilot process therefore stopped before
recording step-300 evaluation outputs.

This is an observed model-generation failure, not a change to the scorer. The
existing runtime's rejection behavior remains unchanged. The first-attempt
results are preserved at
`docs/research/artifacts/2026-12-17-bpe-correctness-pilot-results.json`
(SHA-256
`e581d0e6033d1af28363dbb287e747b1e37ac7b03b3b01df292e2f7988713abd`).
The saved step-300 checkpoint is 1,160,139 bytes, SHA-256
`a53240cd26cc5055133169a07269425c7c58ce67bd1530fdd797ed9ae45143a2`. The
step-80 checkpoint remains 1,160,053 bytes, SHA-256
`63019eea29351cc64ef2d98ad18e9e165b08f01a3b3d4e3d8467820a33e29007`.

## Measurement handling change

Revision 2 catches only the existing `InferenceFailure` raised by generation,
records `raw_output: null`, the exact failure code/message, and
`raw_exact_correct: false`, then continues to the next registered case.
The denominator remains 100. It does not alter token selection, decoding,
tokenizer behavior, model weights, answer normalization, or the full-output
scorer. The failed token ID is not exposed by the current inference API, so the
record does not claim to know which token caused the exception.

One new synthetic unit test proves that an invalid generated completion is
recorded as a failure and the next case still runs. The registered pilot
preflight was rerun without optimizer steps: all 13 source hashes, both split
hashes, the original non-held-out 0/100 audit, the first-attempt result, and
the saved checkpoint passed verification.

## Remaining authorized budget

- Prior work: 300 optimizer steps, seed 55, math curriculum arm.
- Remaining work: at most 1,500 steps, exactly the five unfinished seed/arm
  combinations, with the existing seed-55 math arm resumed only for step-300
  evaluation from its saved checkpoint.
- Cumulative ceiling: 1,800 optimizer steps and 1,800 seconds. The first
  process used 13.247759955 seconds; revision 2 permits 1,786 more seconds,
  for a maximum cumulative active-run time of 1,799.247759955 seconds.
- CPU only, one Torch thread, 8 GiB cgroup memory limit, same model, tokenizer,
  optimizer, training data, decoding, step plan, scorer, and evaluation cases.
- `heldout_test_used: false`. No direct-UTF8 records, locked 55-checkpoint
  queue, hybrid seed queue, GPU, INT8, deployment, or push.

Revision 2 writes to a new result artifact so it cannot overwrite the first
attempt. Its registration record binds the amended config hash to the original
registration, first-attempt result, and both saved checkpoints.

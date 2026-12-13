# Evidence pilot

Project-authored synthetic records are generated under the repository MIT
license. Each split is fixed by its template families, data seed and byte
digest in [freeze.json](freeze.json). The existing 28 regression probes are
separate.

From the repository root run `python -m evals.evidence.prepare` and, in the
CPU PyTorch environment, `python -m evals.evidence.train
archon/runs/evidence-v1` with a fresh output directory. `/archon/runs/` is
excluded from Git and deployment but remains persistent in the workspace.
Preserve all checkpoints, the revision, selections and results together. The
preview candidate is the seed with the lowest validation loss, chosen before
final testing. Load its selected state dict into ArchonDecoder using CONFIG
and call predict with the person's prompt. Display the raw answer and finish
reason, including empty or invalid output. Use the experimental workspace
preview for manual trials.

## Prompt-sensitivity probe

`prompt_sensitivity.jsonl` is a separate, frozen three-case synthetic probe:
three apples in box 8, zero apples in box 8, and apples in box 8 with the count
omitted. The box number stays present as an unrelated number in all cases. This
probe is not part of model selection or the 20-pair held-out benchmark.

With a completed evidence run, score it with:

```sh
./.pythonlibs/bin/python -m evals.evidence.prompt_sensitivity --run-dir "$RUN_DIR"
```

Set `RUN_DIR` to the completed evidence run directory before running the
command.

The command prints each exact prompt, expected answer, raw model answer, finish
reason, checkpoint digest, and totals for correct, incorrect, context-limited,
and errors. Use only project-authored synthetic prompts with this command.
An unavailable checkpoint is reported as an error; it is not replaced by a
fixture answer.

## Seed 55/66/44 development investigation

`scripts/evidence/reproduce-investigation-seed.sh` defaults to seed 55 as an
investigative baseline only. It calls the original training function without
modifying its code and uses only the train and validation splits; it does not
score the held-out split. Explicit seeds 66 and 44 are reserved for the
validation-loss comparison and missing-value control. Runs write under ignored
`archon/runs/` and refuse to overwrite existing seed artifacts.

Use `scripts/evidence/evaluate-development.sh` and
`scripts/evidence/analyze-development-failures.sh` for validation-only
investigation. The failure analyzer rejects any report not marked as a
validation split with `heldout_test_used=false`. The old test split has already
been used for the six-seed evidence and must remain frozen. A fresh untouched
test set is required for any future final evaluation.

Run `scripts/evidence/verify-evidence-hashes.sh` to check frozen split digests,
source fingerprints, and the original/follow-up run artifacts against
`seed-extension-44-55-66-artifacts.json`. It hashes the old test split only for
integrity and does not score or analyze its examples. The checkpoints and raw
outputs remain excluded from Git and deployment; the tracked manifest stores
hashes, not model weights.

## Preregistered eleven-seed extension

The 12 December extension freezes the original training protocol for seeds
11, 22, 33, 44, 55, 66, 77, 88, 99, 110, and 121. The preregistration is
[`direct-utf8-11-seed-preregistration-2026-12-12.md`](../../docs/research/direct-utf8-11-seed-preregistration-2026-12-12.md)
and its machine-readable plan is
[`direct-utf8-11-seed-preregistration.json`](direct-utf8-11-seed-preregistration.json).

Seed 55 must first be reproduced in a fresh ignored directory with
`reproduce-investigation-seed.sh`; the five new seeds run only after its start,
selected, and selection hashes match the historical seed-55 artifacts:

```sh
bash scripts/evidence/reproduce-investigation-seed.sh \
  --seed 55 \
  --output-dir archon/runs/direct-utf8-seed55-reproduction-2026-12-12
bash scripts/evidence/run-eleven-seed-study.sh run-new
bash scripts/evidence/run-eleven-seed-study.sh evaluate-all
bash scripts/evidence/run-eleven-seed-study.sh write-manifest
bash scripts/evidence/run-eleven-seed-study.sh verify-manifest
```

The extension evaluates all eleven selected checkpoints on the frozen
validation split only. It does not open or score the historical held-out
examples and does not combine validation results with prior test scores.
Validation results are descriptive because this split is also used for
checkpoint selection. Raw outputs and checkpoints remain in ignored
`archon/runs/`; a clean checkout needs those artifacts reproduced or supplied
before the new results hash manifest can verify.

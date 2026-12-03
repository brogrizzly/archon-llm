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

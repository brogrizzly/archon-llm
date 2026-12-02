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

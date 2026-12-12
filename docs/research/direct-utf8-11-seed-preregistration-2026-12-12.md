# Direct UTF-8 counting pilot: eleven-seed preregistration

**Registered:** 12 December 2026
**Branch:** `research/direct-utf8-investigation`
**Status:** Protocol frozen before the seed-55 reproduction and five new training runs.
**Evidence class:** CPU software experiment; validation/development only.

## Research plan

The preregistered total is **11 seeds: 11, 22, 33, 44, 55, 66, 77, 88, 99,
110, and 121**. The first execution is a fresh, isolated reproduction of seed
55 using the existing `reproduce-investigation-seed.sh` entrypoint. Only after
that hash comparison will the five new seeds run, in order: **77, 88, 99, 110,
121**.

Seed 55 remains the investigative baseline regardless of any result. The
extension does not select a new global winner, promote a model, tune a
checkpoint, change the architecture, quantize weights, or alter the held-out
evaluation. Historical test metrics for seeds 11–66 remain in their existing
dated report and are not to be pooled with the new validation metrics.

## Frozen protocol

| Item | Preregistered value |
| --- | --- |
| Model | 54,096 parameters; 2 layers, hidden 48, intermediate 96, 4 attention heads, 2 KV heads, head dimension 12, vocabulary 258, context 96 |
| Encoding | `archon-utf8-bytes-v1` |
| Objective and optimizer | Existing `evals/evidence/train.py`; AdamW, learning rate 0.002, gradient norm cap 1 |
| Training | 600 updates per seed; batch 24; no architecture or training-code edits |
| Selection | Lowest validation answer-token loss checked every 50 steps; earliest step breaks ties |
| Data seed | 1202 |
| Runtime | Python 3.13.11; PyTorch 2.15.0+cpu; CPU; one PyTorch thread; deterministic algorithms enabled |
| Train split | 1,024 records; SHA-256 `da2b10d571df527c5a26b5ad9f74f029fcc3de1fb34903c6f6a55854c8fd861c` |
| Validation split | 48 records; SHA-256 `6f57ba1ce38e36048e769a02c0c801912424a05eb2a914882287480b6e30a054` |
| Existing held-out split | 20 records; SHA-256 `64ee095e76e6625f3a11541a336fb421fd801301f4e88b819fd769af72d923b8`; identity only, not opened, scored, or analyzed in this extension |
| BPE comparison checkpoint | SHA-256 `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`; integrity reference only |

The preregistration and machine-readable copy are
[`evals/evidence/direct-utf8-11-seed-preregistration.json`](../../evals/evidence/direct-utf8-11-seed-preregistration.json).
The JSON also pins source hashes for the training script, codec, split
generator, model and configuration.

## Planned measurements

After all checkpoints exist, run one common evaluator against the frozen
**validation split only** for all eleven selected checkpoints. Record, per
seed:

- selection step and validation answer-token loss;
- exact answers out of 48, complete pairs out of 24, and numeric outputs on
  missing-value prompts;
- raw incorrect validation outputs and their expected answers;
- training elapsed time, validation evaluation elapsed time, and SHA-256 for
  start/selected checkpoints and selection records;
- runtime/build identity and validation split digest.

The old 9/10 complete-pair target belongs to the historical held-out test
protocol. It will not be treated as a pass/fail threshold on validation. Any
validation metric is descriptive and checkpoint selection already used this
split. No claim of an independent final evaluation follows from this work.
The previous historical test results remain separate and unchanged.

## Execution safeguards and retention

The existing seed-55 reproduction command writes to a fresh directory beneath
ignored `archon/runs/`; it must not overwrite or mix with the original seed
directories. The five new seeds also write to a new ignored run directory.
Every run records source/runtime/split hashes, selection data, artifact hashes,
elapsed time and failure status. Hash mismatch or a missing prerequisite stops
the run; no seed, split, architecture, optimizer, step budget or runtime is
silently substituted.

Raw checkpoints and full prediction records remain workspace-only and are
excluded from Git. A tracked manifest will contain their byte sizes and hashes,
not the model weights. Independent reproduction from a clean checkout will
require the owner to provide or regenerate the ignored artifacts. No physical
device, battery, thermal, or energy measurements are part of this CPU protocol.

# AMC-001 R2 fixed-tensor PyTorch preflight evidence

**Date:** 30 December 2026 (Pacific)
**Status:** Passed fixed synthetic tensor checks; R2 execution remains blocked
**Scope:** PyTorch loss and gradient arithmetic only. This did not initialize an
Archon model, load or use a dataset, run an optimizer, generate a token, or
authorize training.

## Question and boundary

The R2 seed-55 proposal specifies answer-suffix cross-entropy, including the
separator and terminal EOS targets. This probe checks PyTorch's CPU FP32 loss
and autograd against a separate stable scalar reference and the analytical
gradient. It uses one fixed synthetic logits tensor for both masks. It is not a
model, training, inference, or resource-containment test.

## Equations and worked shape

For supervised positions \(S\), target \(y_j\), logits \(z_j\), and
\(N=|S|\), the mean loss is

\[
L=-\frac{1}{N}\sum_{j\in S}
\left(z_{j,y_j}-\log\sum_c e^{z_{j,c}}\right).
\]

The expected logit gradient is

\[
\frac{\partial L}{\partial z_{j,c}}
=\frac{\operatorname{softmax}(z_j)_c-\mathbf{1}[c=y_j]}{N}
\quad(j\in S),
\]

and exactly zero at ignored positions. The probe uses logits of shape
\([2,5,4]\), with 8 real token positions and 2 right-padding positions.
Full-token supervision has 8 labels; answer-suffix supervision has 5. The
synthetic separator and EOS positions are explicitly included in the suffix
mask. `ignore_index=-100` and `reduction="mean"` match the documented loss
contract.

## Environment and exact command

```text
PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-r2-readiness/torch_tensor_probe.py
```

Measured environment: Python `3.13.18`; PyTorch `2.15.0+cpu`; Linux
`6.18.70-x86_64`; four logical CPUs; CPU capability `AVX512`; CUDA unavailable.
The process began with four intra-op and four inter-op threads and used one of
each for the probe. All logits and gradient checks used CPU `torch.float32`.

PyTorch emitted an import warning that NumPy is unavailable. The probe does not
use NumPy, all tensor checks completed, and no dependency was installed.

## Expected and measured results

| Check | Expected | Measured |
| --- | --- | --- |
| Full-mask supervised labels | 8 | 8 |
| Full-mask PyTorch mean CE | Match stable manual mean within \(10^{-6}\) absolute and relative | `1.7082154750823975`; manual `1.7082154265618286`; absolute error `4.852056889603773e-08` |
| Full-mask gradient | \((p-\mathrm{onehot})/8\); ignored positions exactly zero | Maximum absolute error `7.450580596923828e-09`; ignored gradients exactly zero |
| Full-mask finite difference | Central difference at \((0,2,1)\), epsilon `0.01`, within `2e-4` absolute / `2e-3` relative | Numeric `0.03502368927001953`; analytic `0.035026248544454575`; absolute error `2.559274435043335e-06` |
| Suffix-mask supervised labels | 5, including separator and EOS | 5 |
| Suffix-mask PyTorch mean CE | Match stable manual mean within \(10^{-6}\) absolute and relative | `1.5836718082427979`; manual `1.5836718262256126`; absolute error `1.798281479281627e-08` |
| Suffix-mask gradient | \((p-\mathrm{onehot})/5\); ignored positions exactly zero | Maximum absolute error `1.4901161193847656e-08`; ignored gradients exactly zero |
| Suffix finite difference | Central difference at \((1,1,3)\), epsilon `0.01`, within `2e-4` absolute / `2e-3` relative | Numeric `0.03553628921508789`; analytic `0.035535383969545364`; absolute error `9.052455425262451e-07` |
| Invalid inputs | Reject all-ignored labels and non-finite logits before calling loss | Both rejected; sentinel loss function was not called |

The complete measured record is
`torch-fixed-tensor-preflight.json`. These are synthetic arithmetic results,
not model accuracy or model-gradient results.

## Other narrow verification completed

The following commands ran locally on the Replit workspace, without root
workflows, model inference, training, data loading, or database mutation:

```text
PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-foundational-learning/validate_causal_mask.py
PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-pre-training-acceptance/test_acceptance_reference.py
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest archon.tests.test_resource_accounting -v
PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-r2-readiness/test_synthetic_schedule.py
```

The v0.2 validator reported 901 predicate checks and its stdout matched the
checked-in `preflight.json` byte-for-byte. The v0.3 reference suite passed 38
tests, resource accounting passed 13 tests, and the R2 schedule canary passed
16 tests. The latter schedule/receipt checks are synthetic only.

## Host gate and remaining blockers

The existing `execution_supervision_preflight()` returned `ready: false`:

- The current cgroup-v2 shell scope is readable but not writable, and has no
  configured memory or CPU maximum. The parent `shell.slice` is writable but is
  not a dedicated per-run scope; it was not modified. No dedicated per-run
  child cgroup or aggregate worker-tree 2 GiB enforcement was verified.
- No trusted external owner-approval proof is available.
- The existing SQLite ledger identifies itself as a local synthetic prototype,
  is not a trusted durable authority, accepts only the original OF-001 candidate
  ID, and has no inference-call budget field. Its seconds-to-microseconds
  conversion returns zero for `0.9` microseconds, so it cannot safely account
  that amount. No real reservation was made.
- The existing runner calls the supervision gate before opening a split,
  constructing a model, creating an optimizer, or generating output. Its
  execution contract remains the original seed-44 registration. R2 does not
  have a trusted one-shot reservation or production schedule/evaluation adapter.

Those missing trust and containment controls make it unsafe to wire R2 into the
real runner now. The current fail-closed gate and historical source pins were
left unchanged rather than treating local JSON, mock clocks, or SQLite as
authority. No child cgroup was created and no subprocess enforcement claim is
made.

The narrow code change adds a strict, read-only parser for the exact pinned R2
proposal and an R2 runner entry that first calls the existing supervision gate.
If that general gate were ever to pass, the entry validates the proposal and
still denies execution until an R2-specific trusted one-shot reservation and
scheduled-evaluation worker adapter exist. Tests assert that the current gate
denies before proposal reading and that even a mocked general-gate pass does not
open the dataset or initialize a model. The imported 16-test schedule/receipt
canary remains synthetic; it is not used as production authority or wired as a
real schedule controller.

The new narrow test command was:

```text
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest archon.tests.test_r2_execution_readiness -v
```

It passed 6 tests. The first attempt to invoke the test as a file could not
resolve the `archon` package from that script path; using the explicit unittest
module form fixed the invocation. A subsequent test initially expected a
same-size SHA mismatch while appending a byte; the validator correctly rejected
the changed byte length first. The test now flips one byte without changing
length and confirms SHA rejection. No test failure remained, and no production
source pin or imported manifest was rewritten.

## Provenance and limits

The five GitHub readiness files came from pinned branch head
`022f3b16e49e2812f24f5e34c5ce6af08a051c7c` and were committed by themselves as
`cb6b36244be0c6570f15bf517314f1683b60ade8` on the local descendant branch.
The original imported `sha256-manifest.json` remains unchanged. The separate
`replit-local-evidence-manifest.json` records this review's additions, the
runner's historical pre-change pin and current hash, and unchanged reference
pins.

The R2 proposal is a fresh seed-55 candidate (`AMC-001-OF-001-R2`), not the
original seed-44 OF-001 registration. Its proposal remains unapproved and has
zero actual optimizer steps and inference calls. The synthetic tests do not
change that status.
The frozen 16-row fixture was used only for SHA-256 integrity verification; no
fixture rows were loaded or used by these tests.

Historical December 19 count-extraction results are separate evidence:
seed 121 (not seed 12) recorded 48/48 answers and 24/24 pairs; seed 55 recorded
43/48 and 19/24, including a historical 7/10 count-extraction held-out score;
seed 44 recorded 33/48 and 10/24; seed 66 recorded 42/48 and 18/24. Seed 121
was validation/checkpoint-selection evidence, not generalization or a proven
statistical outlier. The owner's selection of seed 55 first is a development
priority, not an independence claim or a prediction. None of those counts is
from the AMC-001 16-example fixture or an R2 run.

Stage 05 toy Pareto and rollback work is parallel research, not a prerequisite
for the first bounded overfit trial. The immediate blockers are the trusted
exact-scope authorization, independently enforced worker-tree containment, and
durable one-shot accounting with the full 500-step, 96-inference-call,
600-second limits. Until those controls are independently verified, actual
model initialization, optimizer steps, inference, accuracy, and energy remain
zero or unknown as appropriate. No GitHub push, merge to `main`, publishing, or
deployment occurred.

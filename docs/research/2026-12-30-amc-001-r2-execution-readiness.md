# AMC-001 R2: seed-55 execution readiness — 2026-12-30

Status: synthetic verification only; no real model training or inference. The
exact 4,941-byte R2 proposal (SHA-256
`43f5a40c396e216d05bd89f138c22d8d886745deaa4796c188091a9c4f6e2b8f`)
is still non-executable. Preserve the original seed-44 registration byte-for-byte.
Historical seed 121's perfect validation and seed 55's lower score are
motivation, not AMC-001 or generalization evidence.

## Independently repeated checks on ChatGPT's Linux Python 3.12.16 host

- v0.2: 10/10 file pins, 901 predicates, output byte-identical to preflight.
- v0.3: four new-file pins, 38/38 isolated standard-library tests.
- Existing resource-accounting prototype: 13/13 synthetic SQLite tests.
- New R2 schedule: 16/16 synthetic tests (including all six possible stop points,
  single-use reservation race, and abrupt subprocess exit after commit).
- No exposed /sys/fs/cgroup and no installed PyTorch detected here. No resource
  enforcement, actual FP32 gradient validation, model accuracy, or training
  readiness claim follows. Replit reportedly has PyTorch; confirm its version.

## Exact run scope and formulas

One fresh seed 55, existing direct UTF-8-258, suffix loss includes separator
and EOS; 90,560 parameters, CPU/FP32, one training thread. Full frozen overfit
batch of 16 rows; AdamW lr 0.001, weight decay 0, grad norm clip 1; deterministic
Python and PyTorch initialization. No resume or retry for the proposed first
single-shot admission; this conservative integration choice does not amend the
frozen proposal. Seek separate review before any repeat.

Let k be completed optimizer updates, q attempted generation calls, and
E = (0,25,50,100,250,500). For each scheduled k in E, score all 16 fixture rows
in frozen order from prompt-only input, greedy at most 16 new tokens, using
the independently checked exact canonical integer and EOS criterion. A pass
requires sum of the 16 correct-and-EOS indicators = 16. Never use the held
target in generation; never repair whitespace or malformed outputs.

Evaluate at step 0 before any update. Evaluate once at each scheduled step
before further updates. Stop on first complete 16/16 or after the step-500
evaluation if no pass. Every attempted update and generation is charged BEFORE
work, even if failed or interrupted. Unknown accounting or nonfinite state
terminates; ordinary known generation errors count as misses in the fixed
denominator, not omitted rows. Keep raw outputs out of persisted evidence.

At most 500 attempted optimizer updates, 96 attempted inference calls
(6 x 16), 600,000,000,000 monotonic nanoseconds, and 2,147,483,648 bytes of
aggregate worker-tree containment. Wall cap includes launch/initialization,
training, evaluation, logging, cleanup. External watchdog must enforce it
independently, including when worker cannot respond. No reset on rollback or
restart. Do not mislabel cgroup aggregate memory accounting as sampled process
RSS; report separately, and conservatively prove the registered aggregate cap.

Using the frozen direct-UTF8 batch, v0.2 observed 280 nonpadding input tokens
and 48 supervised labels per full batch of 16. The frozen prompt/target byte
totals are 232 and 16 plus 16 separator bytes = 264 raw framed text bytes
(excluding BOS/EOS). After k *successfully completed full batches*, nominal
training-only exposure is 280k input tokens, 48k supervised labels, 264k raw
text bytes, 16k example exposures, 16 distinct examples if k > 0. At 500:
140,000 input tokens; 24,000 supervised labels; 132,000 text bytes; 8,000 example
exposures. These are planning arithmetic, not observed training. Actual attempted
and partially executed exposure must be recorded separately; evaluation tokens
and bytes logged separately. Failed/partial exposure must not be refunded.
Battery, energy, actual wall time, memory, and actual accuracy remain unknown.

## Concrete gaps in the current implementation

1. `micro_training_runner.py` validates the original seed-44 registration; R2
   cannot enter this path. Its existing run_candidate loop saves checkpoints per
   update and reports zero inference calls, but does not implement the R2
   scheduled evaluation and early stop. Keep require_execution_supervision()
   before dataset loading, fresh initialization, optimizer or inference. Add
   an explicitly separate strict R2 scope validator; don't relax the original.
2. `resource_accounting.py` is a seed-44 synthetic prototype. Its
   ResourceBudget rejects candidate AMC-001-OF-001-R2 (confirmed here) and lacks
   the inference ceiling. _seconds_to_us(0.0000009) returns 0 (confirmed);
   do not undercharge elapsed time. Use monotonic integer nanoseconds.
3. Actual proof of owner authorization and independent aggregate worker-tree
   containment is still missing. An editable local JSON flag, mock clock,
   SQLite receipt, sampled RSS, RLIMIT_AS, or a readable/writable shared
   cgroup does not establish either gate.

## Smallest next integration

The separate synthetic_schedule.py oracle is deliberately non-executable. It
tests strict raw R2 hash admission, order, attempts, terminal behavior, and
a disposable single-use full-budget reservation in SQLite. A trusted canonical
ledger path must be controlled independently of the worker: reserve entire
R2 budget once before launch, consume permanently even if launch crashes or
acknowledgement is lost; no duplicate path or key, no refund, no resume.
One admission requires a trusted proof binding owner, exact registration hash,
runner revision, artifact hashes, environment and limits. Missing or stale
proof, DB failure, unexpected event, split or artifact denies launch.

In the actual worker, use existing batch builder and prompt-only decoder;
charge each operation before invocation. Check post-update finite parameters,
loss and gradients; set model.eval() and inference mode for scheduled scoring,
restore training mode on nonterminal return. Use strict scorer and maintain
the fixed denominator. Persist aggregate metrics, attempted/completed counters,
unique examples and exposure, terminal reason, provenance, and checkpoint hash
under the existing ignored run directory. Never write public weights or change
frozen inputs. Any new production integration requires code review and tests,
including actual torch CPU/FP32 tensor-only loss/gradient checks, before model
initialization. This research oracle is not production supervision.

Replit: reproduce the pinned existing suites and the new oracle; inspect the
host's PyTorch version, CPU float32 cross-entropy and ignored-label gradients
with fixed synthetic logits and labels, using independent expected derivative
(p-y)/N on supervised targets and exactly zero on masked targets. Use finite
differences on small toy logits with documented FP32 tolerance; no model/real
optimizer or dataset generation. Then integrate the narrow R2 runner path
behind the existing fail-closed gate, and report what is actually missing for
a trusted external authority and delegated worker-tree containment. A gate
must not be opened by this document or the canary. No broad workflow, holdout,
other seeds, dependency installation, or public deployment. After reviewed
integration and independently proven containment, obtain separate exact-run
authorization for the actual R2 trial.

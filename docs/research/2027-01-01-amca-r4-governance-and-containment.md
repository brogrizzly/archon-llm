# January 1, 2027 — AMCA R4 governance and containment checkpoint

**Status:** Model-free controls and synthetic containment checks pass; actual R4
remains blocked.

## Problem, hypothesis, and accounting model

The existing R4 preflight lacks trusted owner identity, an exact signed
experiment registration, and independently enforced worker-tree containment.
The falsifiable synthetic hypothesis was: a worker placed in a child cgroup
configured first at 2 GiB and then lowered to 64 MiB will be OOM-killed by the
kernel when its child exceeds 64 MiB, without changing shared ancestor limits.
The expected observables were `memory.peak = 2^26` bytes,
`memory.events.oom_kill > 0`, a `wait4` signal-9 result, and successful cgroup
cleanup. This tests the mechanism at a smaller cap; it does not claim a 2 GiB
R4 run.

The registered aggregate limit is `2^31 = 2,147,483,648` bytes. The canary cap
was `2^26 = 67,108,864` bytes, a 32:1 lower limit. `cpu.max = 100000 100000`
is one CPU period per 100,000 microseconds; the process-count cap is 8 and swap
is 0 bytes. No shared ancestor limit was changed.

For the local ledger, let `N=32` be the fixed attempt ceiling, `R` the number
reserved, `S` settled, `U` unresolved, and `V` remaining. The enforced
invariants are `N=R+V`, `R=S+U`, `0≤S≤R≤N`, and `U≤1`. An attempt is reserved
and committed before worker start; an unsettled or interrupted ordinal cannot
be retried. These are local-file invariants, not a remote or tamper-proof
authority.

Worked synthetic example: after reserving ordinal 1, `R=1, S=0, U=1, V=31`;
after the fixed canary settles, `R=1, S=1, U=0, V=31`. This example accounts
for a synthetic worker only; it is not an R4 inference attempt.

Input shapes are canonical JSON for the registration and signed approval,
file bytes only for SHA-256 verification, and metadata-only ledger events.
Measured memory values use bytes, CPU counters use microseconds, process counts
are integers, and process termination uses exit code or signal. No raw prompt
or generated text is persisted by these controls.

## Scope and preserved boundaries

Work continued on `research/amca-r4-reconciliation`, starting from
`c403c0023ee0f75462070c37d2cfa0db8a9a88d0`. The website branch, frozen R3
weights, historical research records, and existing workflow gate were not
changed. No dependency was added. The R3 weights were not opened, hashed, or
deserialized during this work.

The versioned specification
`docs/research/artifacts/2027-01-01-amca-r4/r4-experiment-spec.v1.json` keeps
the proposed R4 scope exact: seed 55, 90,560 parameters, CPU FP32, greedy
decoding, 16 original prompts and 16 prompts with one appended ASCII space,
the existing strict scorer, no output normalization, zero optimizer steps,
32 maximum attempts, and zero retries. It binds the frozen overfit fixture and
reported R3 weight hash. It prohibits held-out data, training, AMC-002, public
weight changes, and private G4LO access.

## Independent software verification

The user-provided ChatGPT report remains a separate external reproduction:
29/29 AMCA tests and 30/30 governance tests. It is not represented as a Replit
result.

Replit ran the two pinned model-free suites independently after the changes:

| Suite | Command | Result | Exit |
|---|---|---:|---:|
| AMCA harness | `PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=. ./.pythonlibs/bin/python -B docs/research/artifacts/2026-12-30-amca-v01/test_amca_v01_harness.py` | 29/29 PASS | 0 |
| Governance reference | `PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=. ./.pythonlibs/bin/python -B docs/research/artifacts/2026-12-30-amca-v01/test_amca_governance_reference.py` | 30/30 PASS | 0 |
| New governance/containment controls | `PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=. ./.pythonlibs/bin/python -B docs/research/artifacts/2027-01-01-amca-r4/test_amca_r4_governance.py` | 26/26 PASS | 0 |

The combined Replit result is 85/85 software tests across three separate
scripts. These are not model-accuracy tests and do not authorize R4.

The added tests cover the exact registration digest, altered spec and scope
rejection, SSH signature verification using a temporary test-only key,
one-use approval accounting, reservation before worker launch, the 32-attempt
ceiling, sequential execution, duplicate/retry denial, restart recovery,
append-only/hash-chained evidence, telemetry and cleanup requirements, timeout,
resource-limit enforcement, and missing-authentication/containment denial. A
test teardown asserts that `torch` remains absent from `sys.modules`.

## GitHub SSH approval and exact registration

The approval verifier uses the platform-registered public SSH signing keys for
the pinned GitHub principal `brogrizzly` and OpenSSH's detached-signature
verification. It binds the signature to canonical JSON containing the exact
R4 registration digest, full source commit and tree, issued/expiry times,
attempt ceiling, retry ceiling, optimizer-step ceiling, and held-out-read
ceiling. It rejects noncanonical payloads, expired approvals, changed
registrations, unsupported scopes, and signatures that do not verify.

The connected GitHub identity reported `brogrizzly`; the account's SSH signing
key list returned HTTP 200 with **zero registered signing keys**. The
signature-verifier tests used an ephemeral test key, not an owner key. No
private key was requested, created for the owner, or stored. Therefore trusted
owner approval is **not currently verifiable** and the authorization blocker
remains.
The production verifier and synthetic attempt entry point do not accept
caller-supplied signing-key records; tests substitute the public-key lookup
function only within their isolated test process.

After the source is committed cleanly and an SSH signing key is registered on
the GitHub account, the owner can produce canonical approval bytes with
`make_approval_payload` and sign the temporary payload outside the repository:
`ssh-keygen -Y sign -f <owner-signing-key> -n archon-amca-r4-approval-v1 <approval.json>`.
The private signing key must remain with its owner and must never be copied into
this workspace.

The R4 registration builder binds the versioned spec hash, a clean full Git
commit and tree on this research branch, selected source-file hashes, the exact
frozen dataset pin, reported weight hash, runtime fingerprint, and resource
budget. The runtime fingerprint reads Python and package metadata without
importing PyTorch. A separate helper verifies weight bytes by SHA-256 only; it
does not deserialize them. No actual owner-signed registration was produced.

## Cgroup-v2 canary and containment boundary

The synthetic supervisor created a child below the user-owned
`/sys/fs/cgroup/user.slice/shell.slice` delegated scope. That parent exposed
`cpu memory pids` in `cgroup.subtree_control`; its owner was UID/GID 1000,
mode `0755`, and it remained writable. No ancestor limit was modified.

The disposable child read back these settings before the worker started:

| Setting | Verified value |
|---|---:|
| Initial `memory.max` | 2,147,483,648 bytes |
| Canary `memory.max` | 67,108,864 bytes (64 MiB) |
| `memory.swap.max` | 0 bytes |
| `cpu.max` | `100000 100000` |
| `pids.max` | 8 |
| `cgroup.type` | `domain` |

The supervisor lowered only the disposable child's memory limit to 64 MiB for
the enforcement canary. The worker and its forked child were both observed in
that cgroup. `memory.peak` reached 67,108,864 bytes; `memory.events` recorded
`oom=1` and `oom_kill=1`; swap current and peak stayed 0. The child was killed
by signal 9 and reaped through `wait4`; its worker exited 0 after recording that
status. The watchdog did not fire. Cleanup removed the cgroup, and parent
settings were unchanged.

A separate one-second synthetic watchdog canary killed and reaped its worker
with signal 9 and removed its child cgroup. Neither canary loaded a model,
performed inference, updated weights, or accessed held-out data.

Observed acceptance values matched the synthetic prediction: OOM-canary
`memory.peak` was exactly 67,108,864 bytes, `memory.events` was
`max=40, oom=1, oom_kill=1`, `memory.swap.current=0`, and
`memory.swap.peak=0`; the supervisor reaped the worker with exit 0 after its
`wait4` observed child signal 9. The timeout run observed a 3,407,872-byte
peak, watchdog-fired true, `wait4` signal 9, zero swap, and successful cleanup.
The numerical 64 MiB limit was enforced by the kernel. No 2 GiB allocation or
2 GiB enforcement-pressure test occurred.

The canary proves kernel enforcement for a cooperative synthetic process tree
at 64 MiB. It does **not** demonstrate enforcement under a 2 GiB workload. The
worker cgroup was owned by UID 1000, and `cgroup.procs` was mode `0644`, owned by
UID 1000, and writable by the supervisor. A process running as that same UID
could potentially move itself out of the cgroup. The synthetic canary did not
attempt to evade its limit. Same-UID escape protection is therefore unverified;
this local cgroup facility is not yet an independently hardened R4 worker
boundary.

## Durable accounting implementation and limits

The SQLite ledger reserves each ordinal inside `BEGIN IMMEDIATE` with full
synchronous writes before a worker launch. It allows one unresolved attempt,
requires attempts in registered order, rejects duplicate IDs and retries,
consumes a registration/approval pair once, and stops at 32. A process restart
marks unsettled reservations interrupted and forbids retry. Terminal evidence
is metadata-only and requires exit, memory, swap, CPU, and cleanup fields for a
completed attempt.

The event table has update/delete rejection triggers and a SHA-256 hash chain.
This detects ordinary changes, but it is **not tamper-proof**: a local user can
delete or replace the SQLite database or its triggers. No remote monotonic
ledger or external durability service is integrated. One-use accounting applies
within the selected ledger database; choosing a different file or restoring a
prior copy can replay the same authorization. This prototype is not an
independent replay-prevention authority.

The only worker-launch path added for this checkpoint runs a fixed synthetic
worker. No R4 inference adapter or model launch path is present.

## Gate and remaining blockers

The existing command
`PYTHONDONTWRITEBYTECODE=1 ./.pythonlibs/bin/python -B -m archon.workflow_gate model-evaluation`
remains **BLOCKED**, exit 2, report SHA-256
`d99876ed6cc0d48497d25c45fbf6a17868c147b0a5cfe0a665b7257369ce5521`. Its
activity counts remain zero. The workflow gate itself was not changed.
The versioned registration code now binds the exact scope, but the existing
gate does not invoke that code; its generic registration blocker therefore
remains in force until an integrated, verified run path exists.

R4 readiness is **BLOCKED** on:

1. No SSH signing key is registered for the owner GitHub account; no real
   owner-signed authorization can be verified.
2. The current same-UID cgroup child exposes writable `cgroup.procs`; secure
   process escape prevention and production worker-tree containment are not
   established.
3. The attempt ledger is local and tamper-evident, not an independent durable
   authority.
4. No R4 adapter integrates the exact registration, weight hash-only
   verification, signed approval, cgroup worker tree, ledger, and required
   telemetry into one fail-closed run path.

No R4 inference, training, optimizer update, held-out access, weight change,
deployment, publication, force-push, or merge occurred. No external data or
model output was read or saved.

The source checkpoint began at `c403c0023ee0f75462070c37d2cfa0db8a9a88d0`.
During work, the workspace created local safety commit
`03eab0d374ba1d61fe8d4bf218f111ca04ce3c93`, whose parent is the starting
checkpoint and whose tree contains only the versioned R4 specification and
registration/ledger modules. The remaining changes are recorded in the final
review commit; its Git tree and the manifest identify the exact review state.
No website, production, or release build was run.

## Evidence-manifest convention

The adjacent `sha256-manifest.json` records source, test, specification, and
report hashes. It omits its own hash; the enclosing Git commit identifies the
complete manifest bytes.

## January 1 readiness implementation sprint

The sprint continued on a dedicated child branch created from the clean starting
worktree: `research/amca-r4-readiness-sprint`, based on the unchanged R4 checkpoint
`e52b144f245ca53dc76a436f96b61ba662b395bd`. The original R4 ref and the
separate AMU-001 branch were not switched or rewritten. The reference
implementation and 18-test attachment mentioned in the request were not present
under `attached_assets/`; the implementation below follows the requirements
included in the message and does not claim parity with that missing suite.

The new prompt-only adapter core uses the frozen AMCA plan and scorer. It
preserves fixture order with A then B for each row, passes only prompt text and
the fixed 16-token budget to the generator, reserves each attempt before
generation, and settles metadata only. It checks the actual token IDs returned
by the existing inference callback against the raw UTF-8 completion bytes and
finish reason. EOS must appear in the returned token trace; the adapter never
adds EOS, strips spaces, normalizes output, or persists prompts, raw completions,
or token traces. It keeps 16 cases per arm and 32 planned outcomes. Generation
errors count as misses without retry; process/resource failures are recorded as
metadata and stop the schedule, as do failed reservations or settlements. Raw
output and token IDs remain local to scoring.

The gated path now contains the intended R3 load sequence: verify the exact
registration and GitHub SSH signature; hash the pinned `weights.pt` bytes before
deserialization; rebuild the 90,560-parameter direct UTF-8 byte model from the
exact R3 configuration (2 layers, width 64, intermediate 128, 4 attention
heads, 2 KV heads, 16-dimension head, 64-token context, 258 IDs); load the raw
state dictionary strictly on CPU;
set one thread and evaluation mode; run greedy inference through the existing
API; then hash the same file again. The normal gate still reports BLOCKED before
any of those reads or imports. No checkpoint was opened, no model was imported,
and no model call occurred during this sprint. Pre/post weight hashes remain
null because no authorized run took place.
The signed source manifest now binds the adapter, workflow gate, inference API,
model definition, configuration, UTF-8 codec, supervisor, ledger, worker, and
frozen scorer so these runtime paths cannot drift from the approved revision.

The model-evaluation gate remains fail-closed and now reports the current R4
readiness details. Existing local SQLite accounting is not accepted as the
independent authority. Replit's `DATABASE_URL` is classified as a managed
development database, but no worker-restricted authorization service or separate
database role is integrated. The host cgroup mount is writable by the same UID
as the worker; `cgroup.procs` remains writable by that UID. A read-only
Landlock syscall probe returned `ENOSYS`, so this host has no verified
unprivileged filesystem control that can prevent the worker from changing its
cgroup placement. The existing 64 MiB canary still demonstrates cooperative
kernel enforcement only, not escape resistance or a 2 GiB R4 boundary.

Fresh model-free results from this child branch:

| Suite | Result | Exit |
|---|---:|---:|
| Frozen AMCA harness | 29/29 PASS | 0 |
| Frozen AMCA governance reference | 30/30 PASS | 0 |
| R4 governance and containment controls | 26/26 PASS | 0 |
| Prompt-only adapter controls | 10/10 PASS | 0 |

The R4 controls include the synthetic 64 MiB OOM canary and timeout/watchdog
canary. The adapter tests use fake generators and verify exact pairing, fixed
denominators, prompt-only inputs, raw-byte/token-ID agreement, no inferred EOS,
no normalization, no retry and terminal-failure handling, error accounting, and
early denial before any model import. These 95 tests across four scripts are
software/control checks only; they are
not R4 model results and do not clear the workflow gate. The supplied 18-test
reference suite remains unverified because its files were unavailable.

Remaining execution blockers:

1. No owner-signed exact registration was supplied. The previously recorded
   GitHub signing-key lookup found no owner SSH signing key; no signature was
   fabricated or requested from a private-key file.
2. No independent, restricted attempt authority is connected to the adapter.
   The local SQLite hash chain is still replayable by replacing its database.
3. No escape-resistant worker boundary is available in this workspace. A
   suitable host must provide a dedicated worker UID or equivalent managed
   isolation, supervisor-only cgroup control access, 2 GiB `memory.max`, zero
   swap, one CPU quota, process cap, independently observed `memory.peak` and
   events, `wait4` exit status, timeout/termination, and verified cleanup.
4. The 18 reference tests and integration notes must be reattached before their
   exact implementation details and test outcomes can be reconciled.

No actual R4 inference, training, held-out or development-split access, weight
mutation, publication, deployment, main push, or G4LO access occurred. The
normal model-evaluation preflight remains blocked with zero activity.

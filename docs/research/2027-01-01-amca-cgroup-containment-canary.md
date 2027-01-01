# January 1, 2027 — AMCA cgroup containment canary

**Status:** Disposable kernel-enforcement canary passed; model-evaluation
workflow gate remains blocked.

## Scope and provenance

This is a fresh Replit-shell observation on branch
`research/amca-r4-reconciliation`, starting at
`716077750d6bb8e5a436a655e10d9ce8b25d07d3`. It is separate from ChatGPT's
reported 29/29 AMCA and 30/30 governance results. Those external results are
not represented as Replit reruns here.

The Replit documentation search returned no cgroup-specific guidance. The
live cgroup-v2 hierarchy exposed a user-owned `shell.slice` with the `cpu`,
`memory`, and `pids` controllers enabled for children and no direct processes.
Creating and configuring a uniquely named child cgroup succeeded under this
delegated parent. This demonstrates local OS-level delegation in this shell;
it is not a claim about a broader Replit platform guarantee.

## Disposable cgroup configuration and canary

The canary used
`/sys/fs/cgroup/user.slice/shell.slice/archon-r4-canary-2097`. No shared
ancestor control was changed.

The empty disposable group first read back the requested configuration:

- `memory.max`: `2147483648` bytes
- `memory.swap.max`: `0`
- `cpu.max`: `100000 100000` (one CPU's quota)
- `pids.max`: `4`
- `cgroup.controllers`: `cpu memory pids`
- `cgroup.type`: `domain`

Before starting the canary process, only this disposable group's
`memory.max` was lowered to `67108864` bytes (64 MiB). The worker was then
placed in the group and forked one child. `/proc` showed both processes in
`/user.slice/shell.slice/archon-r4-canary-2097`; each reported one thread.
The child tried to touch a 128 MiB in-memory buffer. No model or project
artifact was read by the canary.

Observed results:

- `memory.peak`: `67108864` bytes, exactly the temporary 64 MiB limit.
- `memory.swap.current`: `0`.
- `memory.events` delta: `max=37`, `oom=1`, `oom_kill=1`, `oom_group_kill=0`;
  `high=0`, `low=0`.
- `wait4` observed the child terminate by `SIGKILL` (signal 9); the worker
  reaped it and exited with status 0.
- Child `wait4` `ru_maxrss`: `72764` KiB. This is a per-process RSS value, not
  aggregate containment evidence; the cgroup's `memory.peak` and OOM counters
  are the enforcement evidence.
- `memory.current` after process exit: `655360` bytes.
- The canary used bounded pipe and worker-exit watchdogs. They did not fire;
  normal cleanup completed.
- The disposable cgroup was removed, and its path no longer existed afterward.

The 2 GiB value was verified before lowering the disposable group. No workload
was run under a 2 GiB limit; enforcement was demonstrated at 64 MiB to avoid
allocating 2 GiB. The worker-plus-child canary demonstrates cgroup membership
and inherited enforcement for this small process tree, not a complete
production integration or trusted owner authorization.

## Existing workflow gate and suite disposition

The existing command
`PYTHONDONTWRITEBYTECODE=1 ./.pythonlibs/bin/python -B -m archon.workflow_gate model-evaluation`
returned exit code 2 with `disposition=blocked` and report SHA-256
`d99876ed6cc0d48497d25c45fbf6a17868c147b0a5cfe0a665b7257369ce5521`. Its
blockers were:

- `trusted_owner_authentication_unavailable`
- `evaluation_registration_and_data_scope_not_bound`
- `aggregate_worker_tree_resource_containment_unavailable`

Because the gate remained blocked, neither the 29-test AMCA suite nor the
30-test governance suite was run. No fresh Replit suite count is claimed.
The workflow gate itself is unchanged; this canary does not grant model
execution authority or bind an evaluation registration.

## Preservation and limits

The private R3 weights were hashed only, not opened or deserialized. After the
canary they remained 370,805 bytes with SHA-256
`023255df5336a38529c9b1c8befc19a2d2f7191fbbb2f1eb9b2e3432c064ad96`.
Research artifacts and the website branch were not changed by the canary.

No training, actual R4 inference, held-out access, model load, deployment,
publication, or remote Git write occurred. Do not infer R4 authorization,
accuracy, full worker-tree integration, or a durable application watchdog from
this disposable canary.

The report is identified by its enclosing Git commit; it does not include a
self-referential commit hash.

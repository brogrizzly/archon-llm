# Archon LLM — January 1, 2027 Replit infrastructure probe

Read-only inspection via Replit Agent in its actual workspace. No repository or host configuration modifications, dependency installation, model loading, training, inference, held-out access, or deployment. R4 remains blocked. This report records connector-reported shell observations, not independently replayed shell commands by ChatGPT.

## Findings and disposition

- R3 actual on-disk binary SHA-256 and file length match the R4 proposal (370805 bytes, 023255df5336a38529c9b1c8befc19a2d2f7191fbbb2f1eb9b2e3432c064ad96). Permissions 0600. No deserialization.
- Replit HEAD 17013b24c37da1fd855cb1428118a5d53d0ac574 on site/2026-12-31-new-years-homepage, clean. R4 commit 73a6ece7013ceb576a7ae7666f4544e677f91e9d and governance fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1 exist as local Git objects. Neither is ancestor nor descendant of current HEAD. Merge-base of governance and HEAD is 38a51d26dcec3cbfa877742920f907396b219396. Recovery is possible in principle; no merge or fetch performed. Reconcile exact research paths/manifest pins, preserving website and private checkpoint; no blind merge of 57/62 file differences.
- Python 3.13.18 and PyTorch distribution 2.15.0+cpu confirmed via metadata (no Torch import/runtime validation). os.wait4 available; RLIMIT_AS and RLIMIT_DATA unlimited. CPU affinity 0-3; root quota 4 cores equivalent, not the R4 one-thread contract.
- cgroup v2 mounted rw; memory controller and memory.peak readable. Effective scope and ancestors until visible root have memory.max=max; root 8 GiB. Root memory.swap.max 8 GiB, current swap use 0; host SwapTotal 0. This is not a dedicated 2 GiB subtree limit. Effective scope directory and controls not writable; two ancestor directories/control files have W_OK=True, but no operation verified actual delegation, safe child creation, process placement or isolation. Do not modify shared ancestor limits. Only a separately authorized disposable worker subtree canary could close this gate; if unavailable, fail closed and use another host with demonstrated containment. wait4 can supplement single worker exit stats; it does not bound a worker tree.
- Previously five blockers remain: trusted owner authentication, exact data/scope registration binding, aggregate tree containment, separate R4 authorization, trusted execution adapter. No model activity or rerun of the 59 synthetic tests. A verified weight hash and installed runtime metadata do not authorize execution.

## Next step (proposed only)
1. Scope a safe research-only reconciliation and validate pins.
2. Obtain explicit permission for isolated model-free containment canary; no shared limits changed. Verify dedicated memory.max=2147483648, process placement, peak observation, cleanup, and negative/fail-closed behavior. Confirm environment supports it instead of assuming W_OK grants authority.
3. Only after containment is proven, review adapter, reproducible runtime (including Torch import under separately approved scope), durable one-use accounting and separate authorization before 32 registered R4 calls. Real AMCA follows a separately registered evaluation; no training or heldout access.

## Replit Agent initial shell report

I’ll run only read-only shell and Python metadata checks in the current workspace. I won’t fetch refs, run builds/tests, or touch model contents beyond hashing and statting the specified file.
The pinned commits are present locally but neither is an ancestor of this checkout; the requested AMCA records are absent from the current tree and present in those pinned trees. I’m resolving cgroup directory permissions again from the current shell’s own cgroup path because shell scopes are transient.
Read-only inspection complete

No project files were written. I did not fetch or change Git refs, run tests or builds, install packages, import/load PyTorch, or run model activity.

Git and requested records

Repository root: /home/runner/workspace
Branch: site/2026-12-31-new-years-homepage
HEAD: 17013b24c37da1fd855cb1428118a5d53d0ac574
git --no-optional-locks status --short --branch: ## site/2026-12-31-new-years-homepage — clean

All three requested AMCA paths are missing and untracked in the current checkout:
docs/research/artifacts/2026-12-30-amca-v01
docs/research/2026-12-30-amca-v01-r4-preparation.md
docs/research/2026-12-30-amca-governance-reference.md

The pinned commits are available as local Git objects, but neither has a local branch or tag containing it, and neither is an ancestor or descendant of current HEAD. The R4 commit 73a6ece7013ceb576a7ae7666f4544e677f91e9d is an ancestor of governance commit fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1; they differ by 5 files and 802 insertions. Their pinned trees contain the R4 preparation and artifact files; the governance commit also contains the governance reference and governance artifacts. Current HEAD differs from those commits by 57 files (R4) and 62 files (governance), respectively.

Weights and Python environment

The specified weights file is present:
Size: 370,805 bytes
SHA-256: 023255df5336a38529c9b1c8befc19a2d2f7191fbbb2f1eb9b2e3432c064ad96 — matches the expected hash.
Permissions: 600 (-rw-------)

.replit points its Python workflows to ./.pythonlibs/bin/python. Using that interpreter with -B:
Python: 3.13.18
Installed Torch distribution metadata: 2.15.0+cpu (metadata read only; Torch was not imported)
os.wait4: available
RLIMIT_AS: unlimited; RLIMIT_DATA: unlimited
CPU affinity: [0, 1, 2, 3]

Read-only resource inspection

The shell’s cgroup is transient. In the captured shell scope, the effective cgroup and its shell.slice and user.slice ancestors reported memory.max=max, memory.swap.max=max, and cpu.max=max 100000. The visible cgroup-root ancestor reported:

memory.max=8589934592 (8 GiB), memory.swap.max=8589934592
cpu.max=400000 100000; cpuset.cpus.effective=0-3
memory.events: all counters zero
/proc/meminfo: MemAvailable: 6285976 kB, SwapTotal: 0 kB

At the effective scope, the cgroup directory and its control files were not writable by this process. Some ancestor directories and control files reported writable permissions, but I did not test writes. This does not establish delegated cgroup control or a 2 GiB aggregate cap. No such containment was demonstrated by this inspection.

## Replit Agent follow-up shell report

I’ll read the current shell’s cgroup files and mount entry directly, then run only the two requested local Git comparisons. I won’t test write access by writing anything.
Read-only follow-up completed. No writes, cgroup changes, tests, or model activity occurred.

Git
git merge-base HEAD fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1: 38a51d26dcec3cbfa877742920f907396b219396 (exit 0)
Changed paths from pinned R4 73a6ece7013ceb576a7ae7666f4544e677f91e9d to governance fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1: 5

Cgroup mount and effective shell scope
/proc/self/cgroup: 0::/user.slice/shell.slice/shellexec-5684cff5-00c1-4590-a863-a2590cbd37f7.scope
Resolved scope: /sys/fs/cgroup/user.slice/shell.slice/shellexec-5684cff5-00c1-4590-a863-a2590cbd37f7.scope
/proc/self/mountinfo: 301 300 0:21 / /sys/fs/cgroup rw,nosuid,nodev,noexec,relatime - cgroup2 cgroup rw
Mount flags: rw,nosuid,nodev,noexec,relatime; super-options: rw. The mount is read-write, though that does not mean this process can write every cgroup control.

Values are snapshots from this shell; its scope is transient.

| Path | memory.current | memory.peak | memory.swap.current | memory.max | cgroup.controllers | cgroup.subtree_control | cgroup.type |
|---|---:|---:|---:|---|---|---|---|
| Effective shell scope | 5951488 | 5951488 | 0 | max | cpu memory pids | empty | domain |
| /sys/fs/cgroup/user.slice/shell.slice | 65773568 | 69124096 | 0 | max | cpu memory pids | cpu memory pids | domain |
| /sys/fs/cgroup/user.slice | 65814528 | 69165056 | 0 | max | cpu memory pids | cpu memory pids | domain |
| /sys/fs/cgroup | 540172288 | 644370432 | 0 | 8589934592 | cpuset cpu io memory hugetlb pids | cpu memory pids | domain |

Permissions and ownership (UID/GID are numeric; W_OK was inspected, not tested with a write)

Effective scope directory: mode 0755, owner 65534:65534, W_OK=False
Effective scope memory.max: mode 0644, owner 65534:65534, W_OK=False
Effective scope cgroup.subtree_control: mode 0644, owner 65534:65534, W_OK=False
Potentially writable ancestor /sys/fs/cgroup/user.slice/shell.slice: directory mode 0755, owner 1000:1000, W_OK=True; its memory.max and cgroup.subtree_control are mode 0644, owner 1000:1000, W_OK=True
Potentially writable ancestor /sys/fs/cgroup/user.slice: directory mode 0755, owner 1000:1000, W_OK=True; its memory.max and cgroup.subtree_control are mode 0644, owner 1000:1000, W_OK=True
/sys/fs/cgroup: directory mode 0755, owner 1000:1000, W_OK=True; memory.max is mode 0644, owner 65534:65534, W_OK=False; cgroup.subtree_control is mode 0644, owner 1000:1000, W_OK=True

The effective shell scope itself is not writable by this process. I did not test writes or infer usable delegation from permissions. This inspection still does not establish an independently enforced 2 GiB cap.

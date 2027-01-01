# Archon — January 1, 2027 independent model-free reproduction

Disposition: 59/59 software tests passed in ChatGPT's execution environment; real R4 remains BLOCKED. No repository modifications, model load, training, inference, held-out access or deployment. Only a scratch copy of public pinned research was created.

Source GitHub governance commit fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1, parent R4 preparation 73a6ece7013ceb576a7ae7666f4544e677f91e9d. Retrieved nine files (both manifests, both suites, both harnesses, workflow gate, registered proposal, public overfit fixture). Eight files independently matched manifest SHA-256 and byte length; governance manifest anchors itself in Git and is not self-hashed. Static import/call inspection showed standard-library-only test path with no torch or other model code imports. Only the public pinned overfit fixture was read, not held-out/development data.

Commands from scratch reproduction root:
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=. python -B docs/research/artifacts/2026-12-30-amca-v01/test_amca_v01_harness.py
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=. python -B docs/research/artifacts/2026-12-30-amca-v01/test_amca_governance_reference.py

Fresh observed results: AMCA 29/29 (0.009 s), governance 30/30 (0.024 s). V1 7/7, V2 5/5, V3 5/5, V4 3/3, V5 5/5, V6 4/4. These are synthetic software tests, not model results. Timings are host-specific test-run timings and are not inference or energy measurements.

Host Python 3.12.16, Linux, affinity 0-8, torch distribution metadata absent. /proc/self/cgroup 0::/; no visible cgroup2 mount or usable controls under /sys/fs/cgroup; directory not writable. RLIMIT_AS and RLIMIT_DATA unlimited. No cgroup changes attempted.

Bounded model-free exit observability test: fork child, allocate and touch 8 MiB bytearray, exit 0, reap using os.wait4(pid,0). Observed child pid matched, exit_code=0, ru_maxrss=12564 KiB (12.2695 MiB on Linux). This proves single-child exit observability only. It is not the aggregate peak, does not prove memory hard cap, and does not imply model readiness.

## Replit next
On research/amca-r4-reconciliation, preserve website branch/private weights. Repeat the exact two standard-library suite commands if permitted by the existing workflow gate; record separate host-specific evidence. Do not treat independent synthetic passes as overriding the execution gate. Separately obtain platform-authorized isolated worker subtree with memory.max=2147483648, memory.swap.max=0, exact process membership and cleanup, memory.peak and memory.events; use bounded low-memory synthetic child/descendant canaries and fail closed if unsupported. A controlled low-limit sub-test inside a dedicated authorized disposable child cgroup can demonstrate kernel enforcement without allocating 2 GiB; verify 2 GiB setting independently and parent headroom, never change shared ancestors. Do not use RSS polling or per-process rlimits as a replacement for aggregate containment. No actual R4, training, held-out access, deployment or adapter authorization. If the host cannot support this, checkpoint blocked status and stop.

Replit was not contacted by this reproduction; its reported restored research branch and prior infrastructure probe are separate evidence. No actual model results or runtime imports were produced.

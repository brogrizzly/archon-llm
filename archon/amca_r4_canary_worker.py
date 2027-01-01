"""Synthetic child-process worker for AMCA supervisor tests; never loads a model."""
from __future__ import annotations

import json
import os
import resource
import signal
import sys
import time


def _wait_for_parent_release(fd: int) -> None:
    try:
        released = os.read(fd, 1)
    finally:
        os.close(fd)
    if released != b"R":
        raise SystemExit(78)


def _oom_child() -> None:
    # Touch each page so the kernel must account the memory in the cgroup.
    time.sleep(0.1)
    allocation = bytearray(128 * 1024 * 1024)
    for offset in range(0, len(allocation), 4096):
        allocation[offset] = 1
    os._exit(0)


def main() -> int:
    arguments = sys.argv[1:]
    if arguments not in (
        ["--oom-canary"],
        ["--timeout-canary"],
        ["--success-canary"],
    ):
        return 64
    try:
        gate_fd = int(os.environ.pop("ARCHON_R4_GATE_FD"))
        report_fd = int(os.environ.pop("ARCHON_R4_REPORT_FD"))
    except (KeyError, ValueError):
        return 78
    try:
        _wait_for_parent_release(gate_fd)
        if not hasattr(os, "sched_getaffinity") or not hasattr(os, "sched_setaffinity"):
            return 78
        affinity = os.sched_getaffinity(0)
        if not affinity:
            return 78
        chosen_cpu = min(affinity)
        os.sched_setaffinity(0, {chosen_cpu})
        if os.sched_getaffinity(0) != {chosen_cpu}:
            return 78
        if arguments == ["--timeout-canary"]:
            time.sleep(60)
            return 4
        if arguments == ["--success-canary"]:
            return 0

        child = os.fork()
        if child == 0:
            os.close(report_fd)
            _oom_child()
        waited_pid, status, usage = os.wait4(child, 0)
        report = {
            "waited_pid_matches": waited_pid == child,
            "child_exit_code": os.waitstatus_to_exitcode(status),
            "child_signal": os.WTERMSIG(status) if os.WIFSIGNALED(status) else None,
            "child_ru_maxrss_kib": usage.ru_maxrss,
            "worker_cpu_affinity_count": len(os.sched_getaffinity(0)),
        }
        raw = json.dumps(report, sort_keys=True, separators=(",", ":")).encode("ascii")
        os.write(report_fd, raw)
        return 0 if report["child_signal"] == signal.SIGKILL else 3
    except (OSError, ValueError, KeyError):
        return 70
    finally:
        try:
            os.close(report_fd)
        except OSError:
            pass


if __name__ == "__main__":
    raise SystemExit(main())

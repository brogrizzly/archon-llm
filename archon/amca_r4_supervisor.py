"""Fail-closed cgroup-v2 supervisor for the synthetic AMCA R4 canary only.

There is intentionally no R4 model-worker command in this module. The existing
model-evaluation gate remains blocked; this supervisor cannot invoke inference.
"""
from __future__ import annotations

from dataclasses import dataclass
import json
import os
from pathlib import Path
import signal
import stat
import subprocess
import sys
import time
import uuid
from typing import Any


CGROUP_MOUNT_DEFAULT = Path("/sys/fs/cgroup")
TWO_GIB = 2_147_483_648
ZERO_SWAP = 0
CPU_MAX = "100000 100000"
PIDS_MAX = 8
WATCHDOG_SECONDS = 15.0
CANARY_LIMIT_BYTES = 64 * 1024 * 1024
REQUIRED_CONTROLLERS = {"cpu", "memory", "pids"}


class ContainmentUnavailable(RuntimeError):
    """The host cannot create and verify the required private worker cgroup."""


@dataclass(frozen=True)
class CgroupMount:
    root: Path
    point: Path
    read_write: bool


def _unescape_mount_path(value: str) -> str:
    return (
        value.replace("\\040", " ")
        .replace("\\011", "\t")
        .replace("\\012", "\n")
        .replace("\\134", "\\")
    )


def _cgroup2_mount() -> CgroupMount:
    try:
        lines = Path("/proc/self/mountinfo").read_text(encoding="utf-8").splitlines()
    except OSError as exc:
        raise ContainmentUnavailable("cgroup mount table is unreadable.") from exc
    for line in lines:
        fields = line.split()
        try:
            separator = fields.index("-")
        except ValueError:
            continue
        if len(fields) <= separator + 2 or fields[separator + 1] != "cgroup2":
            continue
        root = Path(_unescape_mount_path(fields[3])).resolve()
        point = Path(_unescape_mount_path(fields[4])).resolve()
        mount_options = set(fields[5].split(","))
        super_options = set(fields[separator + 3].split(",")) if len(fields) > separator + 3 else set()
        read_write = "rw" in mount_options and "rw" in super_options
        return CgroupMount(root=root, point=point, read_write=read_write)
    raise ContainmentUnavailable("No cgroup-v2 mount is visible.")


def _read_text(path: Path) -> str:
    try:
        return path.read_text(encoding="ascii").strip()
    except OSError as exc:
        raise ContainmentUnavailable(f"Required cgroup file is unreadable: {path.name}") from exc


def _read_number(path: Path) -> int:
    value = _read_text(path)
    if not value.isdigit():
        raise ContainmentUnavailable(f"Required cgroup counter is not numeric: {path.name}")
    return int(value)


def _current_cgroup(mount: CgroupMount) -> Path:
    try:
        lines = Path("/proc/self/cgroup").read_text(encoding="utf-8").splitlines()
    except OSError as exc:
        raise ContainmentUnavailable("The current process cgroup is unreadable.") from exc
    current = next((line[3:] for line in lines if line.startswith("0::")), None)
    if current is None:
        raise ContainmentUnavailable("The process has no unified cgroup-v2 path.")
    current_path = Path(current)
    mount_root = mount.root
    try:
        relative = current_path.relative_to(mount_root)
    except ValueError as exc:
        raise ContainmentUnavailable("The process cgroup is outside the cgroup2 mount root.") from exc
    resolved = (mount.point / relative).resolve()
    if resolved != mount.point and mount.point not in resolved.parents:
        raise ContainmentUnavailable("The resolved cgroup escapes its mount.")
    return resolved


def _direct_processes(path: Path) -> set[int]:
    raw = _read_text(path / "cgroup.procs")
    if not raw:
        return set()
    try:
        pids = {int(line) for line in raw.splitlines()}
    except ValueError as exc:
        raise ContainmentUnavailable("cgroup.procs contains an invalid PID.") from exc
    if any(pid <= 0 for pid in pids):
        raise ContainmentUnavailable("cgroup.procs contains a nonpositive PID.")
    return pids


def _find_delegated_parent(mount: CgroupMount) -> Path:
    if not mount.read_write:
        raise ContainmentUnavailable("The cgroup-v2 mount is read-only.")
    current = _current_cgroup(mount)
    candidate = current.parent
    while candidate == mount.point or mount.point in candidate.parents:
        try:
            available = set(_read_text(candidate / "cgroup.controllers").split())
            enabled = set(_read_text(candidate / "cgroup.subtree_control").split())
            direct = _direct_processes(candidate)
            eligible = (
                REQUIRED_CONTROLLERS <= available
                and REQUIRED_CONTROLLERS <= enabled
                and not direct
                and os.access(candidate, os.W_OK)
                and os.access(candidate / "cgroup.procs", os.W_OK)
            )
        except (ContainmentUnavailable, OSError):
            eligible = False
        if eligible:
            return candidate
        if candidate == mount.point:
            break
        candidate = candidate.parent
    raise ContainmentUnavailable(
        "No empty writable delegated cgroup parent has cpu, memory, and pids enabled."
    )


def _parse_kv(raw: str) -> dict[str, int]:
    values: dict[str, int] = {}
    for line in raw.splitlines():
        parts = line.split()
        if len(parts) != 2 or not parts[1].isdigit():
            raise ContainmentUnavailable("A cgroup event counter is malformed.")
        values[parts[0]] = int(parts[1])
    return values


def _proc_cgroup(pid: int) -> str:
    try:
        lines = Path(f"/proc/{pid}/cgroup").read_text(encoding="utf-8").splitlines()
    except OSError as exc:
        raise ContainmentUnavailable("Worker process cgroup membership is unobservable.") from exc
    line = next((item for item in lines if item.startswith("0::")), None)
    if line is None:
        raise ContainmentUnavailable("Worker has no unified cgroup-v2 membership.")
    return line[3:]


def _write_control(group: Path, name: str, value: str) -> None:
    if name not in {"memory.max", "memory.swap.max", "cpu.max", "pids.max"}:
        raise ContainmentUnavailable("Refusing to write an unapproved cgroup control.")
    path = group / name
    try:
        with path.open("w", encoding="ascii") as target:
            target.write(value + "\n")
    except OSError as exc:
        raise ContainmentUnavailable(f"Could not set isolated cgroup {name}.") from exc
    if _read_text(path) != value:
        raise ContainmentUnavailable(f"Isolated cgroup did not retain {name}.")


def _mount_relative_group(mount: CgroupMount, group: Path) -> str:
    try:
        return "/" + group.relative_to(mount.point).as_posix()
    except ValueError as exc:
        raise ContainmentUnavailable("Worker cgroup path is outside its mount.") from exc


def _wait_for_group_count(group: Path, minimum: int, deadline: float) -> set[int]:
    latest: set[int] = set()
    while time.monotonic() < deadline:
        latest = _direct_processes(group)
        if len(latest) >= minimum:
            return latest
        time.sleep(0.01)
    raise ContainmentUnavailable("Worker process tree was not observable before the watchdog.")


def _kill_cgroup(group: Path, worker_pid: int) -> None:
    kill_file = group / "cgroup.kill"
    try:
        if kill_file.is_file():
            with kill_file.open("w", encoding="ascii") as target:
                target.write("1\n")
    except OSError:
        pass
    try:
        os.killpg(worker_pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass
    deadline = time.monotonic() + 2.0
    while time.monotonic() < deadline:
        try:
            if not _direct_processes(group):
                return
        except ContainmentUnavailable:
            return
        time.sleep(0.01)


def _cleanup_group(group: Path, worker_pid: int | None) -> bool:
    if worker_pid is not None:
        try:
            processes = _direct_processes(group)
        except ContainmentUnavailable:
            return False
        if processes:
            _kill_cgroup(group, worker_pid)
    try:
        if _direct_processes(group):
            return False
        group.rmdir()
        return not group.exists()
    except OSError:
        return False


def _create_group(*, memory_limit_bytes: int) -> tuple[CgroupMount, Path, Path, dict[str, str]]:
    if type(memory_limit_bytes) is not int or not (16 * 1024 * 1024 <= memory_limit_bytes <= TWO_GIB):
        raise ContainmentUnavailable("Canary memory limit must be within 16 MiB..2 GiB.")
    mount = _cgroup2_mount()
    parent = _find_delegated_parent(mount)
    parent_snapshot = {
        name: _read_text(parent / name)
        for name in ("memory.max", "memory.swap.max", "cpu.max", "pids.max")
        if (parent / name).is_file()
    }
    parent_stat = parent.stat()
    parent_subtree_control = _read_text(parent / "cgroup.subtree_control")
    name = f"archon-amca-r4-{os.getpid()}-{uuid.uuid4().hex}"
    group = parent / name
    try:
        group.mkdir(mode=0o700)
    except OSError as exc:
        raise ContainmentUnavailable("Could not create an isolated cgroup child.") from exc
    try:
        controllers = set(_read_text(group / "cgroup.controllers").split())
        if not REQUIRED_CONTROLLERS <= controllers:
            raise ContainmentUnavailable("The new cgroup lacks required controllers.")
        if _read_text(group / "cgroup.type") != "domain":
            raise ContainmentUnavailable("The worker cgroup is not a domain cgroup.")
        if _direct_processes(group):
            raise ContainmentUnavailable("New worker cgroup was not empty.")
        _write_control(group, "memory.max", str(TWO_GIB))
        _write_control(group, "memory.swap.max", str(ZERO_SWAP))
        _write_control(group, "cpu.max", CPU_MAX)
        _write_control(group, "pids.max", str(PIDS_MAX))
        if _read_number(group / "memory.max") != TWO_GIB:
            raise ContainmentUnavailable("The exact 2 GiB limit did not read back.")
        if _read_number(group / "memory.swap.max") != 0:
            raise ContainmentUnavailable("The zero-swap limit did not read back.")
        initial = {
            "memory_events": _read_text(group / "memory.events"),
            "memory_peak_bytes": _read_number(group / "memory.peak"),
            "memory_swap_current_bytes": _read_number(group / "memory.swap.current"),
            "memory_swap_peak_bytes": _read_number(group / "memory.swap.peak"),
        }
        group_stat = group.stat()
        procs_stat = (group / "cgroup.procs").stat()
        _write_control(group, "memory.max", str(memory_limit_bytes))
        if _read_number(group / "memory.max") != memory_limit_bytes:
            raise ContainmentUnavailable("The selected canary limit did not read back.")
        return mount, parent, group, {
            "memory_max_bytes_initial": str(TWO_GIB),
            "memory_max_bytes_effective": str(memory_limit_bytes),
            "memory_swap_max_bytes": str(ZERO_SWAP),
            "cpu_max": CPU_MAX,
            "pids_max": str(PIDS_MAX),
            "cgroup_type": "domain",
            "delegated_parent_path": str(parent),
            "delegated_parent_uid": str(parent_stat.st_uid),
            "delegated_parent_gid": str(parent_stat.st_gid),
            "delegated_parent_mode": oct(stat.S_IMODE(parent_stat.st_mode)),
            "delegated_parent_writable": str(os.access(parent, os.W_OK)),
            "delegated_parent_subtree_control": parent_subtree_control,
            "worker_cgroup_uid": str(group_stat.st_uid),
            "worker_cgroup_mode": oct(stat.S_IMODE(group_stat.st_mode)),
            "worker_cgroup_procs_uid": str(procs_stat.st_uid),
            "worker_cgroup_procs_mode": oct(stat.S_IMODE(procs_stat.st_mode)),
            "worker_cgroup_procs_writable_by_supervisor": str(
                os.access(group / "cgroup.procs", os.W_OK)
            ),
            "initial_memory_events": initial["memory_events"],
            "initial_memory_peak_bytes": str(initial["memory_peak_bytes"]),
            "initial_memory_swap_current_bytes": str(initial["memory_swap_current_bytes"]),
            "initial_memory_swap_peak_bytes": str(initial["memory_swap_peak_bytes"]),
            "parent_memory_max_before": parent_snapshot.get("memory.max", "unavailable"),
            "parent_memory_swap_max_before": parent_snapshot.get(
                "memory.swap.max", "unavailable"
            ),
            "parent_cpu_max_before": parent_snapshot.get("cpu.max", "unavailable"),
            "parent_pids_max_before": parent_snapshot.get("pids.max", "unavailable"),
        }
    except Exception:
        _cleanup_group(group, None)
        raise


def _run_synthetic_canary(
    *,
    mode: str,
    memory_limit_bytes: int = CANARY_LIMIT_BYTES,
    timeout_seconds: float = WATCHDOG_SECONDS,
) -> dict[str, Any]:
    """Run one of the source-fixed synthetic canary worker modes."""
    if mode not in {"oom", "timeout", "success"}:
        raise ValueError("Only fixed synthetic canary modes are supported.")
    if type(timeout_seconds) not in (int, float) or not (1 <= timeout_seconds <= 30):
        raise ValueError("Canary timeout must be between 1 and 30 seconds.")
    mount, parent, group, configured = _create_group(
        memory_limit_bytes=memory_limit_bytes
    )
    gate_read, gate_write = os.pipe()
    report_read, report_write = os.pipe()
    os.set_inheritable(gate_read, True)
    os.set_inheritable(report_write, True)
    worker_pid: int | None = None
    wait_status: int | None = None
    usage: Any = None
    report_bytes = b""
    membership: set[int] = set()
    watchdog_fired = False
    cleanup_ok = False
    events_after: dict[str, int] = {}
    peak_bytes: int | None = None
    current_bytes: int | None = None
    swap_current: int | None = None
    swap_peak: int | None = None
    cpu_stat: dict[str, int] = {}
    try:
        worker_pid = os.fork()
        if worker_pid == 0:
            try:
                os.close(gate_write)
                os.close(report_read)
                os.setsid()
                environment = os.environ.copy()
                environment["ARCHON_R4_GATE_FD"] = str(gate_read)
                environment["ARCHON_R4_REPORT_FD"] = str(report_write)
                os.execve(
                    sys.executable,
                    [
                        sys.executable,
                        "-B",
                        "-m",
                        "archon.amca_r4_canary_worker",
                        f"--{mode}-canary",
                    ],
                    environment,
                )
            except BaseException:
                os._exit(127)
        os.close(gate_read)
        os.close(report_write)
        gate_read = -1
        report_write = -1

        _write_control(group, "pids.max", str(PIDS_MAX))
        try:
            with (group / "cgroup.procs").open("w", encoding="ascii") as target:
                target.write(f"{worker_pid}\n")
        except OSError as exc:
            raise ContainmentUnavailable("Could not place worker in its cgroup.") from exc
        expected_group_path = _mount_relative_group(mount, group)
        if _proc_cgroup(worker_pid) != expected_group_path:
            raise ContainmentUnavailable("Worker cgroup placement did not verify.")
        os.write(gate_write, b"R")
        os.close(gate_write)
        gate_write = -1

        deadline = time.monotonic() + timeout_seconds
        membership = _wait_for_group_count(group, 2 if mode == "oom" else 1, deadline)
        child_pid_set = membership - {worker_pid}
        if mode == "oom":
            if not child_pid_set:
                raise ContainmentUnavailable("Forked synthetic child was not visible in the cgroup.")
            for child_pid in child_pid_set:
                if _proc_cgroup(child_pid) != expected_group_path:
                    raise ContainmentUnavailable("A forked worker child escaped its cgroup.")

        while time.monotonic() < deadline:
            waited, status, ru = os.wait4(worker_pid, os.WNOHANG)
            if waited == worker_pid:
                wait_status, usage = status, ru
                break
            time.sleep(0.01)
        if wait_status is None:
            watchdog_fired = True
            _kill_cgroup(group, worker_pid)
            waited, status, ru = os.wait4(worker_pid, 0)
            if waited != worker_pid:
                raise ContainmentUnavailable("Worker wait4 did not reap the process.")
            wait_status, usage = status, ru

        report_parts: list[bytes] = []
        while True:
            chunk = os.read(report_read, 4096)
            if not chunk:
                break
            report_parts.append(chunk)
            if sum(map(len, report_parts)) > 16_384:
                raise ContainmentUnavailable("Canary metadata exceeded its bound.")
        report_bytes = b"".join(report_parts)

        events_after = _parse_kv(_read_text(group / "memory.events"))
        initial_events = _parse_kv(configured["initial_memory_events"])
        peak_bytes = _read_number(group / "memory.peak")
        current_bytes = _read_number(group / "memory.current")
        swap_current = _read_number(group / "memory.swap.current")
        swap_peak = _read_number(group / "memory.swap.peak")
        cpu_stat = _parse_kv(_read_text(group / "cpu.stat"))

        if mode == "oom":
            try:
                worker_report = json.loads(report_bytes.decode("ascii"))
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                raise ContainmentUnavailable("Canary worker did not return valid wait4 metadata.") from exc
        else:
            worker_report = {}
        exit_code = os.waitstatus_to_exitcode(wait_status)
        if mode == "oom":
            checks_pass = (
                not watchdog_fired
                and exit_code == 0
                and worker_report.get("child_signal") == signal.SIGKILL
                and worker_report.get("waited_pid_matches") is True
                and events_after.get("oom_kill", 0) > initial_events.get("oom_kill", 0)
                and peak_bytes is not None
                and peak_bytes <= memory_limit_bytes
                and swap_current == 0
                and swap_peak == 0
            )
        elif mode == "timeout":
            checks_pass = (
                watchdog_fired
                and exit_code == -signal.SIGKILL
                and peak_bytes is not None
                and peak_bytes <= memory_limit_bytes
                and swap_current == 0
                and swap_peak == 0
            )
        else:
            checks_pass = (
                not watchdog_fired
                and exit_code == 0
                and events_after.get("oom", 0) == initial_events.get("oom", 0)
                and events_after.get("oom_kill", 0)
                == initial_events.get("oom_kill", 0)
                and peak_bytes is not None
                and peak_bytes <= memory_limit_bytes
                and swap_current == 0
                and swap_peak == 0
            )
        if not checks_pass:
            raise ContainmentUnavailable(f"Synthetic {mode} canary failed an acceptance check.")
        parent_unchanged = all(
            _read_text(parent / name) == value
            for name, value in (
                ("memory.max", configured["parent_memory_max_before"]),
                ("memory.swap.max", configured["parent_memory_swap_max_before"]),
                ("cpu.max", configured["parent_cpu_max_before"]),
                ("pids.max", configured["parent_pids_max_before"]),
            )
            if value != "unavailable" and (parent / name).is_file()
        )
        if not parent_unchanged:
            raise ContainmentUnavailable("A shared parent cgroup setting changed.")
        cleanup_ok = _cleanup_group(group, worker_pid)
        if not cleanup_ok:
            raise ContainmentUnavailable("Disposable worker cgroup cleanup failed.")
        return {
            "schema": "archon.amca-r4-cgroup-canary.v1",
            "scope": "synthetic_only",
            "configured_memory_max_bytes": int(configured["memory_max_bytes_initial"]),
            "effective_canary_memory_max_bytes": int(
                configured["memory_max_bytes_effective"]
            ),
            "memory_swap_max_bytes": int(configured["memory_swap_max_bytes"]),
            "cpu_max": configured["cpu_max"],
            "pids_max": int(configured["pids_max"]),
            "worker_pid": worker_pid,
            "worker_process_tree_pids": sorted(membership),
            "worker_tree_cgroup_path": expected_group_path,
            "delegated_parent_path": configured["delegated_parent_path"],
            "delegated_parent_uid": int(configured["delegated_parent_uid"]),
            "delegated_parent_gid": int(configured["delegated_parent_gid"]),
            "delegated_parent_mode": configured["delegated_parent_mode"],
            "delegated_parent_writable": configured["delegated_parent_writable"] == "True",
            "delegated_parent_subtree_control": configured[
                "delegated_parent_subtree_control"
            ],
            "worker_cgroup_uid": int(configured["worker_cgroup_uid"]),
            "worker_cgroup_mode": configured["worker_cgroup_mode"],
            "worker_cgroup_procs_uid": int(configured["worker_cgroup_procs_uid"]),
            "worker_cgroup_procs_mode": configured["worker_cgroup_procs_mode"],
            "worker_cgroup_procs_writable_by_supervisor": (
                configured["worker_cgroup_procs_writable_by_supervisor"] == "True"
            ),
            "same_uid_cgroup_migration_protection_verified": (
                configured["worker_cgroup_procs_writable_by_supervisor"] == "False"
            ),
            "worker_wait4_exit_code": exit_code,
            "worker_wait4_signal": os.WTERMSIG(wait_status)
            if os.WIFSIGNALED(wait_status) else None,
            "worker_ru_maxrss_kib": usage.ru_maxrss if usage is not None else None,
            "child_wait4": worker_report,
            "memory_peak_bytes": peak_bytes,
            "memory_current_after_worker_exit_bytes": current_bytes,
            "memory_swap_current_bytes": swap_current,
            "memory_swap_peak_bytes": swap_peak,
            "memory_events": events_after,
            "cpu_stat": cpu_stat,
            "watchdog_fired": watchdog_fired,
            "shared_parent_settings_unchanged": parent_unchanged,
            "cleanup_succeeded": cleanup_ok,
            "model_loaded": False,
            "inference_calls": 0,
            "optimizer_steps": 0,
            "heldout_reads": 0,
        }
    finally:
        if gate_read >= 0:
            os.close(gate_read)
        if gate_write >= 0:
            os.close(gate_write)
        if report_read >= 0:
            os.close(report_read)
        if report_write >= 0:
            os.close(report_write)
        if worker_pid is not None and wait_status is None:
            _kill_cgroup(group, worker_pid)
            try:
                os.wait4(worker_pid, 0)
            except ChildProcessError:
                pass
        if not cleanup_ok:
            _cleanup_group(group, worker_pid)


def run_synthetic_oom_canary(
    *,
    memory_limit_bytes: int = CANARY_LIMIT_BYTES,
    timeout_seconds: float = WATCHDOG_SECONDS,
) -> dict[str, Any]:
    """Prove a synthetic child hits a disposable lower limit and gets reaped."""
    return _run_synthetic_canary(
        mode="oom",
        memory_limit_bytes=memory_limit_bytes,
        timeout_seconds=timeout_seconds,
    )


def run_synthetic_timeout_canary(
    *,
    memory_limit_bytes: int = CANARY_LIMIT_BYTES,
    timeout_seconds: float = 1.0,
) -> dict[str, Any]:
    """Prove the watchdog kills and reaps the source-fixed sleeping worker."""
    return _run_synthetic_canary(
        mode="timeout",
        memory_limit_bytes=memory_limit_bytes,
        timeout_seconds=timeout_seconds,
    )


def run_accounted_synthetic_attempt(
    *,
    ledger_path: Path,
    registration: dict[str, Any],
    approval_raw: bytes,
    signature_raw: bytes,
    attempt_id: str = "synthetic-attempt-001",
    ordinal: int = 1,
) -> dict[str, Any]:
    """Verify a signed exact registration, reserve, then run only a synthetic worker."""
    from .amca_r4_ledger import R4AttemptLedger
    from .amca_r4_registration import verify_signed_approval

    approval = verify_signed_approval(
        registration,
        approval_raw,
        signature_raw,
    )
    registration_sha = approval["registration_sha256"]
    ledger = R4AttemptLedger(Path(ledger_path))
    ledger.begin_run(
        registration_sha256=registration_sha,
        approval_id=approval["approval_id"],
    )
    ledger.reserve_attempt(
        registration_sha256=registration_sha,
        attempt_id=attempt_id,
        ordinal=ordinal,
    )
    ledger.mark_started(
        registration_sha256=registration_sha,
        ordinal=ordinal,
    )
    try:
        result = _run_synthetic_canary(
            mode="success",
            memory_limit_bytes=CANARY_LIMIT_BYTES,
            timeout_seconds=WATCHDOG_SECONDS,
        )
        evidence = {
            "exit_code": result["worker_wait4_exit_code"],
            "exit_signal": result["worker_wait4_signal"],
            "memory_peak_bytes": result["memory_peak_bytes"],
            "memory_swap_peak_bytes": result["memory_swap_peak_bytes"],
            "memory_events": {
                key: result["memory_events"].get(key, 0)
                for key in ("oom", "oom_kill")
            },
            "cpu_stat": result["cpu_stat"],
            "cleanup": result["cleanup_succeeded"],
        }
        ledger.settle_attempt(
            registration_sha256=registration_sha,
            ordinal=ordinal,
            status="COMPLETED",
            evidence=evidence,
        )
    except Exception:
        ledger.settle_attempt(
            registration_sha256=registration_sha,
            ordinal=ordinal,
            status="FAILED",
            evidence={
                "exit_code": None,
                "exit_signal": None,
                "memory_peak_bytes": None,
                "memory_swap_peak_bytes": None,
                "memory_events": {},
                "cpu_stat": {},
                "cleanup": False,
                "failure_code": "synthetic_supervisor_failed",
            },
        )
        raise
    return {
        "scope": "synthetic_only",
        "approval_id": approval["approval_id"],
        "registration_sha256": registration_sha,
        "attempt": result,
        "ledger": ledger.snapshot(registration_sha),
        "model_loaded": False,
        "inference_calls": 0,
        "optimizer_steps": 0,
        "heldout_reads": 0,
    }

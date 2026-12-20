"""Independent Archon Resource Supervisor v0.1.

G4LO alignment (architectural responsibilities only):
  - Watch: monitors child process elapsed wall-clock time, memory, step count,
    non-finite loss events, and enforces stop/kill on breach.
  - MathCore: validates declared limits before launch.
  - ProofGate: refuses missing authorization or modified registration.
  - Ledger: appends append-only JSONL (not tamper-evident) evidence record per run.
  - Human: production authorization is outside this synthetic reference.
"""

from __future__ import annotations

import json
import math
import os
import resource
import select
import signal
import subprocess
import sys
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Mapping, Sequence

from .checkpoints import (
    CheckpointError,
    CheckpointManifest,
    load_verified_checkpoint,
    save_atomic_checkpoint,
)
from .contracts import (
    AuthorizationToken,
    ContractError,
    validate_registration_and_auth,
)
from .probe import EnforcementCapabilities, probe_environment


@dataclass(frozen=True)
class SupervisorConfig:
    """Configuration for a supervised workload execution."""

    registration: Mapping[str, Any]
    authorization: AuthorizationToken | None
    checkpoint_dir: Path
    ledger_path: Path
    expected_registration: Mapping[str, Any] | None = None
    resume: bool = False
    require_cgroup_memory_isolation: bool = False
    poll_interval_seconds: float = 0.05
    term_grace_seconds: float = 1.0
    capabilities_override: EnforcementCapabilities | None = None
    apply_rlimit_as: bool = True


@dataclass
class RunOutcome:
    """Structured final evidence record returned and appended to the Ledger."""

    status: str  # COMPLETED | BLOCKED | KILLED_TIMEOUT | KILLED_MEMORY | KILLED_STEP_LIMIT | KILLED_NON_FINITE_LOSS | KILLED_SUBPROCESS_ESCAPE | INTERRUPTED | FAILED
    reason: str
    experiment_id: str
    registration_hash: str | None
    resumed: bool
    initial_cumulative_steps: int
    final_cumulative_steps: int
    initial_cumulative_elapsed_seconds: float
    session_elapsed_seconds: float
    final_cumulative_elapsed_seconds: float
    max_optimizer_steps: int | None
    max_elapsed_seconds: float | None
    max_memory_bytes: int | None
    peak_memory_bytes: int | None
    memory_measurement_method: str
    hard_memory_enforced: bool
    enforcement_mode: str
    last_valid_checkpoint: str | None
    child_returncode: int | None
    ledger_path: str
    timestamp_utc: str = field(
        default_factory=lambda: time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    )

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _append_ledger(ledger_path: Path, outcome: RunOutcome) -> None:
    ledger_path.parent.mkdir(parents=True, exist_ok=True)
    with ledger_path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(outcome.to_dict(), sort_keys=True) + "\n")
        f.flush()
        os.fsync(f.fileno())


def _read_proc_vm_hwm_bytes(pid: int) -> int | None:
    """Read Linux kernel high-water-mark RSS (VmHWM) in bytes for a PID."""
    status_path = Path(f"/proc/{pid}/status")
    try:
        for line in status_path.read_text(encoding="utf-8").splitlines():
            if line.startswith("VmHWM:"):
                parts = line.split()
                if len(parts) >= 2 and parts[1].isdigit():
                    return int(parts[1]) * 1024
    except OSError:
        return None
    return None


def _terminate_process_group(pid: int, grace_seconds: float) -> int | None:
    """Send SIGTERM to process group, then SIGKILL if still alive after grace period."""
    try:
        os.killpg(pid, signal.SIGTERM)
    except ProcessLookupError:
        pass
    time.sleep(grace_seconds)
    try:
        os.killpg(pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    try:
        _, status = os.waitpid(pid, 0)
        return os.waitstatus_to_exitcode(status)
    except ChildProcessError:
        return None


def _single_thread_env() -> dict[str, str]:
    """Enforce CPU-only single-thread environment variables for child workload."""
    env = os.environ.copy()
    env.update(
        {
            "CUDA_VISIBLE_DEVICES": "",
            "OMP_NUM_THREADS": "1",
            "OPENBLAS_NUM_THREADS": "1",
            "MKL_NUM_THREADS": "1",
            "VECLIB_MAXIMUM_THREADS": "1",
            "NUMEXPR_NUM_THREADS": "1",
            "TORCH_NUM_THREADS": "1",
            "PYTHONUNBUFFERED": "1",
        }
    )
    return env


def run_supervised_workload(
    config: SupervisorConfig,
    command: Sequence[str],
    *,
    external_stop_event: Any | None = None,
) -> RunOutcome:
    """Run a workload command under independent Watch/ProofGate/Ledger controls."""
    caps = config.capabilities_override or probe_environment()
    exp_id = str(config.registration.get("experiment_id", "UNKNOWN"))
    max_steps = config.registration.get("max_optimizer_steps")
    max_elapsed = config.registration.get("max_elapsed_seconds")
    max_mem = config.registration.get("max_memory_bytes")

    def _blocked(reason: str, reg_hash: str | None = None) -> RunOutcome:
        out = RunOutcome(
            status="BLOCKED",
            reason=reason,
            experiment_id=exp_id,
            registration_hash=reg_hash,
            resumed=config.resume,
            initial_cumulative_steps=0,
            final_cumulative_steps=0,
            initial_cumulative_elapsed_seconds=0.0,
            session_elapsed_seconds=0.0,
            final_cumulative_elapsed_seconds=0.0,
            max_optimizer_steps=max_steps,
            max_elapsed_seconds=max_elapsed,
            max_memory_bytes=max_mem,
            peak_memory_bytes=None,
            memory_measurement_method="none",
            hard_memory_enforced=False,
            enforcement_mode=caps.hard_memory_mode,
            last_valid_checkpoint=None,
            child_returncode=None,
            ledger_path=str(config.ledger_path),
        )
        _append_ledger(config.ledger_path, out)
        return out

    # 1. ProofGate + MathCore validation
    try:
        reg_hash = validate_registration_and_auth(
            config.registration,
            config.authorization,
            expected_registration=config.expected_registration,
        )
    except ContractError as exc:
        return _blocked(str(exc))

    # Reference fixtures are not a production training authorization mechanism.
    if list(command[:3]) != [sys.executable, "-m", "archon_supervisor.synthetic_worker"] or len(command) < 4 or command[3] not in {"normal", "timeout", "memory_leak", "step_overrun", "nan_loss", "interrupt_after_ckpt", "resume_check"}:
        return _blocked("SYNTHETIC_ONLY: real training is disabled", reg_hash=reg_hash)
    if config.require_cgroup_memory_isolation:
        return _blocked("UNSUPPORTED_ENFORCEMENT: isolated cgroup runtime not implemented", reg_hash=reg_hash)
    if not config.apply_rlimit_as or not caps.rlimit_as_supported:
        return _blocked("UNSUPPORTED_ENFORCEMENT: fixture requires RLIMIT_AS", reg_hash=reg_hash)

    # 2. Fail-closed enforcement check
    if config.require_cgroup_memory_isolation and not caps.supports_isolated_cgroup_memory:
        return _blocked(
            f"UNSUPPORTED_ENFORCEMENT: isolated cgroup v2 memory enforcement unavailable ({caps.cgroup_probe_detail})",
            reg_hash=reg_hash,
        )
    if not caps.supports_hard_memory_limit:
        return _blocked(
            "UNSUPPORTED_ENFORCEMENT: neither cgroup v2 nor RLIMIT_AS hard memory limit is supported",
            reg_hash=reg_hash,
        )

    # 3. Cumulative budget & checkpoint verification
    initial_steps = 0
    initial_elapsed = 0.0
    last_valid_ckpt_name: str | None = None
    last_manifest: CheckpointManifest | None = None

    if config.resume:
        try:
            last_manifest, _ = load_verified_checkpoint(
                config.checkpoint_dir,
                expected_experiment_id=exp_id,
                expected_registration_hash=reg_hash,
            )
            initial_steps = last_manifest.cumulative_optimizer_steps
            initial_elapsed = last_manifest.cumulative_elapsed_seconds
            last_valid_ckpt_name = last_manifest.checkpoint_file
        except CheckpointError as exc:
            return _blocked(str(exc), reg_hash=reg_hash)

    # A prior terminal outcome can consume more budget than its checkpoint.
    if config.ledger_path.exists():
        try:
            prior = [json.loads(line) for line in config.ledger_path.read_text().splitlines() if line.strip()]
            prior = [r for r in prior if r.get("registration_hash") == reg_hash and r.get("status") != "BLOCKED"]
            if prior:
                if not config.resume:
                    return _blocked("RELAUNCH_FORBIDDEN: use verified resume", reg_hash=reg_hash)
                if max(r["final_cumulative_steps"] for r in prior) > initial_steps:
                    return _blocked("CHECKPOINT_BEHIND_CONSUMED_STEPS", reg_hash=reg_hash)
                initial_elapsed = max(initial_elapsed, *(r["final_cumulative_elapsed_seconds"] for r in prior))
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            return _blocked("LEDGER_INVALID", reg_hash=reg_hash)

    remaining_steps = int(config.registration["max_optimizer_steps"]) - initial_steps
    remaining_elapsed = float(config.registration["max_elapsed_seconds"]) - initial_elapsed
    mem_limit = int(config.registration["max_memory_bytes"])

    if remaining_steps <= 0:
        return _blocked(
            f"STEP_BUDGET_EXHAUSTED: cumulative_steps={initial_steps} >= max={config.registration['max_optimizer_steps']}",
            reg_hash=reg_hash,
        )
    if remaining_elapsed <= 0:
        return _blocked(
            f"TIME_BUDGET_EXHAUSTED: cumulative_elapsed={initial_elapsed:.3f}s >= max={config.registration['max_elapsed_seconds']}s",
            reg_hash=reg_hash,
        )

    # 4. Prepare child process environment & preexec hard limits
    env = _single_thread_env()
    env["ARCHON_EXPERIMENT_ID"] = exp_id
    env["ARCHON_REGISTRATION_HASH"] = reg_hash
    env["ARCHON_INITIAL_STEPS"] = str(initial_steps)
    env["ARCHON_REMAINING_STEPS"] = str(remaining_steps)
    env["ARCHON_REMAINING_SECONDS"] = f"{remaining_elapsed:.6f}"
    env["ARCHON_MAX_MEMORY_BYTES"] = str(mem_limit)
    env["ARCHON_CHECKPOINT_DIR"] = str(config.checkpoint_dir)

    hard_mem_enforced = False
    enforcement_mode = "rlimit_as_per_process_virtual_address_space"

    def _preexec() -> None:
        # New session/process group so we can kill the entire tree cleanly
        os.setsid()
        if config.apply_rlimit_as and caps.rlimit_as_supported:
            resource.setrlimit(resource.RLIMIT_AS, (mem_limit, mem_limit))

    if config.apply_rlimit_as and caps.rlimit_as_supported:
        hard_mem_enforced = False  # No aggregate physical-memory enforcement.

    session_start = time.monotonic()
    deadline = session_start + remaining_elapsed

    # No cgroup runtime is implemented; real workloads are blocked above.
    proc = subprocess.Popen(
        list(command),
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        text=True,
        bufsize=1,
        env=env,
        preexec_fn=_preexec,
    )

    cumulative_steps = initial_steps
    peak_mem_bytes: int | None = None
    measurement_method = "proc_vmhwm_sampled_single_pid"
    stop_status: str | None = None
    stop_reason: str = ""
    child_rc: int | None = None
    stdout_buf = ""

    def _sample_memory() -> None:
        nonlocal peak_mem_bytes
        hwm = _read_proc_vm_hwm_bytes(proc.pid)
        if hwm is not None:
            peak_mem_bytes = hwm if peak_mem_bytes is None else max(peak_mem_bytes, hwm)

    try:
        assert proc.stdout is not None
        stdout_fd = proc.stdout.fileno()
        while True:
            now = time.monotonic()
            _sample_memory()

            # Check external interrupt signal / stop event
            if external_stop_event is not None and external_stop_event.is_set():
                stop_status = "INTERRUPTED"
                stop_reason = "External stop event triggered"
                child_rc = _terminate_process_group(proc.pid, config.term_grace_seconds)
                break

            # Independent wall-clock timeout enforcement (covers init, train, eval, ckpt)
            if now >= deadline:
                stop_status = "KILLED_TIMEOUT"
                stop_reason = (
                    f"Elapsed time budget exceeded (remaining={remaining_elapsed:.3f}s, "
                    f"max={config.registration['max_elapsed_seconds']}s)"
                )
                child_rc = _terminate_process_group(proc.pid, config.term_grace_seconds)
                break

            # Read structured JSONL telemetry from child without blocking past poll interval
            rlist, _, _ = select.select([stdout_fd], [], [], config.poll_interval_seconds)
            if rlist:
                chunk = os.read(stdout_fd, 4096).decode("utf-8", errors="replace")
                if chunk:
                    stdout_buf += chunk
                    while "\n" in stdout_buf:
                        line, stdout_buf = stdout_buf.split("\n", 1)
                        line = line.strip()
                        if not line:
                            continue
                        try:
                            event = json.loads(line)
                        except json.JSONDecodeError:
                            continue

                        etype = event.get("event")
                        if etype == "step_proposed":
                            proposed_step = int(event.get("cumulative_step", 0))
                            if proposed_step > int(config.registration["max_optimizer_steps"]):
                                stop_status = "KILLED_STEP_LIMIT"
                                stop_reason = (
                                    f"Unauthorized optimizer step proposed: {proposed_step} > "
                                    f"max {config.registration['max_optimizer_steps']}"
                                )
                                child_rc = _terminate_process_group(
                                    proc.pid, config.term_grace_seconds
                                )
                                break
                        elif etype == "step_committed":
                            step = int(event.get("cumulative_step", cumulative_steps))
                            loss = event.get("loss")
                            if step > int(config.registration["max_optimizer_steps"]):
                                stop_status = "KILLED_STEP_LIMIT"
                                stop_reason = (
                                    f"Step limit breached: {step} > "
                                    f"max {config.registration['max_optimizer_steps']}"
                                )
                                child_rc = _terminate_process_group(
                                    proc.pid, config.term_grace_seconds
                                )
                                break
                            if loss is not None and (
                                isinstance(loss, (int, float))
                                and not math.isfinite(loss)
                            ):
                                stop_status = "KILLED_NON_FINITE_LOSS"
                                stop_reason = f"Non-finite loss detected at step {step}: {loss}"
                                child_rc = _terminate_process_group(
                                    proc.pid, config.term_grace_seconds
                                )
                                break
                            cumulative_steps = max(cumulative_steps, step)
                        elif etype == "checkpoint_saved":
                            ckpt_file = event.get("checkpoint_file")
                            if ckpt_file:
                                try:
                                    manifest, _ = load_verified_checkpoint(
                                        config.checkpoint_dir,
                                        expected_experiment_id=exp_id,
                                        expected_registration_hash=reg_hash,
                                    )
                                    last_manifest = manifest
                                    last_valid_ckpt_name = manifest.checkpoint_file
                                    cumulative_steps = max(
                                        cumulative_steps,
                                        manifest.cumulative_optimizer_steps,
                                    )
                                except CheckpointError as exc:
                                    stop_status = "FAILED"
                                    stop_reason = f"Checkpoint verification failed: {exc}"
                                    child_rc = _terminate_process_group(
                                        proc.pid, config.term_grace_seconds
                                    )
                                    break
                        elif etype == "subprocess_escape":
                            stop_status = "KILLED_SUBPROCESS_ESCAPE"
                            stop_reason = "Unauthorized subprocess creation detected"
                            child_rc = _terminate_process_group(
                                proc.pid, config.term_grace_seconds
                            )
                            break
                        elif etype == "memory_error":
                            stop_status = "KILLED_MEMORY"
                            stop_reason = str(event.get("detail", "Memory limit reached"))
                            child_rc = _terminate_process_group(
                                proc.pid, config.term_grace_seconds
                            )
                            break
                        elif etype == "non_finite_loss":
                            stop_status = "KILLED_NON_FINITE_LOSS"
                            stop_reason = str(event.get("detail", "Non-finite loss"))
                            child_rc = _terminate_process_group(
                                proc.pid, config.term_grace_seconds
                            )
                            break
                    if stop_status is not None:
                        break

            # Check if child exited on its own
            rc = proc.poll()
            if rc is not None and rlist and not chunk:
                child_rc = rc
                break

    except KeyboardInterrupt:
        stop_status = "INTERRUPTED"
        stop_reason = "Supervisor received KeyboardInterrupt"
        child_rc = _terminate_process_group(proc.pid, config.term_grace_seconds)

    session_elapsed = time.monotonic() - session_start
    total_elapsed = initial_elapsed + session_elapsed

    # Check stderr for MemoryError / OOM / Killed signals and close pipes cleanly
    stderr_text = ""
    try:
        if proc.stderr is not None:
            stderr_text = proc.stderr.read() or ""
    except Exception:
        pass
    finally:
        if proc.stdout is not None:
            proc.stdout.close()
        if proc.stderr is not None:
            proc.stderr.close()
        if proc.poll() is None:
            try:
                proc.wait(timeout=0.5)
            except Exception:
                pass
        else:
            # Ensure Popen internal returncode is finalized without ResourceWarning
            proc.wait()

    if stop_status is None:
        if child_rc == 0:
            stop_status = "COMPLETED"
            stop_reason = "Workload finished cleanly within all budgets"
        elif "MemoryError" in stderr_text or "Cannot allocate memory" in stderr_text:
            stop_status = "KILLED_MEMORY"
            stop_reason = f"Workload terminated by memory enforcement (rc={child_rc})"
        else:
            stop_status = "FAILED"
            stop_reason = f"Workload exited with non-zero code {child_rc}: {stderr_text.strip()[:240]}"

    peak_memory_bytes = peak_mem_bytes
    if peak_memory_bytes is None:
        measurement_method = "unknown"

    outcome = RunOutcome(
        status=stop_status,
        reason=stop_reason,
        experiment_id=exp_id,
        registration_hash=reg_hash,
        resumed=config.resume,
        initial_cumulative_steps=initial_steps,
        final_cumulative_steps=cumulative_steps,
        initial_cumulative_elapsed_seconds=round(initial_elapsed, 6),
        session_elapsed_seconds=round(session_elapsed, 6),
        final_cumulative_elapsed_seconds=round(total_elapsed, 6),
        max_optimizer_steps=int(config.registration["max_optimizer_steps"]),
        max_elapsed_seconds=float(config.registration["max_elapsed_seconds"]),
        max_memory_bytes=mem_limit,
        peak_memory_bytes=peak_memory_bytes,
        memory_measurement_method=measurement_method,
        hard_memory_enforced=hard_mem_enforced,
        enforcement_mode=enforcement_mode,
        last_valid_checkpoint=last_valid_ckpt_name,
        child_returncode=child_rc,
        ledger_path=str(config.ledger_path),
    )
    _append_ledger(config.ledger_path, outcome)
    return outcome

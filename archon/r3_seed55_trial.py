"""One-shot, owner-scoped R3 exploratory seed-55 training entry.

This path is deliberately separate from the general AMC-001 runner and its
blocked workflow gate. It accepts only one pinned local R3 registration, creates
one durable no-retry receipt, and launches one CPU worker under a monotonic
parent watchdog. Its observed worker-process RSS threshold is a soft stop, not
an independently enforced aggregate cgroup limit.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import time
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
REGISTRATION_PATH = (
    ROOT
    / "docs/research/artifacts/2026-12-30-amc-001-r3-seed55/"
    / "registration.json"
)
RUN_RELATIVE = "archon/runs/amc-001-r3-seed55-2026-12-30"
RUN_DIRECTORY = ROOT / RUN_RELATIVE
R3_ID = "AMC-001-OF-001-R3"
R2_PROPOSAL_SHA256 = "43f5a40c396e216d05bd89f138c22d8d886745deaa4796c188091a9c4f6e2b8f"
FIXTURE_SHA256 = "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c"
ORIGINAL_REGISTRATION_SHA256 = "64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa"
from .r2_execution_readiness import R2_EVALUATION_STEPS as EVALUATION_STEPS
MAX_OPTIMIZER_STEPS = 500
MAX_INFERENCE_CALLS = 96
MAX_WALL_NS = 600_000_000_000
RSS_SOFT_STOP_BYTES = 2_147_483_648
MIN_START_HOST_AVAILABLE_BYTES = 3_221_225_472
MIN_SHARED_CGROUP_HEADROOM_BYTES = 2_147_483_648
EXPECTED_SHARED_CGROUP = {
    "memory_max_bytes": 8_589_934_592,
    "memory_swap_max_bytes": 8_589_934_592,
    "cpu_max": "400000 100000",
    "cpuset_cpus_effective": "0-3",
}
SOURCE_PATHS = (
    "archon/config.py",
    "archon/inference.py",
    "archon/micro_correctness.py",
    "archon/micro_training_batch.py",
    "archon/micro_training_runner.py",
    "archon/model.py",
    "archon/r2_execution_readiness.py",
    "archon/r3_seed55_trial.py",
    "archon/tokenizer.py",
)
ARTIFACT_PINS = {
    "r2_proposal": {
        "path": "docs/research/artifacts/2026-12-30-amc-001-seed55-proposal/registration-proposal.json",
        "bytes": 4941,
        "sha256": R2_PROPOSAL_SHA256,
    },
    "overfit_fixture": {
        "path": "docs/research/artifacts/2026-12-19-amc-001/overfit.jsonl",
        "bytes": 3192,
        "sha256": FIXTURE_SHA256,
    },
    "original_registration": {
        "path": "docs/research/artifacts/2026-12-20-amc-001-overfit/registration.json",
        "bytes": 4110,
        "sha256": ORIGINAL_REGISTRATION_SHA256,
    },
}


class R3Denied(ValueError):
    """A malformed, changed, reused, or out-of-scope R3 request."""


def _reject_duplicate_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise R3Denied(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def _reject_json_constant(value: str) -> None:
    raise R3Denied(f"invalid JSON constant: {value}")


def strict_json(raw: bytes) -> dict[str, Any]:
    if type(raw) is not bytes:
        raise R3Denied("registration must be read as raw bytes")
    try:
        value = json.loads(
            raw.decode("utf-8", errors="strict"),
            object_pairs_hook=_reject_duplicate_keys,
            parse_constant=_reject_json_constant,
        )
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise R3Denied("registration is not strict UTF-8 JSON") from exc
    if not isinstance(value, dict):
        raise R3Denied("registration root must be an object")
    return value


def validate_registration_object(value: dict[str, Any]) -> None:
    """Check the complete immutable R3 scope, not the R2 or general runner."""
    expected_keys = {
        "schema",
        "registration_id",
        "status",
        "candidate",
        "model_config",
        "training",
        "budget",
        "shared_environment",
        "evaluation",
        "scope",
        "owner_approval",
        "artifact_pins",
        "source",
        "private_run_path",
        "initial_results",
    }
    if set(value) != expected_keys:
        raise R3Denied("registration fields differ from the complete R3 schema")
    if value.get("schema") != "archon.amc-001-r3-local-trial.v1":
        raise R3Denied("unexpected R3 schema")
    if value.get("registration_id") != R3_ID:
        raise R3Denied("unexpected R3 registration identity")
    if value.get("status") != "owner_approved_scoped_local_trial":
        raise R3Denied("R3 is not recorded as the scoped exploratory trial")
    if value.get("candidate") != {
        "id": R3_ID,
        "seed": 55,
        "python_seed": 55,
        "torch_seed": 55,
        "cohort": "development-overfit-only",
        "fresh_initialization": True,
        "codec": "existing-utf8-byte-258",
        "objective": "answer-suffix-only-including-separator-and-eos",
        "split": "frozen-overfit",
        "parameter_count": 90560,
    }:
        raise R3Denied("candidate differs from the exact R3 scope")
    if value.get("model_config") != {
        "layers": 2,
        "width": 64,
        "intermediate_size": 128,
        "heads": 4,
        "kv_heads": 2,
        "context_tokens": 64,
        "vocabulary_size": 258,
        "parameter_count": 90560,
    }:
        raise R3Denied("model dimensions differ from the exact R3 scope")
    if value.get("training") != {
        "optimizer": "AdamW",
        "batch_size": 16,
        "fixed_full_batch_each_step": True,
        "learning_rate": 0.001,
        "weight_decay": 0,
        "gradient_clip_norm": 1,
        "context_length_tokens": 64,
        "device": "cpu",
        "dtype": "float32",
        "torch_intra_threads": 1,
        "torch_interop_threads": 1,
        "process_cpu_affinity_count": 1,
        "cgroup_cpu_quota_independently_enforced": False,
        "deterministic_algorithms": True,
    }:
        raise R3Denied("training settings differ from the exact R3 scope")
    if value.get("budget") != {
        "max_attempted_optimizer_steps": MAX_OPTIMIZER_STEPS,
        "evaluation_steps": list(EVALUATION_STEPS),
        "max_attempted_inference_calls": MAX_INFERENCE_CALLS,
        "hard_wall_seconds_including_worker_cleanup": 600,
        "worker_tree_rss_soft_stop_bytes": RSS_SOFT_STOP_BYTES,
        "worker_tree_rss_hard_enforced": False,
        "minimum_host_mem_available_before_start_bytes": MIN_START_HOST_AVAILABLE_BYTES,
        "minimum_shared_cgroup_headroom_before_start_bytes": MIN_SHARED_CGROUP_HEADROOM_BYTES,
        "stop_on_first_16_of_16": True,
    }:
        raise R3Denied("R3 budget or schedule changed")
    if value.get("shared_environment") != {
        "expected_parent_cgroup": EXPECTED_SHARED_CGROUP,
        "dedicated_worker_cgroup": False,
        "aggregate_2gib_limit_hard_enforced": False,
        "swap_zero_hard_enforced": False,
        "network_namespace_isolation": False,
        "network_io_by_trial_program": "none",
        "worker_processes": 1,
    }:
        raise R3Denied("shared environment limits or claims changed")
    if value.get("evaluation") != {
        "scheduled_steps": list(EVALUATION_STEPS),
        "prompt_only_generator": True,
        "expected_answer_passed_to_generator": False,
        "greedy_argmax": True,
        "max_new_tokens": 16,
        "strict_canonical_integer": True,
        "eos_required": True,
        "fixed_denominator_per_evaluation": 16,
        "independent_exact_integer_reference": True,
        "raw_completions_persisted": False,
        "stop_at_first_16_of_16": True,
    }:
        raise R3Denied("evaluation boundary changed")
    if value.get("scope") != {
        "runs": 1,
        "resume": False,
        "retry": False,
        "other_seeds": False,
        "development_splits_accessed": False,
        "final_holdout_accessed": False,
        "public_weights_changed": False,
        "stage05_used": False,
    }:
        raise R3Denied("R3 scope broadened")
    if value.get("owner_approval") != {
        "record_type": "explicit_owner_direction_in_current_chat",
        "quoted_direction": "Yes do an and R3",
        "scope": "one local synthetic AMC-001-OF-001-R3 seed-55 exploratory trial",
        "cryptographic_authentication": False,
        "does_not_override_platform_restrictions": True,
    }:
        raise R3Denied("R3 owner-direction record differs from this scoped request")
    if value.get("artifact_pins") != ARTIFACT_PINS:
        raise R3Denied("R2 proposal, frozen fixture, or original registration pins changed")
    source = value.get("source")
    if not isinstance(source, dict) or set(source) != {"source_revision", "files"}:
        raise R3Denied("source identity is missing")
    if not isinstance(source.get("files"), dict):
        raise R3Denied("source file pins are malformed")
    if tuple(sorted(source["files"])) != tuple(sorted(SOURCE_PATHS)):
        raise R3Denied("source file pin list differs from the reviewed R3 entry")
    for path, digest in source["files"].items():
        if not isinstance(digest, str) or re.fullmatch(r"[0-9a-f]{64}", digest) is None:
            raise R3Denied(f"malformed source SHA-256: {path}")
    source_revision = source.get("source_revision")
    if not isinstance(source_revision, str) or re.fullmatch(r"[0-9a-f]{40}", source_revision) is None:
        raise R3Denied("source revision is malformed")
    if value.get("private_run_path") != RUN_RELATIVE:
        raise R3Denied("private run path differs from the one-shot R3 path")
    if value.get("initial_results") != {
        "optimizer_steps_attempted": None,
        "optimizer_steps_completed": None,
        "inference_calls_attempted": None,
        "inference_calls_completed": None,
        "accuracy": None,
        "loss": None,
        "private_weight_sha256": None,
        "energy_joules": None,
    }:
        raise R3Denied("registration must not claim unmeasured results")


def reserve_next(current: int, maximum: int, label: str) -> int:
    """Charge one operation before work, refusing the cap without wraparound."""
    if type(current) is not int or type(maximum) is not int or current < 0 or maximum < 0:
        raise R3Denied(f"invalid {label} budget counter")
    if current >= maximum:
        raise R3Denied(f"{label} cap reached before the next operation")
    return current + 1


def scheduled_state(
    completed_steps: int,
    perfect_score: bool = False,
    evaluation_complete: bool = False,
) -> str:
    """Return the only legal next transition for the fixed R3 schedule."""
    if type(completed_steps) is not int or completed_steps < 0:
        raise R3Denied("invalid completed-step state")
    if perfect_score:
        return "stop_perfect"
    if completed_steps in EVALUATION_STEPS and not evaluation_complete:
        return "evaluate"
    if completed_steps >= MAX_OPTIMIZER_STEPS:
        return "stop_cap"
    return "train"


def load_registration() -> tuple[bytes, dict[str, Any], str]:
    raw = REGISTRATION_PATH.read_bytes()
    pin = REGISTRATION_PATH.with_name("registration.sha256").read_text().strip()
    if hashlib.sha256(raw).hexdigest() != pin:
        raise R3Denied("registration digest changed")
    registration = strict_json(raw)
    validate_registration_object(registration)
    return raw, registration, hashlib.sha256(raw).hexdigest()


def verify_artifact_pins(registration: dict[str, Any]) -> None:
    from .r2_execution_readiness import validate_r2_proposal_bytes

    for pin in registration["artifact_pins"].values():
        path = ROOT / pin["path"]
        raw = path.read_bytes()
        if len(raw) != pin["bytes"] or hashlib.sha256(raw).hexdigest() != pin["sha256"]:
            raise R3Denied(f"artifact pin mismatch: {pin['path']}")
    proposal = ROOT / registration["artifact_pins"]["r2_proposal"]["path"]
    parsed = validate_r2_proposal_bytes(proposal.read_bytes())
    for pin in strict_json(proposal.read_bytes())["artifact_inputs"].values():
        if hashlib.sha256((ROOT / pin["path"]).read_bytes()).hexdigest() != pin["sha256"]:
            raise R3Denied("R2 input changed")


def verify_source_pins(registration: dict[str, Any]) -> None:
    for relative, expected in registration["source"]["files"].items():
        path = (ROOT / relative).resolve(strict=True)
        if not path.is_relative_to(ROOT.resolve()):
            raise R3Denied("source path escapes the workspace")
        if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise R3Denied(f"R3 source pin mismatch: {relative}")


def _read_int(path: Path) -> int | None:
    try:
        text = path.read_text(encoding="ascii").strip()
    except OSError:
        return None
    return int(text) if text.isdigit() else None


def _read_meminfo() -> dict[str, int | None]:
    values: dict[str, int | None] = {}
    try:
        lines = Path("/proc/meminfo").read_text(encoding="ascii").splitlines()
    except OSError:
        return {"MemAvailable_bytes": None, "SwapTotal_bytes": None}
    for key in ("MemAvailable", "SwapTotal"):
        match = next((line for line in lines if line.startswith(f"{key}:")), None)
        values[f"{key}_bytes"] = (
            int(match.split()[1]) * 1024 if match and match.split()[1].isdigit() else None
        )
    return values


def host_snapshot() -> dict[str, Any]:
    cgroup = Path("/sys/fs/cgroup")
    process_path = None
    process_dir = None
    for line in Path("/proc/self/cgroup").read_text(encoding="utf-8").splitlines():
        if line.startswith("0::"):
            process_path = line[3:]
            process_dir = cgroup / process_path.lstrip("/")
            break
    if process_dir is None:
        raise R3Denied("current process cgroup could not be observed")
    cpu_set = (cgroup / "cpuset.cpus.effective").read_text(encoding="ascii").strip()
    cpu_max = (cgroup / "cpu.max").read_text(encoding="ascii").strip()
    memory_max = _read_int(cgroup / "memory.max")
    memory_current = _read_int(cgroup / "memory.current")
    swap_max = _read_int(cgroup / "memory.swap.max")
    process_memory_max = _read_int(process_dir / "memory.max")
    process_swap_max = _read_int(process_dir / "memory.swap.max")
    process_cpu_max = (process_dir / "cpu.max").read_text(encoding="ascii").strip()
    available = _read_meminfo()
    if memory_max is None or memory_current is None or swap_max is None:
        raise R3Denied("shared parent cgroup memory facts are unobservable")
    return {
        "observed_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "cgroup_version": "v2",
        "shared_parent_cgroup": {
            "memory_max_bytes": memory_max,
            "memory_current_bytes": memory_current,
            "memory_remaining_bytes": memory_max - memory_current,
            "memory_swap_max_bytes": swap_max,
            "cpu_max": cpu_max,
            "cpuset_cpus_effective": cpu_set,
            "memory_peak_bytes": _read_int(cgroup / "memory.peak"),
            "memory_events": (
                (cgroup / "memory.events").read_text(encoding="ascii").strip()
                if (cgroup / "memory.events").is_file()
                else None
            ),
        },
        "current_shell_cgroup": {
            "path": process_path,
            "memory_max_bytes": process_memory_max,
            "memory_swap_max_bytes": process_swap_max,
            "cpu_max": process_cpu_max,
            "subtree_control": (
                (process_dir / "cgroup.subtree_control").read_text(encoding="ascii").strip()
                if (process_dir / "cgroup.subtree_control").is_file()
                else None
            ),
        },
        "host_memory": available,
    }


def verify_host_headroom(registration: dict[str, Any], snapshot: dict[str, Any]) -> None:
    parent = snapshot["shared_parent_cgroup"]
    expected = registration["shared_environment"]["expected_parent_cgroup"]
    for key, expected_value in expected.items():
        if parent.get(key) != expected_value:
            raise R3Denied(f"shared parent cgroup changed: {key}")
    available = snapshot["host_memory"].get("MemAvailable_bytes")
    if type(available) is not int or available < MIN_START_HOST_AVAILABLE_BYTES:
        raise R3Denied("available host memory is below the R3 start threshold or unobservable")
    if parent["memory_remaining_bytes"] < MIN_SHARED_CGROUP_HEADROOM_BYTES:
        raise R3Denied("shared parent cgroup headroom is below the R3 start threshold")


def verify_git_scope(registration: dict[str, Any]) -> dict[str, str]:
    def git(*args: str) -> str:
        return subprocess.check_output(
            ["git", *args], cwd=ROOT, text=True, stderr=subprocess.DEVNULL
        ).strip()

    branch = git("branch", "--show-current")
    head = git("rev-parse", "HEAD")
    parent = git("rev-parse", "HEAD^")
    status = git("status", "--porcelain")
    if branch != "research/2026-12-30-amc-001-r3-seed55-trial":
        raise R3Denied("R3 must run only from its dedicated research branch")
    if parent != registration["source"]["source_revision"]:
        raise R3Denied("HEAD is not the exact registration commit on the pinned source revision")
    if status:
        raise R3Denied("tracked or untracked worktree changes block the one-shot run")
    ignored = subprocess.run(
        ["git", "check-ignore", "-q", RUN_RELATIVE],
        cwd=ROOT,
        check=False,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if ignored.returncode != 0:
        raise R3Denied("private R3 run directory is not ignored by Git")
    return {"branch": branch, "head": head, "source_revision": parent}


def _write_all(fd: int, raw: bytes) -> None:
    view = memoryview(raw)
    while view:
        written = os.write(fd, view)
        view = view[written:]


def create_once_receipt(path: Path, receipt: dict[str, Any]) -> None:
    """Durably consume the only local launch; an existing receipt is never reset."""
    payload = (json.dumps(receipt, sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8")
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        _write_all(fd, payload)
        os.fsync(fd)
    finally:
        os.close(fd)
    directory_fd = os.open(path.parent, os.O_RDONLY)
    try:
        os.fsync(directory_fd)
    finally:
        os.close(directory_fd)


def _write_json_atomic(path: Path, payload: dict[str, Any]) -> None:
    temporary = path.with_name(path.name + ".tmp")
    raw = (json.dumps(payload, sort_keys=True, indent=2, allow_nan=False) + "\n").encode("utf-8")
    with temporary.open("xb") as stream:
        stream.write(raw)
        stream.flush()
        os.fsync(stream.fileno())
    os.replace(temporary, path)
    directory_fd = os.open(path.parent, os.O_RDONLY)
    try:
        os.fsync(directory_fd)
    finally:
        os.close(directory_fd)


def _rss_for_process_group(process_group_id: int) -> tuple[int, int] | None:
    """Return sampled summed VmRSS bytes and process count for one worker group."""
    total = 0
    count = 0
    for entry in Path("/proc").iterdir():
        if not entry.name.isdigit():
            continue
        try:
            stat = (entry / "stat").read_text(encoding="ascii")
            close = stat.rfind(")")
            fields = stat[close + 2 :].split()
            process_group = int(fields[2])
            if process_group != process_group_id:
                continue
            status = (entry / "status").read_text(encoding="ascii")
            rss_line = next(line for line in status.splitlines() if line.startswith("VmRSS:"))
            rss_kib = int(rss_line.split()[1])
        except (OSError, ValueError, IndexError, StopIteration, UnicodeError):
            continue
        total += rss_kib * 1024
        count += 1
    return (total, count) if count else None


def kill_group(process):
    try:
        os.killpg(process.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass


def arm_watchdog(process, deadline_ns):
    # Leave a second for reaping. Independent of the worker and its Python GIL.
    def expire(*_):
        kill_group(process)
        raise TimeoutError("worker deadline")

    signal.signal(signal.SIGALRM, expire)
    remaining = (deadline_ns - time.monotonic_ns()) / 1e9 - 1
    if remaining <= 0:
        expire()
    signal.setitimer(signal.ITIMER_REAL, remaining)


def _events_summary(path: Path) -> dict[str, Any]:
    summary: dict[str, Any] = {
        "training_batches_attempted": 0,
        "optimizer_steps_attempted": 0,
        "optimizer_steps_completed": 0,
        "inference_calls_attempted": 0,
        "inference_calls_completed": 0,
        "evaluation_results": [],
    }
    if not path.is_file():
        return summary
    for line in path.read_text(encoding="utf-8").splitlines():
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        kind = event.get("event")
        if kind in summary and isinstance(summary[kind], int):
            summary[kind] += 1
        if kind == "evaluation_result":
            summary["evaluation_results"].append(event)
    return summary


def supervise_one_run() -> dict[str, Any]:
    raw, registration, registration_sha = load_registration()
    verify_artifact_pins(registration)
    verify_source_pins(registration)
    git_identity = verify_git_scope(registration)
    before = host_snapshot()
    verify_host_headroom(registration, before)
    if RUN_DIRECTORY.exists():
        raise R3Denied("R3 run path already exists; the one-shot cannot be replayed")
    os.umask(0o077)
    RUN_DIRECTORY.mkdir(mode=0o700, parents=True, exist_ok=False)
    parent_fd = os.open(RUN_DIRECTORY.parent, os.O_RDONLY)
    try:
        os.fsync(parent_fd)
    finally:
        os.close(parent_fd)
    receipt_path = RUN_DIRECTORY / "admission-receipt.json"
    receipt = {
        "schema": "archon.amc-001-r3-local-receipt.v1",
        "run_id": R3_ID,
        "registration_sha256": registration_sha,
        "source_revision": registration["source"]["source_revision"],
        "branch": git_identity["branch"],
        "head": git_identity["head"],
        "owner_direction_recorded": True,
        "cryptographic_authentication": False,
        "full_budgets_reserved_once": {
            "optimizer_steps": MAX_OPTIMIZER_STEPS,
            "inference_calls": MAX_INFERENCE_CALLS,
            "wall_ns": MAX_WALL_NS,
        },
        "hard_worker_tree_2gib_limit": False,
        "soft_worker_tree_rss_stop_bytes": RSS_SOFT_STOP_BYTES,
        "created_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "launcher_pid": os.getpid(),
    }
    create_once_receipt(receipt_path, receipt)
    environment = os.environ.copy()
    environment.update({
        "PYTHONHASHSEED": "55",
        "OMP_NUM_THREADS": "1",
        "MKL_NUM_THREADS": "1",
        "OPENBLAS_NUM_THREADS": "1",
        "NUMEXPR_NUM_THREADS": "1",
        "TOKENIZERS_PARALLELISM": "false",
    })
    log_path = RUN_DIRECTORY / "worker.log"
    events_path = RUN_DIRECTORY / "events.jsonl"
    start_ns = time.monotonic_ns()
    deadline_ns = start_ns + MAX_WALL_NS
    max_worker_rss = 0
    max_worker_processes = 0
    rss_observable = True
    sampled_shared_cgroup_memory_max = before["shared_parent_cgroup"]["memory_current_bytes"]
    stop_reason = "worker_exit"

    worker_report: dict[str, Any] | None = None
    with log_path.open("xb") as log:
        process = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "archon.r3_seed55_trial",
                "--worker",
                registration_sha,
                str(receipt_path),
            ],
            cwd=ROOT,
            env=environment,
            stdin=subprocess.DEVNULL,
            stdout=log,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
        try:
            arm_watchdog(process, deadline_ns)
            while process.poll() is None:
                sample = _rss_for_process_group(process.pid)
                if sample is None:
                    if process.poll() is not None:
                        break
                    rss_observable = False
                    stop_reason = "worker_tree_rss_unobservable"
                    break
                rss, process_count = sample
                max_worker_rss = max(max_worker_rss, rss)
                max_worker_processes = max(max_worker_processes, process_count)
                shared_current = _read_int(Path("/sys/fs/cgroup/memory.current"))
                if shared_current is None or EXPECTED_SHARED_CGROUP["memory_max_bytes"] - shared_current < MIN_SHARED_CGROUP_HEADROOM_BYTES:
                    stop_reason = "shared_cgroup_headroom_soft_stop"
                    break
                sampled_shared_cgroup_memory_max = max(sampled_shared_cgroup_memory_max, shared_current)
                if process_count > 1:
                    stop_reason = "unexpected_worker_child_process"
                    break
                if rss >= RSS_SOFT_STOP_BYTES:
                    stop_reason = "sampled_worker_tree_rss_soft_stop"
                    break
                time.sleep(0.05)
        except TimeoutError:
            stop_reason = "600_second_monotonic_wall_deadline"
        finally:
            if process.poll() is None:
                kill_group(process)
            process.wait()
            signal.setitimer(signal.ITIMER_REAL, 0)
        exit_code = process.wait()
    elapsed_ns = time.monotonic_ns() - start_ns
    after = host_snapshot()
    worker_report_path = RUN_DIRECTORY / "worker-report.json"
    if worker_report_path.is_file():
        try:
            worker_report = json.loads(worker_report_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            worker_report = None
    event_summary = _events_summary(events_path)
    if worker_report is None:
        worker_report = {"status": "worker_report_missing", **event_summary}
    supervisor_report = {
        "schema": "archon.amc-001-r3-supervisor-report.v1",
        "run_id": R3_ID,
        "registration_sha256": registration_sha,
        "git": git_identity,
        "owner_direction": {
            "recorded": True,
            "cryptographic_authentication": False,
        },
        "execution": {
            "stop_reason": (
                worker_report.get("stop_reason")
                if stop_reason == "worker_exit" and worker_report.get("stop_reason")
                else stop_reason
            ),
            "worker_exit_code": exit_code,
            "watchdog_wall_ns_including_start_and_cleanup": elapsed_ns,
            "hard_wall_deadline_ns": MAX_WALL_NS,
            "rss_sampling_interval_ms": 50,
            "worker_tree_rss_observable": rss_observable,
            "max_sampled_worker_tree_rss_bytes": max_worker_rss,
            "max_sampled_worker_process_count": max_worker_processes,
            "worker_tree_rss_limit_hard_enforced": False,
            "worker_tree_rss_soft_stop_bytes": RSS_SOFT_STOP_BYTES,
            "shared_cgroup_current_memory_max_sampled_bytes": sampled_shared_cgroup_memory_max,
        },
        "shared_host_before": before,
        "shared_host_after": after,
        "worker": worker_report,
        "raw_completions_persisted": False,
        "network_namespace_isolation": False,
        "general_training_gate_modified": False,
    }
    _write_json_atomic(RUN_DIRECTORY / "supervisor-report.json", supervisor_report)
    return supervisor_report


def _append_event(fd: int, event: dict[str, Any]) -> None:
    raw = (json.dumps(event, sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8")
    _write_all(fd, raw)
    os.fsync(fd)


def _save_private_weights(torch: Any, model: Any, path: Path) -> str:
    temporary = path.with_name(path.name + ".tmp")
    torch.save(model.state_dict(), temporary)
    with temporary.open("rb") as stream:
        os.fsync(stream.fileno())
    os.replace(temporary, path)
    directory_fd = os.open(path.parent, os.O_RDONLY)
    try:
        os.fsync(directory_fd)
    finally:
        os.close(directory_fd)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    sidecar = path.with_suffix(path.suffix + ".sha256")
    _write_json_atomic(sidecar, {"sha256": digest, "bytes": path.stat().st_size})
    return digest


def run_worker(registration_sha: str, receipt_path: Path) -> dict[str, Any]:
    raw, registration, actual_registration_sha = load_registration()
    if actual_registration_sha != registration_sha:
        raise R3Denied("worker registration digest differs from supervisor receipt")
    verify_artifact_pins(registration)
    verify_source_pins(registration)
    if receipt_path.resolve() != (RUN_DIRECTORY / "admission-receipt.json").resolve():
        raise R3Denied("worker receipt path differs from the fixed R3 path")
    import ctypes
    import resource
    # Linux PR_SET_PDEATHSIG: the trial must not outlive its supervisor.
    if ctypes.CDLL(None).prctl(1, signal.SIGKILL, 0, 0, 0) != 0:
        raise R3Denied("parent-death signal unavailable")
    receipt = strict_json(receipt_path.read_bytes())
    if (
        receipt.get("registration_sha256") != actual_registration_sha
        or receipt.get("launcher_pid") != os.getppid()
        or receipt.get("run_id") != R3_ID
        or receipt.get("cryptographic_authentication") is not False
    ):
        raise R3Denied("worker did not receive the exact one-use supervisor receipt")

    events_path = RUN_DIRECTORY / "events.jsonl"
    event_fd = os.open(events_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_APPEND, 0o600)
    attempted_steps = completed_steps = attempted_calls = completed_calls = 0
    batches_attempted = 0
    row_exposures_attempted = row_exposures_completed = 0
    input_tokens_attempted = input_tokens_completed = 0
    labels_attempted = labels_completed = 0
    suffix_labels_attempted = suffix_labels_completed = 0
    raw_bytes_attempted = raw_bytes_completed = 0
    eval_prompt_tokens = eval_prompt_bytes = 0
    loss_values: list[float] = []
    eval_results: list[dict[str, Any]] = []
    stop_reason = "worker_error"
    checkpoint_sha: str | None = None
    environment: dict[str, Any] = {}
    error_type: str | None = None
    error_message: str | None = None
    started_ns = time.monotonic_ns()
    try:

        try:
            available_cpus = os.sched_getaffinity(0)
            if not available_cpus:
                raise R3Denied("worker CPU affinity is empty")
            chosen_cpu = min(available_cpus)
            os.sched_setaffinity(0, {chosen_cpu})
            if os.sched_getaffinity(0) != {chosen_cpu}:
                raise R3Denied("one-CPU process affinity could not be verified")
        except (AttributeError, OSError) as exc:
            raise R3Denied("one-CPU process affinity is unavailable") from exc
        import torch
        from torch.nn import functional as F
        from .inference import generate_text, InferenceFailure
        torch.set_num_threads(1)
        torch.set_num_interop_threads(1)
        torch.use_deterministic_algorithms(True)
        if torch.get_num_threads() != 1 or torch.get_num_interop_threads() != 1:
            raise R3Denied("PyTorch thread limits could not be verified")
        from .micro_correctness import reference
        from .micro_training_batch import IGNORE_INDEX, prepare_batch
        from .micro_training_runner import (
            evaluate_overfit_split,
            initialize_fresh_model,
            load_frozen_overfit_rows,
            make_codec,
            model_config,
            overfit_batch_rows,
            score_completed,
        )

        rows = load_frozen_overfit_rows()
        if len(rows) != 16 or len({row.id for row in rows}) != 16:
            raise R3Denied("frozen R3 batch is not exactly 16 unique rows")
        if hashlib.sha256((ROOT / ARTIFACT_PINS["overfit_fixture"]["path"]).read_bytes()).hexdigest() != FIXTURE_SHA256:
            raise R3Denied("frozen fixture changed before model construction")
        codec = make_codec("existing-utf8-byte-258")
        if codec.vocab_size != 258:
            raise R3Denied("UTF-8 codec vocabulary differs from 258")
        config = model_config(codec)
        if config.parameter_count() != 90560:
            raise R3Denied("model parameter count differs from 90,560")
        model = initialize_fresh_model(55, codec)
        parameter_count = sum(parameter.numel() for parameter in model.parameters())
        if parameter_count != 90560 or any(
            parameter.dtype != torch.float32 or not torch.isfinite(parameter).all().item()
            for parameter in model.parameters()
        ):
            raise R3Denied("fresh model is not finite CPU FP32 with exactly 90,560 parameters")
        optimizer = torch.optim.AdamW(model.parameters(), lr=0.001, weight_decay=0.0)
        model.train()
        environment = {
            "python": sys.version.split()[0],
            "torch": torch.__version__,
            "device": "cpu",
            "parameter_dtype": "float32",
            "parameter_count": parameter_count,
            "python_seed": 55,
            "torch_seed": 55,
            "deterministic_algorithms": torch.are_deterministic_algorithms_enabled(),
            "torch_intra_threads": torch.get_num_threads(),
            "torch_interop_threads": torch.get_num_interop_threads(),
            "process_cpu_affinity": sorted(os.sched_getaffinity(0)),
            "cpu_quota_independently_enforced": False,
        }
        prompt_index = {row.prompt: index for index, row in enumerate(rows)}
        if len(prompt_index) != 16:
            raise R3Denied("frozen fixture prompts are not unique")
        weights_path = RUN_DIRECTORY / "weights.pt"

        def evaluate_at(step: int) -> dict[str, Any]:
            nonlocal attempted_calls, completed_calls, eval_prompt_tokens, eval_prompt_bytes
            nonlocal checkpoint_sha
            completed_start = completed_calls
            errors = []
            outputs: dict[str, tuple[str, str]] = {}
            call_start = attempted_calls

            def generate_one(active_model: Any, active_codec: Any, prompt: str, *, max_new_tokens: int) -> tuple[str, str]:
                nonlocal attempted_calls, completed_calls, eval_prompt_tokens, eval_prompt_bytes
                if prompt not in prompt_index or max_new_tokens != 16:
                    raise R3Denied("evaluation request exceeded the fixed prompt-only scope")
                attempted_calls = reserve_next(
                    attempted_calls, MAX_INFERENCE_CALLS, "inference-call"
                )
                index = prompt_index[prompt]
                eval_prompt_tokens += len(active_codec.encode(prompt)[:-1])
                eval_prompt_bytes += len(prompt.encode("utf-8", errors="strict"))
                _append_event(event_fd, {
                    "event": "inference_calls_attempted",
                    "ordinal": attempted_calls,
                    "evaluation_step": step,
                    "case_index": index,
                    "max_new_tokens": max_new_tokens,
                    "monotonic_ns": time.monotonic_ns(),
                })
                try:
                    output, finish_reason = generate_text(
                        active_model,
                        active_codec,
                        prompt,
                        max_new_tokens=max_new_tokens,
                    )
                except Exception as exc:
                    _append_event(event_fd, {
                        "event": "inference_error",
                        "ordinal": attempted_calls,
                        "evaluation_step": step,
                        "case_index": index,
                        "error_type": type(exc).__name__,
                        "monotonic_ns": time.monotonic_ns(),
                    })
                    raise
                completed_calls += 1
                outputs[prompt] = (output, finish_reason)
                _append_event(event_fd, {
                    "event": "inference_calls_completed",
                    "ordinal": completed_calls,
                    "evaluation_step": step,
                    "case_index": index,
                    "finish_reason": finish_reason,
                    "output_bytes": len(output.encode("utf-8", errors="strict")),
                    "monotonic_ns": time.monotonic_ns(),
                })
                return output, finish_reason

            def prompt_only_generator(*args, **kwargs):
                # The frozen scorer catches Exception; only invalid model bytes
                # are expected misses. Abort on any infrastructure failure.
                if errors:
                    raise R3Denied("evaluation aborted")
                try:
                    return generate_one(*args, **kwargs)
                except Exception as exc:
                    if not isinstance(exc, InferenceFailure) or exc.code != "INVALID_GENERATED_TEXT":
                        errors.append(exc)
                    raise

            model.eval()
            scored = evaluate_overfit_split(model, codec, generate=prompt_only_generator)
            if errors:
                raise errors[0]
            if attempted_calls - call_start != 16:
                raise R3Denied("incomplete evaluation")
            independent_exact = 0
            separator_exact = 0
            independent_eos = 0
            independent_canonical = 0
            for row in rows:
                if reference(row.category, row.operands) != row.target:
                    raise R3Denied("frozen target differs from independent integer reference")
                result = outputs.get(row.prompt)
                if result is None:
                    continue
                output, reason = result
                if reason == "eos":
                    independent_eos += 1
                    separator_exact += int(output == " " + reference(row.category, row.operands))
                metric = score_completed(output, reason, reference(row.category, row.operands))
                canonical = metric["valid_integer_completion"] and output == output.strip(" \t\r\n")
                independent_canonical += int(canonical)
                independent_exact += int(canonical and metric["exact_correct"])
            if independent_exact != scored["acceptance"]["exact_complete"]:
                raise R3Denied("independent reference score differs from existing strict scorer")
            result = {
                "event": "evaluation_result",
                "step": step,
                "denominator": 16,
                "canonical_integer": scored["canonical_integer_format"]["valid"],
                "eos_terminated": scored["termination"]["eos"],
                "exact_complete_eos": scored["acceptance"]["exact_complete"],
                "independent_arithmetic_exact_complete_eos": independent_exact,
                "independent_canonical_integer": independent_canonical,
                "independent_eos_terminated": independent_eos,
                "generation_errors": scored["errors"]["generation"],
                "attempted_calls": attempted_calls - call_start,
                "completed_calls": completed_calls - completed_start,
                "non_eos": scored["termination"]["non_eos"],
                "diagnostic_exact_single_space_then_answer_eos": separator_exact,
                "last_pre_update_loss": loss_values[-1] if loss_values else None,
                "raw_outputs_persisted": False,
                "monotonic_ns": time.monotonic_ns(),
            }
            _append_event(event_fd, result)

            eval_results.append(result)
            if step < MAX_OPTIMIZER_STEPS and not scored["acceptance"]["passed"]:
                model.train()
            return result

        # The baseline is measured before any optimizer operation.
        initial = evaluate_at(0)
        stop_reason = "first_16_of_16" if initial["exact_complete_eos"] == 16 else "step_cap"
        while stop_reason != "first_16_of_16" and completed_steps < MAX_OPTIMIZER_STEPS:
            batch_rows = overfit_batch_rows(rows, 16)
            batch = prepare_batch(
                batch_rows,
                codec,
                "answer-suffix-only-including-eos",
                context=64,
            )
            inputs = torch.tensor(batch.input_ids, dtype=torch.long, device="cpu")
            labels = torch.tensor(batch.labels, dtype=torch.long, device="cpu")
            if inputs.shape != labels.shape or inputs.ndim != 2 or inputs.shape != (16, 64):
                raise R3Denied("training tensors do not match the fixed full-batch shape")
            if batch.supervised_tokens <= 0 or int((labels != IGNORE_INDEX).sum()) != batch.supervised_tokens:
                raise R3Denied("suffix label accounting differs from the checked batch")
            nonpad_tokens = sum(sum(row) for row in batch.real_positions)
            text_bytes = sum(len(row.training_text.encode("utf-8", errors="strict")) for row in batch_rows)
            batches_attempted += 1
            row_exposures_attempted += 16
            input_tokens_attempted += nonpad_tokens
            labels_attempted += batch.supervised_tokens
            suffix_labels_attempted += batch.answer_suffix_tokens
            raw_bytes_attempted += text_bytes
            _append_event(event_fd, {
                "event": "training_batches_attempted",
                "batch_ordinal": batches_attempted,
                "next_optimizer_step": completed_steps + 1,
                "rows": 16,
                "nonpad_input_tokens": nonpad_tokens,
                "supervised_labels": batch.supervised_tokens,
                "suffix_labels": batch.answer_suffix_tokens,
                "raw_utf8_text_bytes_excluding_bos_eos_padding": text_bytes,
                "monotonic_ns": time.monotonic_ns(),
            })
            if (nonpad_tokens, batch.supervised_tokens, text_bytes) != (280, 48, 264):
                raise R3Denied("unexpected batch exposure")
            optimizer.zero_grad(set_to_none=True)
            logits = model(inputs)
            loss = F.cross_entropy(
                logits.reshape(-1, logits.shape[-1]),
                labels.reshape(-1),
                ignore_index=IGNORE_INDEX,
                reduction="mean",
            )
            if not torch.isfinite(loss).item():
                raise R3Denied("non-finite loss stopped R3 before optimizer.step")
            loss.backward()
            if any(
                parameter.grad is not None and not torch.isfinite(parameter.grad).all().item()
                for parameter in model.parameters()
            ):
                optimizer.zero_grad(set_to_none=True)
                raise R3Denied("non-finite gradient stopped R3 before optimizer.step")
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0, error_if_nonfinite=True)
            attempted_steps = reserve_next(
                attempted_steps, MAX_OPTIMIZER_STEPS, "optimizer-step"
            )
            _append_event(event_fd, {
                "event": "optimizer_steps_attempted",
                "step": attempted_steps,
                "monotonic_ns": time.monotonic_ns(),
            })
            optimizer.step()
            completed_steps += 1
            row_exposures_completed += 16
            input_tokens_completed += nonpad_tokens
            labels_completed += batch.supervised_tokens
            suffix_labels_completed += batch.answer_suffix_tokens
            raw_bytes_completed += text_bytes
            loss_value = float(loss.detach().item())
            loss_values.append(loss_value)
            _append_event(event_fd, {
                "event": "optimizer_steps_completed",
                "step": completed_steps,
                "training_loss_nats_per_supervised_label": loss_value,
                "monotonic_ns": time.monotonic_ns(),
            })
            if any(not torch.isfinite(parameter).all().item() for parameter in model.parameters()):
                raise R3Denied("non-finite parameter detected immediately after optimizer.step")
            action = scheduled_state(completed_steps)
            if action == "evaluate":
                result = evaluate_at(completed_steps)
                if result["exact_complete_eos"] == 16:
                    action = scheduled_state(completed_steps, perfect_score=True)
                    stop_reason = "first_16_of_16" if action == "stop_perfect" else "worker_error"
                    break
                action = scheduled_state(completed_steps, evaluation_complete=True)
            if action == "stop_cap":
                stop_reason = "step_cap"
                break
        if stop_reason == "step_cap" and completed_steps < MAX_OPTIMIZER_STEPS and initial["exact_complete_eos"] != 16:
            raise R3Denied("R3 schedule ended before a terminal evaluation")
        checkpoint_sha = _save_private_weights(torch, model, weights_path)
        report = {
            "peak_worker_rss_bytes_linux_ru_maxrss": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss * 1024,
            "energy_joules": None,
            "schema": "archon.amc-001-r3-worker-report.v1",
            "run_id": R3_ID,
            "registration_sha256": actual_registration_sha,
            "status": "completed",
            "stop_reason": stop_reason,
            "scheduled_evaluations": eval_results,
            "optimizer_steps_attempted": attempted_steps,
            "optimizer_steps_completed": completed_steps,
            "training_batches_attempted": batches_attempted,
            "inference_calls_attempted": attempted_calls,
            "inference_calls_completed": completed_calls,
            "exposure": {
                "row_exposures_attempted": row_exposures_attempted,
                "row_exposures_completed": row_exposures_completed,
                "unique_training_cases_attempted": len({row.id for row in rows}) if batches_attempted else 0,
                "nonpad_input_tokens_attempted": input_tokens_attempted,
                "nonpad_input_tokens_completed": input_tokens_completed,
                "supervised_suffix_labels_attempted": labels_attempted,
                "supervised_suffix_labels_completed": labels_completed,
                "suffix_labels_including_separator_and_eos_attempted": suffix_labels_attempted,
                "suffix_labels_including_separator_and_eos_completed": suffix_labels_completed,
                "raw_utf8_text_bytes_excluding_bos_eos_padding_attempted": raw_bytes_attempted,
                "raw_utf8_text_bytes_excluding_bos_eos_padding_completed": raw_bytes_completed,
                "evaluation_prompt_tokens_attempted": eval_prompt_tokens,
                "evaluation_prompt_utf8_bytes_attempted": eval_prompt_bytes,
                "unique_evaluation_cases": 16 if attempted_calls else 0,
            },
            "loss": {
                "first": loss_values[0] if loss_values else None,
                "last": loss_values[-1] if loss_values else None,
                "mean_over_completed_updates": (
                    sum(loss_values) / len(loss_values) if loss_values else None
                ),
                "completed_update_count": len(loss_values),
                "unit": "nats per supervised suffix label",
            },
            "environment": environment,
            "private_weight_sha256": checkpoint_sha,
            "private_weight_path": (RUN_RELATIVE + "/weights.pt"),
            "raw_completions_persisted": False,
            "development_splits_accessed": False,
            "final_holdout_accessed": False,
            "network_io_by_trial_program": "none",
            "started_monotonic_ns": started_ns,
            "finished_monotonic_ns": time.monotonic_ns(),
        }
        _write_json_atomic(RUN_DIRECTORY / "worker-report.json", report)
        return report
    except BaseException as exc:
        error_type = type(exc).__name__
        error_message = "worker stopped; exception details suppressed to avoid output logging"
        report = {
            "schema": "archon.amc-001-r3-worker-report.v1",
            "run_id": R3_ID,
            "registration_sha256": actual_registration_sha,
            "status": "failed",
            "stop_reason": "worker_exception",
            "error_type": error_type,
            "error_message": error_message,
            "optimizer_steps_attempted": attempted_steps,
            "optimizer_steps_completed": completed_steps,
            "training_batches_attempted": batches_attempted,
            "inference_calls_attempted": attempted_calls,
            "inference_calls_completed": completed_calls,
            "scheduled_evaluations": eval_results,
            "loss": {
                "first": loss_values[0] if loss_values else None,
                "last": loss_values[-1] if loss_values else None,
                "mean_over_completed_updates": sum(loss_values) / len(loss_values) if loss_values else None,
                "completed_update_count": len(loss_values),
                "unit": "nats per supervised suffix label",
            },
            "environment": environment,
            "private_weight_sha256": checkpoint_sha,
            "raw_completions_persisted": False,
            "development_splits_accessed": False,
            "final_holdout_accessed": False,
            "started_monotonic_ns": started_ns,
            "finished_monotonic_ns": time.monotonic_ns(),
        }
        try:
            _append_event(event_fd, {
                "event": "worker_exception",
                "error_type": error_type,
                "error_message": error_message,
                "monotonic_ns": time.monotonic_ns(),
            })
            _write_json_atomic(RUN_DIRECTORY / "worker-report.json", report)
        except Exception:
            pass
        raise
    finally:
        os.close(event_fd)


def main() -> int:
    if len(sys.argv) == 4 and sys.argv[1] == "--worker":
        try:
            report = run_worker(sys.argv[2], Path(sys.argv[3]))
            print(json.dumps({"status": report["status"], "stop_reason": report["stop_reason"]}, sort_keys=True))
            return 0
        except BaseException as exc:
            print(json.dumps({"status": "failed", "error_type": type(exc).__name__}, sort_keys=True))
            return 1
    if len(sys.argv) != 1:
        print(json.dumps({"status": "denied", "reason": "unexpected command line"}))
        return 2
    try:
        report = supervise_one_run()
        print(json.dumps({
            "status": report["worker"].get("status"),
            "stop_reason": report["execution"]["stop_reason"],
            "worker_exit_code": report["execution"]["worker_exit_code"],
            "registration_sha256": report["registration_sha256"],
            "private_report": (RUN_RELATIVE + "/supervisor-report.json"),
        }, sort_keys=True))
        return 0 if report["execution"]["worker_exit_code"] == 0 else 1
    except BaseException as exc:
        print(json.dumps({"status": "denied", "error_type": type(exc).__name__, "reason": str(exc)}, sort_keys=True))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())

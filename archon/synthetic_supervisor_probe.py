"""Launch and classify the fixed synthetic supervisor fixture safely."""
from __future__ import annotations

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from typing import Any


def classify_worker_exit(
    *,
    process_spawned: bool,
    startup_marker_seen: bool,
    returncode: int | None,
    timed_out: bool = False,
    output_valid: bool = False,
) -> dict[str, Any]:
    """Classify observable process state without inferring OOM from an exit."""
    if not process_spawned:
        status = "process_not_spawned"
    elif timed_out:
        status = "timed_out_after_startup" if startup_marker_seen else "startup_unconfirmed_timeout"
    elif not startup_marker_seen:
        status = "startup_unconfirmed"
    elif returncode != 0:
        status = "worker_exit_unknown"
    elif not output_valid:
        status = "invalid_worker_output"
    else:
        status = "completed"
    return {
        "status": status,
        "memory_enforcement": "not_tested",
        "oom_inferred": False,
        "returncode": returncode,
    }


def run_synthetic_fixture(
    *,
    python_executable: str | None = None,
    timeout_seconds: float = 10.0,
) -> dict[str, Any]:
    """Run only the pinned stdlib fixture, with no address-space/RSS limit."""
    executable = python_executable or sys.executable
    with tempfile.TemporaryDirectory(prefix="archon-supervisor-fixture-") as directory:
        marker = Path(directory) / "started.json"
        env = os.environ.copy()
        started_ns = time.monotonic_ns()
        env["ARCHON_FIXTURE_PARENT_MONOTONIC_NS"] = str(started_ns)
        env["ARCHON_FIXTURE_START_MARKER"] = str(marker)
        wall_start = time.perf_counter_ns()
        process_spawned = False
        timed_out = False
        returncode: int | None = None
        stdout = ""
        stderr = ""
        try:
            process = subprocess.Popen(
                [executable, "-m", "archon.synthetic_supervisor_fixture"],
                env=env,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
            )
            process_spawned = True
            try:
                stdout, stderr = process.communicate(timeout=timeout_seconds)
                returncode = process.returncode
            except subprocess.TimeoutExpired:
                timed_out = True
                process.kill()
                stdout, stderr = process.communicate()
                returncode = process.returncode
        except (OSError, ValueError) as exc:
            elapsed_ms = (time.perf_counter_ns() - wall_start) / 1_000_000
            return {
                **classify_worker_exit(
                    process_spawned=False,
                    startup_marker_seen=False,
                    returncode=None,
                ),
                "startup_elapsed_ms": elapsed_ms,
                "failure_type": type(exc).__name__,
                "failure_detail": str(exc),
                "fixture": None,
            }

        elapsed_ms = (time.perf_counter_ns() - wall_start) / 1_000_000
        marker_seen = marker.is_file()
        try:
            fixture = json.loads(stdout.strip()) if stdout.strip() else None
        except json.JSONDecodeError:
            fixture = None
        valid_output = (
            isinstance(fixture, dict)
            and fixture.get("schema") == "archon.synthetic-supervisor-fixture.v1"
        )
        classification = classify_worker_exit(
            process_spawned=process_spawned,
            startup_marker_seen=marker_seen,
            returncode=returncode,
            timed_out=timed_out,
            output_valid=valid_output,
        )
        return {
            **classification,
            "startup_elapsed_ms": elapsed_ms,
            "startup_marker_seen": marker_seen,
            "failure_detail": stderr.strip()[:500] if classification["status"] != "completed" else None,
            "fixture": fixture if valid_output else None,
        }

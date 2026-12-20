"""Compare fresh-process Python/PyTorch overhead on one synthetic CPU fixture.

NumPy is optional and is reported unavailable rather than installed. No model,
training corpus, optimizer, or inference code is imported by this measurement.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import importlib.util
import json
import math
import os
from pathlib import Path
import statistics
import subprocess
import sys
import time
from typing import Any

from .synthetic_supervisor_probe import run_synthetic_fixture

EXPECTED = [[58.0, 64.0], [139.0, 154.0]]
MATRIX_A = [[1.0, 2.0, 3.0], [4.0, 5.0, 6.0]]
MATRIX_B = [[7.0, 8.0], [9.0, 10.0], [11.0, 12.0]]


def _rss_snapshot() -> tuple[int | None, int | None]:
    try:
        fields = {}
        for line in Path("/proc/self/status").read_text(encoding="ascii").splitlines():
            if line.startswith(("VmRSS:", "VmHWM:")):
                name, value = line.split(":", 1)
                parts = value.strip().split()
                if parts and parts[0].isdigit():
                    fields[name] = int(parts[0]) * 1024
        return fields.get("VmRSS"), fields.get("VmHWM")
    except OSError:
        return None, None


def _python_matmul() -> list[list[float]]:
    return [
        [math.fsum(MATRIX_A[row][k] * MATRIX_B[k][col] for k in range(3)) for col in range(2)]
        for row in range(2)
    ]


def _child(backend: str) -> int:
    before_import_ns = time.perf_counter_ns()
    baseline_rss, baseline_hwm = _rss_snapshot()
    import_ms: float | None = 0.0
    if backend == "numpy":
        import_start = time.perf_counter_ns()
        try:
            import numpy as np
        except ImportError:
            print(json.dumps({
                "backend": backend,
                "status": "unavailable",
                "reason": "NumPy is not installed; no dependency was added.",
                "baseline_rss_bytes": baseline_rss,
                "baseline_peak_rss_bytes": baseline_hwm,
                "memory_enforcement": "not_tested",
                "oom_inferred": False,
            }, sort_keys=True))
            return 0
        import_ms = (time.perf_counter_ns() - import_start) / 1_000_000
        framework_rss, _ = _rss_snapshot()
        compute_start = time.perf_counter_ns()
        result = (np.asarray(MATRIX_A, dtype=np.float64) @
                  np.asarray(MATRIX_B, dtype=np.float64)).tolist()
        compute_ms = (time.perf_counter_ns() - compute_start) / 1_000_000
        version = np.__version__
    elif backend == "torch":
        import_start = time.perf_counter_ns()
        import torch

        import_ms = (time.perf_counter_ns() - import_start) / 1_000_000
        torch.set_num_threads(1)
        framework_rss, _ = _rss_snapshot()
        compute_start = time.perf_counter_ns()
        result = (
            torch.tensor(MATRIX_A, dtype=torch.float64, device="cpu")
            @ torch.tensor(MATRIX_B, dtype=torch.float64, device="cpu")
        ).tolist()
        compute_ms = (time.perf_counter_ns() - compute_start) / 1_000_000
        version = torch.__version__
    elif backend == "python":
        framework_rss = baseline_rss
        compute_start = time.perf_counter_ns()
        result = _python_matmul()
        compute_ms = (time.perf_counter_ns() - compute_start) / 1_000_000
        version = sys.version.split()[0]
    else:
        raise ValueError(f"Unsupported backend: {backend}")

    _, observed_peak = _rss_snapshot()
    close = all(
        math.isclose(actual, expected, rel_tol=1e-12, abs_tol=1e-12)
        for actual_row, expected_row in zip(result, EXPECTED, strict=True)
        for actual, expected in zip(actual_row, expected_row, strict=True)
    )
    print(json.dumps({
        "backend": backend,
        "status": "completed",
        "version": str(version),
        "python_version": sys.version.split()[0],
        "python_entry_to_output_ms": (time.perf_counter_ns() - before_import_ns) / 1_000_000,
        "framework_import_ms": import_ms,
        "synthetic_matmul_ms": compute_ms,
        "baseline_rss_bytes": baseline_rss,
        "baseline_peak_rss_bytes": baseline_hwm,
        "post_import_rss_bytes": framework_rss,
        "observed_peak_rss_bytes": observed_peak,
        "result": result,
        "matches_fixed_reference": close,
        "tolerance": {"relative": 1e-12, "absolute": 1e-12},
        "device": "cpu",
        "training_steps": 0,
        "inference_calls": 0,
        "memory_enforcement": "not_tested",
        "oom_inferred": False,
    }, sort_keys=True))
    return 0


def _nearest_rank(values: list[float], percentile: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    index = max(0, math.ceil(percentile * len(ordered)) - 1)
    return ordered[index]


def measure(samples: int) -> dict[str, Any]:
    if type(samples) is not int or not 1 <= samples <= 20:
        raise ValueError("samples must be between 1 and 20.")
    results: dict[str, Any] = {}
    for backend in ("python", "numpy", "torch"):
        available = backend != "numpy" or importlib.util.find_spec("numpy") is not None
        count = samples if available else 0
        runs: list[dict[str, Any]] = []
        launch_ms: list[float] = []
        if not available:
            results[backend] = {
                "status": "unavailable",
                "reason": "NumPy is not installed; installation was not attempted.",
                "samples": [],
            }
            continue
        for _ in range(count):
            start = time.perf_counter_ns()
            completed = subprocess.run(
                [sys.executable, "-m", "archon.framework_overhead_measurement",
                 "--child", backend],
                capture_output=True,
                check=False,
                text=True,
                timeout=60,
                env=os.environ.copy(),
            )
            elapsed_ms = (time.perf_counter_ns() - start) / 1_000_000
            if completed.returncode != 0:
                raise RuntimeError(
                    f"{backend} synthetic child failed with exit {completed.returncode}; "
                    "this is not classified as OOM or memory enforcement."
                )
            try:
                result = json.loads(completed.stdout.strip())
            except json.JSONDecodeError as exc:
                raise RuntimeError(f"{backend} child returned invalid JSON.") from exc
            if result.get("status") != "completed" or not result.get("matches_fixed_reference"):
                raise RuntimeError(f"{backend} synthetic arithmetic did not complete or match.")
            result["parent_observed_process_wall_ms"] = elapsed_ms
            runs.append(result)
            launch_ms.append(elapsed_ms)
        results[backend] = {
            "status": "measured",
            "sample_count": len(runs),
            "process_wall_ms": {
                "samples": launch_ms,
                "median": statistics.median(launch_ms),
                "p95_nearest_rank": _nearest_rank(launch_ms, 0.95),
            },
            "framework_import_ms": {
                "samples": [run["framework_import_ms"] for run in runs],
                "median": statistics.median(run["framework_import_ms"] for run in runs),
                "p95_nearest_rank": _nearest_rank(
                    [run["framework_import_ms"] for run in runs], 0.95
                ),
            },
            "synthetic_matmul_ms": {
                "samples": [run["synthetic_matmul_ms"] for run in runs],
                "median": statistics.median(run["synthetic_matmul_ms"] for run in runs),
                "p95_nearest_rank": _nearest_rank(
                    [run["synthetic_matmul_ms"] for run in runs], 0.95
                ),
            },
            "baseline_rss_bytes_samples": [run["baseline_rss_bytes"] for run in runs],
            "post_import_rss_bytes_samples": [run["post_import_rss_bytes"] for run in runs],
            "observed_peak_rss_bytes_samples": [
                run["observed_peak_rss_bytes"] for run in runs
            ],
            "sample_records": runs,
        }
    return {
        "schema": "archon.synthetic-framework-overhead.v1",
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "scope": (
            "fresh-process startup and fixed synthetic CPU matrix multiplication; "
            "filesystem caches were not flushed"
        ),
        "not_model_measurement": True,
        "cpu_only": True,
        "numpy_installed": importlib.util.find_spec("numpy") is not None,
        "samples_per_available_backend": samples,
        "percentile_convention": "nearest rank: sorted[ceil(p*n)-1]",
        "timing_definitions": {
            "process_wall_ms": (
                "parent elapsed from immediately before subprocess.run until "
                "child JSON output and exit"
            ),
            "framework_import_ms": "elapsed inside the child around optional framework import",
            "synthetic_matmul_ms": (
                "Python list calculation; NumPy array creation or PyTorch tensor "
                "creation plus CPU matrix multiplication"
            ),
        },
        "memory_definition": (
            "per-process VmRSS/VmHWM snapshots from /proc/self/status; observed only, "
            "not aggregate tree memory or enforcement"
        ),
        "fixed_inputs": {"A": MATRIX_A, "B": MATRIX_B, "expected": EXPECTED},
        "tolerance": {"relative": 1e-12, "absolute": 1e-12},
        "training_steps": 0,
        "model_inference_calls": 0,
        "memory_enforcement_verified": False,
        "oom_inferred": False,
        "physical_energy_joules": None,
        "physical_thermal_celsius": None,
        "backends": results,
        "lightweight_supervisor_fixture": run_synthetic_fixture(),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--child", choices=("python", "numpy", "torch"))
    parser.add_argument("--samples", type=int, default=5)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.child:
        raise SystemExit(_child(args.child))
    record = measure(args.samples)
    text = json.dumps(record, sort_keys=True, indent=2) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(text, encoding="utf-8")
    print(text, end="")


if __name__ == "__main__":
    main()

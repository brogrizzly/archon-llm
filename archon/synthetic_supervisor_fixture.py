"""Tiny standard-library-only child used to test supervisor portability.

It performs one bounded bytearray allocation only. It never imports Archon
models, loads examples, trains, or runs inference. RSS values are observations,
not limits or proof of memory enforcement.
"""
from __future__ import annotations

import json
import os
from pathlib import Path
import sys
import time

ENTRY_MONOTONIC_NS = time.monotonic_ns()


def _memory_observation() -> tuple[int | None, int | None, str | None]:
    status_path = Path("/proc/self/status")
    try:
        values: dict[str, int] = {}
        for line in status_path.read_text(encoding="ascii").splitlines():
            if line.startswith(("VmRSS:", "VmHWM:")):
                key, rest = line.split(":", 1)
                value = rest.strip().split()
                if value and value[0].isdigit():
                    values[key] = int(value[0]) * 1024
        return values.get("VmRSS"), values.get("VmHWM"), "/proc/self/status"
    except OSError:
        return None, None, None


def main() -> int:
    parent_ns = int(os.environ["ARCHON_FIXTURE_PARENT_MONOTONIC_NS"])
    marker = Path(os.environ["ARCHON_FIXTURE_START_MARKER"])
    baseline_rss, baseline_hwm, memory_source = _memory_observation()
    marker.write_text(
        json.dumps(
            {
                "schema": "archon.synthetic-supervisor-start.v1",
                "entry_monotonic_ns": ENTRY_MONOTONIC_NS,
            },
            sort_keys=True,
        ),
        encoding="utf-8",
    )

    allocation_bytes = 256 * 1024
    allocation = bytearray(allocation_bytes)
    for offset in range(0, allocation_bytes, 4096):
        allocation[offset] = 1
    current_rss, after_hwm, after_source = _memory_observation()
    peak_candidates = [value for value in (baseline_hwm, after_hwm) if value is not None]
    payload = {
        "schema": "archon.synthetic-supervisor-fixture.v1",
        "status": "completed",
        "python_version": sys.version.split()[0],
        "interpreter_entry_latency_ms": max(0, ENTRY_MONOTONIC_NS - parent_ns) / 1_000_000,
        "baseline_rss_bytes": baseline_rss,
        "baseline_peak_rss_bytes": baseline_hwm,
        "post_fixture_rss_bytes": current_rss,
        "observed_peak_rss_bytes": max(peak_candidates) if peak_candidates else None,
        "rss_source": memory_source or after_source,
        "synthetic_allocation_bytes": allocation_bytes,
        "optimizer_steps": 0,
        "model_inference_calls": 0,
        "memory_enforcement": "not_tested",
        "oom_inferred": False,
    }
    # Keep the allocation live until after the final RSS observation.
    assert allocation[0] == 1
    print(json.dumps(payload, sort_keys=True), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Deterministic, no-side-effect gates for manually selected research workflows.

This module deliberately has no model, dataset, database, network, or persistent
storage dependency. It can report why an operation is blocked; it cannot
authorize or start one.
"""

from __future__ import annotations

import hashlib
import json
import sys
from typing import Any


SCOPES: dict[str, list[str]] = {
    "model-evaluation": [
        "trusted_owner_authentication_unavailable",
        "evaluation_registration_and_data_scope_not_bound",
        "aggregate_worker_tree_resource_containment_unavailable",
    ],
    "training": [
        "trusted_owner_authentication_unavailable",
        "exact_experiment_registration_not_authorized",
        "aggregate_worker_tree_resource_containment_unavailable",
    ],
    "deployment": [
        "publishing_requires_a_separate_human_confirmed_action",
    ],
}


def canonical_json(value: dict[str, Any]) -> bytes:
    """Return the stable UTF-8 representation hashed by this gate."""
    return json.dumps(
        value,
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")


def preflight(scope: str) -> dict[str, Any]:
    if scope not in SCOPES:
        raise ValueError(f"Unsupported operation scope: {scope}")

    is_research_scope = scope in {"model-evaluation", "training"}
    report: dict[str, Any] = {
        "schema": "archon.operation-preflight.v0.1",
        "scope": scope,
        "disposition": "blocked",
        "blockers": list(SCOPES[scope]),
        "authority": {
            "trusted_owner_authentication": (
                "unavailable" if is_research_scope else "not_applicable_to_publish_preflight"
            ),
            "editable_local_approval_accepted": False,
        },
        "resource_containment": {
            "aggregate_worker_tree_enforcement": (
                "unavailable" if is_research_scope else "not_applicable_to_publish_preflight"
            ),
        },
        "activity": {
            "optimizer_steps": 0,
            "inference_calls": 0,
            "model_exports": 0,
            "heldout_reads": 0,
            "database_mutations": 0,
            "publish_started": False,
        },
    }
    if scope == "model-evaluation":
        report["r4_readiness"] = {
            "adapter": (
                "R3 raw-state-dict loader and direct token-ID path implemented; "
                "not reachable while preflight is blocked"
            ),
            "owner_approval": "blocked; no verified owner signature supplied",
            "registration": "blocked; no signed registration bound to this source revision",
            "attempt_accounting": (
                "blocked; existing SQLite ledger is local and replayable, "
                "no restricted independent authority is integrated"
            ),
            "worker_containment": (
                "blocked; same-UID cgroup control access remains possible and "
                "Landlock is unavailable on this host"
            ),
            "weights_opened": False,
            "model_imported": False,
            "inference_calls": 0,
        }
    report["report_sha256"] = hashlib.sha256(canonical_json(report)).hexdigest()
    return report


def main(argv: list[str]) -> int:
    if len(argv) != 1 or argv[0] not in SCOPES:
        print(
            json.dumps(
                {
                    "schema": "archon.operation-preflight.v0.1",
                    "disposition": "blocked",
                    "error": "Choose model-evaluation, training, or deployment.",
                    "activity_started": False,
                },
                sort_keys=True,
            ),
            file=sys.stderr,
        )
        return 2

    print(json.dumps(preflight(argv[0]), sort_keys=True, indent=2))
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

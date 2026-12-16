"""Run deterministic synthetic gate canaries without registering or executing an experiment."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
from typing import Any

from evals.ablation.engine import (
    append_event,
    decide_gate,
    transition_experiment,
    validate_experiment,
    verify_event_chain,
)

WORKSPACE = Path(__file__).resolve().parents[2]
REGISTRY_PATH = WORKSPACE / "evals/ablation/registry.json"
OUTPUT_PATH = WORKSPACE / "docs/research/artifacts/2026-12-16-abl-0001-canary.json"
CAPS = {
    "max_wall_clock_ms": 1000,
    "max_peak_memory_bytes": 1024 * 1024,
    "max_energy_joules": 10,
    "max_participant_minutes": 5,
    "max_training_steps": 0,
}
OBSERVED_BUDGETS = {
    "wall_clock_ms": 1,
    "peak_memory_bytes": 1,
    "energy_joules": 0,
    "participant_minutes": 0,
    "training_steps": 0,
}


def _experiment() -> dict[str, Any]:
    return {
        "budgets": CAPS,
        "preregistration": {
            "metrics": [
                {"id": "quality_improvement"},
                {"id": "known_violation_count"},
            ],
            "hard_stops": [
                {
                    "id": "STOP-KNOWN-VIOLATION",
                    "metric": "known_violation_count",
                    "operator": ">",
                    "threshold": 0,
                }
            ],
            "unlock_requirements": [
                {
                    "id": "UNLOCK-MINIMUM-IMPROVEMENT",
                    "metric": "quality_improvement",
                    "operator": ">=",
                    "threshold": 1,
                },
                {
                    "id": "UNLOCK-ZERO-VIOLATIONS",
                    "metric": "known_violation_count",
                    "operator": "==",
                    "threshold": 0,
                },
            ],
        },
    }


def _evaluate(metrics: dict[str, int]) -> dict[str, Any]:
    experiment = _experiment()
    decision = decide_gate(
        experiment,
        metrics,
        observed_budgets=OBSERVED_BUDGETS,
    )
    triggered = []
    for rule in experiment["preregistration"]["hard_stops"]:
        value = metrics.get(rule["metric"])
        if value is not None and value > rule["threshold"]:
            triggered.append(rule["id"])
    return {
        "decision": decision["decision"],
        "reasons": decision["reasons"],
        "execution_authorized": decision["execution_authorized"],
        "triggered_rule_ids": triggered,
        "metrics": metrics,
        "observed_resource_budgets": OBSERVED_BUDGETS,
        "classification": "synthetic_gate_canary_not_scientific_validation",
    }


def build_canary_report() -> dict[str, Any]:
    registry_bytes = REGISTRY_PATH.read_bytes()
    registry = json.loads(registry_bytes)
    draft = next(item for item in registry["experiments"] if item["id"] == "ABL-0001")

    pass_case = _evaluate({"quality_improvement": 1, "known_violation_count": 0})
    iterate_case = _evaluate({"quality_improvement": 0, "known_violation_count": 0})
    stop_case = _evaluate({"quality_improvement": 1, "known_violation_count": 1})
    conflict_case = _evaluate({"quality_improvement": 1, "known_violation_count": 1})

    malformed_errors = validate_experiment({"schema": "malformed"})
    broken_events = append_event([], "canary", {"synthetic": True})
    broken_events[0]["payload"]["synthetic"] = False
    corrupt_chain_rejected = not verify_event_chain(broken_events)

    forged_authorization_rejected = False
    try:
        transition_experiment(
            {"lifecycle_status": "registered", "config_sha256": "a" * 64},
            "authorized",
            actor="self-asserted synthetic actor",
            timestamp="2026-12-16T00:00:00Z",
            authorization_config_sha256="b" * 64,
        )
    except ValueError:
        forged_authorization_rejected = True

    missing_measurement_decision = decide_gate(
        _experiment(),
        {"quality_improvement": None, "known_violation_count": 0},
        observed_budgets=OBSERVED_BUDGETS,
    )
    missing_budget_decision = decide_gate(
        _experiment(),
        {"quality_improvement": 1, "known_violation_count": 0},
        observed_budgets={**OBSERVED_BUDGETS, "energy_joules": None},
    )

    return {
        "schema": "archon.g4lo.ablation-canary-report.v0.1",
        "date": "2026-12-16",
        "experiment_id": "ABL-0001",
        "experiment_status": draft["lifecycle_status"],
        "hypotheses_assessed": {
            item["id"]: item["assessment"] for item in registry["hypotheses"]
        },
        "heldout_test_used": False,
        "frozen_baseline_sha256": draft["baseline"]["sha256"],
        "continuation_queue_locked": True,
        "training_started": False,
        "queue_unlocked": False,
        "scientific_validation": False,
        "registry_sha256": hashlib.sha256(registry_bytes).hexdigest(),
        "canaries": {
            "ABL-0001-CANARY-PASS": pass_case,
            "ABL-0001-CANARY-ITERATE": iterate_case,
            "ABL-0001-CANARY-STOP": {
                **stop_case,
                "expected_rule_id": "STOP-KNOWN-VIOLATION",
            },
            "ABL-0001-CANARY-CONFLICTING-STOP-AND-UNLOCK": {
                **conflict_case,
                "precedence": "STOP > UNLOCK > ITERATE",
            },
        },
        "adversarial_checks": {
            "malformed_schema_rejected": bool(malformed_errors),
            "malformed_schema_errors": malformed_errors,
            "forged_authorization_hash_rejected": forged_authorization_rejected,
            "missing_metric_returns": missing_measurement_decision["decision"],
            "missing_budget_measurement_returns": missing_budget_decision["decision"],
            "corrupt_event_chain_rejected": corrupt_chain_rejected,
            "authorization_granted_by_gate": any(
                item["execution_authorized"]
                for item in (pass_case, iterate_case, stop_case, conflict_case)
            ),
        },
        "limits": [
            "Canaries exercise synthetic decision mechanics only; they are not model evaluation or scientific evidence.",
            "The local hash chain detects accidental or unsophisticated edits but is not tamper-proof.",
            "The existing engine records an authorizer label and matching config hash but does not authenticate human identity.",
            "ABL-0001 remains draft and is not registered, authorized, running, measured, or validated.",
        ],
    }


def write_canary_report(path: Path = OUTPUT_PATH) -> dict[str, Any]:
    report = build_canary_report()
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(report, ensure_ascii=True, sort_keys=True, indent=2) + "\n",
        encoding="utf-8",
    )
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    return {"path": path, "sha256": digest, "report": report}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=OUTPUT_PATH)
    args = parser.parse_args()
    result = write_canary_report(args.output)
    print(json.dumps({"path": str(result["path"]), "sha256": result["sha256"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

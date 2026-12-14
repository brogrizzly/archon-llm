"""Deterministic research registry and gate logic; never runs model work.

The module uses only the Python standard library. It validates preregistrations,
summarizes already-collected paired records, and appends hash-linked metadata.
It does not invoke inference, training, MathCore, or physical-device APIs.
"""

from __future__ import annotations

from copy import deepcopy
from hashlib import sha256
import json
import math
import re
import statistics
from collections.abc import Mapping, Sequence
from typing import Any


REGISTRY_SCHEMA = "archon.g4lo.ablation-registry.v0.1"
EXPERIMENT_SCHEMA = "archon.g4lo.ablation-experiment.v0.1"
EVENT_SCHEMA = "archon.g4lo.ablation-event.v0.1"
ZERO_HASH = "0" * 64

FROZEN_BASELINES = {
    "direct-utf8-eleven-seed-validation-2026-12-13": (
        "0337fd9f0bd1cb213639fa9edcd6feca9e2e46314945fa910fe333a0afde7dd4"
    )
}

HYPOTHESIS_IDS = frozenset({"H001", "H002", "H003", "H004", "H005"})
HYPOTHESIS_ASSESSMENTS = frozenset(
    {"untested", "supported", "falsified", "inconclusive", "blocked"}
)
EVIDENCE_CLASSES = frozenset(
    {"measured", "derived", "simulated", "historical", "estimated", "unavailable"}
)
LIFECYCLE_STATES = frozenset(
    {
        "draft",
        "registered",
        "authorized",
        "running",
        "measured",
        "validated",
        "reviewed",
        "archived",
        "rejected",
        "blocked",
        "aborted",
        "invalid",
    }
)
_SHA256 = re.compile(r"^[0-9a-f]{64}$")

_MUTABLE_CONFIG_FIELDS = frozenset(
    {
        "lifecycle_status",
        "config_sha256",
        "authorization",
        "results",
        "validation",
        "hypothesis_assessments",
        "decision",
        "events",
        "event_head_sha256",
    }
)
_EXPERIMENT_FIELDS = frozenset(
    {
        "schema",
        "id",
        "revision",
        "parent_experiment_id",
        "project",
        "title",
        "lifecycle_status",
        "hypotheses",
        "hypothesis_assessments",
        "variables",
        "arms",
        "seeds",
        "baseline",
        "dataset",
        "provenance",
        "budgets",
        "preregistration",
        "authorization",
        "results",
        "validation",
        "decision",
        "events",
        "event_head_sha256",
        "config_sha256",
    }
)
_FORBIDDEN_CONTENT_KEYS = frozenset(
    {
        "prompt",
        "prompt_text",
        "raw_output",
        "model_output",
        "output_text",
        "chain_of_thought",
        "hidden_reasoning",
        "api_key",
        "access_token",
        "password",
        "credential",
    }
)

_TRANSITIONS: dict[str, frozenset[str]] = {
    "draft": frozenset({"registered", "rejected", "blocked", "invalid"}),
    "registered": frozenset({"authorized", "rejected", "blocked", "invalid"}),
    "authorized": frozenset({"running", "aborted", "blocked", "invalid"}),
    "running": frozenset({"measured", "aborted", "blocked", "invalid"}),
    "measured": frozenset({"validated", "blocked", "invalid"}),
    "validated": frozenset({"reviewed", "blocked", "invalid"}),
    "reviewed": frozenset({"archived"}),
    "archived": frozenset(),
    "rejected": frozenset(),
    "blocked": frozenset(),
    "aborted": frozenset(),
    "invalid": frozenset(),
}


def canonical_json(value: Any) -> str:
    """Serialize JSON canonically; reject NaN and Infinity."""
    return json.dumps(
        value,
        ensure_ascii=False,
        allow_nan=False,
        sort_keys=True,
        separators=(",", ":"),
    )


def sha256_canonical(value: Any) -> str:
    return sha256(canonical_json(value).encode("utf-8")).hexdigest()


def _finite_number(value: Any) -> bool:
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return False
    try:
        return math.isfinite(value)
    except OverflowError:
        return False


def _is_sha256(value: Any) -> bool:
    return isinstance(value, str) and bool(_SHA256.fullmatch(value))


def _is_positive_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and value > 0


def _contains_forbidden_content(value: Any) -> bool:
    if isinstance(value, Mapping):
        return any(
            str(key).lower() in _FORBIDDEN_CONTENT_KEYS
            or _contains_forbidden_content(child)
            for key, child in value.items()
        )
    if isinstance(value, list):
        return any(_contains_forbidden_content(item) for item in value)
    return False


def config_sha256(experiment: Mapping[str, Any]) -> str:
    """Hash only the immutable design, excluding lifecycle and evidence fields."""
    payload = {
        key: value
        for key, value in experiment.items()
        if key not in _MUTABLE_CONFIG_FIELDS
    }
    return sha256_canonical(payload)


def _changed_paths(left: Any, right: Any, prefix: str = "") -> set[str]:
    if isinstance(left, Mapping) and isinstance(right, Mapping):
        changed: set[str] = set()
        for key in set(left) | set(right):
            path = f"{prefix}.{key}" if prefix else str(key)
            if key not in left or key not in right:
                changed.add(path)
            else:
                changed.update(_changed_paths(left[key], right[key], path))
        return changed
    if isinstance(left, list) and isinstance(right, list):
        return set() if left == right else {prefix}
    return set() if left == right else {prefix}


def validate_evidence(
    evidence: Mapping[str, Any], *, require_physical: bool = False
) -> list[str]:
    """Fail closed when evidence labels do not match their provenance."""
    errors: list[str] = []
    classification = evidence.get("classification")
    if not isinstance(classification, str) or classification not in EVIDENCE_CLASSES:
        errors.append("Evidence classification is missing or unknown.")
        return errors
    if evidence.get("physical_verified") is True and classification != "measured":
        errors.append("Only measured evidence can claim physical verification.")
    if classification in {"measured", "derived"}:
        if not _is_sha256(evidence.get("raw_evidence_sha256")):
            errors.append("Measured or derived evidence needs a raw evidence SHA-256.")
        if not evidence.get("source"):
            errors.append("Measured or derived evidence needs a source reference.")
        if not evidence.get("method"):
            errors.append("Measured or derived evidence needs a method.")
        if not evidence.get("observed_at"):
            errors.append("Measured or derived evidence needs an observation time.")
    if classification == "historical" and not evidence.get("source"):
        errors.append("Historical evidence needs a dated source reference.")
    if require_physical:
        if classification != "measured":
            errors.append("A physical gate requires measured physical evidence.")
        if evidence.get("physical_verified") is not True:
            errors.append("Physical evidence has not been verified.")
        if not _is_sha256(evidence.get("raw_evidence_sha256")):
            errors.append("A physical gate requires a raw evidence hash.")
    return errors


def validate_experiment(
    experiment: Mapping[str, Any],
    *,
    hypothesis_ids: frozenset[str] = HYPOTHESIS_IDS,
    require_frozen_baseline: bool = True,
) -> list[str]:
    """Validate schema and invariants without requiring a draft to be executable."""
    errors: list[str] = []
    if not isinstance(experiment, Mapping):
        return ["Experiment must be a JSON object."]
    unexpected_fields = set(experiment) - _EXPERIMENT_FIELDS
    if unexpected_fields:
        errors.append(
            "Experiment contains unsupported fields: "
            + ", ".join(sorted(unexpected_fields))
            + "."
        )
    if experiment.get("schema") != EXPERIMENT_SCHEMA:
        errors.append("Experiment schema is unsupported.")
    if not isinstance(experiment.get("id"), str) or not experiment["id"].strip():
        errors.append("Experiment identity is required.")
    revision = experiment.get("revision")
    if not _is_positive_int(revision):
        errors.append("Revision must be a positive integer.")
    if revision == 1 and experiment.get("parent_experiment_id") is not None:
        errors.append("Revision 1 cannot name a parent experiment.")
    if _is_positive_int(revision) and revision > 1 and not experiment.get("parent_experiment_id"):
        errors.append("A revised experiment needs a new ID and parent experiment ID.")
    if not experiment.get("project"):
        errors.append("Project identity is required.")

    state = experiment.get("lifecycle_status")
    if not isinstance(state, str) or state not in LIFECYCLE_STATES:
        errors.append("Lifecycle state is missing or unsupported.")
    hypotheses = experiment.get("hypotheses")
    if (
        not isinstance(hypotheses, list)
        or not hypotheses
        or any(not isinstance(item, str) or item not in hypothesis_ids for item in hypotheses)
        or len(hypotheses) != len(set(hypotheses))
    ):
        errors.append("Hypothesis references must be known, unique IDs.")

    baseline = experiment.get("baseline")
    if not isinstance(baseline, Mapping):
        errors.append("An immutable baseline reference is required.")
    else:
        expected = FROZEN_BASELINES.get(str(baseline.get("id")))
        if not _is_sha256(baseline.get("sha256")):
            errors.append("Baseline SHA-256 is missing or malformed.")
        if require_frozen_baseline and (
            expected is None or baseline.get("sha256") != expected
        ):
            errors.append("Immutable baseline reference does not match the frozen report.")

    variables = experiment.get("variables")
    arms = experiment.get("arms")
    if not isinstance(variables, Mapping) or not isinstance(arms, Mapping):
        errors.append("Variables and matched arms are required.")
    else:
        independent = variables.get("independent")
        if not isinstance(independent, list) or not independent or any(
            not isinstance(item, str) or not item for item in independent
        ):
            errors.append("At least one explicit independent variable is required.")
        control = arms.get("control")
        candidate = arms.get("candidate")
        if not isinstance(control, Mapping) or not isinstance(candidate, Mapping):
            errors.append("A matched control and candidate are required.")
        else:
            allowed_changes = set(independent or [])
            changes = _changed_paths(control, candidate)
            unexpected = changes - allowed_changes
            missing_intervention = allowed_changes - changes
            if unexpected:
                errors.append(
                    "Matched arms differ on uncontrolled fields: "
                    + ", ".join(sorted(unexpected))
                )
            if missing_intervention:
                errors.append(
                    "Declared intervention does not differ between arms: "
                    + ", ".join(sorted(missing_intervention))
                )
        for name in ("dependent", "controlled", "confounders"):
            values = variables.get(name)
            if not isinstance(values, list) or any(
                not isinstance(item, str) or not item for item in values
            ):
                errors.append(f"Variables.{name} must be an explicit list.")

    dataset = experiment.get("dataset")
    if not isinstance(dataset, Mapping):
        errors.append("Dataset provenance is required.")
    else:
        if not isinstance(dataset.get("heldout_flag"), bool):
            errors.append("Dataset heldout_flag must be explicit.")
        if dataset.get("heldout_inspected_before_registration") is not False:
            errors.append("Held-out data must remain uninspected before registration.")
        if not isinstance(dataset.get("heldout_protocol_locked"), bool):
            errors.append("Held-out protocol lock must be explicit.")
        count = dataset.get("record_count")
        if count is not None and not _is_positive_int(count):
            errors.append("Dataset count must be a positive integer or null.")
        digest = dataset.get("sha256")
        if digest is not None and not _is_sha256(digest):
            errors.append("Dataset SHA-256 must be valid or null.")
        if state != "draft" and (
            not _is_sha256(digest)
            or not dataset.get("split")
            or not _is_positive_int(count)
        ):
            errors.append("Registered experiments need a hashed, counted dataset split.")
        split_label = str(dataset.get("split") or "").lower()
        if ("test" in split_label or "heldout" in split_label or "held-out" in split_label) and dataset.get("heldout_flag") is not True:
            errors.append("A test/held-out split must be explicitly flagged.")
        if state != "draft" and dataset.get("heldout_flag") is True and dataset.get("heldout_protocol_locked") is not True:
            errors.append("Held-out data requires a locked preregistered protocol.")
    seeds = experiment.get("seeds")
    if not isinstance(seeds, Mapping):
        errors.append("Seed and repetition plan is required.")
    else:
        values = seeds.get("values")
        if values is not None and (
            not isinstance(values, list)
            or not values
            or any(not _is_positive_int(item) for item in values)
            or len(values) != len(set(values))
        ):
            errors.append("Seed values must be unique positive integers or null.")
        if state != "draft" and (
            not isinstance(values, list)
            or not values
            or not _is_positive_int(seeds.get("repetitions"))
            or seeds.get("locked") is not True
        ):
            errors.append("Registered experiments need locked seeds and repetitions.")

    provenance = experiment.get("provenance")
    if not isinstance(provenance, Mapping):
        errors.append("Execution provenance is required.")
    else:
        if not isinstance(provenance.get("physical_verified"), bool):
            errors.append("Physical verification must be explicitly true or false.")
        if isinstance(state, str) and state in {"measured", "validated", "reviewed", "archived"}:
            for field in ("commit_sha", "runtime", "hardware", "backend"):
                if not provenance.get(field):
                    errors.append(f"Measured results need provenance field {field}.")
        evidence = provenance.get("evidence", [])
        if not isinstance(evidence, list):
            errors.append("Provenance evidence must be a list.")
            evidence_rows = []
        else:
            evidence_rows = evidence
            for entry in evidence:
                if not isinstance(entry, Mapping):
                    errors.append("Each evidence entry must be a JSON object.")
                else:
                    errors.extend(
                        validate_evidence(
                            entry,
                            require_physical=provenance.get("physical_gate_required")
                            is True,
                        )
                    )
        if provenance.get("physical_gate_required") is True and (
            provenance.get("physical_verified") is not True
            or not any(
                isinstance(entry, Mapping)
                and not validate_evidence(entry, require_physical=True)
                for entry in evidence_rows
            )
        ):
            errors.append("Physical gate lacks verified measured physical evidence.")
        if provenance.get("physical_verified") is True and not any(
            isinstance(entry, Mapping)
            and not validate_evidence(entry, require_physical=True)
            for entry in evidence_rows
        ):
            errors.append("Physical verification claim lacks measured physical evidence.")

    budgets = experiment.get("budgets")
    if not isinstance(budgets, Mapping):
        errors.append("Resource budgets are required.")
    else:
        for key in (
            "max_training_steps",
            "max_wall_clock_ms",
            "max_peak_memory_bytes",
            "max_energy_joules",
            "max_participant_minutes",
        ):
            value = budgets.get(key)
            if value is not None and (
                not _finite_number(value) or value < 0
            ):
                errors.append(f"Budget {key} must be nonnegative finite or null.")
        if state != "draft" and budgets.get("max_training_steps") is None:
            errors.append("Registered experiments need an explicit training budget.")

    preregistration = experiment.get("preregistration")
    if not isinstance(preregistration, Mapping):
        errors.append("Preregistered metrics and rules are required.")
    else:
        metrics = preregistration.get("metrics")
        if not isinstance(metrics, list) or not metrics:
            errors.append("At least one metric must be preregistered.")
            metric_ids: set[str] = set()
        else:
            metric_ids = set()
            for metric in metrics:
                if not isinstance(metric, Mapping):
                    errors.append("Each metric must be a JSON object.")
                    continue
                metric_id = metric.get("id")
                if not isinstance(metric_id, str) or not metric_id:
                    errors.append("Each metric needs an ID.")
                    continue
                if metric_id in metric_ids:
                    errors.append(f"Duplicate metric ID: {metric_id}.")
                metric_ids.add(metric_id)
                if "composite" in metric_id.lower() or metric.get("composite") is True:
                    errors.append("Unregistered composite scores are prohibited.")
                if not metric.get("unit") or not metric.get("population"):
                    errors.append(f"Metric {metric_id} needs unit and population.")
                if not isinstance(metric.get("direction"), str) or metric.get("direction") not in {
                    "higher_is_better",
                    "lower_is_better",
                    "descriptive",
                }:
                    errors.append(f"Metric {metric_id} has an invalid direction.")
        for group in ("hard_stops", "unlock_requirements"):
            rules = preregistration.get(group)
            if not isinstance(rules, list):
                errors.append(f"{group} must be a list.")
                continue
            for rule in rules:
                if not isinstance(rule, Mapping):
                    errors.append(f"{group} entries must be objects.")
                    continue
                threshold = rule.get("threshold")
                if not isinstance(rule.get("metric"), str) or rule.get("metric") not in metric_ids:
                    errors.append(f"{group} references an unregistered metric.")
                if not isinstance(rule.get("operator"), str) or rule.get("operator") not in {"<", "<=", "==", ">=", ">"}:
                    errors.append(f"{group} has an unsupported operator.")
                if not _finite_number(threshold):
                    errors.append(f"{group} thresholds must be finite numbers.")
        if not preregistration.get("uncertainty_method"):
            errors.append("Uncertainty method must be explicit.")
        elif not isinstance(preregistration.get("uncertainty_method"), str) or preregistration.get("uncertainty_method") not in {
            "observed_range",
            "sample_sd",
            "none_descriptive_only",
        }:
            errors.append("Uncertainty method is unsupported.")

    authorization = experiment.get("authorization")
    if not isinstance(authorization, Mapping):
        errors.append("Authorization record is required.")
    elif isinstance(state, str) and state in {"authorized", "running", "measured", "validated", "reviewed", "archived"}:
        if (
            authorization.get("decision") != "approved"
            or not authorization.get("authorized_by")
            or not authorization.get("authorized_at")
            or authorization.get("config_sha256") != experiment.get("config_sha256")
            or not _is_sha256(experiment.get("config_sha256"))
        ):
            errors.append("Human authorization is absent or not bound to this config hash.")

    results = experiment.get("results")
    if not isinstance(results, Mapping):
        errors.append("Results record is required.")
    elif isinstance(state, str) and state in {"measured", "validated", "reviewed", "archived"}:
        if not isinstance(results.get("evidence_class"), str) or results.get("evidence_class") not in {"measured", "derived"}:
            errors.append("Measured lifecycle states require measured or derived evidence.")
        if not isinstance(results.get("heldout_inspected"), bool):
            errors.append("Held-out access status must be explicit for measured results.")
        if (
            dataset.get("heldout_flag") is False
            and results.get("heldout_inspected") is not False
        ):
            errors.append("Results inspected held-out data that was not preregistered.")
        if not _is_sha256(results.get("raw_evidence_sha256")):
            errors.append("Measured results need a raw evidence SHA-256.")
        values = results.get("metrics")
        if not isinstance(values, Mapping):
            errors.append("Measured result metrics are missing.")
        else:
            for key, value in values.items():
                if value is not None and not _finite_number(value):
                    errors.append(f"Result metric {key} must be finite or null.")
    if isinstance(results, Mapping):
        case_records = results.get("case_records", [])
        if not isinstance(case_records, list):
            errors.append("Result case_records must be a list.")
        else:
            allowed_case_fields = {
                "pair_id",
                "raw_output_sha256",
                "raw_abstention",
                "validator_disposition",
                "independent_correct",
                "answerable",
                "validation_overhead_ms",
            }
            for record in case_records:
                if not isinstance(record, Mapping):
                    errors.append("Each result case record must be an object.")
                    continue
                if set(record) - allowed_case_fields:
                    errors.append("Case records may contain digests and scores, not prompt/output text.")
                if _contains_forbidden_content(record):
                    errors.append("Raw prompts, model outputs, and credentials are prohibited.")

    assessments = experiment.get("hypothesis_assessments")
    if isinstance(assessments, Mapping):
        for hypothesis_id, assessment in assessments.items():
            if hypothesis_id not in (hypotheses or []):
                errors.append("Assessment references an unregistered hypothesis.")
                continue
            if (
                not isinstance(assessment, Mapping)
                or not isinstance(assessment.get("status"), str)
                or assessment.get("status") not in HYPOTHESIS_ASSESSMENTS
            ):
                errors.append("Hypothesis assessment status is invalid.")
                continue
            status_value = assessment["status"]
            if status_value in {"supported", "falsified"}:
                evidence = assessment.get("evidence")
                if (
                    not isinstance(evidence, Mapping)
                    or not isinstance(evidence.get("classification"), str)
                    or evidence.get("classification") not in {
                    "measured",
                    "derived",
                    }
                ):
                    errors.append("Support or falsification needs measured/derived evidence.")
                elif validate_evidence(evidence):
                    errors.append("Hypothesis assessment evidence provenance is invalid.")

    if isinstance(state, str) and state in {"registered", "authorized", "running", "measured", "validated", "reviewed", "archived"}:
        if not _is_sha256(experiment.get("config_sha256")):
            errors.append("Registered config hash is missing.")
        elif config_sha256(experiment) != experiment.get("config_sha256"):
            errors.append("Registered configuration changed; create a new experiment ID.")

    events = experiment.get("events")
    if not isinstance(events, list) or not verify_event_chain(events):
        errors.append("Experiment event chain is malformed or invalid.")
    elif events and experiment.get("event_head_sha256") != events[-1].get("event_sha256"):
        errors.append("Event head hash does not match the last appended event.")
    return errors


def preflight_errors(experiment: Mapping[str, Any]) -> list[str]:
    """Return blockers to registering a draft; never fills missing values."""
    errors = validate_experiment(experiment)
    dataset = experiment.get("dataset", {})
    if not isinstance(dataset, Mapping):
        dataset = {}
    if not _is_sha256(dataset.get("sha256")):
        errors.append("Preflight: dataset hash is unavailable.")
    if not dataset.get("split"):
        errors.append("Preflight: dataset split is unavailable.")
    if not _is_positive_int(dataset.get("record_count")):
        errors.append("Preflight: dataset record count is unavailable.")
    provenance = experiment.get("provenance", {})
    if not isinstance(provenance, Mapping):
        provenance = {}
    for field in ("commit_sha", "runtime", "hardware", "backend"):
        if not provenance.get(field):
            errors.append(f"Preflight: provenance {field} is unavailable.")
    for field in (
        "max_wall_clock_ms",
        "max_peak_memory_bytes",
        "max_energy_joules",
        "max_participant_minutes",
    ):
        budgets = experiment.get("budgets", {})
        if not isinstance(budgets, Mapping) or budgets.get(field) is None:
            errors.append(f"Preflight: budget {field} is not set.")
    if (
        dataset.get("heldout_flag") is True
        and dataset.get("heldout_protocol_locked") is not True
    ):
        errors.append(
            "Preflight: held-out data requires a locked preregistered protocol."
        )
    seeds = experiment.get("seeds", {})
    if not isinstance(seeds, Mapping):
        seeds = {}
    if (
        not isinstance(seeds.get("values"), list)
        or not seeds.get("values")
        or not _is_positive_int(seeds.get("repetitions"))
        or seeds.get("locked") is not True
    ):
        errors.append("Preflight: fixed seed IDs and repetitions are not locked.")
    return list(dict.fromkeys(errors))


def validate_registry(registry: Mapping[str, Any], *, baseline_path: str | None = None) -> list[str]:
    errors: list[str] = []
    if not isinstance(registry, Mapping):
        return ["Registry must be a JSON object."]
    unexpected_fields = set(registry) - {
        "schema",
        "version",
        "notice",
        "hypotheses",
        "experiments",
    }
    if unexpected_fields:
        errors.append(
            "Registry contains unsupported fields: "
            + ", ".join(sorted(unexpected_fields))
            + "."
        )
    if registry.get("schema") != REGISTRY_SCHEMA:
        errors.append("Registry schema is unsupported.")
    hypotheses = registry.get("hypotheses")
    if not isinstance(hypotheses, list):
        return errors + ["Registry hypotheses must be a list."]
    by_id: dict[str, Mapping[str, Any]] = {}
    for item in hypotheses:
        if not isinstance(item, Mapping) or not isinstance(item.get("id"), str):
            errors.append("Each hypothesis needs an ID.")
            continue
        if item["id"] in by_id:
            errors.append(f"Duplicate hypothesis ID: {item['id']}.")
        by_id[item["id"]] = item
        for field in ("hypothesis", "null_hypothesis", "falsification_criteria", "method"):
            if not item.get(field):
                errors.append(f"{item['id']} is missing {field}.")
        if item.get("assessment") != "untested":
            errors.append(f"{item['id']} must remain untested until evidence is reviewed.")
        if item.get("status") != "unproven":
            errors.append(f"{item['id']} must remain unproven until evidence is reviewed.")
    if set(by_id) != HYPOTHESIS_IDS:
        errors.append("Registry must contain H001 through H005 exactly.")
    experiments = registry.get("experiments")
    if not isinstance(experiments, list):
        return errors + ["Registry experiments must be a list."]
    experiment_ids: set[str] = set()
    known_ids = frozenset(by_id)
    for experiment in experiments:
        if not isinstance(experiment, Mapping):
            errors.append("Each experiment must be a JSON object.")
            continue
        experiment_id = experiment.get("id")
        if not isinstance(experiment_id, str):
            errors.append("Experiment identity must be a string.")
            continue
        if experiment_id in experiment_ids:
            errors.append(f"Duplicate experiment ID: {experiment_id}.")
        experiment_ids.add(experiment_id)
        errors.extend(validate_experiment(experiment, hypothesis_ids=known_ids))
    if baseline_path is not None:
        baseline = FROZEN_BASELINES[
            "direct-utf8-eleven-seed-validation-2026-12-13"
        ]
        try:
            with open(baseline_path, "rb") as handle:
                actual = sha256(handle.read()).hexdigest()
        except OSError:
            errors.append("Frozen baseline report is unavailable.")
        else:
            if actual != baseline:
                errors.append("Frozen baseline report hash changed.")
    return errors


def register_experiment(experiment: Mapping[str, Any]) -> dict[str, Any]:
    """Freeze a complete draft; registration does not authorize execution."""
    if experiment.get("lifecycle_status") != "draft":
        raise ValueError("Only a draft can be registered.")
    blockers = preflight_errors(experiment)
    if blockers:
        raise ValueError("Registration blocked: " + " ".join(blockers))
    frozen = deepcopy(dict(experiment))
    frozen["lifecycle_status"] = "registered"
    frozen["config_sha256"] = config_sha256(frozen)
    errors = validate_experiment(frozen)
    if errors:
        raise ValueError("Invalid registration: " + " ".join(errors))
    return frozen


def transition_experiment(
    experiment: Mapping[str, Any],
    target_state: str,
    *,
    actor: str | None = None,
    timestamp: str | None = None,
    authorization_config_sha256: str | None = None,
) -> dict[str, Any]:
    """Apply a legal metadata transition; this function never starts work."""
    source = experiment.get("lifecycle_status")
    if not isinstance(target_state, str) or target_state not in _TRANSITIONS.get(str(source), frozenset()):
        raise ValueError(f"Illegal lifecycle transition: {source} -> {target_state}.")
    if target_state == "registered":
        return register_experiment(experiment)
    updated = deepcopy(dict(experiment))
    if target_state == "authorized":
        if (
            not actor
            or not timestamp
            or authorization_config_sha256 != experiment.get("config_sha256")
            or not _is_sha256(authorization_config_sha256)
        ):
            raise ValueError("Authorization must identify a human and bind the frozen config hash.")
        updated["authorization"] = {
            "decision": "approved",
            "authorized_by": actor,
            "authorized_at": timestamp,
            "config_sha256": authorization_config_sha256,
        }
    if target_state in {"running", "measured"} and source not in {"authorized", "running"}:
        raise ValueError("Execution state requires prior human authorization.")
    if target_state == "measured":
        result = updated.get("results", {})
        if (
            not isinstance(result.get("evidence_class"), str)
            or result.get("evidence_class") not in {"measured", "derived"}
            or not _is_sha256(result.get("raw_evidence_sha256"))
        ):
            raise ValueError("Measured state requires actual hashed evidence.")
    updated["lifecycle_status"] = target_state
    event_type = "lifecycle_transition"
    event_payload = {
        "from": source,
        "to": target_state,
        "config_sha256": updated.get("config_sha256"),
        "actor": actor,
        "timestamp": timestamp,
    }
    updated["events"] = append_event(updated.get("events", []), event_type, event_payload)
    if updated["events"]:
        updated["event_head_sha256"] = updated["events"][-1]["event_sha256"]
    errors = validate_experiment(updated)
    if errors:
        raise ValueError("Transition rejected: " + " ".join(errors))
    return updated


def append_event(
    events: Sequence[Mapping[str, Any]], event_type: str, payload: Mapping[str, Any]
) -> list[dict[str, Any]]:
    """Return a new append-only hash-linked event list."""
    if not verify_event_chain(events):
        raise ValueError("Cannot append to a broken event chain.")
    if _contains_forbidden_content(payload):
        raise ValueError("Event payload cannot contain prompts, raw outputs, or credentials.")
    body = {
        "schema": EVENT_SCHEMA,
        "sequence": len(events) + 1,
        "event_type": event_type,
        "payload": deepcopy(dict(payload)),
        "previous_event_sha256": (
            events[-1]["event_sha256"] if events else ZERO_HASH
        ),
    }
    event = dict(body)
    event["event_sha256"] = sha256_canonical(body)
    return [deepcopy(dict(item)) for item in events] + [event]


def verify_event_chain(events: Sequence[Mapping[str, Any]]) -> bool:
    previous = ZERO_HASH
    for index, event in enumerate(events, start=1):
        if not isinstance(event, Mapping):
            return False
        if (
            event.get("schema") != EVENT_SCHEMA
            or event.get("sequence") != index
            or event.get("previous_event_sha256") != previous
            or not _is_sha256(event.get("event_sha256"))
        ):
            return False
        if _contains_forbidden_content(event.get("payload")):
            return False
        body = {key: value for key, value in event.items() if key != "event_sha256"}
        try:
            expected = sha256_canonical(body)
        except (TypeError, ValueError):
            return False
        if expected != event.get("event_sha256"):
            return False
        previous = str(event["event_sha256"])
    return True


def paired_differences(
    control: Sequence[Mapping[str, Any]],
    candidate: Sequence[Mapping[str, Any]],
    *,
    uncertainty_method: str,
) -> dict[str, Any]:
    """Summarize paired numeric measurements; never imputes missing values."""
    if not isinstance(uncertainty_method, str) or uncertainty_method not in {
        "observed_range",
        "sample_sd",
        "none_descriptive_only",
    }:
        raise ValueError("Uncertainty method must be preregistered.")
    control_by_id = {row.get("pair_id"): row for row in control}
    candidate_by_id = {row.get("pair_id"): row for row in candidate}
    if (
        None in control_by_id
        or None in candidate_by_id
        or len(control_by_id) != len(control)
        or len(candidate_by_id) != len(candidate)
        or set(control_by_id) != set(candidate_by_id)
    ):
        raise ValueError("Paired populations must have identical unique IDs.")
    rows: list[dict[str, Any]] = []
    deltas: list[float] = []
    shared_unit: str | None = None
    shared_population: str | None = None
    direction: str | None = None
    for pair_id in control_by_id:
        left, right = control_by_id[pair_id], candidate_by_id[pair_id]
        if left.get("unit") != right.get("unit"):
            raise ValueError("Paired measurements have mismatched units.")
        if left.get("population") != right.get("population"):
            raise ValueError("Paired measurements have mismatched populations.")
        if shared_unit is None:
            shared_unit = left.get("unit")
            shared_population = left.get("population")
            direction = left.get("direction", "descriptive")
        if (
            left.get("unit") != shared_unit
            or left.get("population") != shared_population
            or left.get("direction", "descriptive") != direction
            or right.get("direction", "descriptive") != direction
        ):
            raise ValueError("All pairs must use one unit, population, and direction.")
        a, b = left.get("value"), right.get("value")
        if not _finite_number(a) or not _finite_number(b):
            raise ValueError("Missing or non-finite paired values are not zero.")
        delta = b - a
        relative = delta / abs(a) if a != 0 else None
        status = "not_applicable_zero_control" if a == 0 else "defined"
        if direction == "higher_is_better":
            change = "improved" if delta > 0 else "worsened" if delta < 0 else "unchanged"
        elif direction == "lower_is_better":
            change = "improved" if delta < 0 else "worsened" if delta > 0 else "unchanged"
        else:
            change = "increased" if delta > 0 else "decreased" if delta < 0 else "unchanged"
        rows.append(
            {
                "pair_id": pair_id,
                "control": a,
                "candidate": b,
                "absolute_difference": delta,
                "relative_difference": relative,
                "relative_status": status,
                "direction": change,
            }
        )
        deltas.append(float(delta))
    uncertainty: dict[str, Any] | None = None
    if uncertainty_method == "observed_range" and len(deltas) >= 2:
        uncertainty = {"method": "observed_range", "min": min(deltas), "max": max(deltas)}
    elif uncertainty_method == "sample_sd" and len(deltas) >= 2:
        uncertainty = {"method": "sample_sd", "sd": statistics.stdev(deltas)}
    elif uncertainty_method == "none_descriptive_only":
        uncertainty = {
            "method": "none_descriptive_only",
            "note": "No inferential uncertainty estimate; no significance claim.",
        }
    return {
        "n_pairs": len(rows),
        "unit": shared_unit,
        "population": shared_population,
        "mean_absolute_difference": statistics.fmean(deltas) if deltas else None,
        "uncertainty": uncertainty,
        "pairs": rows,
        "significance_test": None,
    }


def compare_paired_digests(
    control: Sequence[Mapping[str, Any]],
    candidate: Sequence[Mapping[str, Any]],
) -> dict[str, int]:
    """Check byte-identity claims without retaining either raw output."""
    left_by_id = {row.get("pair_id"): row for row in control}
    right_by_id = {row.get("pair_id"): row for row in candidate}
    if (
        None in left_by_id
        or None in right_by_id
        or len(left_by_id) != len(control)
        or len(right_by_id) != len(candidate)
        or set(left_by_id) != set(right_by_id)
    ):
        raise ValueError("Digest pairs must have identical unique IDs.")
    mismatches = 0
    for pair_id in left_by_id:
        left = left_by_id[pair_id].get("raw_output_sha256")
        right = right_by_id[pair_id].get("raw_output_sha256")
        if not _is_sha256(left) or not _is_sha256(right):
            raise ValueError("Paired raw outputs need valid SHA-256 digests.")
        mismatches += left != right
    return {"sample_count": len(left_by_id), "raw_output_digest_mismatches": mismatches}


def check_resource_budgets(
    budgets: Mapping[str, Any], observed: Mapping[str, Any]
) -> dict[str, Any]:
    """Compare measured resource values to explicit caps without imputing nulls."""
    pairs = {
        "wall_clock_ms": "max_wall_clock_ms",
        "peak_memory_bytes": "max_peak_memory_bytes",
        "energy_joules": "max_energy_joules",
        "participant_minutes": "max_participant_minutes",
        "training_steps": "max_training_steps",
    }
    missing: list[str] = []
    violations: list[str] = []
    for measured_name, budget_name in pairs.items():
        actual = observed.get(measured_name)
        limit = budgets.get(budget_name)
        if actual is None:
            missing.append(measured_name)
            continue
        if not _finite_number(actual) or actual < 0:
            violations.append(f"{measured_name} is non-finite or negative")
            continue
        if limit is None or not _finite_number(limit) or limit < 0:
            missing.append(budget_name)
            continue
        if actual > limit:
            violations.append(f"{measured_name} exceeded {budget_name}")
    return {
        "within_budget": not violations and not missing,
        "violations": violations,
        "missing": missing,
    }


def _condition(value: float, operator: str, threshold: float) -> bool:
    return {
        "<": value < threshold,
        "<=": value <= threshold,
        "==": value == threshold,
        ">=": value >= threshold,
        ">": value > threshold,
    }[operator]


def decide_gate(
    experiment: Mapping[str, Any],
    observed_metrics: Mapping[str, Any],
    *,
    integrity_ok: bool = True,
    observed_budgets: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Return STOP, UNLOCK (review eligibility only), or ITERATE in that order."""
    rules = experiment.get("preregistration", {})
    hard_stops = rules.get("hard_stops", [])
    unlock_requirements = rules.get("unlock_requirements", [])
    reasons: list[str] = []
    registered_metrics = {
        item.get("id")
        for item in rules.get("metrics", [])
        if isinstance(item, Mapping)
    }
    unknown_metrics = set(observed_metrics) - registered_metrics
    if unknown_metrics:
        return {
            "decision": "STOP",
            "reasons": [
                "Unregistered metrics supplied: " + ", ".join(sorted(unknown_metrics)) + "."
            ],
            "execution_authorized": False,
        }
    nonfinite = [
        key
        for key, value in observed_metrics.items()
        if value is not None and not _finite_number(value)
    ]
    if nonfinite:
        return {
            "decision": "STOP",
            "reasons": [
                "Non-finite or invalid metrics: " + ", ".join(sorted(nonfinite)) + "."
            ],
            "execution_authorized": False,
        }
    if not integrity_ok:
        return {
            "decision": "STOP",
            "reasons": ["Integrity validation failed."],
            "execution_authorized": False,
        }
    budget_check = (
        check_resource_budgets(experiment.get("budgets", {}), observed_budgets)
        if observed_budgets is not None
        else {
            "within_budget": False,
            "violations": [],
            "missing": ["resource-budget observations"],
        }
    )
    if budget_check["violations"]:
        return {
            "decision": "STOP",
            "reasons": budget_check["violations"],
            "execution_authorized": False,
        }
    for rule in hard_stops:
        value = observed_metrics.get(rule["metric"])
        if value is None or not _finite_number(value):
            continue
        if _condition(value, rule["operator"], rule["threshold"]):
            reasons.append(f"Hard stop: {rule['metric']} {rule['operator']} {rule['threshold']}.")
    if reasons:
        return {"decision": "STOP", "reasons": reasons, "execution_authorized": False}
    required_rules = [*hard_stops, *unlock_requirements]
    missing = [
        rule["metric"]
        for rule in required_rules
        if observed_metrics.get(rule["metric"]) is None
        or not _finite_number(observed_metrics.get(rule["metric"]))
    ]
    missing.extend(budget_check["missing"])
    if missing:
        return {
            "decision": "ITERATE",
            "reasons": [
                "Missing preregistered measurements or resource caps: "
                + ", ".join(sorted(set(missing)))
                + "."
            ],
            "execution_authorized": False,
        }
    unmet = [
        rule["metric"]
        for rule in unlock_requirements
        if not _condition(
            observed_metrics[rule["metric"]],
            rule["operator"],
            rule["threshold"],
        )
    ]
    if unmet:
        return {
            "decision": "ITERATE",
            "reasons": ["Unlock thresholds not met: " + ", ".join(sorted(set(unmet))) + "."],
            "execution_authorized": False,
        }
    return {
        "decision": "UNLOCK",
        "reasons": ["Eligible for human review only; this is not execution authority."],
        "execution_authorized": False,
    }


def score_dispositions(cases: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """Score blinded outputs after validation; the runtime validator gets no labels.

    Raw output content is intentionally excluded. Only its digest and independent
    scoring labels are retained. `raw_correct` must be null for an abstention.
    """
    totals = {
        "correct_answers": 0,
        "incorrect_answers": 0,
        "appropriate_abstentions": 0,
        "unnecessary_abstentions": 0,
        "incorrect_accepted": 0,
        "correct_rejected": 0,
    }
    overhead: list[float] = []
    output_hashes: list[str] = []
    for case in cases:
        allowed_case_fields = {
            "answerable",
            "raw_abstention",
            "raw_correct",
            "validator_disposition",
            "raw_output_sha256",
            "validation_overhead_ms",
        }
        if set(case) - allowed_case_fields or _contains_forbidden_content(case):
            raise ValueError("Scored records may contain hashes and labels, not raw text.")
        if not isinstance(case.get("answerable"), bool):
            raise ValueError("Independent ground truth answerability must be explicit.")
        if case.get("raw_abstention") is True:
            if case.get("raw_correct") is not None:
                raise ValueError("A raw model abstention cannot be scored as an answer.")
            if case["answerable"]:
                totals["unnecessary_abstentions"] += 1
            else:
                totals["appropriate_abstentions"] += 1
        elif case.get("raw_abstention") is False:
            correct = case.get("raw_correct")
            if not isinstance(correct, bool):
                raise ValueError("Answered outputs need independent correctness labels.")
            totals["correct_answers" if correct else "incorrect_answers"] += 1
        else:
            raise ValueError("Model abstention status must be explicit.")
        disposition = case.get("validator_disposition")
        if not isinstance(disposition, str) or disposition not in {"accept", "reject", "abstain"}:
            raise ValueError("Validator disposition is invalid.")
        correct = case.get("raw_correct")
        if disposition == "accept" and correct is False:
            totals["incorrect_accepted"] += 1
        if disposition == "reject" and correct is True:
            totals["correct_rejected"] += 1
        digest = case.get("raw_output_sha256")
        if not _is_sha256(digest):
            raise ValueError("Raw output must be represented by a SHA-256 digest.")
        output_hashes.append(digest)
        elapsed = case.get("validation_overhead_ms")
        if elapsed is not None:
            if not _finite_number(elapsed) or elapsed < 0:
                raise ValueError("Validation overhead must be finite and nonnegative.")
            overhead.append(float(elapsed))
    return {
        **totals,
        "sample_count": len(cases),
        "raw_output_sha256": output_hashes,
        "validation_overhead_ms": (
            statistics.fmean(overhead) if overhead else None
        ),
        "validation_overhead_sample_count": len(overhead),
    }

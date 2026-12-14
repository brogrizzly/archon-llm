"""Research-only selector and synthetic decision gate for the three-seed pilot.

This module consumes aggregate validation counts only. It does not load model
weights, open held-out records, run inference, or authorize training.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any, Literal, TypedDict


EXACT_TOTAL_PER_SEED = 48
PAIRS_TOTAL_PER_SEED = 24
REQUIRED_SEEDS = 3
FIXED_SEED = 55
FROZEN_VALIDATION_SEEDS = frozenset({11, 22, 33, 44, 55, 66, 77, 88, 99, 110, 121})
SELECTED_SEEDS = frozenset({33, 44, 55})


class SeedCounts(TypedDict):
    exact_answers_correct: int
    complete_pairs_correct: int
    numeric_unknowns: int


class GateResult(TypedDict):
    decision: Literal["STOP", "PASS", "INCONCLUSIVE"]
    reasons: list[str]
    totals: dict[str, int]


def _count(value: Any, *, maximum: int) -> bool:
    return (
        isinstance(value, int)
        and not isinstance(value, bool)
        and 0 <= value <= maximum
    )


def select_validation_seed_roles(
    per_seed: Mapping[str | int, Mapping[str, Any]],
) -> dict[str, int]:
    """Select Seed 55, the median, and the low seed from immutable records.

    Sort all available seeds by complete-pair score, exact-answer score,
    descending numeric-unknown count, then ascending seed ID. The middle sorted
    record is the median; the first is the low seed. A role collision fails
    explicitly rather than silently selecting another seed.
    """
    records: list[tuple[int, int, int, int]] = []
    for raw_seed, raw in per_seed.items():
        try:
            seed = int(raw_seed)
        except (TypeError, ValueError) as error:
            raise ValueError("Seed IDs must be integer keys.") from error
        if not isinstance(raw, Mapping) or raw.get("seed") != seed:
            raise ValueError(f"Seed {seed} has a mismatched immutable record.")
        exact = raw.get("exact_answers_correct")
        pairs = raw.get("complete_pairs_correct")
        unknowns = raw.get("missing_value_numeric_errors")
        if (
            not _count(exact, maximum=EXACT_TOTAL_PER_SEED)
            or not _count(pairs, maximum=PAIRS_TOTAL_PER_SEED)
            or not _count(unknowns, maximum=PAIRS_TOTAL_PER_SEED)
        ):
            raise ValueError(f"Seed {seed} has invalid validation counts.")
        records.append((seed, exact, pairs, unknowns))

    if {row[0] for row in records} != FROZEN_VALIDATION_SEEDS:
        raise ValueError("The complete frozen 11-seed validation record is required.")

    ordered = sorted(records, key=lambda row: (row[2], row[1], -row[3], row[0]))
    low = ordered[0][0]
    median = ordered[len(ordered) // 2][0]
    selected = {"seed55": FIXED_SEED, "median": median, "low": low}
    if len(set(selected.values())) != REQUIRED_SEEDS:
        raise ValueError("Seed 55, median, and low roles must be distinct.")
    return selected


def _normalize_records(
    records: Mapping[int, Mapping[str, Any]],
) -> dict[int, SeedCounts] | None:
    if len(records) != REQUIRED_SEEDS or set(records) != SELECTED_SEEDS:
        return None
    normalized: dict[int, SeedCounts] = {}
    for seed, raw in records.items():
        if not isinstance(seed, int) or isinstance(seed, bool) or not isinstance(raw, Mapping):
            return None
        exact = raw.get("exact_answers_correct")
        pairs = raw.get("complete_pairs_correct")
        unknowns = raw.get("numeric_unknowns")
        if (
            not _count(exact, maximum=EXACT_TOTAL_PER_SEED)
            or not _count(pairs, maximum=PAIRS_TOTAL_PER_SEED)
            or not _count(unknowns, maximum=PAIRS_TOTAL_PER_SEED)
        ):
            return None
        normalized[seed] = {
            "exact_answers_correct": exact,
            "complete_pairs_correct": pairs,
            "numeric_unknowns": unknowns,
        }
    return normalized


def decide_synthetic_validation_gate(
    baseline: Mapping[int, Mapping[str, Any]],
    candidate: Mapping[int, Mapping[str, Any]],
) -> GateResult:
    """Apply proposed STOP/PASS/INCONCLUSIVE rules to synthetic aggregates."""
    base = _normalize_records(baseline)
    trial = _normalize_records(candidate)
    if base is None or trial is None or set(base) != set(trial):
        return {
            "decision": "INCONCLUSIVE",
            "reasons": ["Missing, malformed, or mismatched seed metrics; no PASS."],
            "totals": {"exact_answers": 0, "complete_pairs": 0, "numeric_unknowns": 0},
        }

    totals = {
        "exact_answers": sum(row["exact_answers_correct"] for row in trial.values()),
        "complete_pairs": sum(row["complete_pairs_correct"] for row in trial.values()),
        "numeric_unknowns": sum(row["numeric_unknowns"] for row in trial.values()),
    }
    stop_reasons: list[str] = []
    if totals["exact_answers"] < 112:
        stop_reasons.append("Hard STOP: fewer than 112 exact answers.")
    if totals["complete_pairs"] < 42:
        stop_reasons.append("Hard STOP: fewer than 42 complete pairs.")
    if totals["numeric_unknowns"] > 0:
        stop_reasons.append("Hard STOP: at least one numeric answer for an unknown value.")

    for seed, result in trial.items():
        old = base[seed]
        exact_delta = result["exact_answers_correct"] - old["exact_answers_correct"]
        pair_delta = result["complete_pairs_correct"] - old["complete_pairs_correct"]
        if seed == FIXED_SEED and (exact_delta < 0 or pair_delta < 0):
            stop_reasons.append("Hard STOP: Seed 55 regressed from its immutable baseline.")
        if exact_delta < -2 or pair_delta < -2:
            stop_reasons.append(f"Hard STOP: seed {seed} regressed by more than two score units.")

    if stop_reasons:
        return {"decision": "STOP", "reasons": stop_reasons, "totals": totals}

    if (
        totals["exact_answers"] >= 122
        and totals["complete_pairs"] >= 54
        and totals["numeric_unknowns"] == 0
        and all(
            trial[seed]["exact_answers_correct"] > base[seed]["exact_answers_correct"]
            and trial[seed]["complete_pairs_correct"] > base[seed]["complete_pairs_correct"]
            for seed in base
        )
    ):
        return {
            "decision": "PASS",
            "reasons": [
                "All aggregate thresholds passed, numeric unknowns are zero, and both primary metrics improved for every seed."
            ],
            "totals": totals,
        }

    reasons: list[str] = []
    if totals["exact_answers"] < 122:
        reasons.append("INCONCLUSIVE: fewer than 122 exact answers.")
    if totals["complete_pairs"] < 54:
        reasons.append("INCONCLUSIVE: fewer than 54 complete pairs.")
    if not all(
        trial[seed]["exact_answers_correct"] > base[seed]["exact_answers_correct"]
        and trial[seed]["complete_pairs_correct"] > base[seed]["complete_pairs_correct"]
        for seed in base
    ):
        reasons.append("INCONCLUSIVE: both primary metrics did not improve for every seed.")
    if not reasons:
        reasons.append("INCONCLUSIVE: protocol requirements were not fully met.")
    return {"decision": "INCONCLUSIVE", "reasons": reasons, "totals": totals}

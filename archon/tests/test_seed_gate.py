"""Synthetic-only tests for the proposed three-seed validation gate."""

from __future__ import annotations

import json
import hashlib
from pathlib import Path
import unittest

from evals.evidence.seed_gate import (
    decide_synthetic_validation_gate,
    select_validation_seed_roles,
)


ROOT = Path(__file__).resolve().parents[2]
VALIDATION_REPORT = (
    ROOT
    / "artifacts/archon-site/public/evidence/data/"
    / "2026-12-13-eleven-seed-validation-results.json"
)
SEED55_COMPARISON = (
    ROOT
    / "artifacts/archon-site/public/evidence/data/"
    / "2026-12-13-seed55-reproduction-comparison.json"
)
EXPECTED_VALIDATION_SHA256 = (
    "0337fd9f0bd1cb213639fa9edcd6feca9e2e46314945fa910fe333a0afde7dd4"
)
EXPECTED_SEED55_SHA256 = (
    "42ad6a4ac002156826f336336bbd1b44d17f7d9bf356c8806f3232b493cc51e4"
)


class ThreeSeedGateTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        # This reads only the frozen validation report. It never opens a test split.
        cls.report = json.loads(VALIDATION_REPORT.read_text(encoding="utf-8"))
        cls.roles = select_validation_seed_roles(cls.report["per_seed"])
        cls.baseline = {}
        for seed in cls.roles.values():
            row = cls.report["per_seed"][str(seed)]
            cls.baseline[seed] = {
                "exact_answers_correct": row["exact_answers_correct"],
                "complete_pairs_correct": row["complete_pairs_correct"],
                "numeric_unknowns": row["missing_value_numeric_errors"],
            }

    def test_immutable_validation_records_select_seed_55_44_and_33(self) -> None:
        self.assertEqual(self.roles, {"seed55": 55, "median": 44, "low": 33})
        self.assertEqual(self.report["split"], "validation")
        self.assertFalse(self.report["heldout_test_used"])
        self.assertFalse(self.report["seed55_reproduction_comparison"]["heldout_test_used"])
        self.assertEqual(
            self.baseline,
            {
                55: {"exact_answers_correct": 43, "complete_pairs_correct": 19, "numeric_unknowns": 0},
                44: {"exact_answers_correct": 33, "complete_pairs_correct": 10, "numeric_unknowns": 2},
                33: {"exact_answers_correct": 27, "complete_pairs_correct": 3, "numeric_unknowns": 0},
            },
        )
        self.assertEqual(
            hashlib.sha256(VALIDATION_REPORT.read_bytes()).hexdigest(),
            EXPECTED_VALIDATION_SHA256,
        )
        self.assertEqual(
            hashlib.sha256(SEED55_COMPARISON.read_bytes()).hexdigest(),
            EXPECTED_SEED55_SHA256,
        )

    def test_passes_exact_threshold_boundaries_and_every_seed_improves(self) -> None:
        candidate = {
            55: {"exact_answers_correct": 44, "complete_pairs_correct": 20, "numeric_unknowns": 0},
            44: {"exact_answers_correct": 37, "complete_pairs_correct": 18, "numeric_unknowns": 0},
            33: {"exact_answers_correct": 41, "complete_pairs_correct": 16, "numeric_unknowns": 0},
        }
        result = decide_synthetic_validation_gate(self.baseline, candidate)
        self.assertEqual(result["decision"], "PASS")
        self.assertEqual(result["totals"]["exact_answers"], 122)
        self.assertEqual(result["totals"]["complete_pairs"], 54)

    def test_hard_stops_precede_pass_like_totals(self) -> None:
        candidate = {
            55: {"exact_answers_correct": 44, "complete_pairs_correct": 20, "numeric_unknowns": 1},
            44: {"exact_answers_correct": 37, "complete_pairs_correct": 18, "numeric_unknowns": 0},
            33: {"exact_answers_correct": 41, "complete_pairs_correct": 16, "numeric_unknowns": 0},
        }
        result = decide_synthetic_validation_gate(self.baseline, candidate)
        self.assertEqual(result["decision"], "STOP")
        self.assertIn("numeric answer", " ".join(result["reasons"]))

    def test_hard_stops_below_aggregate_exact_or_pair_floors(self) -> None:
        exact_floor = {
            55: {"exact_answers_correct": 44, "complete_pairs_correct": 20, "numeric_unknowns": 0},
            44: {"exact_answers_correct": 34, "complete_pairs_correct": 16, "numeric_unknowns": 0},
            33: {"exact_answers_correct": 31, "complete_pairs_correct": 7, "numeric_unknowns": 0},
        }
        pair_floor = {
            55: {"exact_answers_correct": 44, "complete_pairs_correct": 20, "numeric_unknowns": 0},
            44: {"exact_answers_correct": 37, "complete_pairs_correct": 13, "numeric_unknowns": 0},
            33: {"exact_answers_correct": 41, "complete_pairs_correct": 8, "numeric_unknowns": 0},
        }
        self.assertEqual(decide_synthetic_validation_gate(self.baseline, exact_floor)["decision"], "STOP")
        self.assertEqual(decide_synthetic_validation_gate(self.baseline, pair_floor)["decision"], "STOP")

    def test_any_seed_55_regression_is_a_hard_stop(self) -> None:
        candidate = {
            55: {"exact_answers_correct": 42, "complete_pairs_correct": 20, "numeric_unknowns": 0},
            44: {"exact_answers_correct": 38, "complete_pairs_correct": 18, "numeric_unknowns": 0},
            33: {"exact_answers_correct": 42, "complete_pairs_correct": 16, "numeric_unknowns": 0},
        }
        result = decide_synthetic_validation_gate(self.baseline, candidate)
        self.assertEqual(result["decision"], "STOP")
        self.assertIn("Seed 55 regressed", " ".join(result["reasons"]))

    def test_other_seed_regression_over_two_units_is_a_hard_stop(self) -> None:
        candidate = {
            55: {"exact_answers_correct": 44, "complete_pairs_correct": 20, "numeric_unknowns": 0},
            44: {"exact_answers_correct": 40, "complete_pairs_correct": 24, "numeric_unknowns": 0},
            33: {"exact_answers_correct": 42, "complete_pairs_correct": 0, "numeric_unknowns": 0},
        }
        result = decide_synthetic_validation_gate(self.baseline, candidate)
        self.assertEqual(result["decision"], "STOP")
        self.assertIn("more than two", " ".join(result["reasons"]))

    def test_exactly_two_unit_non_seed_55_regression_is_not_hard_stop(self) -> None:
        candidate = {
            55: {"exact_answers_correct": 48, "complete_pairs_correct": 24, "numeric_unknowns": 0},
            44: {"exact_answers_correct": 48, "complete_pairs_correct": 24, "numeric_unknowns": 0},
            33: {"exact_answers_correct": 25, "complete_pairs_correct": 5, "numeric_unknowns": 0},
        }
        self.assertEqual(decide_synthetic_validation_gate(self.baseline, candidate)["decision"], "INCONCLUSIVE")

    def test_exactly_two_pair_regression_is_not_hard_stop(self) -> None:
        candidate = {
            55: {"exact_answers_correct": 48, "complete_pairs_correct": 24, "numeric_unknowns": 0},
            44: {"exact_answers_correct": 48, "complete_pairs_correct": 24, "numeric_unknowns": 0},
            33: {"exact_answers_correct": 28, "complete_pairs_correct": 1, "numeric_unknowns": 0},
        }
        self.assertEqual(decide_synthetic_validation_gate(self.baseline, candidate)["decision"], "INCONCLUSIVE")

    def test_hard_stop_boundary_is_inclusive_and_pass_is_not_unlocked(self) -> None:
        candidate = {
            55: {"exact_answers_correct": 46, "complete_pairs_correct": 20, "numeric_unknowns": 0},
            44: {"exact_answers_correct": 36, "complete_pairs_correct": 17, "numeric_unknowns": 0},
            33: {"exact_answers_correct": 30, "complete_pairs_correct": 5, "numeric_unknowns": 0},
        }
        result = decide_synthetic_validation_gate(self.baseline, candidate)
        self.assertEqual(result["decision"], "INCONCLUSIVE")
        self.assertEqual(result["totals"]["exact_answers"], 112)
        self.assertEqual(result["totals"]["complete_pairs"], 42)

    def test_missing_or_invalid_metrics_are_inconclusive(self) -> None:
        missing = {55: {"exact_answers_correct": 44, "complete_pairs_correct": 20, "numeric_unknowns": 0}}
        invalid = {
            55: {"exact_answers_correct": True, "complete_pairs_correct": 20, "numeric_unknowns": 0},
            44: {"exact_answers_correct": 37, "complete_pairs_correct": 18, "numeric_unknowns": 0},
            33: {"exact_answers_correct": 41, "complete_pairs_correct": 16, "numeric_unknowns": 0},
        }
        self.assertEqual(decide_synthetic_validation_gate(self.baseline, missing)["decision"], "INCONCLUSIVE")
        self.assertEqual(decide_synthetic_validation_gate(self.baseline, invalid)["decision"], "INCONCLUSIVE")

    def test_unselected_seeds_cannot_replace_the_frozen_roles(self) -> None:
        wrong_roles = {
            55: self.baseline[55],
            77: self.baseline[33],
            88: self.baseline[44],
        }
        self.assertEqual(
            decide_synthetic_validation_gate(wrong_roles, wrong_roles)["decision"],
            "INCONCLUSIVE",
        )

    def test_incomplete_eleven_seed_record_cannot_select_roles(self) -> None:
        incomplete = dict(self.report["per_seed"])
        incomplete.pop("121")
        with self.assertRaisesRegex(ValueError, "complete frozen 11-seed"):
            select_validation_seed_roles(incomplete)


if __name__ == "__main__":
    unittest.main()

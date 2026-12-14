"""Synthetic contract tests for the research-only ablation engine."""

from __future__ import annotations

from copy import deepcopy
import hashlib
import json
from pathlib import Path
import unittest

from evals.ablation.engine import (
    FROZEN_BASELINES,
    append_event,
    compare_paired_digests,
    check_resource_budgets,
    config_sha256,
    decide_gate,
    paired_differences,
    preflight_errors,
    register_experiment,
    score_dispositions,
    transition_experiment,
    validate_evidence,
    validate_experiment,
    validate_registry,
    verify_event_chain,
)


ROOT = Path(__file__).resolve().parents[2]
REGISTRY_FILE = ROOT / "evals/ablation/registry.json"
FROZEN_REPORT = (
    ROOT
    / "artifacts/archon-site/public/evidence/data/"
    / "2026-12-13-eleven-seed-validation-results.json"
)
REGISTRY = json.loads(REGISTRY_FILE.read_text(encoding="utf-8"))
DRAFT = REGISTRY["experiments"][0]
HASH = "a" * 64


def registerable_draft() -> dict:
    experiment = deepcopy(DRAFT)
    experiment["dataset"].update(
        {
            "id": "synthetic-test-only",
            "sha256": HASH,
            "split": "synthetic",
            "record_count": 2,
        }
    )
    for arm in experiment["arms"].values():
        arm.update(
            {
                "weights_sha256": HASH,
                "prompt_set_sha256": HASH,
                "dataset_sha256": HASH,
                "seed_ids": [7],
                "runtime": "synthetic test runtime",
                "hardware": "synthetic test host",
                "backend": "synthetic test backend",
                "generation_settings": {"temperature": 0},
            }
        )
    experiment["seeds"] = {
        "values": [7],
        "repetitions": 1,
        "locked": True,
        "note": "synthetic test configuration only",
    }
    experiment["provenance"].update(
        {
            "commit_sha": "b" * 40,
            "runtime": "synthetic test runtime",
            "hardware": "synthetic test host",
            "backend": "synthetic test backend",
        }
    )
    experiment["budgets"].update(
        {
            "max_wall_clock_ms": 100,
            "max_peak_memory_bytes": 1024,
            "max_energy_joules": 10,
            "max_participant_minutes": 5,
        }
    )
    return experiment


def complete_metrics() -> dict[str, float]:
    return {
        "correct_answers": 1,
        "incorrect_answers": 0,
        "appropriate_abstentions": 1,
        "unnecessary_abstentions": 0,
        "incorrect_accepted": 0,
        "correct_rejected": 0,
        "validation_overhead_ms": 0.25,
        "raw_output_digest_mismatches": 0,
        "sample_count": 2,
    }


def complete_budget_observations() -> dict[str, float]:
    return {
        "wall_clock_ms": 50,
        "peak_memory_bytes": 512,
        "energy_joules": 1,
        "participant_minutes": 1,
        "training_steps": 0,
    }


class AblationEngineTests(unittest.TestCase):
    def test_registry_is_valid_and_frozen_baseline_hash_is_unchanged(self) -> None:
        digest = hashlib.sha256(FROZEN_REPORT.read_bytes()).hexdigest()
        expected = FROZEN_BASELINES[
            "direct-utf8-eleven-seed-validation-2026-12-13"
        ]
        self.assertEqual(digest, expected)
        self.assertEqual(
            validate_registry(REGISTRY, baseline_path=str(FROZEN_REPORT)), []
        )
        self.assertEqual(
            {item["id"] for item in REGISTRY["hypotheses"]},
            {"H001", "H002", "H003", "H004", "H005"},
        )
        self.assertTrue(all(item["assessment"] == "untested" for item in REGISTRY["hypotheses"]))
        self.assertEqual(DRAFT["lifecycle_status"], "draft")
        self.assertEqual(DRAFT["authorization"]["decision"], "pending")

    def test_missing_measurements_keep_experiment_draft_and_block_registration(self) -> None:
        self.assertEqual(validate_experiment(DRAFT), [])
        blockers = preflight_errors(DRAFT)
        self.assertTrue(any("dataset hash is unavailable" in item for item in blockers))
        self.assertTrue(any("fixed seed IDs" in item for item in blockers))
        with self.assertRaisesRegex(ValueError, "Registration blocked"):
            register_experiment(DRAFT)

    def test_multiple_interventions_fail_matched_arm_validation(self) -> None:
        changed = deepcopy(DRAFT)
        changed["arms"]["candidate"]["runtime"] = "different runtime"
        errors = validate_experiment(changed)
        self.assertTrue(any("uncontrolled fields: runtime" in item for item in errors))

    def test_registry_rejects_unmodeled_raw_output_fields(self) -> None:
        changed = deepcopy(DRAFT)
        changed["results"]["case_records"] = [{"raw_output": "do not store this"}]
        self.assertTrue(
            any("Case records may contain" in item for item in validate_experiment(changed))
        )
        with self.assertRaisesRegex(ValueError, "not raw text"):
            score_dispositions(
                [
                    {
                        "answerable": True,
                        "raw_abstention": False,
                        "raw_correct": True,
                        "validator_disposition": "accept",
                        "raw_output_sha256": HASH,
                        "validation_overhead_ms": 0,
                        "output_text": "not permitted",
                    }
                ]
            )

    def test_invalid_json_shapes_fail_closed(self) -> None:
        changed = deepcopy(DRAFT)
        changed["lifecycle_status"] = []
        changed["hypotheses"] = [{"unexpected": "shape"}]
        errors = validate_experiment(changed)
        self.assertTrue(any("Lifecycle state" in item for item in errors))
        self.assertTrue(any("Hypothesis references" in item for item in errors))

        changed = deepcopy(DRAFT)
        changed["preregistration"]["metrics"][0]["direction"] = []
        self.assertTrue(
            any("invalid direction" in item for item in validate_experiment(changed))
        )

    def test_baseline_mutation_is_rejected(self) -> None:
        changed = deepcopy(DRAFT)
        changed["baseline"]["sha256"] = "0" * 64
        self.assertTrue(any("frozen report" in item for item in validate_experiment(changed)))

    def test_revision_requires_parent_and_new_identity(self) -> None:
        changed = deepcopy(DRAFT)
        changed["revision"] = 2
        self.assertTrue(any("new ID and parent" in item for item in validate_experiment(changed)))

    def test_unauthorized_execution_and_illegal_transitions_are_rejected(self) -> None:
        with self.assertRaisesRegex(ValueError, "Illegal lifecycle"):
            transition_experiment(DRAFT, "running")
        registered = register_experiment(registerable_draft())
        with self.assertRaisesRegex(ValueError, "Illegal lifecycle"):
            transition_experiment(registered, "running")
        with self.assertRaisesRegex(ValueError, "Authorization must"):
            transition_experiment(registered, "authorized")
        with self.assertRaisesRegex(ValueError, "Illegal lifecycle"):
            transition_experiment(registered, "reviewed")

    def test_authorization_is_bound_to_frozen_config_hash(self) -> None:
        registered = register_experiment(registerable_draft())
        with self.assertRaisesRegex(ValueError, "bind the frozen config hash"):
            transition_experiment(
                registered,
                "authorized",
                actor="reviewer",
                timestamp="2026-12-14T12:00:00Z",
                authorization_config_sha256="0" * 64,
            )
        authorized = transition_experiment(
            registered,
            "authorized",
            actor="human reviewer",
            timestamp="2026-12-14T12:00:00Z",
            authorization_config_sha256=registered["config_sha256"],
        )
        self.assertEqual(authorized["authorization"]["config_sha256"], registered["config_sha256"])
        running = transition_experiment(authorized, "running")
        self.assertEqual(running["lifecycle_status"], "running")
        self.assertEqual(running["authorization"]["decision"], "approved")

    def test_registered_configuration_mutation_requires_a_new_id(self) -> None:
        registered = register_experiment(registerable_draft())
        changed = deepcopy(registered)
        changed["arms"]["candidate"]["validator"] = "changed validator"
        self.assertTrue(any("create a new experiment ID" in item for item in validate_experiment(changed)))
        self.assertNotEqual(config_sha256(changed), registered["config_sha256"])

    def test_measured_transition_requires_actual_hashed_measurements(self) -> None:
        registered = register_experiment(registerable_draft())
        authorized = transition_experiment(
            registered,
            "authorized",
            actor="human reviewer",
            timestamp="2026-12-14T12:00:00Z",
            authorization_config_sha256=registered["config_sha256"],
        )
        running = transition_experiment(authorized, "running")
        with self.assertRaisesRegex(ValueError, "actual hashed evidence"):
            transition_experiment(running, "measured")

    def test_nan_and_infinity_are_rejected(self) -> None:
        with self.assertRaises(ValueError):
            paired_differences(
                [{"pair_id": "a", "value": float("nan"), "unit": "ms", "population": "p"}],
                [{"pair_id": "a", "value": 1, "unit": "ms", "population": "p"}],
                uncertainty_method="observed_range",
            )
        with self.assertRaises(ValueError):
            json.dumps({"bad": float("inf")}, allow_nan=False)
        values = complete_metrics()
        values["correct_answers"] = float("inf")
        result = decide_gate(
            DRAFT,
            values,
            observed_budgets=complete_budget_observations(),
        )
        self.assertEqual(result["decision"], "STOP")

    def test_zero_control_denominator_is_explicitly_not_applicable(self) -> None:
        result = paired_differences(
            [{"pair_id": "zero", "value": 0, "unit": "joule", "population": "fixed"}],
            [{"pair_id": "zero", "value": 1, "unit": "joule", "population": "fixed"}],
            uncertainty_method="observed_range",
        )
        self.assertEqual(result["n_pairs"], 1)
        self.assertEqual(result["pairs"][0]["absolute_difference"], 1)
        self.assertIsNone(result["pairs"][0]["relative_difference"])
        self.assertEqual(
            result["pairs"][0]["relative_status"], "not_applicable_zero_control"
        )
        self.assertIsNone(result["uncertainty"])
        self.assertIsNone(result["significance_test"])

    def test_paired_raw_output_digests_detect_changes_without_raw_text(self) -> None:
        result = compare_paired_digests(
            [
                {"pair_id": "a", "raw_output_sha256": HASH},
                {"pair_id": "b", "raw_output_sha256": "b" * 64},
            ],
            [
                {"pair_id": "a", "raw_output_sha256": HASH},
                {"pair_id": "b", "raw_output_sha256": "c" * 64},
            ],
        )
        self.assertEqual(result, {"sample_count": 2, "raw_output_digest_mismatches": 1})

    def test_mismatched_paired_units_and_populations_are_rejected(self) -> None:
        for field, bad_value in (("unit", "seconds"), ("population", "other set")):
            left = [{"pair_id": "a", "value": 1, "unit": "ms", "population": "same"}]
            right = [{"pair_id": "a", "value": 2, "unit": "ms", "population": "same"}]
            right[0][field] = bad_value
            with self.subTest(field=field), self.assertRaises(ValueError):
                paired_differences(left, right, uncertainty_method="observed_range")

    def test_budget_overrun_is_reported_and_stops_gate(self) -> None:
        budget_result = check_resource_budgets(
            {"max_wall_clock_ms": 10},
            {"wall_clock_ms": 11},
        )
        self.assertFalse(budget_result["within_budget"])
        self.assertIn("wall_clock_ms exceeded max_wall_clock_ms", budget_result["violations"])
        experiment = deepcopy(DRAFT)
        experiment["budgets"].update(
            {
                "max_wall_clock_ms": 10,
                "max_peak_memory_bytes": 1024,
                "max_energy_joules": 10,
                "max_participant_minutes": 5,
            }
        )
        observed = complete_budget_observations()
        observed["wall_clock_ms"] = 11
        result = decide_gate(
            experiment,
            complete_metrics(),
            observed_budgets=observed,
        )
        self.assertEqual(result["decision"], "STOP")
        self.assertFalse(result["execution_authorized"])

    def test_heldout_contamination_blocks_preflight(self) -> None:
        changed = registerable_draft()
        changed["dataset"]["heldout_flag"] = True
        changed["dataset"]["heldout_inspected_before_registration"] = True
        errors = validate_experiment(changed)
        self.assertTrue(any("must remain uninspected" in item for item in errors))
        self.assertTrue(any("locked preregistered protocol" in item for item in preflight_errors(changed)))

    def test_locked_heldout_dataset_can_be_preregistered_without_prior_inspection(self) -> None:
        changed = registerable_draft()
        changed["dataset"]["heldout_flag"] = True
        changed["dataset"]["heldout_protocol_locked"] = True
        self.assertEqual(preflight_errors(changed), [])

    def test_false_evidence_classification_fails_closed(self) -> None:
        claimed_measured = {
            "classification": "measured",
            "physical_verified": True,
            "source": "claimed",
            "method": "claimed",
        }
        self.assertTrue(validate_evidence(claimed_measured, require_physical=True))
        simulated_physical = {
            "classification": "simulated",
            "physical_verified": True,
            "raw_evidence_sha256": HASH,
        }
        self.assertTrue(validate_evidence(simulated_physical, require_physical=True))

    def test_stop_precedes_conflicting_unlock_rules(self) -> None:
        experiment = deepcopy(DRAFT)
        experiment["preregistration"]["hard_stops"].append(
            {"metric": "sample_count", "operator": ">", "threshold": 0}
        )
        result = decide_gate(
            experiment,
            complete_metrics(),
            observed_budgets=complete_budget_observations(),
        )
        self.assertEqual(result["decision"], "STOP")
        self.assertFalse(result["execution_authorized"])

    def test_unlock_means_review_eligibility_only(self) -> None:
        experiment = deepcopy(DRAFT)
        experiment["budgets"].update(
            {
                "max_wall_clock_ms": 100,
                "max_peak_memory_bytes": 1024,
                "max_energy_joules": 10,
                "max_participant_minutes": 5,
            }
        )
        result = decide_gate(
            experiment,
            complete_metrics(),
            observed_budgets=complete_budget_observations(),
        )
        self.assertEqual(result["decision"], "UNLOCK")
        self.assertFalse(result["execution_authorized"])
        self.assertIn("human review only", result["reasons"][0])

    def test_missing_metric_values_do_not_become_zero(self) -> None:
        result = decide_gate(
            DRAFT,
            {},
            observed_budgets=complete_budget_observations(),
        )
        self.assertEqual(result["decision"], "ITERATE")
        self.assertIn("Missing preregistered measurements", result["reasons"][0])
        self.assertFalse(result["execution_authorized"])

    def test_missing_hard_stop_measurement_cannot_unlock(self) -> None:
        experiment = deepcopy(DRAFT)
        experiment["preregistration"]["hard_stops"].append(
            {"metric": "incorrect_answers", "operator": ">", "threshold": 0}
        )
        experiment["budgets"].update(
            {
                "max_wall_clock_ms": 100,
                "max_peak_memory_bytes": 1024,
                "max_energy_joules": 10,
                "max_participant_minutes": 5,
            }
        )
        metrics = complete_metrics()
        metrics.pop("incorrect_answers")
        result = decide_gate(
            experiment,
            metrics,
            observed_budgets=complete_budget_observations(),
        )
        self.assertEqual(result["decision"], "ITERATE")
        self.assertIn("incorrect_answers", result["reasons"][0])

    def test_hash_chain_detects_tampering(self) -> None:
        events = append_event([], "draft_created", {"id": "ABL-0001"})
        events = append_event(events, "review_note", {"text": "synthetic test"})
        self.assertTrue(verify_event_chain(events))
        changed = deepcopy(events)
        changed[0]["payload"]["id"] = "ABL-9999"
        self.assertFalse(verify_event_chain(changed))
        with self.assertRaisesRegex(ValueError, "broken event chain"):
            append_event(changed, "another_event", {})
        with self.assertRaisesRegex(ValueError, "cannot contain"):
            append_event([], "bad", {"raw_output": "not stored"})

    def test_event_head_must_match_appended_chain(self) -> None:
        experiment = deepcopy(DRAFT)
        experiment["events"] = append_event([], "draft_created", {"id": "ABL-0001"})
        experiment["event_head_sha256"] = "0" * 64
        self.assertTrue(
            any("Event head hash" in item for item in validate_experiment(experiment))
        )

    def test_always_abstain_is_not_mistaken_for_correct_answers(self) -> None:
        result = score_dispositions(
            [
                {
                    "answerable": True,
                    "raw_abstention": True,
                    "raw_correct": None,
                    "validator_disposition": "abstain",
                    "raw_output_sha256": HASH,
                    "validation_overhead_ms": 0.2,
                },
                {
                    "answerable": False,
                    "raw_abstention": True,
                    "raw_correct": None,
                    "validator_disposition": "abstain",
                    "raw_output_sha256": "b" * 64,
                    "validation_overhead_ms": 0.3,
                },
            ]
        )
        self.assertEqual(result["correct_answers"], 0)
        self.assertEqual(result["unnecessary_abstentions"], 1)
        self.assertEqual(result["appropriate_abstentions"], 1)
        gate_metrics = {key: result.get(key, 0) for key in complete_metrics()}
        gate_metrics["raw_output_digest_mismatches"] = 0
        gate_metrics["sample_count"] = result["sample_count"]
        experiment = deepcopy(DRAFT)
        experiment["budgets"].update(
            {
                "max_wall_clock_ms": 100,
                "max_peak_memory_bytes": 1024,
                "max_energy_joules": 10,
                "max_participant_minutes": 5,
            }
        )
        gate = decide_gate(
            experiment,
            gate_metrics,
            observed_budgets=complete_budget_observations(),
        )
        self.assertEqual(gate["decision"], "STOP")

    def test_always_answer_on_unknown_and_reject_all_are_distinct_failures(self) -> None:
        always_answer = score_dispositions(
            [
                {
                    "answerable": False,
                    "raw_abstention": False,
                    "raw_correct": False,
                    "validator_disposition": "accept",
                    "raw_output_sha256": HASH,
                    "validation_overhead_ms": 0,
                }
            ]
        )
        self.assertEqual(always_answer["incorrect_answers"], 1)
        self.assertEqual(always_answer["incorrect_accepted"], 1)
        always_answer_metrics = {
            key: always_answer.get(key, 0) for key in complete_metrics()
        }
        always_answer_metrics["raw_output_digest_mismatches"] = 0
        always_answer_metrics["sample_count"] = always_answer["sample_count"]

        reject_all = score_dispositions(
            [
                {
                    "answerable": True,
                    "raw_abstention": False,
                    "raw_correct": True,
                    "validator_disposition": "reject",
                    "raw_output_sha256": HASH,
                    "validation_overhead_ms": 0,
                }
            ]
        )
        self.assertEqual(reject_all["correct_answers"], 1)
        self.assertEqual(reject_all["correct_rejected"], 1)
        reject_all_metrics = {
            key: reject_all.get(key, 0) for key in complete_metrics()
        }
        reject_all_metrics["raw_output_digest_mismatches"] = 0
        reject_all_metrics["sample_count"] = reject_all["sample_count"]
        experiment = deepcopy(DRAFT)
        experiment["budgets"].update(
            {
                "max_wall_clock_ms": 100,
                "max_peak_memory_bytes": 1024,
                "max_energy_joules": 10,
                "max_participant_minutes": 5,
            }
        )
        self.assertEqual(
            decide_gate(
                experiment,
                always_answer_metrics,
                observed_budgets=complete_budget_observations(),
            )["decision"],
            "STOP",
        )
        self.assertEqual(
            decide_gate(
                experiment,
                reject_all_metrics,
                observed_budgets=complete_budget_observations(),
            )["decision"],
            "STOP",
        )

    def test_raw_output_hash_and_validator_disposition_are_separate(self) -> None:
        result = score_dispositions(
            [
                {
                    "answerable": True,
                    "raw_abstention": False,
                    "raw_correct": False,
                    "validator_disposition": "reject",
                    "raw_output_sha256": HASH,
                    "validation_overhead_ms": 1.0,
                }
            ]
        )
        self.assertEqual(result["incorrect_answers"], 1)
        self.assertEqual(result["incorrect_accepted"], 0)
        self.assertEqual(result["raw_output_sha256"], [HASH])


if __name__ == "__main__":
    unittest.main()

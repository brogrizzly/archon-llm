"""Portable synthetic worker startup and fixed-weight math contracts."""
from __future__ import annotations

import unittest

from archon.synthetic_supervisor_probe import classify_worker_exit, run_synthetic_fixture
from archon.synthetic_math_equivalence import run_equivalence_check


class SupervisorPortabilityAndMathTests(unittest.TestCase):
    def test_stdlib_worker_starts_and_reports_observed_memory_only(self) -> None:
        result = run_synthetic_fixture()
        self.assertEqual(result["status"], "completed", result)
        fixture = result["fixture"]
        self.assertEqual(fixture["optimizer_steps"], 0)
        self.assertEqual(fixture["model_inference_calls"], 0)
        self.assertEqual(fixture["memory_enforcement"], "not_tested")
        self.assertFalse(fixture["oom_inferred"])
        self.assertGreaterEqual(result["startup_elapsed_ms"], 0)
        self.assertGreaterEqual(fixture["interpreter_entry_latency_ms"], 0)
        self.assertIn("baseline_rss_bytes", fixture)
        self.assertIn("observed_peak_rss_bytes", fixture)

    def test_missing_interpreter_is_spawn_failure_not_oom(self) -> None:
        result = run_synthetic_fixture(python_executable="/definitely/not/a/python")
        self.assertEqual(result["status"], "process_not_spawned")
        self.assertFalse(result["oom_inferred"])
        self.assertEqual(result["memory_enforcement"], "not_tested")

    def test_unexplained_exit_and_missing_start_marker_do_not_claim_oom(self) -> None:
        killed = classify_worker_exit(
            process_spawned=True,
            startup_marker_seen=True,
            returncode=-9,
        )
        startup_unknown = classify_worker_exit(
            process_spawned=True,
            startup_marker_seen=False,
            returncode=2,
        )
        self.assertEqual(killed["status"], "worker_exit_unknown")
        self.assertEqual(startup_unknown["status"], "startup_unconfirmed")
        self.assertFalse(killed["oom_inferred"])
        self.assertFalse(startup_unknown["oom_inferred"])
        self.assertEqual(killed["memory_enforcement"], "not_tested")

    def test_manual_and_torch_linear_loss_and_gradient_match_on_synthetic_tensors(self) -> None:
        result = run_equivalence_check()
        self.assertEqual(result["result"], "passed")
        self.assertEqual(result["linear"]["input_shape"], [2, 3])
        self.assertEqual(result["linear"]["output_shape"], [2, 2])
        self.assertEqual(result["masked_cross_entropy"]["logits_shape"], [2, 3, 4])
        self.assertEqual(result["masked_cross_entropy"]["supervised_positions"], 4)
        self.assertLessEqual(
            result["linear"]["max_absolute_error"], result["tolerance"]["absolute"]
        )
        self.assertLessEqual(
            result["masked_cross_entropy"]["max_absolute_gradient_error"],
            result["tolerance"]["absolute"],
        )
        self.assertEqual(result["optimizer_updates"], 0)
        self.assertFalse(result["model_inference"])


if __name__ == "__main__":
    unittest.main(verbosity=2)

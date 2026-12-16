from __future__ import annotations

import unittest

from evals.ablation.canaries import build_canary_report


class AblationCanaryTests(unittest.TestCase):
    def test_three_named_gate_canaries_and_stop_precedence_are_synthetic(self) -> None:
        report = build_canary_report()
        canaries = report["canaries"]
        self.assertEqual(canaries["ABL-0001-CANARY-PASS"]["decision"], "UNLOCK")
        self.assertEqual(canaries["ABL-0001-CANARY-ITERATE"]["decision"], "ITERATE")
        stop = canaries["ABL-0001-CANARY-STOP"]
        self.assertEqual(stop["decision"], "STOP")
        self.assertEqual(stop["triggered_rule_ids"], ["STOP-KNOWN-VIOLATION"])
        self.assertEqual(stop["expected_rule_id"], "STOP-KNOWN-VIOLATION")
        self.assertEqual(
            canaries["ABL-0001-CANARY-CONFLICTING-STOP-AND-UNLOCK"]["decision"],
            "STOP",
        )
        self.assertTrue(
            all(not value["execution_authorized"] for value in canaries.values())
        )
        self.assertTrue(report["heldout_test_used"] is False)
        self.assertFalse(report["training_started"])
        self.assertFalse(report["queue_unlocked"])
        self.assertFalse(report["scientific_validation"])

    def test_adversarial_mechanics_fail_closed_or_iterate(self) -> None:
        checks = build_canary_report()["adversarial_checks"]
        self.assertTrue(checks["malformed_schema_rejected"])
        self.assertTrue(checks["forged_authorization_hash_rejected"])
        self.assertEqual(checks["missing_metric_returns"], "ITERATE")
        self.assertEqual(checks["missing_budget_measurement_returns"], "ITERATE")
        self.assertTrue(checks["corrupt_event_chain_rejected"])
        self.assertFalse(checks["authorization_granted_by_gate"])


if __name__ == "__main__":
    unittest.main()

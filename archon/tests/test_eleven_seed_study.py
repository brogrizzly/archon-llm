"""Preregistration and guardrail checks for the eleven-seed study."""

import unittest

from evals.evidence import eleven_seed_study as study


class ElevenSeedStudyTests(unittest.TestCase):
    def test_preregistered_seed_order_and_total_are_fixed(self):
        plan = study.preregistration()
        self.assertEqual(study.ALL_SEEDS, (11, 22, 33, 44, 55, 66, 77, 88, 99, 110, 121))
        self.assertEqual(study.NEW_SEEDS, (77, 88, 99, 110, 121))
        self.assertEqual(tuple(plan["seed_order"]["total_seeds"]), study.ALL_SEEDS)
        self.assertEqual(tuple(plan["seed_order"]["new_training_seeds"]), study.NEW_SEEDS)
        self.assertEqual(plan["seed_order"]["first_reproduction"], 55)

    def test_seed_routing_keeps_seed_55_on_fresh_reproduction(self):
        from pathlib import Path

        repro = Path("/tmp/seed55-reproduction")
        new_runs = Path("/tmp/new-seeds")
        self.assertEqual(study._checkpoint_dir(55, repro, new_runs), repro / "55")
        self.assertEqual(study._checkpoint_dir(77, repro, new_runs), new_runs / "77")

    def test_protocol_check_uses_train_and_validation_only(self):
        from unittest.mock import patch

        expected = {
            "train": {
                "records": 1024,
                "sha256": "da2b10d571df527c5a26b5ad9f74f029fcc3de1fb34903c6f6a55854c8fd861c",
            },
            "validation": {
                "records": 48,
                "sha256": "6f57ba1ce38e36048e769a02c0c801912424a05eb2a914882287480b6e30a054",
            },
        }
        with patch.object(study.investigation, "verify_splits", return_value=expected) as verify:
            context = study.validate_protocol()
        verify.assert_called_once_with(("train", "validation"))
        self.assertEqual(context["verified_splits"], expected)


if __name__ == "__main__":
    unittest.main()

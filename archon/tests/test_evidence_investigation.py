"""Guardrails for development-only direct UTF-8 investigation tooling."""

import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest

from evals.evidence import investigation


class EvidenceInvestigationTests(unittest.TestCase):
    def test_requested_seed_roles_are_explicit(self):
        self.assertEqual(investigation.seed_role(55), "investigative baseline only")
        self.assertEqual(
            investigation.seed_role(66),
            "validation-loss comparison against seed 55",
        )
        self.assertEqual(investigation.seed_role(44), "missing-value control")
        with self.assertRaises(ValueError):
            investigation.seed_role(11)

    def test_development_hash_check_uses_only_train_and_validation(self):
        verified = investigation.verify_splits(("train", "validation"))
        self.assertEqual(set(verified), {"train", "validation"})
        self.assertEqual(verified["train"]["records"], 1024)
        self.assertEqual(verified["validation"]["records"], 48)

    def test_run_and_manifest_paths_cannot_escape_their_storage_roots(self):
        with self.assertRaises(ValueError):
            investigation.require_runs_path("../README.md")
        with self.assertRaises(ValueError):
            investigation.repo_relative_path("../README.md")

    def test_failure_analysis_rejects_heldout_reports(self):
        with tempfile.TemporaryDirectory(
            prefix="heldout-guard-", dir=investigation.RUNS_ROOT
        ) as directory:
            report = Path(directory) / "test-report.json"
            report.write_text(
                json.dumps({"split": "test", "heldout_test_used": True})
            )
            with contextlib.redirect_stdout(io.StringIO()):
                with self.assertRaisesRegex(ValueError, "validation-only"):
                    investigation.analyze_development_failures(report)

    def test_failure_analysis_accepts_count_from_validation_eleven_seed_report(self):
        with tempfile.TemporaryDirectory(
            prefix="validation-report-", dir=investigation.RUNS_ROOT
        ) as directory:
            report_path = Path(directory) / "validation.json"
            report_path.write_text(
                json.dumps(
                    {
                        "split": "validation",
                        "heldout_test_used": False,
                        "per_seed": {
                            "44": {
                                "role": "missing-value control",
                                "failures": [
                                    {
                                        "prompt": "missing count?",
                                        "expected": "unknown",
                                        "raw_output": "20",
                                    }
                                ],
                                "missing_value_numeric_errors": 1,
                            }
                        },
                    }
                )
            )
            with contextlib.redirect_stdout(io.StringIO()):
                summary = investigation.analyze_development_failures(report_path)
        self.assertEqual(
            summary["per_seed"]["44"]["numeric_answers_for_missing_value_count"], 1
        )


if __name__ == "__main__":
    unittest.main()

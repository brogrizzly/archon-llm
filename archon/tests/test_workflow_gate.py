"""Synthetic tests for the no-side-effect research workflow gate."""

from __future__ import annotations

import hashlib
import io
import json
from pathlib import Path
import tomllib
import unittest
from contextlib import redirect_stderr, redirect_stdout

from archon.workflow_gate import SCOPES, canonical_json, main, preflight


class WorkflowGateTests(unittest.TestCase):
    def test_all_scopes_are_blocked_and_activity_remains_zero(self) -> None:
        for scope in SCOPES:
            with self.subTest(scope=scope):
                report = preflight(scope)
                self.assertEqual(report["disposition"], "blocked")
                self.assertTrue(report["blockers"])
                self.assertEqual(
                    report["activity"],
                    {
                        "optimizer_steps": 0,
                        "inference_calls": 0,
                        "model_exports": 0,
                        "heldout_reads": 0,
                        "database_mutations": 0,
                        "publish_started": False,
                    },
                )
                self.assertFalse(report["authority"]["editable_local_approval_accepted"])

    def test_report_digest_is_deterministic_and_excludes_its_own_field(self) -> None:
        first = preflight("training")
        second = preflight("training")
        digest = first.pop("report_sha256")
        second.pop("report_sha256")
        self.assertEqual(first, second)
        self.assertEqual(digest, hashlib.sha256(canonical_json(first)).hexdigest())
        self.assertEqual(json.loads(canonical_json(first)), first)

    def test_unknown_scope_fails_closed(self) -> None:
        with self.assertRaises(ValueError):
            preflight("heldout")

    def test_cli_emits_a_blocked_record_and_nonzero_status(self) -> None:
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            status = main(["training"])
        self.assertEqual(status, 2)
        record = json.loads(stdout.getvalue())
        self.assertEqual(record["disposition"], "blocked")
        self.assertEqual(record["scope"], "training")
        self.assertEqual(record["activity"]["optimizer_steps"], 0)

    def test_cli_rejects_unknown_scope_without_activity(self) -> None:
        stderr = io.StringIO()
        with redirect_stderr(stderr):
            status = main(["heldout"])
        self.assertEqual(status, 2)
        record = json.loads(stderr.getvalue())
        self.assertEqual(record["disposition"], "blocked")
        self.assertFalse(record["activity_started"])

    def test_project_workflow_is_site_only_and_root_suites_are_explicit(self) -> None:
        config = tomllib.loads(Path(".replit").read_text(encoding="utf-8"))
        workflows = {
            workflow["name"]: workflow
            for workflow in config["workflows"]["workflow"]
        }
        self.assertEqual(config["workflows"]["runButton"], "Project")
        self.assertEqual(
            workflows["Project"]["tasks"],
            [{"task": "workflow.run", "args": "Website-only"}],
        )
        site_command = workflows["Website-only"]["tasks"][0]["args"]
        self.assertIn("pnpm --filter @workspace/archon-site run typecheck", site_command)
        self.assertIn("pnpm --filter @workspace/archon-site run test", site_command)
        self.assertIn("build:portal", site_command)
        self.assertNotIn("pnpm run test", site_command)
        self.assertNotIn("pnpm run build", site_command)
        self.assertIn(
            "pnpm run test",
            workflows["Full workspace tests (may run synthetic model code)"]["tasks"][0]["args"],
        )
        self.assertIn(
            "pnpm run build",
            workflows["Full workspace build (tests and model export)"]["tasks"][0]["args"],
        )
        self.assertFalse(
            any(task.get("args") in {"test", "build"} for task in workflows["Project"]["tasks"])
        )

    def test_workflow_gate_has_no_automatic_database_push(self) -> None:
        post_merge = Path("scripts/post-merge.sh").read_text(encoding="utf-8")
        self.assertNotIn("db push", post_merge)


if __name__ == "__main__":
    unittest.main()

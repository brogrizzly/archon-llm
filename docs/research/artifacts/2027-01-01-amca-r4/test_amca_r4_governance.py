"""Model-free regression checks for the proposed R4 authorization controls."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from contextlib import closing
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest
import json
from unittest import mock

from archon.amca_r4_ledger import (
    AttemptDenied,
    DuplicateAuthorization,
    EvidenceChainError,
    R4AttemptLedger,
)
from archon.amca_r4_registration import (
    ApprovalError,
    RegistrationError,
    SIGNATURE_NAMESPACE,
    canonical_json_bytes,
    load_spec,
    make_approval_payload,
    make_registration,
    runtime_fingerprint,
    sha256_bytes,
    verify_signed_approval,
)
from archon.amca_r4_supervisor import (
    ContainmentUnavailable,
    run_accounted_synthetic_attempt,
    run_synthetic_oom_canary,
    run_synthetic_timeout_canary,
)


SPEC = Path(__file__).with_name("r4-experiment-spec.v1.json")
NOW = datetime(2027, 1, 1, 20, 0, 0, tzinfo=timezone.utc)


def test_registration() -> dict:
    return make_registration(
        source={
            "branch": "research/amca-r4-readiness-sprint",
            "commit": "a" * 40,
            "tree": "b" * 40,
            "clean_worktree": True,
        },
        runtime=runtime_fingerprint(),
    )


def make_approval(registration: dict, now: datetime = NOW) -> dict:
    return {
        "schema": "archon.amca-r4-approval.v1",
        "principal": "brogrizzly",
        "approval_id": "approval-test-20270101",
        "registration_sha256": registration["registration_sha256"],
        "source_commit": registration["source"]["commit"],
        "source_tree": registration["source"]["tree"],
        "issued_at_utc": now.isoformat().replace("+00:00", "Z"),
        "expires_at_utc": (now + timedelta(hours=1)).isoformat().replace("+00:00", "Z"),
        "max_attempts": 32,
        "max_retries": 0,
        "optimizer_steps": 0,
        "heldout_reads": 0,
    }


def sign_approval(directory: Path, approval: dict) -> tuple[bytes, bytes, list[dict]]:
    executable = shutil.which("ssh-keygen")
    if executable is None:
        raise unittest.SkipTest("OpenSSH ssh-keygen is unavailable.")
    private_key = directory / "test-signing-key"
    subprocess.run(
        [executable, "-q", "-t", "ed25519", "-N", "", "-f", str(private_key)],
        check=True,
        capture_output=True,
        timeout=10,
    )
    public_parts = private_key.with_suffix(".pub").read_text(encoding="ascii").split()
    approval_raw = canonical_json_bytes(approval)
    approval_path = directory / "approval.json"
    approval_path.write_bytes(approval_raw)
    subprocess.run(
        [
            executable,
            "-Y",
            "sign",
            "-f",
            str(private_key),
            "-n",
            SIGNATURE_NAMESPACE,
            str(approval_path),
        ],
        check=True,
        capture_output=True,
        timeout=10,
    )
    signature = approval_path.with_suffix(".json.sig").read_bytes()
    return (
        approval_raw,
        signature,
        [{"key": " ".join(public_parts[:2])}],
    )


def verify_test_approval(registration, raw, signature, *, key_records, now=NOW):
    # The fixture uses synthetic Git identities; production verification never
    # patches the clean-source check.
    with mock.patch(
        "archon.amca_r4_registration.verify_current_source"
    ), mock.patch(
        "archon.amca_r4_registration.fetch_github_signing_keys",
        return_value=key_records,
    ):
        return verify_signed_approval(registration, raw, signature, now=now)


def good_evidence() -> dict:
    return {
        "exit_code": 0,
        "exit_signal": None,
        "memory_peak_bytes": 1024,
        "memory_swap_peak_bytes": 0,
        "memory_events": {"oom": 0, "oom_kill": 0},
        "cpu_stat": {"usage_usec": 1},
        "cleanup": True,
    }


class ModelFreeTestCase(unittest.TestCase):
    def tearDown(self):
        self.assertNotIn("torch", sys.modules)


class RegistrationTests(ModelFreeTestCase):
    def test_versioned_spec_has_exact_r4_scope(self):
        spec, digest = load_spec(SPEC)
        self.assertEqual(len(digest), 64)
        self.assertEqual(spec["schedule"]["max_attempts"], 32)
        self.assertEqual(spec["schedule"]["max_retries"], 0)
        self.assertEqual(spec["dataset"]["scope"], "frozen_overfit_only")
        self.assertTrue(spec["prohibitions"]["heldout_access"])
        self.assertEqual(spec["model"]["seed"], 55)
        self.assertEqual(spec["model"]["parameters"], 90560)
        self.assertEqual(spec["resource_budget"]["memory_max_bytes"], 2_147_483_648)
        self.assertEqual(spec["resource_budget"]["memory_swap_max_bytes"], 0)
        self.assertEqual(spec["inference"]["optimizer_steps"], 0)

    def test_modified_spec_pin_is_rejected(self):
        raw = SPEC.read_bytes().replace(b"90560", b"90561", 1)
        with tempfile.TemporaryDirectory() as temporary:
            changed = Path(temporary) / "spec.json"
            changed.write_bytes(raw)
            with self.assertRaises(RegistrationError):
                load_spec(changed)

    def test_exact_registration_digest_and_runtime_fingerprint(self):
        registration = test_registration()
        self.assertEqual(registration["registration_sha256"], sha256_bytes(
            canonical_json_bytes({
                key: value for key, value in registration.items()
                if key != "registration_sha256"
            })
        ))
        self.assertEqual(
            registration["runtime_fingerprint"]["sha256"],
            sha256_bytes(canonical_json_bytes({
                key: value for key, value in registration["runtime_fingerprint"].items()
                if key != "sha256"
            })),
        )

    def test_registration_cannot_omit_source_hashes_or_change_runtime(self):
        from archon.amca_r4_registration import validate_registration

        registration = test_registration()
        registration["source"]["files_sha256"].pop("archon/amca_r4_supervisor.py")
        registration["registration_sha256"] = sha256_bytes(
            canonical_json_bytes(
                {
                    key: value
                    for key, value in registration.items()
                    if key != "registration_sha256"
                }
            )
        )
        with self.assertRaises(RegistrationError):
            validate_registration(registration)
        with self.assertRaises(RegistrationError):
            make_registration(
                source={
                    "branch": "research/amca-r4-readiness-sprint",
                    "commit": "a" * 40,
                    "tree": "b" * 40,
                    "clean_worktree": True,
                },
                source_file_paths=("archon/amca_r4_registration.py",),
            )
        altered_runtime = runtime_fingerprint()
        altered_runtime["python_version"] = "0.0.0"
        altered_runtime["sha256"] = sha256_bytes(
            canonical_json_bytes(
                {
                    key: value
                    for key, value in altered_runtime.items()
                    if key != "sha256"
                }
            )
        )
        runtime_registration = make_registration(
            source={
                "branch": "research/amca-r4-readiness-sprint",
                "commit": "a" * 40,
                "tree": "b" * 40,
                "clean_worktree": True,
            },
            runtime=altered_runtime,
        )
        with self.assertRaises(RegistrationError):
            validate_registration(runtime_registration)

    def test_mutated_registration_and_wrong_source_are_rejected(self):
        registration = test_registration()
        approval = make_approval(registration)
        mutated = dict(registration)
        mutated["source"] = dict(registration["source"], commit="c" * 40)
        with tempfile.TemporaryDirectory() as temporary:
            raw, sig, keys = sign_approval(Path(temporary), approval)
            with self.assertRaises(RegistrationError):
                verify_test_approval(mutated, raw, sig, key_records=keys)
            wrong_scope = dict(approval, heldout_reads=1)
            with self.assertRaises(ApprovalError):
                verify_test_approval(
                    registration, canonical_json_bytes(wrong_scope), sig, key_records=keys
                )

    def test_clean_source_revision_is_required(self):
        from archon.amca_r4_registration import source_identity

        with tempfile.TemporaryDirectory() as temporary:
            repository = Path(temporary)
            subprocess.run(["git", "init", "-q", str(repository)], check=True)
            subprocess.run(
                ["git", "-C", str(repository), "checkout", "-qb",
                 "research/amca-r4-readiness-sprint"],
                check=True,
            )
            subprocess.run(
                ["git", "-C", str(repository), "config", "user.name", "R4 test"],
                check=True,
            )
            subprocess.run(
                ["git", "-C", str(repository), "config", "user.email", "r4-test@example.invalid"],
                check=True,
            )
            tracked = repository / "source.txt"
            tracked.write_text("pinned\n", encoding="utf-8")
            subprocess.run(["git", "-C", str(repository), "add", "source.txt"], check=True)
            subprocess.run(
                ["git", "-C", str(repository), "commit", "-qm", "test identity"],
                check=True,
            )
            self.assertTrue(source_identity(repository)["clean_worktree"])
            tracked.write_text("modified\n", encoding="utf-8")
            with self.assertRaises(RegistrationError):
                source_identity(repository)

    def test_imports_do_not_load_torch(self):
        self.assertNotIn("torch", sys.modules)


class SignedApprovalTests(ModelFreeTestCase):
    def test_owner_signing_payload_is_canonical_and_registration_bound(self):
        registration = test_registration()
        issued = datetime.now(timezone.utc).replace(microsecond=0)
        expires = issued + timedelta(hours=1)
        with mock.patch("archon.amca_r4_registration.verify_current_source"):
            raw = make_approval_payload(
                registration,
                approval_id="approval-test-payload-0001",
                issued_at=issued,
                expires_at=expires,
            )
        parsed = json.loads(raw)
        self.assertEqual(raw, canonical_json_bytes(parsed))
        self.assertEqual(
            parsed["registration_sha256"], registration["registration_sha256"]
        )
        self.assertEqual(parsed["max_attempts"], 32)
        self.assertEqual(parsed["max_retries"], 0)
        self.assertEqual(parsed["optimizer_steps"], 0)
        self.assertEqual(parsed["heldout_reads"], 0)

    def test_github_ssh_signature_verifies_exact_registration(self):
        registration = test_registration()
        approval = make_approval(registration)
        with tempfile.TemporaryDirectory() as temporary:
            raw, signature, keys = sign_approval(Path(temporary), approval)
            result = verify_test_approval(
                registration, raw, signature, key_records=keys
            )
        self.assertEqual(result["verification"], "pass")
        self.assertEqual(result["principal"], "brogrizzly")
        self.assertEqual(result["registration_sha256"], registration["registration_sha256"])
        self.assertFalse(result["execution_authorized"])

    def test_missing_github_signing_key_fails_closed(self):
        registration = test_registration()
        approval = make_approval(registration)
        with tempfile.TemporaryDirectory() as temporary:
            raw, signature, _keys = sign_approval(Path(temporary), approval)
            with self.assertRaises(ApprovalError):
                verify_test_approval(registration, raw, signature, key_records=[])

    def test_expired_approval_is_rejected(self):
        registration = test_registration()
        issued = NOW - timedelta(hours=2)
        approval = make_approval(registration, issued)
        with tempfile.TemporaryDirectory() as temporary:
            raw, signature, keys = sign_approval(Path(temporary), approval)
            with self.assertRaises(ApprovalError):
                verify_test_approval(registration, raw, signature, key_records=keys)

    def test_wrong_signature_is_rejected(self):
        registration = test_registration()
        approval = make_approval(registration)
        with tempfile.TemporaryDirectory() as temporary:
            raw, signature, keys = sign_approval(Path(temporary), approval)
            changed = raw + b" "
            with self.assertRaises(ApprovalError):
                verify_test_approval(
                    registration, changed, signature, key_records=keys
                )

    def test_invalid_signature_does_not_create_a_ledger_or_launch_worker(self):
        registration = test_registration()
        approval = make_approval(registration)
        with tempfile.TemporaryDirectory() as temporary:
            temporary_path = Path(temporary)
            raw, signature, _keys = sign_approval(temporary_path, approval)
            ledger_path = temporary_path / "not-created.sqlite"
            with self.assertRaises(ApprovalError), mock.patch(
                "archon.amca_r4_supervisor._run_synthetic_canary"
            ) as worker:
                with mock.patch(
                    "archon.amca_r4_registration.verify_current_source"
                ), mock.patch(
                    "archon.amca_r4_registration.fetch_github_signing_keys",
                    return_value=[],
                ):
                    run_accounted_synthetic_attempt(
                        ledger_path=ledger_path,
                        registration=registration,
                        approval_raw=raw,
                        signature_raw=signature,
                    )
            worker.assert_not_called()
            self.assertFalse(ledger_path.exists())

    def test_signed_synthetic_attempt_is_reserved_before_worker_launch(self):
        registration = test_registration()
        current = datetime.now(timezone.utc)
        approval = make_approval(registration, current)
        with tempfile.TemporaryDirectory() as temporary:
            temporary_path = Path(temporary)
            raw, signature, keys = sign_approval(temporary_path, approval)
            ledger_path = temporary_path / "accounted.sqlite"
            import archon.amca_r4_supervisor as supervisor

            real_runner = supervisor._run_synthetic_canary

            def assert_reserved_before_launch(**kwargs):
                with closing(sqlite3.connect(ledger_path)) as connection:
                    row = connection.execute(
                        "SELECT status FROM attempts WHERE ordinal=1"
                    ).fetchone()
                self.assertEqual(row, ("STARTED",))
                return real_runner(**kwargs)

            with mock.patch.object(
                supervisor, "_run_synthetic_canary", assert_reserved_before_launch
            ):
                with mock.patch(
                    "archon.amca_r4_registration.verify_current_source"
                ), mock.patch(
                    "archon.amca_r4_registration.fetch_github_signing_keys",
                    return_value=keys,
                ):
                    result = run_accounted_synthetic_attempt(
                        ledger_path=ledger_path,
                        registration=registration,
                        approval_raw=raw,
                        signature_raw=signature,
                    )
        self.assertEqual(result["ledger"]["reserved_count"], 1)
        self.assertEqual(result["ledger"]["attempts"][0]["status"], "COMPLETED")
        self.assertFalse(result["model_loaded"])
        self.assertEqual(result["inference_calls"], 0)

    def test_missing_containment_fails_after_reservation_without_worker(self):
        registration = test_registration()
        current = datetime.now(timezone.utc)
        approval = make_approval(registration, current)
        with tempfile.TemporaryDirectory() as temporary:
            temporary_path = Path(temporary)
            raw, signature, keys = sign_approval(temporary_path, approval)
            ledger_path = temporary_path / "blocked.sqlite"
            import archon.amca_r4_supervisor as supervisor

            with mock.patch.object(supervisor.os, "fork") as fork, mock.patch(
                "archon.amca_r4_registration.verify_current_source"
            ), mock.patch.object(
                supervisor,
                "_find_delegated_parent",
                side_effect=ContainmentUnavailable("synthetic missing delegation"),
            ), mock.patch(
                "archon.amca_r4_registration.fetch_github_signing_keys",
                return_value=keys,
            ):
                with self.assertRaises(ContainmentUnavailable):
                    run_accounted_synthetic_attempt(
                        ledger_path=ledger_path,
                        registration=registration,
                        approval_raw=raw,
                        signature_raw=signature,
                    )
            fork.assert_not_called()
            snapshot = R4AttemptLedger(ledger_path).snapshot(
                registration["registration_sha256"]
            )
            self.assertEqual(snapshot["state"], "FAILED")
            self.assertEqual(snapshot["attempts"][0]["status"], "FAILED")
            self.assertEqual(snapshot["attempts"][0]["evidence"]["cleanup"], False)

    def test_attempt_runner_does_not_accept_caller_supplied_signing_keys(self):
        import inspect

        parameters = inspect.signature(run_accounted_synthetic_attempt).parameters
        self.assertNotIn("key_records", parameters)
        verifier_parameters = inspect.signature(verify_signed_approval).parameters
        self.assertNotIn("key_records", verifier_parameters)


class DurableAccountingTests(ModelFreeTestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.database = Path(self.temporary.name) / "r4-ledger.sqlite"
        self.ledger = R4AttemptLedger(self.database)
        self.registration_sha = "a" * 64
        self.approval_id = "approval-ledger-20270101"
        self.ledger.begin_run(
            registration_sha256=self.registration_sha,
            approval_id=self.approval_id,
        )

    def test_reservation_is_committed_before_worker_start(self):
        self.ledger.reserve_attempt(
            registration_sha256=self.registration_sha,
            attempt_id="attempt-001",
            ordinal=1,
        )
        snapshot = self.ledger.snapshot(self.registration_sha)
        self.assertEqual(snapshot["attempts"][0]["status"], "RESERVED")
        self.assertEqual(snapshot["reserved_count"], 1)
        with self.assertRaises(AttemptDenied):
            self.ledger.reserve_attempt(
                registration_sha256=self.registration_sha,
                attempt_id="attempt-002",
                ordinal=2,
            )

    def test_authorization_is_one_use(self):
        with self.assertRaises(DuplicateAuthorization):
            self.ledger.begin_run(
                registration_sha256="c" * 64,
                approval_id=self.approval_id,
            )
        self.assertEqual(self.ledger.snapshot(self.registration_sha)["reserved_count"], 0)

    def test_duplicate_attempt_and_retry_are_denied(self):
        args = {
            "registration_sha256": self.registration_sha,
            "attempt_id": "attempt-001",
            "ordinal": 1,
        }
        self.ledger.reserve_attempt(**args)
        with self.assertRaises(AttemptDenied):
            self.ledger.reserve_attempt(**args)
        self.ledger.mark_started(
            registration_sha256=self.registration_sha,
            ordinal=1,
        )
        self.ledger.settle_attempt(
            registration_sha256=self.registration_sha,
            ordinal=1,
            status="COMPLETED",
            evidence=good_evidence(),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.ledger.reserve_attempt(
                registration_sha256=self.registration_sha,
                attempt_id="attempt-001",
                ordinal=2,
            )

    def test_hard_cap_is_32_and_attempts_do_not_repeat(self):
        for ordinal in range(1, 33):
            self.ledger.reserve_attempt(
                registration_sha256=self.registration_sha,
                attempt_id=f"attempt-{ordinal:03d}",
                ordinal=ordinal,
            )
            self.ledger.mark_started(
                registration_sha256=self.registration_sha,
                ordinal=ordinal,
            )
            self.ledger.settle_attempt(
                registration_sha256=self.registration_sha,
                ordinal=ordinal,
                status="COMPLETED",
                evidence=good_evidence(),
            )
        snapshot = self.ledger.snapshot(self.registration_sha)
        self.assertEqual(snapshot["state"], "EXHAUSTED")
        self.assertEqual(snapshot["reserved_count"], 32)
        with self.assertRaises(AttemptDenied):
            self.ledger.reserve_attempt(
                registration_sha256=self.registration_sha,
                attempt_id="attempt-033",
                ordinal=33,
            )

    def test_process_restart_marks_reserved_work_interrupted_and_never_retries(self):
        self.ledger.reserve_attempt(
            registration_sha256=self.registration_sha,
            attempt_id="attempt-001",
            ordinal=1,
        )
        self.ledger.mark_started(
            registration_sha256=self.registration_sha,
            ordinal=1,
        )
        restarted = R4AttemptLedger(self.database)
        snapshot = restarted.snapshot(self.registration_sha)
        self.assertEqual(snapshot["state"], "INTERRUPTED")
        self.assertEqual(snapshot["attempts"][0]["status"], "INTERRUPTED")
        with self.assertRaises(AttemptDenied):
            restarted.reserve_attempt(
                registration_sha256=self.registration_sha,
                attempt_id="attempt-002",
                ordinal=2,
            )

    def test_completed_attempt_requires_exit_resource_and_cleanup_telemetry(self):
        self.ledger.reserve_attempt(
            registration_sha256=self.registration_sha,
            attempt_id="attempt-001",
            ordinal=1,
        )
        self.ledger.mark_started(
            registration_sha256=self.registration_sha,
            ordinal=1,
        )
        bad = dict(good_evidence(), memory_swap_peak_bytes=1)
        with self.assertRaises(AttemptDenied):
            self.ledger.settle_attempt(
                registration_sha256=self.registration_sha,
                ordinal=1,
                status="COMPLETED",
                evidence=bad,
            )
        raw_output = dict(good_evidence(), raw_output="must not persist")
        with self.assertRaises(AttemptDenied):
            self.ledger.settle_attempt(
                registration_sha256=self.registration_sha,
                ordinal=1,
                status="FAILED",
                evidence=raw_output,
            )

    def test_evidence_events_are_append_only_and_hash_chained(self):
        self.ledger.reserve_attempt(
            registration_sha256=self.registration_sha,
            attempt_id="attempt-001",
            ordinal=1,
        )
        events = self.ledger.events()
        self.assertGreaterEqual(len(events), 2)
        self.assertTrue(self.ledger.snapshot(self.registration_sha)["tamper_evident_chain_valid"])
        with closing(sqlite3.connect(self.database)) as connection:
            with self.assertRaises(sqlite3.IntegrityError):
                connection.execute("UPDATE events SET event_json='{}' WHERE event_id=1")
            with self.assertRaises(sqlite3.IntegrityError):
                connection.execute("DELETE FROM events WHERE event_id=1")

    def test_hash_chain_detects_direct_database_rewrite(self):
        self.ledger.reserve_attempt(
            registration_sha256=self.registration_sha,
            attempt_id="attempt-001",
            ordinal=1,
        )
        with closing(sqlite3.connect(self.database)) as connection:
            connection.execute("DROP TRIGGER events_no_update")
            connection.execute("UPDATE events SET event_json='{}' WHERE event_id=1")
            connection.commit()
        with self.assertRaises(EvidenceChainError):
            R4AttemptLedger(self.database)


class CgroupSupervisorTests(ModelFreeTestCase):
    def test_oom_canary_verifies_2g_config_then_enforcement_at_64m(self):
        result = run_synthetic_oom_canary()
        self.assertEqual(result["configured_memory_max_bytes"], 2_147_483_648)
        self.assertEqual(result["effective_canary_memory_max_bytes"], 64 * 1024 * 1024)
        self.assertEqual(result["memory_swap_max_bytes"], 0)
        self.assertEqual(result["cpu_max"], "100000 100000")
        self.assertGreaterEqual(len(result["worker_process_tree_pids"]), 2)
        self.assertEqual(result["worker_wait4_exit_code"], 0)
        self.assertEqual(result["child_wait4"]["child_signal"], 9)
        self.assertLessEqual(result["memory_peak_bytes"], 64 * 1024 * 1024)
        self.assertGreater(result["memory_events"].get("oom_kill", 0), 0)
        self.assertEqual(result["memory_swap_current_bytes"], 0)
        self.assertEqual(result["memory_swap_peak_bytes"], 0)
        self.assertTrue(result["shared_parent_settings_unchanged"])
        self.assertTrue(result["cleanup_succeeded"])
        self.assertFalse(result["model_loaded"])
        self.assertEqual(result["inference_calls"], 0)
        self.assertEqual(result["optimizer_steps"], 0)
        self.assertEqual(result["heldout_reads"], 0)

    def test_watchdog_kills_and_reaps_synthetic_worker(self):
        result = run_synthetic_timeout_canary(timeout_seconds=1)
        self.assertTrue(result["watchdog_fired"])
        self.assertEqual(result["worker_wait4_signal"], 9)
        self.assertTrue(result["shared_parent_settings_unchanged"])
        self.assertTrue(result["cleanup_succeeded"])
        self.assertFalse(result["model_loaded"])


if __name__ == "__main__":
    unittest.main(verbosity=2)

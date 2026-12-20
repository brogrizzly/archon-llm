"""Comprehensive verification suite for Archon Resource Supervisor v0.1.

Covers all 10 required tests plus additional contract/safety edge cases using
harmless synthetic workloads (no AMC-001 training).
"""

from __future__ import annotations

import copy
import json
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from archon_supervisor import (
    AMC_001_OF_001_CONTRACT,
    AuthorizationToken,
    EnforcementCapabilities,
    SupervisorConfig,
    compute_registration_hash,
    load_verified_checkpoint,
    run_supervised_workload,
    save_atomic_checkpoint,
)


def _make_auth(reg: dict, status: str = "APPROVED") -> AuthorizationToken:
    return AuthorizationToken(
        experiment_id=reg["experiment_id"],
        registration_hash=compute_registration_hash(reg),
        max_optimizer_steps=reg["max_optimizer_steps"],
        max_elapsed_seconds=reg["max_elapsed_seconds"],
        max_memory_bytes=reg["max_memory_bytes"],
        approved_by="human-operator-test",
        approved_at_utc="2026-12-20T00:00:00Z",
        status=status,
    )


def _worker_cmd(mode: str, *extra: str) -> list[str]:
    return [sys.executable, "-m", "archon_supervisor.synthetic_worker", mode, *extra]


class TestArchonResourceSupervisorV01(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.base = Path(self.tmp.name)
        self.ckpt_dir = self.base / "checkpoints"
        self.ledger = self.base / "ledger.jsonl"

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def _base_reg(self, **overrides) -> dict:
        reg = copy.deepcopy(AMC_001_OF_001_CONTRACT)
        reg["max_optimizer_steps"] = 10
        reg["max_elapsed_seconds"] = 5.0
        reg["max_memory_bytes"] = 512 * 1024 * 1024  # 512 MiB for fast synthetic test
        reg.update(overrides)
        return reg

    def test_real_command_blocked(self):
        reg = self._base_reg()
        cfg = SupervisorConfig(reg, _make_auth(reg), self.ckpt_dir, self.ledger)
        self.assertIn("SYNTHETIC_ONLY", run_supervised_workload(cfg, [sys.executable, "-c", "raise SystemExit(0)"]).reason)

    def test_memory_limit_disabled_blocked(self):
        reg = self._base_reg()
        cfg = SupervisorConfig(reg, _make_auth(reg), self.ckpt_dir, self.ledger, apply_rlimit_as=False)
        self.assertEqual(run_supervised_workload(cfg, _worker_cmd("normal")).status, "BLOCKED")

    def test_cgroup_required_blocked(self):
        reg = self._base_reg()
        cfg = SupervisorConfig(reg, _make_auth(reg), self.ckpt_dir, self.ledger, require_cgroup_memory_isolation=True)
        self.assertEqual(run_supervised_workload(cfg, _worker_cmd("normal")).status, "BLOCKED")

    def test_nonfinite_time_blocked(self):
        reg = self._base_reg(max_elapsed_seconds=float("nan"))
        cfg = SupervisorConfig(reg, _make_auth(reg), self.ckpt_dir, self.ledger)
        self.assertEqual(run_supervised_workload(cfg, _worker_cmd("normal")).status, "BLOCKED")

    # 1. Normal completion
    def test_01_normal_completion(self) -> None:
        reg = self._base_reg()
        cfg = SupervisorConfig(
            registration=reg,
            authorization=_make_auth(reg),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
        )
        out = run_supervised_workload(cfg, _worker_cmd("normal"))
        self.assertEqual(out.status, "COMPLETED", out.reason)
        self.assertEqual(out.final_cumulative_steps, 5)
        self.assertIsNotNone(out.last_valid_checkpoint)
        self.assertIsNotNone(out.peak_memory_bytes)
        self.assertGreater(out.peak_memory_bytes or 0, 0)
        self.assertTrue(self.ledger.exists())

    # 2. Time-limit breach
    def test_02_time_limit_breach(self) -> None:
        reg = self._base_reg(max_elapsed_seconds=0.4)
        cfg = SupervisorConfig(
            registration=reg,
            authorization=_make_auth(reg),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
            term_grace_seconds=0.2,
        )
        t0 = time.monotonic()
        out = run_supervised_workload(cfg, _worker_cmd("timeout"))
        elapsed = time.monotonic() - t0
        self.assertEqual(out.status, "KILLED_TIMEOUT")
        self.assertLess(elapsed, 3.0, "Supervisor failed to kill timed-out process promptly")

    # 3. Memory-limit breach
    def test_03_memory_limit_breach(self) -> None:
        reg = self._base_reg(max_memory_bytes=256 * 1024 * 1024)  # 256 MiB hard RLIMIT_AS
        cfg = SupervisorConfig(
            registration=reg,
            authorization=_make_auth(reg),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
            apply_rlimit_as=True,
        )
        out = run_supervised_workload(cfg, _worker_cmd("memory_leak"))
        self.assertEqual(out.status, "KILLED_MEMORY", out.reason)
        self.assertFalse(out.hard_memory_enforced)  # RLIMIT_AS is not aggregate physical memory

    # 4. Step-limit breach
    def test_04_step_limit_breach(self) -> None:
        reg = self._base_reg(max_optimizer_steps=10)
        cfg = SupervisorConfig(
            registration=reg,
            authorization=_make_auth(reg),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
        )
        out = run_supervised_workload(cfg, _worker_cmd("step_overrun", "11"))
        self.assertEqual(out.status, "KILLED_STEP_LIMIT")
        self.assertLessEqual(out.final_cumulative_steps, 10)

    # 5. Missing authorization
    def test_05_missing_authorization(self) -> None:
        reg = self._base_reg()
        cfg = SupervisorConfig(
            registration=reg,
            authorization=None,
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
        )
        out = run_supervised_workload(cfg, _worker_cmd("normal"))
        self.assertEqual(out.status, "BLOCKED")
        self.assertIn("AUTHORIZATION_MISSING", out.reason)

    # 6. Modified registration
    def test_06_modified_registration(self) -> None:
        frozen = self._base_reg()
        modified = copy.deepcopy(frozen)
        modified["max_optimizer_steps"] = 501  # tampered!
        cfg = SupervisorConfig(
            registration=modified,
            expected_registration=frozen,
            authorization=_make_auth(frozen),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
        )
        out = run_supervised_workload(cfg, _worker_cmd("normal"))
        self.assertEqual(out.status, "BLOCKED")
        self.assertIn("REGISTRATION_MODIFIED", out.reason)

    # 7. Checkpoint corruption
    def test_07_checkpoint_corruption(self) -> None:
        reg = self._base_reg()
        reg_hash = compute_registration_hash(reg)
        manifest = save_atomic_checkpoint(
            self.ckpt_dir,
            experiment_id=reg["experiment_id"],
            registration_hash=reg_hash,
            state_payload={"step": 3},
            cumulative_optimizer_steps=3,
            cumulative_elapsed_seconds=1.2,
            last_loss=0.5,
        )
        # Corrupt the saved payload bytes
        ckpt_path = self.ckpt_dir / manifest.checkpoint_file
        ckpt_path.write_text('{"step": 999}', encoding="utf-8")

        cfg = SupervisorConfig(
            registration=reg,
            authorization=_make_auth(reg),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
            resume=True,
        )
        out = run_supervised_workload(cfg, _worker_cmd("resume_check", "2"))
        self.assertEqual(out.status, "BLOCKED")
        self.assertIn("CHECKPOINT_", out.reason)

    # 8. Interrupted execution preserves last valid checkpoint (never partial .tmp)
    def test_08_interrupted_execution_preserves_checkpoint(self) -> None:
        reg = self._base_reg()
        stop_event = threading.Event()

        def _trigger_stop() -> None:
            deadline = time.monotonic() + 5.0
            while time.monotonic() < deadline:
                if (self.ckpt_dir / "latest.manifest.json").exists() and (
                    self.ckpt_dir / "ckpt_step_000003.json.tmp"
                ).exists():
                    time.sleep(0.05)
                    stop_event.set()
                    return
                time.sleep(0.02)
            stop_event.set()

        t = threading.Thread(target=_trigger_stop, daemon=True)
        t.start()

        cfg = SupervisorConfig(
            registration=reg,
            authorization=_make_auth(reg),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
            term_grace_seconds=0.2,
        )
        out = run_supervised_workload(
            cfg, _worker_cmd("interrupt_after_ckpt"), external_stop_event=stop_event
        )
        t.join(timeout=2.0)

        self.assertEqual(out.status, "INTERRUPTED")
        self.assertEqual(out.last_valid_checkpoint, "ckpt_step_000002.json")
        # Verify the preserved checkpoint is valid and intact
        manifest, payload = load_verified_checkpoint(
            self.ckpt_dir,
            expected_experiment_id=reg["experiment_id"],
            expected_registration_hash=compute_registration_hash(reg),
        )
        self.assertEqual(manifest.status, "VALID")
        self.assertEqual(payload["step"], 2)

    # 9. Resume budget retains original cumulative limits
    def test_09_resume_retains_cumulative_budget(self) -> None:
        reg = self._base_reg(max_optimizer_steps=8, max_elapsed_seconds=10.0)
        # First run completes 5 steps
        cfg1 = SupervisorConfig(
            registration=reg,
            authorization=_make_auth(reg),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
        )
        out1 = run_supervised_workload(cfg1, _worker_cmd("resume_check", "5"))
        self.assertEqual(out1.status, "COMPLETED")
        self.assertEqual(out1.final_cumulative_steps, 5)

        # Resume for 3 more steps -> reaches exact cumulative limit 8 -> OK
        cfg2 = SupervisorConfig(
            registration=reg,
            authorization=_make_auth(reg),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
            resume=True,
        )
        out2 = run_supervised_workload(cfg2, _worker_cmd("resume_check", "3"))
        self.assertEqual(out2.status, "COMPLETED")
        self.assertEqual(out2.initial_cumulative_steps, 5)
        self.assertEqual(out2.final_cumulative_steps, 8)

        # Third resume attempt must be BLOCKED (budget exhausted)
        out3 = run_supervised_workload(cfg2, _worker_cmd("resume_check", "1"))
        self.assertEqual(out3.status, "BLOCKED")
        self.assertIn("STEP_BUDGET_EXHAUSTED", out3.reason)

    # 10. Unsupported enforcement remains blocked (fail closed)
    def test_10_unsupported_enforcement_blocked(self) -> None:
        reg = self._base_reg()
        unsupported_caps = EnforcementCapabilities(
            platform="SyntheticOS",
            python_version="3.11.2",
            cgroup_version=None,
            current_cgroup_path=None,
            memory_controller_available=False,
            cgroup_writable_for_child=False,
            cgroup_probe_detail="simulated no cgroup",
            rlimit_as_supported=False,
            torch_installed=False,
            torch_version=None,
            torch_single_thread_capable=False,
            hard_memory_mode="unsupported",
        )
        cfg = SupervisorConfig(
            registration=reg,
            authorization=_make_auth(reg),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
            capabilities_override=unsupported_caps,
        )
        out = run_supervised_workload(cfg, _worker_cmd("normal"))
        self.assertEqual(out.status, "BLOCKED")
        self.assertIn("UNSUPPORTED_ENFORCEMENT", out.reason)

    # Extra safety check: reserved replication seeds (77, 88, 99) rejected
    def test_11_reserved_replication_seeds_blocked(self) -> None:
        for seed in (77, 88, 99):
            reg = self._base_reg(development_seed=seed)
            cfg = SupervisorConfig(
                registration=reg,
                authorization=_make_auth(reg),
                checkpoint_dir=self.ckpt_dir,
                ledger_path=self.ledger,
            )
            out = run_supervised_workload(cfg, _worker_cmd("normal"))
            self.assertEqual(out.status, "BLOCKED")
            self.assertIn("RESERVED_SEED_FORBIDDEN", out.reason)

    # Extra safety check: non-finite loss stops workload immediately
    def test_12_non_finite_loss_stops_workload(self) -> None:
        reg = self._base_reg()
        cfg = SupervisorConfig(
            registration=reg,
            authorization=_make_auth(reg),
            checkpoint_dir=self.ckpt_dir,
            ledger_path=self.ledger,
        )
        out = run_supervised_workload(cfg, _worker_cmd("nan_loss"))
        self.assertEqual(out.status, "KILLED_NON_FINITE_LOSS")


if __name__ == "__main__":
    unittest.main(verbosity=2)

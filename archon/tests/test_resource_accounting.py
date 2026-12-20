"""Synthetic SQLite accounting contracts; no model, inference, or optimizer."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import threading
import unittest
from contextlib import closing

from archon.resource_accounting import (
    MAX_AGGREGATE_MEMORY_BYTES,
    ActiveReservation,
    BudgetExhausted,
    CheckpointRejected,
    InvalidSettlement,
    ReservationReplay,
    ResourceAccounting,
    ResourceBudget,
    RollbackRejected,
    canonical_json_bytes,
    sha256_file,
)

ROOT = Path(__file__).resolve().parents[2]


def _budget(
    *,
    digest: str = "a" * 64,
    steps: int = 500,
    seconds: float = 600.0,
) -> ResourceBudget:
    return ResourceBudget(
        registration_sha256=digest,
        max_optimizer_steps=steps,
        max_elapsed_seconds=seconds,
        max_memory_bytes=MAX_AGGREGATE_MEMORY_BYTES,
        training_threads=1,
    )


def _write_checkpoint(
    directory: Path,
    *,
    reservation_id: str,
    registration_sha256: str,
    start_step: int,
    actual_steps: int,
    start_elapsed: float,
    actual_elapsed: float,
) -> tuple[Path, str]:
    record = {
        "schema": "archon.synthetic-supervisor-checkpoint.v1",
        "registration_sha256": registration_sha256,
        "candidate_id": "AMC-001-OF-001",
        "reservation_id": reservation_id,
        "cumulative_steps": start_step + actual_steps,
        "cumulative_elapsed_seconds": start_elapsed + actual_elapsed,
        "synthetic_state_sha256": hashlib.sha256(
            f"synthetic:{reservation_id}:{start_step + actual_steps}".encode()
        ).hexdigest(),
    }
    path = directory / f"{reservation_id}.checkpoint.json"
    path.write_bytes(canonical_json_bytes(record))
    return path, sha256_file(path)


def _complete_segment(
    ledger: ResourceAccounting,
    budget: ResourceBudget,
    directory: Path,
    *,
    reservation_id: str,
    start_step: int,
    start_elapsed: float,
    start_checkpoint_sha256: str | None,
    steps: int,
    seconds: float,
) -> str:
    ledger.reserve(
        budget,
        reservation_id=reservation_id,
        start_step=start_step,
        start_elapsed_seconds=start_elapsed,
        start_checkpoint_sha256=start_checkpoint_sha256,
        reserve_steps=steps,
        reserve_elapsed_seconds=seconds,
    )
    path, digest = _write_checkpoint(
        directory,
        reservation_id=reservation_id,
        registration_sha256=budget.registration_sha256,
        start_step=start_step,
        actual_steps=steps,
        start_elapsed=start_elapsed,
        actual_elapsed=seconds,
    )
    ledger.settle(
        reservation_id,
        outcome="completed",
        actual_steps=steps,
        actual_elapsed_seconds=seconds,
        checkpoint_path=path,
        checkpoint_sha256=digest,
    )
    return digest


class ResourceAccountingTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory(prefix="archon-accounting-test-")
        self.root = Path(self.temporary.name)
        self.database = self.root / "budget.sqlite3"
        self.ledger = ResourceAccounting(self.database)
        self.budget = _budget()

    def tearDown(self) -> None:
        self.temporary.cleanup()

    def test_fixed_caps_reject_relaxation_and_extra_threads(self) -> None:
        self.budget.validate()
        with self.assertRaisesRegex(ValueError, "exactly 2 GiB"):
            ResourceBudget(
                registration_sha256="a" * 64,
                max_memory_bytes=4_294_967_296,
            ).validate()
        with self.assertRaisesRegex(ValueError, "one"):
            ResourceBudget(
                registration_sha256="a" * 64,
                training_threads=2,
            ).validate()
        with self.assertRaisesRegex(ValueError, "500"):
            ResourceBudget(
                registration_sha256="a" * 64,
                max_optimizer_steps=501,
            ).validate()

    def test_concurrent_admission_is_serialized_and_single_flight(self) -> None:
        barrier = threading.Barrier(2)
        results: list[str] = []
        lock = threading.Lock()

        def attempt(reservation_id: str) -> None:
            barrier.wait()
            try:
                self.ledger.reserve(
                    self.budget,
                    reservation_id=reservation_id,
                    start_step=0,
                    start_elapsed_seconds=0,
                    start_checkpoint_sha256=None,
                    reserve_steps=300,
                    reserve_elapsed_seconds=300,
                )
                result = "reserved"
            except ActiveReservation:
                result = "active-blocked"
            except BudgetExhausted:
                result = "budget-blocked"
            with lock:
                results.append(result)

        threads = [
            threading.Thread(target=attempt, args=(f"concurrent-{index}",))
            for index in range(2)
        ]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(timeout=10)
        self.assertTrue(all(not thread.is_alive() for thread in threads))
        self.assertEqual(results.count("reserved"), 1)
        self.assertEqual(len(results), 2)
        self.assertEqual(
            len(self.ledger.snapshot(self.budget.registration_sha256)["open_reservations"]),
            1,
        )

    def test_crash_before_reservation_leaves_no_budget_consumed(self) -> None:
        subprocess.run(
            [sys.executable, "-c", "import os; os._exit(0)"],
            check=True,
            timeout=10,
        )
        with closing(sqlite3.connect(self.database)) as connection:
            count = connection.execute("SELECT COUNT(*) FROM reservations").fetchone()[0]
        self.assertEqual(count, 0)

    def test_crash_before_transaction_commit_rolls_back_reservation(self) -> None:
        script = """
import os, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import archon.resource_accounting as accounting
ledger = accounting.ResourceAccounting(Path(sys.argv[2]))
original = accounting.ResourceAccounting._append_event
def crash_before_commit(connection, reservation_id, event_type, payload):
    original(connection, reservation_id, event_type, payload)
    os._exit(73)
accounting.ResourceAccounting._append_event = staticmethod(crash_before_commit)
budget = accounting.ResourceBudget('c' * 64, max_optimizer_steps=20, max_elapsed_seconds=30)
ledger.reserve(budget, reservation_id='crash-in-transaction', start_step=0,
    start_elapsed_seconds=0, start_checkpoint_sha256=None,
    reserve_steps=10, reserve_elapsed_seconds=12)
"""
        completed = subprocess.run(
            [sys.executable, "-c", script, str(ROOT), str(self.database)],
            check=False,
            timeout=20,
            env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"},
        )
        self.assertEqual(completed.returncode, 73)
        with closing(sqlite3.connect(self.database)) as connection:
            reservations = connection.execute(
                "SELECT COUNT(*) FROM reservations"
            ).fetchone()[0]
            budgets = connection.execute("SELECT COUNT(*) FROM budgets").fetchone()[0]
        self.assertEqual(reservations, 0)
        self.assertEqual(budgets, 0)

    def test_crash_after_committed_reservation_stays_fully_charged(self) -> None:
        script = """
import os, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
from archon.resource_accounting import ResourceAccounting, ResourceBudget, MAX_AGGREGATE_MEMORY_BYTES
ledger = ResourceAccounting(Path(sys.argv[2]))
budget = ResourceBudget('b' * 64, max_optimizer_steps=20, max_elapsed_seconds=30)
ledger.reserve(budget, reservation_id='crash-after', start_step=0,
    start_elapsed_seconds=0, start_checkpoint_sha256=None,
    reserve_steps=10, reserve_elapsed_seconds=12)
os._exit(0)
"""
        subprocess.run(
            [sys.executable, "-c", script, str(ROOT), str(self.database)],
            check=True,
            timeout=20,
            env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"},
        )
        ledger = ResourceAccounting(self.database)
        snapshot = ledger.snapshot("b" * 64)
        self.assertEqual(snapshot["accounted_or_reserved_steps"], 10)
        self.assertEqual(snapshot["accounted_or_reserved_elapsed_seconds"], 12)
        self.assertEqual(snapshot["open_reservations"], ["crash-after"])
        with self.assertRaises(ActiveReservation):
            ledger.reserve(
                _budget(digest="b" * 64, steps=20, seconds=30),
                reservation_id="must-not-relaunch",
                start_step=0,
                start_elapsed_seconds=0,
                start_checkpoint_sha256=None,
                reserve_steps=1,
                reserve_elapsed_seconds=1,
            )

    def test_replay_of_reservation_id_cannot_start_a_second_worker(self) -> None:
        arguments = {
            "reservation_id": "replayed",
            "start_step": 0,
            "start_elapsed_seconds": 0,
            "start_checkpoint_sha256": None,
            "reserve_steps": 5,
            "reserve_elapsed_seconds": 5,
        }
        self.ledger.reserve(self.budget, **arguments)
        with self.assertRaises(ReservationReplay):
            self.ledger.reserve(self.budget, **arguments)

    def test_step_and_elapsed_exhaustion_are_independent(self) -> None:
        budget = _budget(steps=20, seconds=10)
        digest = _complete_segment(
            self.ledger, budget, self.root,
            reservation_id="exhaustion-1",
            start_step=0, start_elapsed=0,
            start_checkpoint_sha256=None,
            steps=15, seconds=8,
        )
        with self.assertRaises(BudgetExhausted):
            self.ledger.reserve(
                budget, reservation_id="step-over",
                start_step=15, start_elapsed_seconds=8,
                start_checkpoint_sha256=digest,
                reserve_steps=6, reserve_elapsed_seconds=1,
            )
        with self.assertRaises(BudgetExhausted):
            self.ledger.reserve(
                budget, reservation_id="time-over",
                start_step=15, start_elapsed_seconds=8,
                start_checkpoint_sha256=digest,
                reserve_steps=1, reserve_elapsed_seconds=3,
            )
        status = self.ledger.snapshot(budget.registration_sha256)
        self.assertEqual(status["remaining_steps"], 5)
        self.assertEqual(status["remaining_seconds"], 2)

    def test_bad_checkpoint_does_not_release_open_reservation(self) -> None:
        self.ledger.reserve(
            self.budget, reservation_id="bad-checkpoint",
            start_step=0, start_elapsed_seconds=0,
            start_checkpoint_sha256=None,
            reserve_steps=10, reserve_elapsed_seconds=20,
        )
        path, _ = _write_checkpoint(
            self.root, reservation_id="bad-checkpoint",
            registration_sha256=self.budget.registration_sha256,
            start_step=0, actual_steps=5,
            start_elapsed=0, actual_elapsed=5,
        )
        with self.assertRaises(CheckpointRejected):
            self.ledger.settle(
                "bad-checkpoint",
                outcome="completed",
                actual_steps=5,
                actual_elapsed_seconds=5,
                checkpoint_path=path,
                checkpoint_sha256="0" * 64,
            )
        path.write_text("{not-json", encoding="utf-8")
        with self.assertRaises(CheckpointRejected):
            self.ledger.settle(
                "bad-checkpoint",
                outcome="completed",
                actual_steps=5,
                actual_elapsed_seconds=5,
                checkpoint_path=path,
                checkpoint_sha256=sha256_file(path),
            )
        status = self.ledger.snapshot(self.budget.registration_sha256)
        self.assertEqual(status["accounted_or_reserved_steps"], 10)
        self.assertEqual(status["open_reservations"], ["bad-checkpoint"])

    def test_stale_checkpoint_cursor_is_rejected_after_resume_progress(self) -> None:
        digest = _complete_segment(
            self.ledger, self.budget, self.root,
            reservation_id="first",
            start_step=0, start_elapsed=0,
            start_checkpoint_sha256=None,
            steps=10, seconds=12,
        )
        with self.assertRaises(RollbackRejected):
            self.ledger.reserve(
                self.budget, reservation_id="rollback-step",
                start_step=0, start_elapsed_seconds=0,
                start_checkpoint_sha256=None,
                reserve_steps=1, reserve_elapsed_seconds=1,
            )
        with self.assertRaises(CheckpointRejected):
            self.ledger.reserve(
                self.budget, reservation_id="rollback-hash",
                start_step=10, start_elapsed_seconds=12,
                start_checkpoint_sha256="f" * 64,
                reserve_steps=1, reserve_elapsed_seconds=1,
            )
        self.assertEqual(self.ledger.snapshot(self.budget.registration_sha256)["checkpoint_sha256"], digest)

    def test_interruption_charges_full_segment_and_keeps_verified_checkpoint(self) -> None:
        self.ledger.reserve(
            self.budget, reservation_id="interrupted",
            start_step=0, start_elapsed_seconds=0,
            start_checkpoint_sha256=None,
            reserve_steps=25, reserve_elapsed_seconds=30,
        )
        path, digest = _write_checkpoint(
            self.root, reservation_id="interrupted",
            registration_sha256=self.budget.registration_sha256,
            start_step=0, actual_steps=10,
            start_elapsed=0, actual_elapsed=5,
        )
        settled = self.ledger.settle(
            "interrupted", outcome="interrupted",
            actual_steps=10, actual_elapsed_seconds=5,
            checkpoint_path=path, checkpoint_sha256=digest,
        )
        self.assertEqual(settled.status, "INTERRUPTED")
        snapshot = self.ledger.snapshot(self.budget.registration_sha256)
        self.assertEqual(snapshot["accounted_or_reserved_steps"], 25)
        self.assertEqual(snapshot["accounted_or_reserved_elapsed_seconds"], 30)
        self.assertEqual(snapshot["checkpoint_steps"], 10)
        self.assertEqual(snapshot["checkpoint_sha256"], digest)
        self.ledger.reserve(
            self.budget, reservation_id="resume-after-interrupt",
            start_step=10, start_elapsed_seconds=5,
            start_checkpoint_sha256=digest,
            reserve_steps=10, reserve_elapsed_seconds=10,
        )

    def test_failed_unverified_work_is_never_refunded(self) -> None:
        self.ledger.reserve(
            self.budget, reservation_id="failed",
            start_step=0, start_elapsed_seconds=0,
            start_checkpoint_sha256=None,
            reserve_steps=50, reserve_elapsed_seconds=60,
        )
        settled = self.ledger.settle(
            "failed", outcome="failed", actual_steps=0, actual_elapsed_seconds=0
        )
        self.assertEqual(settled.accounted_steps, 50)
        self.assertEqual(settled.accounted_elapsed_seconds, 60)
        snapshot = self.ledger.snapshot(self.budget.registration_sha256)
        self.assertEqual(snapshot["remaining_steps"], 450)
        self.assertEqual(snapshot["remaining_seconds"], 540)

    def test_terminal_reservation_cannot_be_settled_twice_and_events_are_immutable(self) -> None:
        _complete_segment(
            self.ledger, self.budget, self.root,
            reservation_id="terminal",
            start_step=0, start_elapsed=0,
            start_checkpoint_sha256=None,
            steps=1, seconds=1,
        )
        with self.assertRaises(InvalidSettlement):
            self.ledger.settle(
                "terminal", outcome="failed", actual_steps=0, actual_elapsed_seconds=0
            )
        with closing(sqlite3.connect(self.database)) as connection:
            with self.assertRaises(sqlite3.IntegrityError):
                connection.execute("UPDATE events SET event_type='REFUND' WHERE event_id=1")
            with self.assertRaises(sqlite3.IntegrityError):
                connection.execute("DELETE FROM events WHERE event_id=1")

    def test_synthetic_10_25_50_segments_account_exact_500_and_600(self) -> None:
        # These are bookkeeping fixtures, not elapsed-time measurements or training.
        segment_steps = [10, 25, 50] * 5 + [25, 50]
        self.assertEqual(sum(segment_steps), 500)
        self.assertEqual(len(segment_steps), 17)
        start_step = 0
        start_elapsed = 0.0
        checkpoint_digest: str | None = None
        for index, steps in enumerate(segment_steps):
            allocated_seconds = steps * 1.2
            checkpoint_digest = _complete_segment(
                self.ledger, self.budget, self.root,
                reservation_id=f"segment-{index:02d}",
                start_step=start_step,
                start_elapsed=start_elapsed,
                start_checkpoint_sha256=checkpoint_digest,
                steps=steps,
                seconds=allocated_seconds,
            )
            start_step += steps
            start_elapsed += allocated_seconds
        snapshot = self.ledger.snapshot(self.budget.registration_sha256)
        self.assertEqual(snapshot["accounted_or_reserved_steps"], 500)
        self.assertEqual(snapshot["accounted_or_reserved_elapsed_seconds"], 600)
        self.assertEqual(snapshot["checkpoint_steps"], 500)
        self.assertEqual(snapshot["training_threads"], 1)
        self.assertEqual(snapshot["max_memory_bytes"], 2_147_483_648)
        with self.assertRaises(BudgetExhausted):
            self.ledger.reserve(
                self.budget,
                reservation_id="after-500",
                start_step=500,
                start_elapsed_seconds=600,
                start_checkpoint_sha256=checkpoint_digest,
                reserve_steps=1,
                reserve_elapsed_seconds=0.1,
            )


if __name__ == "__main__":
    unittest.main(verbosity=2)

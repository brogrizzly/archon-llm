"""R2 synthetic-only tests; no model or optimizer imported."""
import concurrent.futures
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest

from synthetic_schedule import (
    CALLS, EVAL_STEPS, MEMORY, PIN, STEPS, WALL_NS, Denied,
    SyntheticSchedule, synthetic_reserve_once, validate_proposal,
)

ROOT = Path(__file__).resolve().parents[4]
PROPOSAL = ROOT / "docs/research/artifacts/2026-12-30-amc-001-seed55-proposal/registration-proposal.json"


def evaluation(s, correct=0, t=0):
    for row in range(16):
        s.attempt("inference", t, row=row)
        s.complete_inference(t, exact_complete=row < correct)


def advance(s, target):
    while s.snapshot.completed_updates < target:
        s.attempt("update", 0)
        s.complete_update(0, finite=True)


class ScopeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = PROPOSAL.read_bytes()

    def test_exact_unapproved_pin(self):
        p = validate_proposal(self.raw)
        self.assertIs(p["execution_authorized"], False)
        self.assertEqual(p["candidate"]["seed"], 55)
        self.assertIsNone(p["results"]["accuracy"])

    def test_registration_modifications_denied(self):
        for raw in (self.raw + b" ", self.raw.replace(b'"seed": 55', b'"seed": 44'),
                    self.raw.replace(b'"execution_authorized": false', b'"execution_authorized": true'),
                    self.raw.replace(b'"seed": 55', b'"seed": 55, "seed": 55')):
            with self.subTest(raw=raw[:10]), self.assertRaises(Denied):
                validate_proposal(raw)

    def test_full_reservation_and_reopen_denial(self):
        with tempfile.TemporaryDirectory() as d:
            db = Path(d) / "test.sqlite"
            synthetic_reserve_once(db, self.raw)
            with sqlite3.connect(db) as con:
                self.assertEqual(con.execute("SELECT * FROM synthetic_receipt").fetchall(),
                                 [(PIN, STEPS, CALLS, WALL_NS, MEMORY)])
            with self.assertRaises(Denied):
                synthetic_reserve_once(db, self.raw)

    def test_concurrent_reservation_only_one_wins(self):
        with tempfile.TemporaryDirectory() as d:
            db = Path(d) / "test.sqlite"
            def attempt(_):
                try:
                    synthetic_reserve_once(db, self.raw)
                    return True
                except Denied:
                    return False
            with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
                self.assertEqual(sum(ex.map(attempt, range(8))), 1)

    def test_crash_after_commit_keeps_receipt(self):
        with tempfile.TemporaryDirectory() as d:
            db = Path(d) / "test.sqlite"
            script = ("from synthetic_schedule import synthetic_reserve_once;"
                      "from pathlib import Path;import sys,os;"
                      "synthetic_reserve_once(Path(sys.argv[1]),Path(sys.argv[2]).read_bytes());"
                      "os._exit(23)")
            proc = subprocess.run([sys.executable, "-c", script, str(db), str(PROPOSAL)],
                                  cwd=Path(__file__).parent, check=False,
                                  env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"})
            self.assertEqual(proc.returncode, 23)
            with self.assertRaises(Denied):
                synthetic_reserve_once(db, self.raw)


class ScheduleTests(unittest.TestCase):
    def test_full_miss_schedule(self):
        s = SyntheticSchedule()
        for step in EVAL_STEPS:
            advance(s, step)
            evaluation(s, correct=15)
        self.assertEqual(s.snapshot.evaluations, tuple((x, 15) for x in EVAL_STEPS))
        self.assertEqual(s.snapshot.attempted_updates, 500)
        self.assertEqual(s.snapshot.completed_updates, 500)
        self.assertEqual(s.snapshot.attempted_calls, 96)
        self.assertEqual(s.snapshot.completed_calls, 96)
        self.assertEqual(s.snapshot.status, "step_cap")
        with self.assertRaises(Denied):
            s.attempt("update", 0)

    def test_all_early_stop_points(self):
        for target in EVAL_STEPS:
            with self.subTest(target=target):
                s = SyntheticSchedule()
                for i, step in enumerate(EVAL_STEPS):
                    advance(s, step)
                    evaluation(s, correct=16 if step == target else 15)
                    if step == target:
                        break
                self.assertEqual(s.snapshot.status, "first_16_of_16")
                self.assertEqual(s.snapshot.completed_updates, target)
                self.assertEqual(s.snapshot.attempted_calls, 16 * (i+1))
                with self.assertRaises(Denied):
                    s.attempt("update", 0)

    def test_initial_evaluation_mandatory(self):
        s = SyntheticSchedule()
        with self.assertRaises(Denied):
            s.attempt("update", 0)
        self.assertEqual(s.snapshot.attempted_updates, 0)

    def test_duplicate_and_out_of_order_rows(self):
        for row in (0, 2, True, -1, 16):
            s = SyntheticSchedule()
            s.attempt("inference", 0, row=0)
            s.complete_inference(0, exact_complete=False)
            with self.assertRaises(Denied):
                s.attempt("inference", 0, row=row)
            self.assertEqual(s.snapshot.attempted_calls, 1)

    def test_cannot_skip_or_repeat_scheduled_evaluation(self):
        s = SyntheticSchedule()
        evaluation(s)
        with self.assertRaises(Denied):
            s.attempt("inference", 0, row=0)
        s = SyntheticSchedule()
        evaluation(s)
        advance(s, 25)
        with self.assertRaises(Denied):
            s.attempt("update", 0)

    def test_pending_attempt_is_not_refunded(self):
        s = SyntheticSchedule()
        s.attempt("inference", 0, row=0)
        with self.assertRaises(Denied):
            s.attempt("inference", 0, row=0)
        self.assertEqual((s.snapshot.attempted_calls,s.snapshot.completed_calls),(1,0))
        self.assertEqual(s.snapshot.status, "denied")

    def test_unknown_result_never_becomes_success(self):
        s = SyntheticSchedule()
        s.attempt("inference", 0, row=0)
        with self.assertRaises(Denied):
            s.complete_inference(0, exact_complete=None)
        self.assertEqual(s.snapshot.completed_calls, 0)

    def test_nonfinite_update_spends_attempt(self):
        s = SyntheticSchedule()
        evaluation(s)
        s.attempt("update", 0)
        with self.assertRaises(Denied):
            s.complete_update(0, finite=False)
        self.assertEqual((s.snapshot.attempted_updates,s.snapshot.completed_updates),(1,0))
        self.assertEqual(s.snapshot.status, "nonfinite")

    def test_time_cap_before_and_after_attempt(self):
        s = SyntheticSchedule()
        with self.assertRaises(Denied):
            s.attempt("inference", WALL_NS, row=0)
        self.assertEqual(s.snapshot.attempted_calls, 0)
        s = SyntheticSchedule()
        s.attempt("inference", WALL_NS-1, row=0)
        with self.assertRaises(Denied):
            s.complete_inference(WALL_NS, exact_complete=True)
        self.assertEqual((s.snapshot.attempted_calls,s.snapshot.completed_calls),(1,0))
        self.assertEqual(s.snapshot.status, "wall_cap")

    def test_invalid_and_regressing_clock(self):
        for bad in (True, 0.1, -1, None, 8):
            s = SyntheticSchedule()
            s.attempt("inference", 9, row=0)
            with self.assertRaises(Denied):
                s.complete_inference(bad, exact_complete=True)

    def test_interrupt_is_terminal(self):
        s = SyntheticSchedule()
        s.attempt("inference", 0, row=0)
        s.abort()
        with self.assertRaises(Denied):
            s.complete_inference(0, exact_complete=True)
        self.assertEqual(s.snapshot.status, "interrupted")


if __name__ == "__main__":
    unittest.main(verbosity=2)

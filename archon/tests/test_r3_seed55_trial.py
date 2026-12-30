"""Focused local R3 controls; no model, optimizer, or generation."""
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from archon import r3_seed55_trial as r


class Controls(unittest.TestCase):
    def test_schedule(self):
        self.assertEqual([i for i in range(501) if r.scheduled_state(i) == 'evaluate'],
                         [0, 25, 50, 100, 250, 500])
        for step in r.EVALUATION_STEPS:
            self.assertEqual(r.scheduled_state(step, True), 'stop_perfect')
            self.assertEqual(r.scheduled_state(step, evaluation_complete=True),
                             'train' if step < 500 else 'stop_cap')

    def test_attempts(self):
        for cap in (96, 500):
            self.assertEqual(r.reserve_next(cap-1, cap, 'mock'), cap)
            for n in (cap, cap+1, -1, True):
                with self.assertRaises(r.R3Denied):
                    r.reserve_next(n, cap, 'mock')

    def test_receipt(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'mock'
            r.create_once_receipt(path, {'id': 1})
            with self.assertRaises(FileExistsError):
                r.create_once_receipt(path, {'id': 2})
            self.assertEqual(r.strict_json(path.read_bytes()), {'id': 1})

    def test_denials(self):
        with self.assertRaises(r.R3Denied):
            r.strict_json(b'{"id":1,"id":1}')
        with self.assertRaises(r.R3Denied):
            r.validate_registration_object(r.strict_json((r.ROOT / r.ARTIFACT_PINS['r2_proposal']['path']).read_bytes()))
        scope = {'shared_environment': {'expected_parent_cgroup': r.EXPECTED_SHARED_CGROUP}}
        for available in (None, 1):
            with self.assertRaises(r.R3Denied):
                r.verify_host_headroom(scope, {'shared_parent_cgroup':r.EXPECTED_SHARED_CGROUP,
                                               'host_memory':{'MemAvailable_bytes':available}})

    def test_watchdog(self):
        prev = signal.getsignal(signal.SIGALRM)
        with subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(5)'], start_new_session=True) as p:
            try:
                self.assertEqual(r._rss_for_process_group(p.pid)[1], 1)
                with self.assertRaises(TimeoutError):
                    r.arm_watchdog(p, time.monotonic_ns()+1_100_000_000)
                    time.sleep(0.5)
                self.assertEqual(p.wait(timeout=1), -signal.SIGKILL)
            finally:
                signal.setitimer(signal.ITIMER_REAL, 0)
                signal.signal(signal.SIGALRM, prev)
                if p.poll() is None:
                    r.kill_group(p)

"""R2 scope and schedule canaries. No model, training, data loader, or authority.

The ledger is a disposable synthetic single-use latch, NOT a production
supervisor. The state machine accepts fake events only. It cannot launch work.
"""
from __future__ import annotations

from contextlib import closing
from dataclasses import dataclass
import hashlib
import json
from pathlib import Path
import sqlite3

PIN = "43f5a40c396e216d05bd89f138c22d8d886745deaa4796c188091a9c4f6e2b8f"
ID = "AMC-001-OF-001-R2"
EVAL_STEPS = (0, 25, 50, 100, 250, 500)
ROWS = 16
STEPS = 500
CALLS = 96
WALL_NS = 600_000_000_000
MEMORY = 2_147_483_648

class Denied(ValueError):
    pass


def _pairs(pairs):
    d = {}
    for k, v in pairs:
        if k in d:
            raise Denied("duplicate JSON key")
        d[k] = v
    return d


def _constant(value):
    raise Denied("invalid JSON constant")


def validate_proposal(raw: bytes) -> dict:
    """Exact-byte pin: no edited approval flag or semantically similar JSON."""
    if type(raw) is not bytes or len(raw) != 4941:
        raise Denied("unexpected registration type or size")
    if hashlib.sha256(raw).hexdigest() != PIN:
        raise Denied("registration pin mismatch")
    obj = json.loads(raw.decode("utf-8", errors="strict"),
                     object_pairs_hook=_pairs, parse_constant=_constant)
    if (obj["registration_id"] != ID
        or obj["execution_authorized"] is not False
        or obj["owner_approval"] is not None
        or obj["candidate"]["seed"] != 55
        or obj["candidate"]["fresh_initialization"] is not True
        or obj["candidate"]["split"] != "overfit"
        or obj["budget"] != {
            "max_optimizer_steps": STEPS, "evaluation_steps": list(EVAL_STEPS),
            "max_wall_seconds": WALL_NS // 1_000_000_000,
            "max_rss_bytes": MEMORY, "max_inference_calls": CALLS,
            "stop_on_first_16_of_16": True,
        }):
        raise Denied("unexpected scope")
    return obj


def synthetic_reserve_once(db: Path, raw: bytes) -> None:
    """Full ceiling reserved once, never refunded; only a scratch DB canary.

    A lost acknowledgement, process crash, or restart after commit consumes the
    synthetic receipt. No resume/retry/release API. A trusted canonical ledger
    path, single authority, durable storage and host enforcement are separate.
    """
    validate_proposal(raw)
    with closing(sqlite3.connect(db, timeout=10, isolation_level=None)) as con:
        con.execute("PRAGMA synchronous=FULL")
        con.execute("CREATE TABLE IF NOT EXISTS synthetic_receipt ("
                    "registration_sha256 TEXT PRIMARY KEY, "
                    "steps INTEGER NOT NULL, calls INTEGER NOT NULL, "
                    "wall_ns INTEGER NOT NULL, memory_bytes INTEGER NOT NULL)")
        con.execute("BEGIN IMMEDIATE")
        try:
            con.execute("INSERT INTO synthetic_receipt VALUES (?,?,?,?,?)",
                        (PIN, STEPS, CALLS, WALL_NS, MEMORY))
        except sqlite3.IntegrityError as e:
            con.rollback()
            raise Denied("synthetic receipt already consumed") from e
        con.commit()


@dataclass(frozen=True)
class Snapshot:
    attempted_updates: int
    completed_updates: int
    attempted_calls: int
    completed_calls: int
    evaluations: tuple[tuple[int, int], ...]
    status: str


class SyntheticSchedule:
    """Fake event oracle. The caller's clock and fake scores are untrusted.

    Attempt increments before completion. Unknown/failed partial work ends the
    run, without refund. A scheduled evaluation must finish before any update.
    No actual runner callbacks are accepted.
    """
    def __init__(self):
        self._a_steps = self._steps = self._a_calls = self._calls = 0
        self._evals: list[tuple[int,int]] = []
        self._eval_correct = self._eval_rows = 0
        self._last_ns = 0
        self._pending = None
        self._status = "active"

    @property
    def snapshot(self):
        return Snapshot(self._a_steps, self._steps, self._a_calls,
                        self._calls, tuple(self._evals), self._status)

    def _deny(self, reason):
        if self._status == "active":
            self._status = "denied"
        raise Denied(reason)

    def _time(self, elapsed_ns):
        if self._status != "active":
            self._deny("terminal run")
        if type(elapsed_ns) is not int or elapsed_ns < self._last_ns:
            self._deny("invalid or regressed elapsed nanoseconds")
        self._last_ns = elapsed_ns
        if elapsed_ns >= WALL_NS:
            self._status = "wall_cap"
            raise Denied("wall cap reached")

    def _kind(self):
        i = len(self._evals)
        if i < len(EVAL_STEPS) and self._steps == EVAL_STEPS[i]:
            return "inference"
        if self._steps < STEPS:
            return "update"
        self._deny("step cap reached without final evaluation")

    def attempt(self, kind, elapsed_ns, *, row=None):
        self._time(elapsed_ns)
        if self._pending is not None or kind != self._kind():
            self._deny("pending or out-of-order event")
        if kind == "inference":
            if (type(row) is not int or row != self._eval_rows
                or self._a_calls >= CALLS):
                self._deny("invalid fixture row or inference cap")
            self._a_calls += 1
        else:
            if row is not None or self._a_steps >= STEPS:
                self._deny("invalid update or step cap")
            self._a_steps += 1
        self._pending = kind

    def complete_update(self, elapsed_ns, *, finite):
        self._time(elapsed_ns)
        if self._pending != "update" or type(finite) is not bool:
            self._deny("unexpected update completion")
        if not finite:
            self._status = "nonfinite"
            raise Denied("non-finite state")
        self._steps += 1
        self._pending = None

    def complete_inference(self, elapsed_ns, *, exact_complete):
        self._time(elapsed_ns)
        if self._pending != "inference" or type(exact_complete) is not bool:
            self._deny("unexpected or unknown inference completion")
        self._calls += 1
        self._eval_rows += 1
        self._eval_correct += int(exact_complete)
        self._pending = None
        if self._eval_rows == ROWS:
            self._evals.append((self._steps, self._eval_correct))
            if self._eval_correct == ROWS:
                self._status = "first_16_of_16"
            elif self._steps == STEPS:
                self._status = "step_cap"
            self._eval_rows = self._eval_correct = 0

    def abort(self):
        if self._status == "active":
            self._status = "interrupted"

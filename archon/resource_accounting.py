"""Local SQLite budget-accounting prototype for synthetic supervisor tests.

This module is not an owner-authentication mechanism, tamper-proof ledger,
worker supervisor, or production execution authority. The AMC runner remains
blocked until those separate controls are independently verified.
"""
from __future__ import annotations

from contextlib import closing, contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
import hashlib
import json
import math
from pathlib import Path
import re
import sqlite3
from typing import Any, Iterator, Literal

MAX_OPTIMIZER_STEPS = 500
MAX_ELAPSED_SECONDS = 600
MAX_AGGREGATE_MEMORY_BYTES = 2_147_483_648
TRAINING_THREADS = 1
CHECKPOINT_SCHEMA = "archon.synthetic-supervisor-checkpoint.v1"


class AccountingError(RuntimeError):
    """Base error for conservative local accounting decisions."""


class BudgetExhausted(AccountingError):
    """A requested reservation exceeds remaining registered budget."""


class ActiveReservation(AccountingError):
    """An unresolved reservation already prevents another launch."""


class ReservationReplay(AccountingError):
    """A reservation ID was already used and cannot launch again."""


class CheckpointRejected(AccountingError):
    """A checkpoint is missing, corrupt, stale, or not hash-bound."""


class RollbackRejected(AccountingError):
    """The requested checkpoint cursor moves behind accepted progress."""


class InvalidSettlement(AccountingError):
    """A settlement is malformed or attempts to refund uncertain work."""


@dataclass(frozen=True)
class ResourceBudget:
    registration_sha256: str
    candidate_id: str = "AMC-001-OF-001"
    max_optimizer_steps: int = MAX_OPTIMIZER_STEPS
    max_elapsed_seconds: float = MAX_ELAPSED_SECONDS
    max_memory_bytes: int = MAX_AGGREGATE_MEMORY_BYTES
    training_threads: int = TRAINING_THREADS

    def validate(self) -> None:
        if re.fullmatch(r"[0-9a-f]{64}", self.registration_sha256) is None:
            raise ValueError("registration_sha256 must be lowercase SHA-256.")
        if self.candidate_id != "AMC-001-OF-001":
            raise ValueError("Only the frozen single-candidate ID is supported.")
        if type(self.max_optimizer_steps) is not int or not (
            1 <= self.max_optimizer_steps <= MAX_OPTIMIZER_STEPS
        ):
            raise ValueError("Step ceiling must be in [1, 500].")
        if (
            type(self.max_elapsed_seconds) not in (int, float)
            or not math.isfinite(self.max_elapsed_seconds)
            or not 0 < self.max_elapsed_seconds <= MAX_ELAPSED_SECONDS
        ):
            raise ValueError("Elapsed-time ceiling must be in (0, 600].")
        if type(self.max_memory_bytes) is not int or (
            self.max_memory_bytes != MAX_AGGREGATE_MEMORY_BYTES
        ):
            raise ValueError("Aggregate memory ceiling must remain exactly 2 GiB.")
        if type(self.training_threads) is not int or self.training_threads != 1:
            raise ValueError("The CPU training thread count must remain one.")


@dataclass(frozen=True)
class Reservation:
    reservation_id: str
    registration_sha256: str
    status: str
    start_step: int
    reserved_steps: int
    reserved_elapsed_seconds: float
    accounted_steps: int
    accounted_elapsed_seconds: float
    checkpoint_steps: int
    checkpoint_sha256: str | None


def _now_utc() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def _seconds_to_us(value: int | float) -> int:
    if type(value) not in (int, float) or not math.isfinite(value) or value < 0:
        raise ValueError("Elapsed seconds must be a finite nonnegative number.")
    try:
        microseconds = int(Decimal(str(value)) * Decimal(1_000_000))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError("Elapsed seconds cannot be represented.") from exc
    return microseconds


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(65_536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def canonical_json_bytes(value: dict[str, Any]) -> bytes:
    return json.dumps(
        value, ensure_ascii=True, allow_nan=False, sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")


class ResourceAccounting:
    """Transactional local reservation ledger for isolated synthetic checks.

    Open reservations consume their full step/time allocation. Only an explicit
    COMPLETED settlement backed by a verified synthetic checkpoint releases
    unused reservation. FAILED and INTERRUPTED settlements consume the entire
    reservation, even when a checkpoint records fewer steps.
    """

    def __init__(self, database_path: Path) -> None:
        self.database_path = Path(database_path)
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self._connect()) as connection:
            connection.execute("PRAGMA journal_mode=WAL")
            connection.execute("PRAGMA synchronous=FULL")
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS budgets (
                    registration_sha256 TEXT PRIMARY KEY,
                    candidate_id TEXT NOT NULL,
                    max_optimizer_steps INTEGER NOT NULL,
                    max_elapsed_us INTEGER NOT NULL,
                    max_memory_bytes INTEGER NOT NULL,
                    training_threads INTEGER NOT NULL,
                    checkpoint_steps INTEGER NOT NULL DEFAULT 0,
                    checkpoint_elapsed_us INTEGER NOT NULL DEFAULT 0,
                    checkpoint_sha256 TEXT,
                    CHECK(length(registration_sha256) = 64),
                    CHECK(max_optimizer_steps BETWEEN 1 AND 500),
                    CHECK(max_elapsed_us BETWEEN 1 AND 600000000),
                    CHECK(max_memory_bytes = 2147483648),
                    CHECK(training_threads = 1)
                );
                CREATE TABLE IF NOT EXISTS reservations (
                    reservation_id TEXT PRIMARY KEY,
                    registration_sha256 TEXT NOT NULL REFERENCES budgets(registration_sha256),
                    start_step INTEGER NOT NULL,
                    start_elapsed_us INTEGER NOT NULL,
                    start_checkpoint_sha256 TEXT,
                    reserved_steps INTEGER NOT NULL,
                    reserved_elapsed_us INTEGER NOT NULL,
                    accounted_steps INTEGER NOT NULL,
                    accounted_elapsed_us INTEGER NOT NULL,
                    status TEXT NOT NULL CHECK(status IN ('OPEN','COMPLETED','INTERRUPTED','FAILED')),
                    checkpoint_steps INTEGER,
                    checkpoint_elapsed_us INTEGER,
                    checkpoint_sha256 TEXT,
                    created_at_utc TEXT NOT NULL,
                    settled_at_utc TEXT,
                    CHECK(reserved_steps > 0),
                    CHECK(reserved_elapsed_us > 0),
                    CHECK(accounted_steps >= 0),
                    CHECK(accounted_elapsed_us >= 0)
                );
                CREATE UNIQUE INDEX IF NOT EXISTS one_open_reservation_per_registration
                    ON reservations(registration_sha256) WHERE status = 'OPEN';
                CREATE TABLE IF NOT EXISTS events (
                    event_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    reservation_id TEXT NOT NULL,
                    event_type TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at_utc TEXT NOT NULL
                );
                CREATE TRIGGER IF NOT EXISTS events_no_update
                    BEFORE UPDATE ON events BEGIN
                        SELECT RAISE(ABORT, 'accounting events are append-only');
                    END;
                CREATE TRIGGER IF NOT EXISTS events_no_delete
                    BEFORE DELETE ON events BEGIN
                        SELECT RAISE(ABORT, 'accounting events are append-only');
                    END;
                """
            )

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(
            self.database_path, timeout=15.0, isolation_level=None
        )
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA busy_timeout=15000")
        connection.execute("PRAGMA synchronous=FULL")
        return connection

    @contextmanager
    def _transaction(self) -> Iterator[sqlite3.Connection]:
        connection = self._connect()
        try:
            connection.execute("BEGIN IMMEDIATE")
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    @staticmethod
    def _append_event(
        connection: sqlite3.Connection,
        reservation_id: str,
        event_type: str,
        payload: dict[str, Any],
    ) -> None:
        connection.execute(
            "INSERT INTO events(reservation_id,event_type,payload_json,created_at_utc) "
            "VALUES(?,?,?,?)",
            (
                reservation_id,
                event_type,
                canonical_json_bytes(payload).decode("utf-8"),
                _now_utc(),
            ),
        )

    def _register_budget(
        self, connection: sqlite3.Connection, budget: ResourceBudget
    ) -> sqlite3.Row:
        budget.validate()
        elapsed_us = _seconds_to_us(budget.max_elapsed_seconds)
        connection.execute(
            """
            INSERT OR IGNORE INTO budgets(
                registration_sha256,candidate_id,max_optimizer_steps,max_elapsed_us,
                max_memory_bytes,training_threads
            ) VALUES(?,?,?,?,?,?)
            """,
            (
                budget.registration_sha256,
                budget.candidate_id,
                budget.max_optimizer_steps,
                elapsed_us,
                budget.max_memory_bytes,
                budget.training_threads,
            ),
        )
        row = connection.execute(
            "SELECT * FROM budgets WHERE registration_sha256=?",
            (budget.registration_sha256,),
        ).fetchone()
        if row is None or (
            row["candidate_id"] != budget.candidate_id
            or row["max_optimizer_steps"] != budget.max_optimizer_steps
            or row["max_elapsed_us"] != elapsed_us
            or row["max_memory_bytes"] != budget.max_memory_bytes
            or row["training_threads"] != budget.training_threads
        ):
            raise AccountingError("Budget differs from the originally registered caps.")
        return row

    def reserve(
        self,
        budget: ResourceBudget,
        *,
        reservation_id: str,
        start_step: int,
        start_elapsed_seconds: float,
        start_checkpoint_sha256: str | None,
        reserve_steps: int,
        reserve_elapsed_seconds: float,
    ) -> Reservation:
        """Atomically reserve budget and refuse replay, rollback, or concurrency."""
        if not isinstance(reservation_id, str) or not reservation_id.strip():
            raise ValueError("reservation_id must be a nonempty string.")
        if type(start_step) is not int or start_step < 0:
            raise ValueError("start_step must be a nonnegative integer.")
        if type(reserve_steps) is not int or reserve_steps <= 0:
            raise ValueError("reserve_steps must be a positive integer.")
        start_elapsed_us = _seconds_to_us(start_elapsed_seconds)
        reserve_elapsed_us = _seconds_to_us(reserve_elapsed_seconds)
        if reserve_elapsed_us <= 0:
            raise ValueError("reserve_elapsed_seconds must be positive.")
        if start_checkpoint_sha256 is not None and re.fullmatch(
            r"[0-9a-f]{64}", start_checkpoint_sha256
        ) is None:
            raise ValueError("start_checkpoint_sha256 is malformed.")

        with self._transaction() as connection:
            existing = connection.execute(
                "SELECT 1 FROM reservations WHERE reservation_id=?",
                (reservation_id,),
            ).fetchone()
            if existing:
                raise ReservationReplay(
                    "Reservation ID already exists; do not relaunch or replay it."
                )
            registered = self._register_budget(connection, budget)
            if registered["checkpoint_steps"] != start_step:
                raise RollbackRejected(
                    "Requested start step does not match the latest verified checkpoint."
                )
            if (
                registered["checkpoint_elapsed_us"] != start_elapsed_us
                or registered["checkpoint_sha256"] != start_checkpoint_sha256
            ):
                raise CheckpointRejected(
                    "Resume cursor or digest differs from the latest accepted checkpoint."
                )
            open_row = connection.execute(
                "SELECT reservation_id FROM reservations "
                "WHERE registration_sha256=? AND status='OPEN'",
                (budget.registration_sha256,),
            ).fetchone()
            if open_row:
                raise ActiveReservation(
                    "An unresolved reservation is still consuming its full budget."
                )

            totals = connection.execute(
                "SELECT COALESCE(SUM(accounted_steps),0) AS steps, "
                "COALESCE(SUM(accounted_elapsed_us),0) AS elapsed_us "
                "FROM reservations WHERE registration_sha256=?",
                (budget.registration_sha256,),
            ).fetchone()
            if totals["steps"] + reserve_steps > registered["max_optimizer_steps"]:
                raise BudgetExhausted("Step reservation exceeds remaining registered budget.")
            if totals["elapsed_us"] + reserve_elapsed_us > registered["max_elapsed_us"]:
                raise BudgetExhausted("Time reservation exceeds remaining registered budget.")
            connection.execute(
                """
                INSERT INTO reservations(
                    reservation_id,registration_sha256,start_step,start_elapsed_us,
                    start_checkpoint_sha256,reserved_steps,reserved_elapsed_us,
                    accounted_steps,accounted_elapsed_us,status,created_at_utc
                ) VALUES(?,?,?,?,?,?,?,?,?,'OPEN',?)
                """,
                (
                    reservation_id,
                    budget.registration_sha256,
                    start_step,
                    start_elapsed_us,
                    start_checkpoint_sha256,
                    reserve_steps,
                    reserve_elapsed_us,
                    reserve_steps,
                    reserve_elapsed_us,
                    _now_utc(),
                ),
            )
            self._append_event(
                connection,
                reservation_id,
                "RESERVED",
                {
                    "registration_sha256": budget.registration_sha256,
                    "start_step": start_step,
                    "reserve_steps": reserve_steps,
                    "reserve_elapsed_us": reserve_elapsed_us,
                },
            )
            row = connection.execute(
                "SELECT * FROM reservations WHERE reservation_id=?",
                (reservation_id,),
            ).fetchone()
            assert row is not None
            return self._as_reservation(row)

    def _verify_checkpoint(
        self,
        *,
        path: Path,
        expected_sha256: str,
        reservation: sqlite3.Row,
        actual_steps: int,
        actual_elapsed_us: int,
    ) -> tuple[int, int, str]:
        if re.fullmatch(r"[0-9a-f]{64}", expected_sha256) is None:
            raise CheckpointRejected("Expected checkpoint hash is malformed.")
        try:
            raw = path.read_bytes()
        except OSError as exc:
            raise CheckpointRejected("Synthetic checkpoint file is unavailable.") from exc
        digest = hashlib.sha256(raw).hexdigest()
        if digest != expected_sha256:
            raise CheckpointRejected("Checkpoint file hash does not match its receipt.")
        try:
            checkpoint = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise CheckpointRejected("Checkpoint JSON is invalid.") from exc
        if not isinstance(checkpoint, dict) or checkpoint.get("schema") != CHECKPOINT_SCHEMA:
            raise CheckpointRejected("Checkpoint schema is not recognized.")
        if (
            checkpoint.get("registration_sha256") != reservation["registration_sha256"]
            or checkpoint.get("candidate_id") != "AMC-001-OF-001"
            or checkpoint.get("reservation_id") != reservation["reservation_id"]
        ):
            raise CheckpointRejected("Checkpoint provenance does not match this reservation.")
        cumulative_steps = checkpoint.get("cumulative_steps")
        cumulative_elapsed = checkpoint.get("cumulative_elapsed_seconds")
        if type(cumulative_steps) is not int or cumulative_steps != (
            reservation["start_step"] + actual_steps
        ):
            raise CheckpointRejected("Checkpoint step cursor is invalid or moved backward.")
        try:
            cumulative_elapsed_us = _seconds_to_us(cumulative_elapsed)
        except (TypeError, ValueError) as exc:
            raise CheckpointRejected("Checkpoint elapsed-time cursor is invalid.") from exc
        if cumulative_elapsed_us != (
            reservation["start_elapsed_us"] + actual_elapsed_us
        ):
            raise CheckpointRejected("Checkpoint elapsed-time cursor differs from receipt.")
        state_hash = checkpoint.get("synthetic_state_sha256")
        if not isinstance(state_hash, str) or re.fullmatch(r"[0-9a-f]{64}", state_hash) is None:
            raise CheckpointRejected("Synthetic state hash is missing or malformed.")
        return cumulative_steps, cumulative_elapsed_us, digest

    def settle(
        self,
        reservation_id: str,
        *,
        outcome: Literal["completed", "interrupted", "failed"],
        actual_steps: int,
        actual_elapsed_seconds: float,
        checkpoint_path: Path | None = None,
        checkpoint_sha256: str | None = None,
    ) -> Reservation:
        """Settle a reservation; uncertain outcomes are charged in full."""
        if outcome not in {"completed", "interrupted", "failed"}:
            raise ValueError("Unknown settlement outcome.")
        if type(actual_steps) is not int or actual_steps < 0:
            raise ValueError("actual_steps must be a nonnegative integer.")
        actual_elapsed_us = _seconds_to_us(actual_elapsed_seconds)
        with self._transaction() as connection:
            row = connection.execute(
                "SELECT * FROM reservations WHERE reservation_id=?",
                (reservation_id,),
            ).fetchone()
            if row is None:
                raise AccountingError("Unknown reservation.")
            if row["status"] != "OPEN":
                raise InvalidSettlement("Terminal reservations cannot be changed or refunded.")
            if actual_steps > row["reserved_steps"] or (
                actual_elapsed_us > row["reserved_elapsed_us"]
            ):
                raise InvalidSettlement("Observed work exceeds its reservation.")

            checkpoint_steps: int | None = None
            checkpoint_elapsed_us: int | None = None
            checkpoint_digest: str | None = None
            if outcome in {"completed", "interrupted"} and (
                checkpoint_path is not None or checkpoint_sha256 is not None
            ):
                if checkpoint_path is None or checkpoint_sha256 is None:
                    raise CheckpointRejected("Checkpoint path and digest must be supplied together.")
                (
                    checkpoint_steps,
                    checkpoint_elapsed_us,
                    checkpoint_digest,
                ) = self._verify_checkpoint(
                    path=Path(checkpoint_path),
                    expected_sha256=checkpoint_sha256,
                    reservation=row,
                    actual_steps=actual_steps,
                    actual_elapsed_us=actual_elapsed_us,
                )
            elif outcome == "completed":
                raise CheckpointRejected(
                    "Completed reservations require a hash-verified checkpoint."
                )
            elif outcome == "failed" and (
                checkpoint_path is not None or checkpoint_sha256 is not None
            ):
                raise InvalidSettlement("Failed work cannot supply a completion checkpoint.")

            if outcome == "completed":
                accounted_steps = actual_steps
                accounted_elapsed_us = actual_elapsed_us
            else:
                # Failures, interruptions, and ambiguous process exits consume
                # their full reservation. There is no implicit refund.
                accounted_steps = row["reserved_steps"]
                accounted_elapsed_us = row["reserved_elapsed_us"]

            terminal = outcome.upper()
            connection.execute(
                """
                UPDATE reservations SET
                    accounted_steps=?,accounted_elapsed_us=?,status=?,
                    checkpoint_steps=?,checkpoint_elapsed_us=?,checkpoint_sha256=?,
                    settled_at_utc=?
                WHERE reservation_id=? AND status='OPEN'
                """,
                (
                    accounted_steps,
                    accounted_elapsed_us,
                    terminal,
                    checkpoint_steps,
                    checkpoint_elapsed_us,
                    checkpoint_digest,
                    _now_utc(),
                    reservation_id,
                ),
            )
            if checkpoint_digest is not None and checkpoint_steps is not None:
                budget_row = connection.execute(
                    "SELECT checkpoint_steps FROM budgets WHERE registration_sha256=?",
                    (row["registration_sha256"],),
                ).fetchone()
                if budget_row is None or checkpoint_steps < budget_row["checkpoint_steps"]:
                    raise RollbackRejected("A checkpoint cannot move accepted progress backward.")
                connection.execute(
                    """
                    UPDATE budgets SET checkpoint_steps=?,checkpoint_elapsed_us=?,
                        checkpoint_sha256=?
                    WHERE registration_sha256=?
                    """,
                    (
                        checkpoint_steps,
                        checkpoint_elapsed_us,
                        checkpoint_digest,
                        row["registration_sha256"],
                    ),
                )
            self._append_event(
                connection,
                reservation_id,
                terminal,
                {
                    "accounted_steps": accounted_steps,
                    "accounted_elapsed_us": accounted_elapsed_us,
                    "checkpoint_sha256": checkpoint_digest,
                },
            )
            updated = connection.execute(
                "SELECT * FROM reservations WHERE reservation_id=?",
                (reservation_id,),
            ).fetchone()
            assert updated is not None
            return self._as_reservation(updated)

    def snapshot(self, registration_sha256: str) -> dict[str, Any]:
        with closing(self._connect()) as connection:
            budget = connection.execute(
                "SELECT * FROM budgets WHERE registration_sha256=?",
                (registration_sha256,),
            ).fetchone()
            if budget is None:
                raise AccountingError("Registration has no accounting record.")
            totals = connection.execute(
                "SELECT COALESCE(SUM(accounted_steps),0) AS steps, "
                "COALESCE(SUM(accounted_elapsed_us),0) AS elapsed_us "
                "FROM reservations WHERE registration_sha256=?",
                (registration_sha256,),
            ).fetchone()
            reservations = connection.execute(
                "SELECT * FROM reservations WHERE registration_sha256=? "
                "ORDER BY created_at_utc,reservation_id",
                (registration_sha256,),
            ).fetchall()
            return {
                "registration_sha256": registration_sha256,
                "candidate_id": budget["candidate_id"],
                "max_optimizer_steps": budget["max_optimizer_steps"],
                "max_elapsed_seconds": budget["max_elapsed_us"] / 1_000_000,
                "max_memory_bytes": budget["max_memory_bytes"],
                "training_threads": budget["training_threads"],
                "accounted_or_reserved_steps": totals["steps"],
                "accounted_or_reserved_elapsed_seconds": totals["elapsed_us"] / 1_000_000,
                "remaining_steps": budget["max_optimizer_steps"] - totals["steps"],
                "remaining_seconds": (
                    budget["max_elapsed_us"] - totals["elapsed_us"]
                ) / 1_000_000,
                "checkpoint_steps": budget["checkpoint_steps"],
                "checkpoint_elapsed_seconds": budget["checkpoint_elapsed_us"] / 1_000_000,
                "checkpoint_sha256": budget["checkpoint_sha256"],
                "open_reservations": [
                    item["reservation_id"] for item in reservations if item["status"] == "OPEN"
                ],
                "events_count": connection.execute(
                    "SELECT COUNT(*) FROM events WHERE reservation_id IN "
                    "(SELECT reservation_id FROM reservations WHERE registration_sha256=?)",
                    (registration_sha256,),
                ).fetchone()[0],
            }

    @staticmethod
    def _as_reservation(row: sqlite3.Row) -> Reservation:
        return Reservation(
            reservation_id=row["reservation_id"],
            registration_sha256=row["registration_sha256"],
            status=row["status"],
            start_step=row["start_step"],
            reserved_steps=row["reserved_steps"],
            reserved_elapsed_seconds=row["reserved_elapsed_us"] / 1_000_000,
            accounted_steps=row["accounted_steps"],
            accounted_elapsed_seconds=row["accounted_elapsed_us"] / 1_000_000,
            checkpoint_steps=row["checkpoint_steps"] or row["start_step"],
            checkpoint_sha256=row["checkpoint_sha256"] or row["start_checkpoint_sha256"],
        )

    def events(self, registration_sha256: str) -> list[dict[str, Any]]:
        with closing(self._connect()) as connection:
            rows = connection.execute(
                """
                SELECT e.event_id,e.reservation_id,e.event_type,e.payload_json,e.created_at_utc
                FROM events e JOIN reservations r USING(reservation_id)
                WHERE r.registration_sha256=? ORDER BY e.event_id
                """,
                (registration_sha256,),
            ).fetchall()
        return [
            {
                "event_id": row["event_id"],
                "reservation_id": row["reservation_id"],
                "event_type": row["event_type"],
                "payload": json.loads(row["payload_json"]),
                "created_at_utc": row["created_at_utc"],
            }
            for row in rows
        ]

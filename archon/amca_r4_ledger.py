"""Durable, metadata-only, single-use accounting for a proposed R4 run.

The ledger is useful for restart-safe software accounting, but a local SQLite
file is not a remote trust anchor or tamper-proof storage. It cannot authorize
R4 by itself.
"""
from __future__ import annotations

from datetime import datetime, timezone
from contextlib import closing, contextmanager
import hashlib
import json
from pathlib import Path
import re
import sqlite3
from typing import Any

from .amca_r4_registration import canonical_json_bytes


MAX_ATTEMPTS = 32
_SHA256 = re.compile(r"[0-9a-f]{64}\Z")


class LedgerError(RuntimeError):
    """Base class for fail-closed attempt-accounting errors."""


class DuplicateAuthorization(LedgerError):
    """An approval ID has already been consumed in this ledger."""


class AttemptDenied(LedgerError):
    """An attempt cannot be reserved or settled under this registration."""


class EvidenceChainError(LedgerError):
    """The append-only evidence chain is malformed or has changed."""


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


class R4AttemptLedger:
    """SQLite transaction ledger for a single exact, signed registration."""

    def __init__(self, path: Path) -> None:
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        if self.path.is_symlink():
            raise LedgerError("Ledger path must not be a symbolic link.")
        with closing(self._connect()) as connection:
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    registration_sha256 TEXT PRIMARY KEY,
                    approval_id TEXT NOT NULL UNIQUE,
                    state TEXT NOT NULL CHECK(state IN (
                        'ACTIVE','EXHAUSTED','INTERRUPTED','ABORTED','FAILED'
                    )),
                    created_at_utc TEXT NOT NULL,
                    CHECK(length(registration_sha256) = 64)
                );
                CREATE TABLE IF NOT EXISTS attempts (
                    registration_sha256 TEXT NOT NULL
                        REFERENCES sessions(registration_sha256),
                    ordinal INTEGER NOT NULL,
                    attempt_id TEXT NOT NULL,
                    status TEXT NOT NULL CHECK(status IN (
                        'RESERVED','STARTED','COMPLETED','FAILED','INTERRUPTED'
                    )),
                    created_at_utc TEXT NOT NULL,
                    settled_at_utc TEXT,
                    evidence_json TEXT,
                    PRIMARY KEY(registration_sha256, ordinal),
                    UNIQUE(registration_sha256, attempt_id),
                    CHECK(ordinal BETWEEN 1 AND 32)
                );
                CREATE TABLE IF NOT EXISTS events (
                    event_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    previous_sha256 TEXT NOT NULL,
                    event_json TEXT NOT NULL,
                    event_sha256 TEXT NOT NULL UNIQUE,
                    created_at_utc TEXT NOT NULL
                );
                CREATE TRIGGER IF NOT EXISTS events_no_update
                    BEFORE UPDATE ON events BEGIN
                        SELECT RAISE(ABORT, 'R4 evidence events are append-only');
                    END;
                CREATE TRIGGER IF NOT EXISTS events_no_delete
                    BEFORE DELETE ON events BEGIN
                        SELECT RAISE(ABORT, 'R4 evidence events are append-only');
                    END;
                """
            )
            connection.execute("PRAGMA journal_mode=WAL")
            connection.execute("PRAGMA synchronous=FULL")
            connection.execute("PRAGMA foreign_keys=ON")
            connection.execute("PRAGMA busy_timeout=15000")
            connection.commit()
        self.recover_interrupted()

    def _connect(self) -> sqlite3.Connection:
        connection = sqlite3.connect(
            self.path,
            timeout=15.0,
            isolation_level=None,
        )
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA busy_timeout=15000")
        connection.execute("PRAGMA synchronous=FULL")
        return connection

    @staticmethod
    def _verify_chain(connection: sqlite3.Connection) -> None:
        previous = "0" * 64
        rows = connection.execute(
            "SELECT event_id,previous_sha256,event_json,event_sha256 FROM events "
            "ORDER BY event_id"
        ).fetchall()
        for row in rows:
            if row["previous_sha256"] != previous:
                raise EvidenceChainError("R4 evidence chain previous-hash mismatch.")
            expected = hashlib.sha256(
                canonical_json_bytes(
                    {
                        "event_id": row["event_id"],
                        "previous_sha256": previous,
                        "event_json_bytes": row["event_json"],
                    }
                )
            ).hexdigest()
            if row["event_sha256"] != expected:
                raise EvidenceChainError("R4 evidence event hash mismatch.")
            previous = expected

    @staticmethod
    def _append_event(
        connection: sqlite3.Connection,
        event_type: str,
        registration_sha256: str,
        payload: dict[str, Any],
    ) -> None:
        last = connection.execute(
            "SELECT event_sha256 FROM events ORDER BY event_id DESC LIMIT 1"
        ).fetchone()
        previous = last["event_sha256"] if last else "0" * 64
        body = {
            "created_at_utc": _now(),
            "event_type": event_type,
            "registration_sha256": registration_sha256,
            "payload": payload,
        }
        event_id = int(
            connection.execute("SELECT COALESCE(MAX(event_id),0)+1 FROM events").fetchone()[0]
        )
        event_json = canonical_json_bytes(body).decode("ascii")
        digest = hashlib.sha256(
            canonical_json_bytes(
                {
                    "event_id": event_id,
                    "previous_sha256": previous,
                    "event_json_bytes": event_json,
                }
            )
        ).hexdigest()
        connection.execute(
            "INSERT INTO events(event_id,previous_sha256,event_json,event_sha256,created_at_utc) "
            "VALUES(?,?,?,?,?)",
            (
                event_id,
                previous,
                event_json,
                digest,
                body["created_at_utc"],
            ),
        )

    @contextmanager
    def _transaction(self):
        connection = self._connect()
        connection.execute("BEGIN IMMEDIATE")
        try:
            self._verify_chain(connection)
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def begin_run(self, *, registration_sha256: str, approval_id: str) -> None:
        if _SHA256.fullmatch(registration_sha256) is None:
            raise AttemptDenied("Registration digest is malformed.")
        if not isinstance(approval_id, str) or not re.fullmatch(
            r"[A-Za-z0-9_-]{16,96}", approval_id
        ):
            raise AttemptDenied("Approval identifier is malformed.")
        with self._transaction() as connection:
            existing = connection.execute(
                "SELECT 1 FROM sessions WHERE approval_id=? OR registration_sha256=?",
                (approval_id, registration_sha256),
            ).fetchone()
            if existing:
                raise DuplicateAuthorization("Approval or registration was already consumed.")
            connection.execute(
                "INSERT INTO sessions(registration_sha256,approval_id,state,created_at_utc) "
                "VALUES(?,?,'ACTIVE',?)",
                (registration_sha256, approval_id, _now()),
            )
            self._append_event(
                connection,
                "AUTHORIZATION_CONSUMED",
                registration_sha256,
                {"approval_id": approval_id, "max_attempts": MAX_ATTEMPTS},
            )

    def reserve_attempt(
        self,
        *,
        registration_sha256: str,
        attempt_id: str,
        ordinal: int,
    ) -> None:
        """Commit a unique attempt reservation before any worker launch."""
        if type(ordinal) is not int or not (1 <= ordinal <= MAX_ATTEMPTS):
            raise AttemptDenied("Attempt ordinal is outside the fixed 1..32 range.")
        if not isinstance(attempt_id, str) or not re.fullmatch(
            r"[A-Za-z0-9_-]{1,96}", attempt_id
        ):
            raise AttemptDenied("Attempt identifier is malformed.")
        with self._transaction() as connection:
            session = connection.execute(
                "SELECT state FROM sessions WHERE registration_sha256=?",
                (registration_sha256,),
            ).fetchone()
            if session is None or session["state"] != "ACTIVE":
                raise AttemptDenied("No active one-use authorization exists.")
            unresolved = connection.execute(
                "SELECT 1 FROM attempts WHERE registration_sha256=? "
                "AND status IN ('RESERVED','STARTED') LIMIT 1",
                (registration_sha256,),
            ).fetchone()
            if unresolved:
                raise AttemptDenied("An unsettled attempt prevents concurrent execution.")
            count = connection.execute(
                "SELECT COUNT(*) FROM attempts WHERE registration_sha256=?",
                (registration_sha256,),
            ).fetchone()[0]
            if ordinal != count + 1:
                raise AttemptDenied("Attempts must be reserved once, in registered order.")
            created = _now()
            connection.execute(
                "INSERT INTO attempts(registration_sha256,ordinal,attempt_id,status,created_at_utc) "
                "VALUES(?,?,?,'RESERVED',?)",
                (registration_sha256, ordinal, attempt_id, created),
            )
            self._append_event(
                connection,
                "ATTEMPT_RESERVED",
                registration_sha256,
                {"attempt_id": attempt_id, "ordinal": ordinal},
            )

    def mark_started(self, *, registration_sha256: str, ordinal: int) -> None:
        with self._transaction() as connection:
            cursor = connection.execute(
                "UPDATE attempts SET status='STARTED' WHERE registration_sha256=? "
                "AND ordinal=? AND status='RESERVED'",
                (registration_sha256, ordinal),
            )
            if cursor.rowcount != 1:
                raise AttemptDenied("Only an unstarted reservation may launch.")
            self._append_event(
                connection,
                "ATTEMPT_STARTED",
                registration_sha256,
                {"ordinal": ordinal},
            )

    def settle_attempt(
        self,
        *,
        registration_sha256: str,
        ordinal: int,
        status: str,
        evidence: dict[str, Any],
    ) -> None:
        if status not in {"COMPLETED", "FAILED", "INTERRUPTED"}:
            raise AttemptDenied("Unknown terminal attempt status.")
        safe_keys = {
            "exit_code",
            "exit_signal",
            "memory_peak_bytes",
            "memory_swap_peak_bytes",
            "memory_events",
            "cpu_stat",
            "cleanup",
            "failure_code",
        }
        if not isinstance(evidence, dict) or set(evidence) - safe_keys:
            raise AttemptDenied("Evidence must be bounded metadata without raw output.")
        required_keys = {
            "exit_code",
            "exit_signal",
            "memory_peak_bytes",
            "memory_swap_peak_bytes",
            "memory_events",
            "cpu_stat",
            "cleanup",
        }
        if not required_keys <= set(evidence):
            raise AttemptDenied("Exit, resource telemetry, and cleanup evidence are required.")
        if not isinstance(evidence["memory_events"], dict) or not isinstance(
            evidence["cpu_stat"], dict
        ):
            raise AttemptDenied("Resource telemetry must use structured counters.")
        if status == "COMPLETED":
            if (
                type(evidence["exit_code"]) is not int
                or evidence["exit_code"] != 0
                or evidence["exit_signal"] is not None
                or type(evidence["memory_peak_bytes"]) is not int
                or not (0 <= evidence["memory_peak_bytes"] <= 2_147_483_648)
                or type(evidence["memory_swap_peak_bytes"]) is not int
                or evidence["memory_swap_peak_bytes"] != 0
                or evidence["cleanup"] is not True
                or evidence["memory_events"].get("oom", 0) != 0
                or evidence["memory_events"].get("oom_kill", 0) != 0
            ):
                raise AttemptDenied("Completed attempt violates required exit or resource limits.")
        encoded = canonical_json_bytes(evidence).decode("ascii")
        if len(encoded) > 16_384:
            raise AttemptDenied("Attempt evidence exceeds its size limit.")
        with self._transaction() as connection:
            cursor = connection.execute(
                "UPDATE attempts SET status=?,settled_at_utc=?,evidence_json=? "
                "WHERE registration_sha256=? AND ordinal=? AND status='STARTED'",
                (status, _now(), encoded, registration_sha256, ordinal),
            )
            if cursor.rowcount != 1:
                raise AttemptDenied("Only a started attempt can be settled.")
            if status in {"FAILED", "INTERRUPTED"}:
                connection.execute(
                    "UPDATE sessions SET state=? WHERE registration_sha256=? AND state='ACTIVE'",
                    (status, registration_sha256),
                )
            else:
                count = connection.execute(
                    "SELECT COUNT(*) FROM attempts WHERE registration_sha256=?",
                    (registration_sha256,),
                ).fetchone()[0]
                if count == MAX_ATTEMPTS:
                    connection.execute(
                        "UPDATE sessions SET state='EXHAUSTED' "
                        "WHERE registration_sha256=? AND state='ACTIVE'",
                        (registration_sha256,),
                    )
            self._append_event(
                connection,
                f"ATTEMPT_{status}",
                registration_sha256,
                {"ordinal": ordinal, "evidence": evidence},
            )

    def abort(self, *, registration_sha256: str, reason_code: str) -> None:
        if not isinstance(reason_code, str) or not re.fullmatch(r"[a-z0-9_]{1,64}", reason_code):
            raise AttemptDenied("Abort reason must be a non-sensitive code.")
        with self._transaction() as connection:
            cursor = connection.execute(
                "UPDATE sessions SET state='ABORTED' WHERE registration_sha256=? "
                "AND state='ACTIVE'",
                (registration_sha256,),
            )
            if cursor.rowcount != 1:
                raise AttemptDenied("No active session can be aborted.")
            connection.execute(
                "UPDATE attempts SET status='INTERRUPTED',settled_at_utc=? "
                "WHERE registration_sha256=? AND status IN ('RESERVED','STARTED')",
                (_now(), registration_sha256),
            )
            self._append_event(
                connection,
                "SESSION_ABORTED",
                registration_sha256,
                {"reason_code": reason_code},
            )

    def recover_interrupted(self) -> int:
        """Close unsettled work after restart; never resume or retry it."""
        connection = self._connect()
        connection.execute("BEGIN IMMEDIATE")
        try:
            self._verify_chain(connection)
            sessions = connection.execute(
                "SELECT DISTINCT registration_sha256 FROM attempts "
                "WHERE status IN ('RESERVED','STARTED')"
            ).fetchall()
            recovered = 0
            for session in sessions:
                registration_sha256 = session["registration_sha256"]
                rows = connection.execute(
                    "SELECT ordinal,status FROM attempts WHERE registration_sha256=? "
                    "AND status IN ('RESERVED','STARTED') ORDER BY ordinal",
                    (registration_sha256,),
                ).fetchall()
                for row in rows:
                    connection.execute(
                        "UPDATE attempts SET status='INTERRUPTED',settled_at_utc=?,"
                        "evidence_json=? WHERE registration_sha256=? AND ordinal=?",
                        (
                            _now(),
                            canonical_json_bytes({"failure_code": "process_restart"}).decode("ascii"),
                            registration_sha256,
                            row["ordinal"],
                        ),
                    )
                    self._append_event(
                        connection,
                        "ATTEMPT_INTERRUPTED",
                        registration_sha256,
                        {"ordinal": row["ordinal"], "previous_status": row["status"],
                         "failure_code": "process_restart"},
                    )
                    recovered += 1
                connection.execute(
                    "UPDATE sessions SET state='INTERRUPTED' WHERE registration_sha256=? "
                    "AND state='ACTIVE'",
                    (registration_sha256,),
                )
            connection.commit()
            return recovered
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def snapshot(self, registration_sha256: str) -> dict[str, Any]:
        with closing(self._connect()) as connection:
            self._verify_chain(connection)
            session = connection.execute(
                "SELECT * FROM sessions WHERE registration_sha256=?",
                (registration_sha256,),
            ).fetchone()
            if session is None:
                raise AttemptDenied("Registration is not present in the ledger.")
            attempts = connection.execute(
                "SELECT ordinal,attempt_id,status,created_at_utc,settled_at_utc,evidence_json "
                "FROM attempts WHERE registration_sha256=? ORDER BY ordinal",
                (registration_sha256,),
            ).fetchall()
            return {
                "registration_sha256": registration_sha256,
                "approval_id": session["approval_id"],
                "state": session["state"],
                "reserved_count": len(attempts),
                "settled_count": sum(
                    row["status"] in {"COMPLETED", "FAILED", "INTERRUPTED"}
                    for row in attempts
                ),
                "attempts": [
                    {
                        "ordinal": row["ordinal"],
                        "attempt_id": row["attempt_id"],
                        "status": row["status"],
                        "created_at_utc": row["created_at_utc"],
                        "settled_at_utc": row["settled_at_utc"],
                        "evidence": json.loads(row["evidence_json"])
                        if row["evidence_json"] else None,
                    }
                    for row in attempts
                ],
                "events": connection.execute("SELECT COUNT(*) FROM events").fetchone()[0],
                "tamper_evident_chain_valid": True,
                "tamper_proof": False,
            }

    def events(self) -> list[dict[str, Any]]:
        with closing(self._connect()) as connection:
            self._verify_chain(connection)
            rows = connection.execute(
                "SELECT event_id,previous_sha256,event_json,event_sha256 FROM events "
                "ORDER BY event_id"
            ).fetchall()
            return [
                {
                    "event_id": row["event_id"],
                    "previous_sha256": row["previous_sha256"],
                    "event": json.loads(row["event_json"]),
                    "event_sha256": row["event_sha256"],
                }
                for row in rows
            ]

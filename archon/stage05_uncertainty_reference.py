"""Synthetic-only reference contracts for Stage 05 cumulative uncertainty.

This module is separate from neural weights, model inference, training, Anchor
state, and production authorization. It supplies restricted canonical hashing,
an integer-tick uncertainty gate, hash-linked receipts, and deterministic
reconstruction of a toy snapshot from its immutable base. It is not a durable
ledger or a trusted approval mechanism.
"""
from __future__ import annotations

from dataclasses import dataclass
import hashlib
import json
import re
from typing import Any, Sequence


SCHEMA = "archon.stage05.synthetic-reference.v0.1"
INSTANCE = "stage05-scalar-uncertainty-fixture"
MAX_SAFE_INTEGER = (1 << 53) - 1
MAX_EVENTS = 128
DEFAULT_BASE_TICKS = 420_000
DEFAULT_UNCERTAINTY_CAP_TICKS = 5_000
_HEX_DIGEST = re.compile(r"sha256:[0-9a-f]{64}\Z")
_ID = re.compile(r"[A-Za-z0-9._-]{1,64}\Z")


class ContractError(ValueError):
    """A synthetic record or transition violates the frozen contract."""


class SnapshotQuarantined(ContractError):
    """A snapshot cannot be safely reconstructed from the pinned base."""


@dataclass(frozen=True)
class GateResult:
    passed: bool
    reason: str | None
    active_u_delta: int
    proposed_u_delta: int
    candidate_u_delta: int | None
    max_allowed_u_delta: int
    candidate_ids: tuple[str, ...]


def _validate_json_value(value: Any, path: str = "$") -> None:
    if value is None or type(value) is bool:
        return
    if type(value) is int:
        if not -MAX_SAFE_INTEGER <= value <= MAX_SAFE_INTEGER:
            raise ContractError(f"{path}: integer exceeds the safe range")
        return
    if isinstance(value, str):
        try:
            value.encode("ascii")
        except UnicodeEncodeError as exc:
            raise ContractError(f"{path}: strings must be ASCII") from exc
        if any(ord(char) < 0x20 or ord(char) == 0x7F for char in value):
            raise ContractError(f"{path}: control characters are not allowed")
        return
    if isinstance(value, list):
        for index, item in enumerate(value):
            _validate_json_value(item, f"{path}[{index}]")
        return
    if isinstance(value, dict):
        for key, item in value.items():
            if not isinstance(key, str):
                raise ContractError(f"{path}: object keys must be strings")
            _validate_json_value(key, f"{path}.<key>")
            _validate_json_value(item, f"{path}.{key}")
        return
    raise ContractError(f"{path}: unsupported JSON value")


def _reject_raw_or_sensitive_fields(value: Any, path: str = "$") -> None:
    forbidden = {
        "prompt", "rawprompt", "rawprompts", "rawoutput", "rawoutputs",
        "completion", "rawcompletion", "modeloutput", "credential",
    }
    if isinstance(value, dict):
        for key, item in value.items():
            if key.replace("_", "").lower() in forbidden:
                raise ContractError(f"{path}.{key}: raw or sensitive content is not allowed")
            _reject_raw_or_sensitive_fields(item, f"{path}.{key}")
    elif isinstance(value, list):
        for index, item in enumerate(value):
            _reject_raw_or_sensitive_fields(item, f"{path}[{index}]")


def canonical_json_bytes(value: Any) -> bytes:
    """Serialize the proposal's restricted ASCII/safe-integer canonical subset."""
    _validate_json_value(value)
    return json.dumps(
        value,
        ensure_ascii=True,
        allow_nan=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("ascii")


def _unique_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ContractError(f"duplicate object key: {key}")
        result[key] = value
    return result


def _parse_int(lexeme: str) -> int:
    if lexeme == "-0":
        raise ContractError("negative zero is not canonical")
    value = int(lexeme, 10)
    if not -MAX_SAFE_INTEGER <= value <= MAX_SAFE_INTEGER:
        raise ContractError("integer exceeds the safe range")
    return value


def _reject_number(lexeme: str) -> Any:
    raise ContractError(f"non-integer numeric lexeme is not allowed: {lexeme}")


def parse_restricted_json(raw: bytes) -> Any:
    """Parse strict UTF-8 JSON while rejecting duplicate keys and floats."""
    try:
        text = raw.decode("utf-8", errors="strict")
        value = json.loads(
            text,
            object_pairs_hook=_unique_object,
            parse_int=_parse_int,
            parse_float=_reject_number,
            parse_constant=_reject_number,
        )
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ContractError("record is not valid UTF-8 JSON") from exc
    _validate_json_value(value)
    return value


def domain_digest(record_type: str, value: Any, *, omit: str | None = None) -> str:
    if not _ID.fullmatch(record_type):
        raise ContractError("record type is invalid")
    if omit is not None:
        if not isinstance(value, dict) or omit not in value:
            raise ContractError("omitted digest field is missing")
        value = {key: item for key, item in value.items() if key != omit}
    prefix = f"archon.stage05.v0.2:{record_type}\n".encode("ascii")
    return "sha256:" + hashlib.sha256(prefix + canonical_json_bytes(value)).hexdigest()


def _safe_ticks(value: Any, label: str) -> int:
    if type(value) is not int or not -MAX_SAFE_INTEGER <= value <= MAX_SAFE_INTEGER:
        raise ContractError(f"{label} must be a safe integer tick count")
    return value


def create_patch(
    patch_id: str,
    *,
    w_before: int,
    w_after: int,
    u_before: int,
    u_after: int,
) -> dict[str, Any]:
    if not isinstance(patch_id, str) or not _ID.fullmatch(patch_id):
        raise ContractError("patch ID must be 1–64 ASCII identifier characters")
    before = _safe_ticks(w_before, "wBefore")
    after = _safe_ticks(w_after, "wAfter")
    bound_before = _safe_ticks(u_before, "uBefore")
    bound_after = _safe_ticks(u_after, "uAfter")
    if bound_before < 0 or bound_after < 0:
        raise ContractError("absolute uncertainty bounds cannot be negative")
    delta = after - before
    u_delta = bound_before + bound_after
    if not -MAX_SAFE_INTEGER <= delta <= MAX_SAFE_INTEGER or u_delta > MAX_SAFE_INTEGER:
        raise ContractError("derived tick arithmetic exceeds the safe integer range")
    body: dict[str, Any] = {
        "schema": SCHEMA,
        "instance": INSTANCE,
        "patchId": patch_id,
        "targetWeightId": "toy.w0",
        "wBefore": before,
        "wAfter": after,
        "delta": delta,
        "uBefore": bound_before,
        "uAfter": bound_after,
        "uDelta": u_delta,
        "boundSource": "synthetic-absolute-bound",
    }
    body["artifactDigest"] = domain_digest("artifact", body)
    return body


def validate_patch(patch: dict[str, Any]) -> dict[str, Any]:
    fields = {
        "schema", "instance", "patchId", "targetWeightId", "wBefore",
        "wAfter", "delta", "uBefore", "uAfter", "uDelta", "boundSource",
        "artifactDigest",
    }
    if not isinstance(patch, dict) or set(patch) != fields:
        raise ContractError("patch fields are missing or unknown")
    if patch["schema"] != SCHEMA or patch["instance"] != INSTANCE:
        raise ContractError("patch schema or instance is unsupported")
    if patch["targetWeightId"] != "toy.w0" or patch["boundSource"] != "synthetic-absolute-bound":
        raise ContractError("patch scope or uncertainty provenance is unsupported")
    if not isinstance(patch["patchId"], str) or not _ID.fullmatch(patch["patchId"]):
        raise ContractError("patch ID is invalid")
    before = _safe_ticks(patch["wBefore"], "wBefore")
    after = _safe_ticks(patch["wAfter"], "wAfter")
    delta = _safe_ticks(patch["delta"], "delta")
    u_before = _safe_ticks(patch["uBefore"], "uBefore")
    u_after = _safe_ticks(patch["uAfter"], "uAfter")
    u_delta = _safe_ticks(patch["uDelta"], "uDelta")
    if min(u_before, u_after, u_delta) < 0 or after - before != delta or u_before + u_after != u_delta:
        raise ContractError("patch delta or uncertainty arithmetic is inconsistent")
    digest = patch["artifactDigest"]
    if not isinstance(digest, str) or not _HEX_DIGEST.fullmatch(digest):
        raise ContractError("patch artifact digest is malformed")
    if digest != domain_digest("artifact", patch, omit="artifactDigest"):
        raise ContractError("patch artifact digest mismatch")
    return dict(patch)


def uncertainty_gate(
    active_patches: Sequence[dict[str, Any]],
    proposed_patch: dict[str, Any],
    *,
    max_allowed_u_delta: int = DEFAULT_UNCERTAINTY_CAP_TICKS,
) -> GateResult:
    cap = _safe_ticks(max_allowed_u_delta, "maxAllowedUDelta")
    if cap < 0:
        raise ContractError("uncertainty ceiling cannot be negative")
    active = [validate_patch(item) for item in active_patches]
    proposed = validate_patch(proposed_patch)
    active_ids = [item["patchId"] for item in active]
    if active_ids != sorted(active_ids) or len(set(active_ids)) != len(active_ids):
        raise ContractError("active patches must be unique and sorted by patch ID")
    if len(active) >= 16:
        raise ContractError("candidate set exceeds the fixture patch limit")
    if proposed["patchId"] in active_ids:
        raise ContractError("candidate patch ID is already active")
    if any(abs(item["delta"]) <= item["uDelta"] for item in active):
        raise ContractError("active patch history contains an individually invalid patch")
    if active and (
        active[0]["wBefore"] != DEFAULT_BASE_TICKS
        or any(active[index]["wAfter"] != active[index + 1]["wBefore"] for index in range(len(active) - 1))
    ):
        raise ContractError("active patches do not form a continuous scalar history")
    if active_ids and proposed["patchId"] <= active_ids[-1]:
        raise ContractError("candidate patch must follow active IDs in canonical order")
    current_weight = active[-1]["wAfter"] if active else DEFAULT_BASE_TICKS
    if proposed["wBefore"] != current_weight:
        raise ContractError("proposed patch is not based on the current active state")

    active_u = sum(item["uDelta"] for item in active)
    proposed_u = proposed["uDelta"]
    candidate_u = active_u + proposed_u
    if candidate_u > MAX_SAFE_INTEGER:
        raise ContractError("cumulative uncertainty exceeds the safe integer range")
    reason = None
    if abs(proposed["delta"]) <= proposed_u:
        reason = "PATCH_DELTA_NOT_GREATER_THAN_UNCERTAINTY"
    elif candidate_u > cap:
        reason = "CUMULATIVE_UNCERTAINTY_EXCEEDED"
    return GateResult(
        passed=reason is None,
        reason=reason,
        active_u_delta=active_u,
        proposed_u_delta=proposed_u,
        candidate_u_delta=candidate_u,
        max_allowed_u_delta=cap,
        candidate_ids=tuple(sorted((*active_ids, proposed["patchId"]))),
    )


def base_digest(weight_ticks: int = DEFAULT_BASE_TICKS) -> str:
    return domain_digest("base", {"weightTicks": _safe_ticks(weight_ticks, "weightTicks")})


def create_snapshot(
    patches: Sequence[dict[str, Any]],
    *,
    weight_ticks: int = DEFAULT_BASE_TICKS,
) -> dict[str, Any]:
    base = _safe_ticks(weight_ticks, "weightTicks")
    active = [validate_patch(item) for item in patches]
    ids = [item["patchId"] for item in active]
    if len(active) > 16 or ids != sorted(ids) or len(set(ids)) != len(ids):
        raise ContractError("snapshot patches must be unique and sorted")
    current = base
    total_u = 0
    for patch in active:
        if patch["wBefore"] != current:
            raise ContractError("snapshot patch history is discontinuous")
        if abs(patch["delta"]) <= patch["uDelta"]:
            raise ContractError("snapshot contains a patch that fails its individual gate")
        total_u += patch["uDelta"]
        if total_u > DEFAULT_UNCERTAINTY_CAP_TICKS:
            raise ContractError("snapshot cumulative uncertainty exceeds its fixture cap")
        current = patch["wAfter"]
    body: dict[str, Any] = {
        "schema": SCHEMA,
        "instance": INSTANCE,
        "baseWeightTicks": base,
        "baseWeightsSha256": base_digest(base),
        "activePatchDigests": [item["artifactDigest"] for item in active],
        "weightTicks": current,
    }
    body["snapshotDigest"] = domain_digest("proof", body)
    return body


def restore_snapshot(
    snapshot: dict[str, Any],
    *,
    immutable_base_ticks: int,
    artifacts: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Rebuild from the verified base; never subtract a delta from current state."""
    try:
        expected_base = base_digest(immutable_base_ticks)
        expected_keys = {
            "schema", "instance", "baseWeightTicks", "baseWeightsSha256",
            "activePatchDigests", "weightTicks", "snapshotDigest",
        }
        if not isinstance(snapshot, dict) or set(snapshot) != expected_keys:
            raise ContractError("snapshot fields are missing or unknown")
        if (
            snapshot["schema"] != SCHEMA
            or snapshot["instance"] != INSTANCE
            or snapshot["baseWeightTicks"] != immutable_base_ticks
            or snapshot["baseWeightsSha256"] != expected_base
        ):
            raise ContractError("snapshot base identity mismatch")
        if snapshot["snapshotDigest"] != domain_digest("proof", snapshot, omit="snapshotDigest"):
            raise ContractError("snapshot digest mismatch")
        refs = snapshot["activePatchDigests"]
        if not isinstance(refs, list) or len(refs) > 16:
            raise ContractError("snapshot patch references are malformed or over limit")
        selected: list[dict[str, Any]] = []
        for digest in refs:
            if not isinstance(digest, str) or not _HEX_DIGEST.fullmatch(digest):
                raise ContractError("snapshot patch reference is malformed")
            if digest not in artifacts:
                raise ContractError("snapshot patch artifact is missing")
            item = validate_patch(artifacts[digest])
            if item["artifactDigest"] != digest:
                raise ContractError("snapshot patch artifact identity mismatch")
            selected.append(item)
        ids = [item["patchId"] for item in selected]
        if ids != sorted(ids) or len(set(ids)) != len(ids):
            raise ContractError("snapshot patch references are not canonical")
        current = immutable_base_ticks
        total_u = 0
        for item in selected:
            if item["wBefore"] != current:
                raise ContractError("snapshot patch history cannot be replayed")
            if abs(item["delta"]) <= item["uDelta"]:
                raise ContractError("snapshot contains a patch that fails its individual gate")
            total_u += item["uDelta"]
            if total_u > DEFAULT_UNCERTAINTY_CAP_TICKS:
                raise ContractError("snapshot cumulative uncertainty exceeds its fixture cap")
            current = item["wAfter"]
        if snapshot["weightTicks"] != current:
            raise ContractError("snapshot weight differs from replayed patches")
        return {
            "baseWeightTicks": immutable_base_ticks,
            "baseWeightsSha256": expected_base,
            "activePatchIds": ids,
            "weightTicks": current,
            "baseWeightsModified": False,
        }
    except (ContractError, TypeError, KeyError) as exc:
        raise SnapshotQuarantined(str(exc)) from exc


def create_event(
    sequence: int,
    action: str,
    ledger_head: str | None,
    payload: dict[str, Any],
) -> dict[str, Any]:
    if type(sequence) is not int or not 1 <= sequence <= MAX_EVENTS:
        raise ContractError("event sequence is outside the fixture limit")
    actions = {"OPEN", "PROOF_CHECK", "ACTIVATE", "REJECT", "ROLLBACK", "QUARANTINE"}
    if action not in actions:
        raise ContractError("event action is not supported by this synthetic reference")
    if ledger_head is not None and not _HEX_DIGEST.fullmatch(ledger_head):
        raise ContractError("ledger head is malformed")
    if not isinstance(payload, dict):
        raise ContractError("event payload must be an object")
    _validate_json_value(payload)
    _reject_raw_or_sensitive_fields(payload)
    body: dict[str, Any] = {
        "schema": SCHEMA,
        "instance": INSTANCE,
        "sequence": sequence,
        "action": action,
        "ledgerHead": ledger_head,
        "payload": payload,
    }
    body["eventId"] = domain_digest("event", body)
    return body


def verify_event_chain(
    events: Sequence[dict[str, Any]],
    *,
    expected_head: str | None = None,
) -> str | None:
    if not isinstance(events, (list, tuple)) or len(events) > MAX_EVENTS:
        raise ContractError("event chain is malformed or exceeds the fixture limit")
    previous: str | None = None
    actions = {"OPEN", "PROOF_CHECK", "ACTIVATE", "REJECT", "ROLLBACK", "QUARANTINE"}
    keys = {"schema", "instance", "sequence", "action", "ledgerHead", "payload", "eventId"}
    for index, event in enumerate(events, start=1):
        if not isinstance(event, dict) or set(event) != keys:
            raise ContractError("event fields are missing or unknown")
        if (
            event["schema"] != SCHEMA
            or event["instance"] != INSTANCE
            or event["sequence"] != index
            or event["ledgerHead"] != previous
            or event["action"] not in actions
            or not isinstance(event["payload"], dict)
        ):
            raise ContractError("event sequence or parent head is invalid")
        _validate_json_value(event["payload"])
        _reject_raw_or_sensitive_fields(event["payload"])
        if event["eventId"] != domain_digest("event", event, omit="eventId"):
            raise ContractError("event digest mismatch")
        previous = event["eventId"]
    if expected_head is not None and previous != expected_head:
        raise ContractError("event chain head differs from the externally expected head")
    return previous


def make_contract_evidence(
    *,
    registration_sha256: str,
    fixture_sha256: str,
    policy_sha256: str,
    events: Sequence[dict[str, Any]],
) -> dict[str, Any]:
    for label, value in (
        ("registration", registration_sha256),
        ("fixture", fixture_sha256),
        ("policy", policy_sha256),
    ):
        if not isinstance(value, str) or not re.fullmatch(r"[0-9a-f]{64}", value):
            raise ContractError(f"{label} SHA-256 must be a lowercase hex digest")
    head = verify_event_chain(events)
    record: dict[str, Any] = {
        "schema": SCHEMA,
        "recordType": "synthetic-contract-evidence",
        "registrationSha256": registration_sha256,
        "fixtureSha256": fixture_sha256,
        "policySha256": policy_sha256,
        "eventCount": len(events),
        "eventHead": head,
        "optimizerSteps": 0,
        "inferenceCalls": 0,
        "heldoutAccessed": False,
        "rawPromptsStored": False,
        "rawOutputsStored": False,
        "energyJoules": None,
        "physicalValidation": False,
    }
    record["recordDigest"] = domain_digest("proof", record)
    return record

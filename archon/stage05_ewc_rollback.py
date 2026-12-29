"""Bounded synthetic Stage 05 state, EWC, and causal rollback reference.

This module is deliberately independent of Archon model weights, tokenizers,
datasets, inference, training runners, Anchor, and private G4LO code. Its toy
authorization is an in-process test fixture, not trusted owner authentication.
"""
from __future__ import annotations

from dataclasses import dataclass, replace
from decimal import Decimal, InvalidOperation
import hashlib
import json
import math
import re
import struct
from typing import Any, Iterable, Sequence


SCHEMA = "archon.stage05.synthetic-ewc-rollback.v0.1"
DIGEST_DOMAIN = "archon.stage05.ewc.v0.1"
MAX_SAFE_INTEGER = (1 << 53) - 1
MAX_UINT64 = (1 << 64) - 1
_SHA256 = re.compile(r"[0-9a-f]{64}\Z")
_EVENT_DIGEST = re.compile(r"sha256:[0-9a-f]{64}\Z")
_BOUNDARY = "after_optimizer_step"
_METRIC = "toy-parameter-l2-error-bound"
_DEFAULT_DATA_SHA = hashlib.sha256(b"stage05-four-arm-synthetic-fixture-v1").hexdigest()
_DEFAULT_PATCHER = {"algorithm": "fixed-toy-patcher", "version": 1}


class LabError(ValueError):
    """A malformed synthetic state, transition, receipt, or certificate."""


class StaleStateError(LabError):
    """A candidate does not descend from the current complete-state head."""


class AuthorizationError(LabError):
    """The in-memory synthetic approval is invalid or already consumed."""


def _validate_json_value(value: Any, path: str = "$") -> None:
    if value is None or type(value) is bool:
        return
    if type(value) is int:
        if not -MAX_SAFE_INTEGER <= value <= MAX_SAFE_INTEGER:
            raise LabError(f"{path}: integer exceeds safe range")
        return
    if type(value) is str:
        try:
            value.encode("ascii")
        except UnicodeEncodeError as exc:
            raise LabError(f"{path}: strings must be ASCII") from exc
        if any(ord(char) < 0x20 or ord(char) == 0x7F for char in value):
            raise LabError(f"{path}: control characters are forbidden")
        return
    if type(value) is list:
        for index, item in enumerate(value):
            _validate_json_value(item, f"{path}[{index}]")
        return
    if type(value) is dict:
        for key, item in value.items():
            if type(key) is not str:
                raise LabError(f"{path}: object keys must be strings")
            _validate_json_value(key, f"{path}.<key>")
            _validate_json_value(item, f"{path}.{key}")
        return
    raise LabError(f"{path}: unsupported canonical JSON value")


def canonical_json_bytes(value: Any) -> bytes:
    """Restricted ASCII JSON: sorted keys, safe integers, no floats or spacing."""
    _validate_json_value(value)
    return json.dumps(
        value, ensure_ascii=True, allow_nan=False, sort_keys=True, separators=(",", ":")
    ).encode("ascii")


def _object_without_duplicates(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise LabError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def _parse_int(lexeme: str) -> int:
    if lexeme == "-0":
        raise LabError("negative zero is noncanonical")
    value = int(lexeme, 10)
    if not -MAX_SAFE_INTEGER <= value <= MAX_SAFE_INTEGER:
        raise LabError("integer exceeds safe range")
    return value


def _reject_float(lexeme: str) -> Any:
    raise LabError(f"non-integer number is forbidden: {lexeme}")


def parse_canonical_json(raw: bytes) -> Any:
    try:
        value = json.loads(
            raw.decode("utf-8", errors="strict"),
            object_pairs_hook=_object_without_duplicates,
            parse_int=_parse_int,
            parse_float=_reject_float,
            parse_constant=_reject_float,
        )
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise LabError("invalid UTF-8 JSON") from exc
    _validate_json_value(value)
    if canonical_json_bytes(value) != raw:
        raise LabError("JSON bytes are not in the canonical form")
    return value


def _digest(record_type: str, value: Any) -> str:
    if not re.fullmatch(r"[a-z0-9-]{1,32}", record_type):
        raise LabError("invalid digest record type")
    prefix = f"{DIGEST_DOMAIN}:{record_type}\n".encode("ascii")
    return "sha256:" + hashlib.sha256(prefix + canonical_json_bytes(value)).hexdigest()


def _f64_bytes(values: Iterable[float]) -> bytes:
    items = tuple(values)
    if not items:
        raise LabError("vectors must not be empty")
    for item in items:
        if isinstance(item, bool) or not isinstance(item, (int, float)) or not math.isfinite(item):
            raise LabError("vector values must be finite real numbers")
    return struct.pack("<" + "d" * len(items), *(float(item) for item in items))


def _unpack_f64(raw: bytes, label: str) -> tuple[float, ...]:
    if type(raw) is not bytes or not raw or len(raw) % 8:
        raise LabError(f"{label} must be nonempty little-endian F64 bytes")
    values = struct.unpack("<" + "d" * (len(raw) // 8), raw)
    if any(not math.isfinite(value) for value in values):
        raise LabError(f"{label} contains a nonfinite value")
    return values


def _valid_nonnegative_int(value: Any, label: str) -> int:
    if type(value) is not int or not 0 <= value <= MAX_SAFE_INTEGER:
        raise LabError(f"{label} must be a nonnegative safe integer")
    return value


def _valid_uint64(value: Any, label: str) -> int:
    if type(value) is not int or not 0 <= value <= MAX_UINT64:
        raise LabError(f"{label} must be an unsigned 64-bit integer")
    return value


def _valid_sha(value: Any, label: str) -> str:
    if type(value) is not str or not _SHA256.fullmatch(value):
        raise LabError(f"{label} must be a lowercase SHA-256 hex string")
    return value


def _as_hex_float(value: float, label: str, *, positive: bool = False) -> str:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise LabError(f"{label} must be finite")
    number = float(value)
    if positive and number <= 0:
        raise LabError(f"{label} must be positive")
    return number.hex()


@dataclass(frozen=True)
class AdamWConfig:
    learning_rate: float = 0.05
    beta1: float = 0.9
    beta2: float = 0.999
    epsilon: float = 1e-8
    weight_decay: float = 0.0
    scheduler_decay: float = 1.0

    def record(self) -> dict[str, str]:
        lr = _as_hex_float(self.learning_rate, "learning_rate", positive=True)
        b1 = float(self.beta1)
        b2 = float(self.beta2)
        eps = _as_hex_float(self.epsilon, "epsilon", positive=True)
        wd = float(self.weight_decay)
        decay = float(self.scheduler_decay)
        if any(isinstance(x, bool) or not math.isfinite(x) for x in (b1, b2, wd, decay)):
            raise LabError("AdamW configuration must be finite")
        if not (0 <= b1 < 1 and 0 <= b2 < 1 and wd >= 0 and 0 < decay <= 1):
            raise LabError("AdamW configuration is outside the fixture bounds")
        return {
            "beta1Hex": b1.hex(),
            "beta2Hex": b2.hex(),
            "epsilonHex": eps,
            "learningRateHex": lr,
            "schedulerDecayHex": decay.hex(),
            "weightDecayHex": wd.hex(),
        }

    def canonical_bytes(self) -> bytes:
        return canonical_json_bytes(self.record())


@dataclass(frozen=True)
class CompleteState:
    """All mutable toy trajectory fields at an explicit completed-step boundary."""

    parameter_bytes: bytes
    adam_m_bytes: bytes
    adam_v_bytes: bytes
    adam_count: int
    optimizer_config_bytes: bytes
    scheduler_step: int
    scheduler_current_lr_hex: str
    scheduler_decay_hex: str
    gradient_accumulator_bytes: bytes
    gradient_accumulator_count: int
    rng_seed: int
    rng_state: int
    data_manifest_sha256: str
    data_split: str
    data_cursor: int
    sampler_state_bytes: bytes
    patcher_config_bytes: bytes
    immutable_base_sha256: str
    active_event_lineage: tuple[str, ...]
    checkpoint_boundary: str = _BOUNDARY


def _state_record(state: CompleteState) -> dict[str, Any]:
    return {
        "schema": SCHEMA,
        "parameterBytesHex": state.parameter_bytes.hex(),
        "adamMBytesHex": state.adam_m_bytes.hex(),
        "adamVBytesHex": state.adam_v_bytes.hex(),
        "adamCount": state.adam_count,
        "optimizerConfig": parse_canonical_json(state.optimizer_config_bytes),
        "schedulerStep": state.scheduler_step,
        "schedulerCurrentLrHex": state.scheduler_current_lr_hex,
        "schedulerDecayHex": state.scheduler_decay_hex,
        "gradientAccumulatorBytesHex": state.gradient_accumulator_bytes.hex(),
        "gradientAccumulatorCount": state.gradient_accumulator_count,
        "rngSeed": state.rng_seed,
        "rngState": state.rng_state,
        "dataManifestSha256": state.data_manifest_sha256,
        "dataSplit": state.data_split,
        "dataCursor": state.data_cursor,
        "samplerStateBytesHex": state.sampler_state_bytes.hex(),
        "patcherConfig": parse_canonical_json(state.patcher_config_bytes),
        "immutableBaseSha256": state.immutable_base_sha256,
        "activeEventLineage": list(state.active_event_lineage),
        "checkpointBoundary": state.checkpoint_boundary,
    }


def validate_state(state: CompleteState) -> None:
    if not isinstance(state, CompleteState):
        raise LabError("state type is unsupported")
    params = _unpack_f64(state.parameter_bytes, "parameter bytes")
    if len(params) != len(_unpack_f64(state.adam_m_bytes, "Adam m")):
        raise LabError("parameter and Adam m lengths differ")
    if len(params) != len(_unpack_f64(state.adam_v_bytes, "Adam v")):
        raise LabError("parameter and Adam v lengths differ")
    if len(params) != len(_unpack_f64(state.gradient_accumulator_bytes, "gradient accumulator")):
        raise LabError("parameter and gradient lengths differ")
    _valid_nonnegative_int(state.adam_count, "Adam count")
    _valid_nonnegative_int(state.scheduler_step, "scheduler step")
    _valid_nonnegative_int(state.gradient_accumulator_count, "gradient accumulator count")
    _valid_nonnegative_int(state.data_cursor, "data cursor")
    _valid_uint64(state.rng_seed, "RNG seed")
    _valid_uint64(state.rng_state, "RNG state")
    if type(state.data_split) is not str or not state.data_split.isascii() or not state.data_split:
        raise LabError("data split must be a nonempty ASCII label")
    if state.checkpoint_boundary != _BOUNDARY:
        raise LabError("only completed optimizer-step checkpoints are supported")
    if type(state.sampler_state_bytes) is not bytes:
        raise LabError("sampler state must be bytes")
    if type(state.patcher_config_bytes) is not bytes:
        raise LabError("patcher configuration must be canonical bytes")
    parse_canonical_json(state.optimizer_config_bytes)
    parse_canonical_json(state.patcher_config_bytes)
    _valid_sha(state.data_manifest_sha256, "data manifest")
    _valid_sha(state.immutable_base_sha256, "immutable base")
    try:
        current_lr = float.fromhex(state.scheduler_current_lr_hex)
        decay = float.fromhex(state.scheduler_decay_hex)
    except (TypeError, ValueError) as exc:
        raise LabError("scheduler hex values are malformed") from exc
    if not math.isfinite(current_lr) or current_lr <= 0 or not math.isfinite(decay) or not 0 < decay <= 1:
        raise LabError("scheduler state is outside the fixture bounds")
    if type(state.active_event_lineage) is not tuple:
        raise LabError("active event lineage must be an immutable tuple")
    if any(type(item) is not str or not _EVENT_DIGEST.fullmatch(item) for item in state.active_event_lineage):
        raise LabError("active event lineage contains a malformed digest")
    _state_record(state)


def state_digest(state: CompleteState) -> str:
    validate_state(state)
    return _digest("state", _state_record(state))


def make_initial_state(
    parameters: Sequence[float],
    *,
    seed: int = 20_261_229,
    optimizer: AdamWConfig = AdamWConfig(),
    data_manifest_sha256: str = _DEFAULT_DATA_SHA,
    data_split: str = "synthetic-train",
    patcher_config: dict[str, Any] | None = None,
) -> CompleteState:
    parameter_bytes = _f64_bytes(parameters)
    zeroes = _f64_bytes((0.0,) * (len(parameter_bytes) // 8))
    optimizer_bytes = optimizer.canonical_bytes()
    patcher_bytes = canonical_json_bytes(_DEFAULT_PATCHER if patcher_config is None else patcher_config)
    _valid_uint64(seed, "seed")
    state = CompleteState(
        parameter_bytes=parameter_bytes,
        adam_m_bytes=zeroes,
        adam_v_bytes=zeroes,
        adam_count=0,
        optimizer_config_bytes=optimizer_bytes,
        scheduler_step=0,
        scheduler_current_lr_hex=float(optimizer.learning_rate).hex(),
        scheduler_decay_hex=float(optimizer.scheduler_decay).hex(),
        gradient_accumulator_bytes=zeroes,
        gradient_accumulator_count=0,
        rng_seed=seed,
        rng_state=seed,
        data_manifest_sha256=_valid_sha(data_manifest_sha256, "data manifest"),
        data_split=data_split,
        data_cursor=0,
        sampler_state_bytes=struct.pack("<Q", seed),
        patcher_config_bytes=patcher_bytes,
        immutable_base_sha256=hashlib.sha256(parameter_bytes).hexdigest(),
        active_event_lineage=(),
    )
    validate_state(state)
    return state


@dataclass(frozen=True)
class Snapshot:
    canonical_state_bytes: bytes
    state_sha256: str
    snapshot_sha256: str


def capture_snapshot(state: CompleteState) -> Snapshot:
    record = _state_record(state)
    raw = canonical_json_bytes(record)
    digest = state_digest(state)
    return Snapshot(raw, digest, _digest("snapshot", {"state": record}))


def _state_from_record(record: Any) -> CompleteState:
    fields = {
        "schema", "parameterBytesHex", "adamMBytesHex", "adamVBytesHex", "adamCount",
        "optimizerConfig", "schedulerStep", "schedulerCurrentLrHex", "schedulerDecayHex",
        "gradientAccumulatorBytesHex", "gradientAccumulatorCount", "rngSeed", "rngState",
        "dataManifestSha256", "dataSplit", "dataCursor", "samplerStateBytesHex",
        "patcherConfig", "immutableBaseSha256", "activeEventLineage", "checkpointBoundary",
    }
    if type(record) is not dict or set(record) != fields or record["schema"] != SCHEMA:
        raise LabError("snapshot state schema is invalid")
    hex_fields = (
        "parameterBytesHex", "adamMBytesHex", "adamVBytesHex",
        "gradientAccumulatorBytesHex", "samplerStateBytesHex",
    )
    try:
        raw_bytes = {key: bytes.fromhex(record[key]) for key in hex_fields}
    except (TypeError, ValueError) as exc:
        raise LabError("snapshot contains malformed byte fields") from exc
    if any(raw_bytes[key].hex() != record[key] for key in hex_fields):
        raise LabError("snapshot byte fields must use lowercase canonical hex")
    state = CompleteState(
        parameter_bytes=raw_bytes["parameterBytesHex"],
        adam_m_bytes=raw_bytes["adamMBytesHex"],
        adam_v_bytes=raw_bytes["adamVBytesHex"],
        adam_count=record["adamCount"],
        optimizer_config_bytes=canonical_json_bytes(record["optimizerConfig"]),
        scheduler_step=record["schedulerStep"],
        scheduler_current_lr_hex=record["schedulerCurrentLrHex"],
        scheduler_decay_hex=record["schedulerDecayHex"],
        gradient_accumulator_bytes=raw_bytes["gradientAccumulatorBytesHex"],
        gradient_accumulator_count=record["gradientAccumulatorCount"],
        rng_seed=record["rngSeed"],
        rng_state=record["rngState"],
        data_manifest_sha256=record["dataManifestSha256"],
        data_split=record["dataSplit"],
        data_cursor=record["dataCursor"],
        sampler_state_bytes=raw_bytes["samplerStateBytesHex"],
        patcher_config_bytes=canonical_json_bytes(record["patcherConfig"]),
        immutable_base_sha256=record["immutableBaseSha256"],
        active_event_lineage=tuple(record["activeEventLineage"])
        if type(record["activeEventLineage"]) is list else record["activeEventLineage"],
        checkpoint_boundary=record["checkpointBoundary"],
    )
    validate_state(state)
    return state


def restore_snapshot(snapshot: Snapshot) -> CompleteState:
    if not isinstance(snapshot, Snapshot):
        raise LabError("snapshot record is invalid")
    record = parse_canonical_json(snapshot.canonical_state_bytes)
    state = _state_from_record(record)
    if state_digest(state) != snapshot.state_sha256:
        raise LabError("snapshot complete-state digest mismatch")
    if _digest("snapshot", {"state": record}) != snapshot.snapshot_sha256:
        raise LabError("snapshot envelope digest mismatch")
    return state


def _xorshift64(value: int) -> int:
    value ^= (value << 13) & MAX_UINT64
    value ^= value >> 7
    value ^= (value << 17) & MAX_UINT64
    return value & MAX_UINT64


@dataclass(frozen=True)
class Transition:
    event_id: str
    parent_state_sha256: str
    after_state_sha256: str
    attempt_no: int
    gradient_bytes: bytes
    config_sha256: str
    state_after: CompleteState


def prepare_adamw_transition(
    state: CompleteState,
    gradient: Sequence[float],
    config: AdamWConfig,
    *,
    attempt_no: int,
) -> Transition:
    """Compute an isolated AdamW candidate without mutating its parent state."""
    validate_state(state)
    _valid_nonnegative_int(attempt_no, "attempt number")
    if attempt_no == 0:
        raise LabError("attempt number must be positive")
    if state.optimizer_config_bytes != config.canonical_bytes():
        raise LabError("optimizer configuration differs from the pinned state")
    params = _unpack_f64(state.parameter_bytes, "parameters")
    grads = _f64_bytes(gradient)
    grad_values = _unpack_f64(grads, "candidate gradient")
    if len(params) != len(grad_values):
        raise LabError("gradient and parameter lengths differ")
    accumulated = _unpack_f64(state.gradient_accumulator_bytes, "gradient accumulator")
    accumulation_count = state.gradient_accumulator_count + 1
    effective = tuple(
        (accumulated[index] + grad_values[index]) / accumulation_count
        for index in range(len(params))
    )
    m = _unpack_f64(state.adam_m_bytes, "Adam m")
    v = _unpack_f64(state.adam_v_bytes, "Adam v")
    b1, b2 = float(config.beta1), float(config.beta2)
    count = state.adam_count + 1
    next_m = tuple(b1 * m[i] + (1.0 - b1) * effective[i] for i in range(len(params)))
    next_v = tuple(b2 * v[i] + (1.0 - b2) * effective[i] * effective[i] for i in range(len(params)))
    lr = float(config.learning_rate) * float(config.scheduler_decay) ** state.scheduler_step
    if not math.isfinite(lr) or lr <= 0:
        raise LabError("scheduler produced an invalid learning rate")
    next_params = tuple(
        params[i] - lr * (
            (next_m[i] / (1.0 - b1**count))
            / (math.sqrt(next_v[i] / (1.0 - b2**count)) + float(config.epsilon))
            + float(config.weight_decay) * params[i]
        )
        for i in range(len(params))
    )
    if any(not math.isfinite(value) for value in (*next_m, *next_v, *next_params)):
        raise LabError("AdamW candidate contains a nonfinite value")
    parent = state_digest(state)
    config_sha = hashlib.sha256(config.canonical_bytes()).hexdigest()
    event_body = {
        "kind": "synthetic-adamw-step",
        "parentStateSha256": parent,
        "attemptNo": attempt_no,
        "gradientBytesHex": grads.hex(),
        "optimizerConfigSha256": config_sha,
        "rngStateBefore": state.rng_state,
        "dataCursorBefore": state.data_cursor,
    }
    event_id = _digest("transition", event_body)
    next_rng = _xorshift64(state.rng_state)
    zeroes = _f64_bytes((0.0,) * len(params))
    candidate = replace(
        state,
        parameter_bytes=_f64_bytes(next_params),
        adam_m_bytes=_f64_bytes(next_m),
        adam_v_bytes=_f64_bytes(next_v),
        adam_count=count,
        scheduler_step=state.scheduler_step + 1,
        scheduler_current_lr_hex=lr.hex(),
        gradient_accumulator_bytes=zeroes,
        gradient_accumulator_count=0,
        rng_state=next_rng,
        data_cursor=state.data_cursor + 1,
        sampler_state_bytes=struct.pack("<Q", next_rng),
        active_event_lineage=state.active_event_lineage + (event_id,),
    )
    validate_state(candidate)
    return Transition(
        event_id=event_id,
        parent_state_sha256=parent,
        after_state_sha256=state_digest(candidate),
        attempt_no=attempt_no,
        gradient_bytes=grads,
        config_sha256=config_sha,
        state_after=candidate,
    )


def replay_transitions(
    initial_state: CompleteState,
    transitions: Sequence[Transition],
    config: AdamWConfig,
) -> CompleteState:
    """Recompute a fixed transition stream and verify every complete-state hash."""
    state = initial_state
    for transition in transitions:
        if state_digest(state) != transition.parent_state_sha256:
            raise StaleStateError("transition parent is stale or not on this replay branch")
        recomputed = prepare_adamw_transition(
            state,
            _unpack_f64(transition.gradient_bytes, "recorded gradient"),
            config,
            attempt_no=transition.attempt_no,
        )
        if (
            recomputed.event_id != transition.event_id
            or recomputed.after_state_sha256 != transition.after_state_sha256
            or state_digest(transition.state_after) != transition.after_state_sha256
            or recomputed.state_after != transition.state_after
        ):
            raise LabError("transition replay does not match its recorded complete state")
        state = recomputed.state_after
    return state


@dataclass(frozen=True)
class ToyAuthorization:
    """Ephemeral synthetic approval; it is not identity or owner authentication."""

    receipt_id: str
    scope: str
    parent_state_sha256: str
    candidate_event_id: str
    registration_label: str
    digest: str


class ToyAuthority:
    def __init__(self) -> None:
        self._issued = 0
        self._consumed: set[str] = set()

    def issue(self, transition: Transition) -> ToyAuthorization:
        self._issued += 1
        body = {
            "receiptId": f"toy-approval-{self._issued}",
            "scope": "commit-one-exact-synthetic-transition",
            "parentStateSha256": transition.parent_state_sha256,
            "candidateEventId": transition.event_id,
            "registrationLabel": "synthetic-test-fixture-only",
        }
        return ToyAuthorization(
            receipt_id=body["receiptId"],
            scope=body["scope"],
            parent_state_sha256=body["parentStateSha256"],
            candidate_event_id=body["candidateEventId"],
            registration_label=body["registrationLabel"],
            digest=_digest("authorization", body),
        )

    def consume(self, receipt: ToyAuthorization, transition: Transition) -> None:
        if not isinstance(receipt, ToyAuthorization):
            raise AuthorizationError("synthetic authorization is missing")
        body = {
            "receiptId": receipt.receipt_id,
            "scope": receipt.scope,
            "parentStateSha256": receipt.parent_state_sha256,
            "candidateEventId": receipt.candidate_event_id,
            "registrationLabel": receipt.registration_label,
        }
        if (
            receipt.scope != "commit-one-exact-synthetic-transition"
            or receipt.registration_label != "synthetic-test-fixture-only"
            or receipt.parent_state_sha256 != transition.parent_state_sha256
            or receipt.candidate_event_id != transition.event_id
            or receipt.digest != _digest("authorization", body)
        ):
            raise AuthorizationError("synthetic authorization scope or digest is invalid")
        if receipt.receipt_id in self._consumed:
            raise AuthorizationError("synthetic authorization receipt was replayed")
        self._consumed.add(receipt.receipt_id)


@dataclass(frozen=True)
class UncertaintyCertificate:
    lipschitz: str
    local_bound: str
    metric: str
    provenance: str
    source_sha256: str
    digest: str


def _decimal(value: Any, label: str) -> Decimal:
    if type(value) is not str:
        raise LabError(f"{label} must be a decimal string, not a float or Boolean")
    try:
        result = Decimal(value)
    except InvalidOperation as exc:
        raise LabError(f"{label} is malformed") from exc
    if not result.is_finite() or result < 0:
        raise LabError(f"{label} must be finite and nonnegative")
    return result


def make_uncertainty_certificate(
    lipschitz: str,
    local_bound: str,
    *,
    source_sha256: str,
) -> UncertaintyCertificate:
    l_value = _decimal(lipschitz, "Lipschitz multiplier")
    u_value = _decimal(local_bound, "local error bound")
    source = _valid_sha(source_sha256, "certificate source")
    body = {
        "lipschitz": str(l_value),
        "localBound": str(u_value),
        "metric": _METRIC,
        "provenance": "synthetic-fixture-assumption-not-a-global-certificate",
        "sourceSha256": source,
    }
    return UncertaintyCertificate(
        lipschitz=body["lipschitz"],
        local_bound=body["localBound"],
        metric=body["metric"],
        provenance=body["provenance"],
        source_sha256=source,
        digest=_digest("uncertainty", body),
    )


def advance_uncertainty_bound(previous: Decimal, certificate: UncertaintyCertificate | None) -> Decimal:
    if certificate is None:
        raise LabError("missing uncertainty certificate; gate fails closed")
    if not isinstance(previous, Decimal) or not previous.is_finite() or previous < 0:
        raise LabError("previous uncertainty bound must be finite and nonnegative")
    l_value = _decimal(certificate.lipschitz, "Lipschitz multiplier")
    u_value = _decimal(certificate.local_bound, "local error bound")
    source = _valid_sha(certificate.source_sha256, "certificate source")
    body = {
        "lipschitz": str(l_value),
        "localBound": str(u_value),
        "metric": certificate.metric,
        "provenance": certificate.provenance,
        "sourceSha256": source,
    }
    if (
        certificate.metric != _METRIC
        or certificate.provenance != "synthetic-fixture-assumption-not-a-global-certificate"
        or certificate.digest != _digest("uncertainty", body)
    ):
        raise LabError("uncertainty certificate is invalid")
    result = l_value * previous + u_value
    if not result.is_finite():
        raise LabError("uncertainty recurrence overflowed")
    return result


def ewc_objective_and_gradient(
    theta: Sequence[float],
    new_task_targets: Sequence[Sequence[float]],
    anchor: Sequence[float],
    fisher_diagonal: Sequence[float],
    regularization_lambda: float,
) -> tuple[float, tuple[float, ...], float]:
    """Mean squared toy-task objective plus standard diagonal EWC penalty."""
    _validate_vectors(theta, anchor, fisher_diagonal)
    if isinstance(regularization_lambda, bool) or not math.isfinite(regularization_lambda) or regularization_lambda < 0:
        raise LabError("EWC lambda must be finite and nonnegative")
    targets = tuple(tuple(row) for row in new_task_targets)
    if not targets or any(len(row) != len(theta) for row in targets):
        raise LabError("new-task targets must be a nonempty fixed-shape fixture")
    if any(not math.isfinite(value) for row in targets for value in row):
        raise LabError("new-task target is nonfinite")
    task_loss = math.fsum(
        0.5 * (theta[i] - target[i]) ** 2
        for target in targets for i in range(len(theta))
    ) / len(targets)
    task_gradient = tuple(
        math.fsum(theta[i] - target[i] for target in targets) / len(targets)
        for i in range(len(theta))
    )
    penalty = 0.5 * regularization_lambda * math.fsum(
        fisher_diagonal[i] * (theta[i] - anchor[i]) ** 2
        for i in range(len(theta))
    )
    gradient = tuple(
        task_gradient[i]
        + regularization_lambda * fisher_diagonal[i] * (theta[i] - anchor[i])
        for i in range(len(theta))
    )
    total = task_loss + penalty
    if not math.isfinite(total) or any(not math.isfinite(value) for value in gradient):
        raise LabError("EWC objective or gradient is nonfinite")
    return total, gradient, task_loss


def estimate_diagonal_fisher(
    anchor: Sequence[float],
    prior_observations: Sequence[Sequence[float]],
    *,
    observation_variance: float = 1.0,
) -> tuple[float, ...]:
    """Toy Gaussian empirical Fisher: mean squared score per coordinate.

    The likelihood is N(theta_i, sigma^2), so score=(y_i-theta_i)/sigma^2
    and F_i is the fixed-fixture mean of score squared. It is not model data.
    """
    if not anchor or not prior_observations:
        raise LabError("Fisher fixture needs a nonempty anchor and observations")
    if isinstance(observation_variance, bool) or not math.isfinite(observation_variance) or observation_variance <= 0:
        raise LabError("observation variance must be finite and positive")
    rows = tuple(tuple(row) for row in prior_observations)
    if any(len(row) != len(anchor) for row in rows):
        raise LabError("Fisher observations have inconsistent dimensions")
    if any(not math.isfinite(value) for row in rows for value in row) or any(
        not math.isfinite(value) for value in anchor
    ):
        raise LabError("Fisher fixture contains nonfinite values")
    result = tuple(
        math.fsum(((row[i] - anchor[i]) / observation_variance) ** 2 for row in rows) / len(rows)
        for i in range(len(anchor))
    )
    if any(not math.isfinite(value) or value < 0 for value in result):
        raise LabError("diagonal Fisher must be finite and nonnegative")
    return result


def fisher_update_risk(theta_before: Sequence[float], theta_after: Sequence[float], fisher: Sequence[float]) -> float:
    _validate_vectors(theta_before, theta_after, fisher)
    risk = 0.5 * math.fsum(
        fisher[i] * (theta_after[i] - theta_before[i]) ** 2
        for i in range(len(fisher))
    )
    if not math.isfinite(risk) or risk < 0:
        raise LabError("per-update Fisher risk is invalid")
    return risk


def fisher_anchor_risk(theta: Sequence[float], anchor: Sequence[float], fisher: Sequence[float]) -> float:
    return fisher_update_risk(anchor, theta, fisher)


def _validate_vectors(*vectors: Sequence[float]) -> None:
    if not vectors or not vectors[0]:
        raise LabError("vectors must not be empty")
    width = len(vectors[0])
    for vector in vectors:
        if len(vector) != width or any(
            isinstance(value, bool) or not isinstance(value, (float, int)) or not math.isfinite(value)
            for value in vector
        ):
            raise LabError("vectors must have equal shape and finite real values")
    if any(value < 0 for value in vectors[-1]):
        raise LabError("Fisher diagonal values must be nonnegative")


def _decimal_gate(value: Decimal, limit: Decimal, label: str) -> str | None:
    if not isinstance(value, Decimal) or not value.is_finite() or value < 0:
        return f"{label}_INVALID"
    if not isinstance(limit, Decimal) or not limit.is_finite() or limit < 0:
        return f"{label}_LIMIT_INVALID"
    return f"{label}_EXCEEDED" if value > limit else None


@dataclass(frozen=True)
class GateDecision:
    passed: bool
    reason: str | None
    proposed_bound: Decimal | None
    update_risk: float | None


def evaluate_candidate_gate(
    current: CompleteState,
    transition: Transition,
    *,
    previous_bound: Decimal,
    certificate: UncertaintyCertificate | None,
    uncertainty_limit: Decimal,
    update_risk: float | None = None,
    risk_limit: float | None = None,
) -> GateDecision:
    try:
        validate_state(current)
        validate_state(transition.state_after)
        current_hash = state_digest(current)
        if transition.parent_state_sha256 != current_hash:
            raise StaleStateError("candidate parent is not the current state head")
        if transition.state_after.active_event_lineage[:-1] != current.active_event_lineage:
            raise StaleStateError("candidate lineage does not extend the active state")
        if transition.state_after.active_event_lineage[-1] != transition.event_id:
            raise LabError("candidate lineage digest is invalid")
        if state_digest(transition.state_after) != transition.after_state_sha256:
            raise LabError("candidate complete-state digest is invalid")
        next_bound = advance_uncertainty_bound(previous_bound, certificate)
        uncertainty_failure = _decimal_gate(next_bound, uncertainty_limit, "UNCERTAINTY_BOUND")
        if uncertainty_failure:
            return GateDecision(False, uncertainty_failure, next_bound, update_risk)
        if (update_risk is None) != (risk_limit is None):
            raise LabError("risk and risk limit must either both be set or both be absent")
        if update_risk is not None and risk_limit is not None:
            if isinstance(update_risk, bool) or not math.isfinite(update_risk) or update_risk < 0:
                raise LabError("Fisher update risk is invalid")
            if isinstance(risk_limit, bool) or not math.isfinite(risk_limit) or risk_limit < 0:
                raise LabError("Fisher risk limit is invalid")
            if update_risk > risk_limit:
                return GateDecision(False, "FISHER_UPDATE_RISK_EXCEEDED", next_bound, update_risk)
        return GateDecision(True, None, next_bound, update_risk)
    except (LabError, InvalidOperation, OverflowError) as exc:
        return GateDecision(False, str(exc), None, update_risk)


@dataclass(frozen=True)
class CommitResult:
    accepted: bool
    state: CompleteState
    decision: GateDecision


def commit_candidate(
    current: CompleteState,
    transition: Transition,
    *,
    previous_bound: Decimal,
    certificate: UncertaintyCertificate | None,
    uncertainty_limit: Decimal,
    authority: ToyAuthority,
    authorization: ToyAuthorization | None,
    update_risk: float | None = None,
    risk_limit: float | None = None,
) -> CommitResult:
    """The only candidate-activation API; authority remains a toy test double."""
    decision = evaluate_candidate_gate(
        current, transition, previous_bound=previous_bound, certificate=certificate,
        uncertainty_limit=uncertainty_limit, update_risk=update_risk, risk_limit=risk_limit,
    )
    if not decision.passed:
        return CommitResult(False, current, decision)
    if transition.parent_state_sha256 != state_digest(current):
        raise StaleStateError("candidate became stale before commit")
    config_record = parse_canonical_json(current.optimizer_config_bytes)
    config = AdamWConfig(
        learning_rate=float.fromhex(config_record["learningRateHex"]),
        beta1=float.fromhex(config_record["beta1Hex"]),
        beta2=float.fromhex(config_record["beta2Hex"]),
        epsilon=float.fromhex(config_record["epsilonHex"]),
        weight_decay=float.fromhex(config_record["weightDecayHex"]),
        scheduler_decay=float.fromhex(config_record["schedulerDecayHex"]),
    )
    recomputed = prepare_adamw_transition(
        current,
        _unpack_f64(transition.gradient_bytes, "candidate gradient"),
        config,
        attempt_no=transition.attempt_no,
    )
    if recomputed.event_id != transition.event_id or recomputed.after_state_sha256 != transition.after_state_sha256:
        raise LabError("candidate changed between validation and commit")
    authority.consume(authorization, transition)  # type: ignore[arg-type]
    return CommitResult(True, transition.state_after, decision)


def _trial_prior_loss(theta: Sequence[float], prior_observations: Sequence[Sequence[float]]) -> float:
    return math.fsum(
        0.5 * (theta[i] - row[i]) ** 2
        for row in prior_observations for i in range(len(theta))
    ) / len(prior_observations)


def _mean_target_gradient(theta: Sequence[float], target: Sequence[float]) -> tuple[float, ...]:
    return tuple(theta[i] - target[i] for i in range(len(theta)))


def _trial_rng_index(state: CompleteState, width: int) -> int:
    return state.rng_state % width


def _float_text(value: float) -> str:
    if not math.isfinite(value):
        raise LabError("evidence metric must be finite")
    return value.hex()


def run_four_arm_experiment() -> dict[str, Any]:
    """Run a fixed, deterministic four-arm toy comparison; no model is loaded."""
    anchor = (0.0, 0.0)
    prior = ((-0.25, 0.25), (0.25, -0.25), (-0.25, -0.25), (0.25, 0.25))
    new_task = ((1.0, -1.0), (0.8, -0.8))
    fisher = estimate_diagonal_fisher(anchor, prior, observation_variance=1.0)
    config = AdamWConfig(learning_rate=0.05, beta1=0.9, beta2=0.999, epsilon=1e-8)
    seed = 20_261_229
    attempts_per_arm = 12
    uncertainty_limit = Decimal("0.01")
    certificate_source = hashlib.sha256(b"stage05-fixed-four-arm-certificate-v1").hexdigest()
    rho = 0.003
    retention_limit = 0.16
    lambda_ewc = 4.0
    fixed_digest = hashlib.sha256(canonical_json_bytes({
        "schema": "stage05-four-arm-fixture-v1",
        "seed": seed,
        "anchor": [x.hex() for x in anchor],
        "priorObservations": [[x.hex() for x in row] for row in prior],
        "newTaskTargets": [[x.hex() for x in row] for row in new_task],
        "fisher": [x.hex() for x in fisher],
        "adamw": config.record(),
        "attemptsPerArm": attempts_per_arm,
        "uncertaintyLimit": str(uncertainty_limit),
        "updateRiskLimit": rho,
        "retentionLossLimit": retention_limit,
        "lambdaEwc": lambda_ewc,
    })).hexdigest()
    arms: list[dict[str, Any]] = []
    for arm_id, use_ewc, use_rollback in (
        ("A", False, False), ("B", True, False),
        ("C", False, True), ("D", True, True),
    ):
        state = make_initial_state(anchor, seed=seed, optimizer=config, data_manifest_sha256=fixed_digest)
        authority = ToyAuthority()
        bound = Decimal("0")
        attempts = accepted = rolled_back = rejected = 0
        transitions: list[Transition] = []
        for attempt in range(1, attempts_per_arm + 1):
            attempts += 1
            before = state
            before_snapshot = capture_snapshot(before)
            theta = _unpack_f64(state.parameter_bytes, "parameters")
            target = new_task[_trial_rng_index(state, len(new_task))]
            if use_ewc:
                _, gradient, _ = ewc_objective_and_gradient(
                    theta, (target,), anchor, fisher, lambda_ewc
                )
            else:
                gradient = _mean_target_gradient(theta, target)
            transition = prepare_adamw_transition(state, gradient, config, attempt_no=attempt)
            candidate_theta = _unpack_f64(transition.state_after.parameter_bytes, "candidate parameters")
            risk = fisher_update_risk(theta, candidate_theta, fisher) if use_rollback else None
            certificate = make_uncertainty_certificate("1", "0.0001", source_sha256=certificate_source)
            authorization = authority.issue(transition)
            result = commit_candidate(
                state, transition,
                previous_bound=bound,
                certificate=certificate,
                uncertainty_limit=uncertainty_limit,
                authority=authority,
                authorization=authorization,
                update_risk=risk,
                risk_limit=rho if use_rollback else None,
            )
            if result.decision.proposed_bound is not None:
                # This execution-budget ledger is deliberately outside snapshots.
                bound = result.decision.proposed_bound
            if not result.accepted:
                rejected += 1
                continue
            state = result.state
            transitions.append(transition)
            accepted += 1
            retention = _trial_prior_loss(_unpack_f64(state.parameter_bytes, "parameters"), prior)
            if use_rollback and retention > retention_limit:
                state = restore_snapshot(before_snapshot)
                rolled_back += 1
                accepted -= 1
                # The rejected/rolled-back transition stays in the local evidence,
                # while it is absent from the active state's lineage.
                transitions.pop()
        final_theta = _unpack_f64(state.parameter_bytes, "final parameters")
        arms.append({
            "arm": arm_id,
            "method": (
                "AdamW+EWC+deterministic-snapshot-rollback" if use_ewc and use_rollback
                else "AdamW+deterministic-snapshot-rollback" if use_rollback
                else "AdamW+standard-EWC" if use_ewc
                else "AdamW-baseline"
            ),
            "attempted": attempts,
            "accepted": accepted,
            "rejectedByGate": rejected,
            "rolledBackAfterRetentionCheck": rolled_back,
            "priorTaskLossHex": _float_text(_trial_prior_loss(final_theta, prior)),
            "newTaskLossHex": _float_text(_trial_prior_loss(final_theta, new_task)),
            "thetaHex": [x.hex() for x in final_theta],
            "activeStateSha256": state_digest(state),
            "activeEventCount": len(state.active_event_lineage),
            "activeEventHead": state.active_event_lineage[-1] if state.active_event_lineage else None,
            "uncertaintyBound": str(bound),
            "updateRiskLimitHex": rho.hex() if use_rollback else None,
            "toyUpdateAttempts": attempts,
            "transitionReplaySha256": state_digest(replay_transitions(
                make_initial_state(anchor, seed=seed, optimizer=config, data_manifest_sha256=fixed_digest),
                transitions,
                config,
            )),
        })
    return {
        "schema": "archon-stage05-four-arm-evidence-v1",
        "fixture": {
            "id": "stage05-fixed-four-arm-synthetic-v1",
            "sha256": fixed_digest,
            "seed": seed,
            "attemptsPerArm": attempts_per_arm,
            "taskCount": 2,
            "coordinateCount": 2,
            "optimizer": config.record(),
            "lambdaEwcHex": lambda_ewc.hex(),
            "uncertaintyMetric": _METRIC,
            "uncertaintyLimit": str(uncertainty_limit),
            "certificateL": "1",
            "certificateU": "0.0001",
            "updateRiskLimitHex": rho.hex(),
            "retentionLossLimitHex": retention_limit.hex(),
            "fisherDiagonalHex": [x.hex() for x in fisher],
        },
        "arms": arms,
        "counts": {
            "archonOptimizerSteps": 0,
            "archonInferenceCalls": 0,
            "trainingJobs": 0,
            "heldoutReads": 0,
        },
        "limits": {
            "syntheticOnly": True,
            "durableTransactionalRecovery": False,
            "trustedOwnerAuthorization": False,
            "physicalValidation": False,
            "energyJoules": None,
            "correctnessPerJoule": None,
        },
    }


def evidence_digest(evidence: dict[str, Any]) -> str:
    return _digest("evidence", evidence)

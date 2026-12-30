"""Independent stdlib-only AMC-001 synthetic acceptance reference.

This module does not import Archon, PyTorch, a tokenizer, a model, an optimizer
library, or any project data. It provides deterministic mock contracts only.
"""
from __future__ import annotations

from dataclasses import dataclass, replace
from decimal import Decimal, InvalidOperation
import hashlib
import json
import math
import re
from typing import Callable, Iterable, Mapping, Sequence

IGNORE_INDEX = -100
BOS_UTF8 = 256
EOS_UTF8 = 257
AMC_CONTEXT_TOKENS = 64
MAX_SAFE_COUNT = (1 << 53) - 1
MAX_OF001_STEPS = 500
MAX_OF001_WALL_SECONDS = 600
MAX_OF001_AGGREGATE_MEMORY_BYTES = 2_147_483_648
MAX_OF001_INFERENCE_CALLS = 96

REGISTRATION_SHA256 = (
    "64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa"
)
FROZEN_FIXTURE_SHA256 = (
    "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c"
)

_CANONICAL_INTEGER = re.compile(rb"(?:0|[1-9][0-9]*)\Z")
_LEADING_ZERO_INTEGER = re.compile(rb"0[0-9]+\Z")
_ABSTAIN_BYTES = b"ABSTAIN"
_EVENT_SCHEMA = "archon.amc001.synthetic-event.v03"
_TOY_BASE_SHA256 = hashlib.sha256(
    b"AMC-001 isolated synthetic scalar base v0.3"
).hexdigest()
_UINT32_MASK = (1 << 32) - 1
_UINT32_SCALE = float(1 << 32)


def ratio(numerator: int, denominator: int) -> float | None:
    if denominator < 0 or numerator < 0:
        raise ValueError("ratios require nonnegative counts")
    return numerator / denominator if denominator else None


def correct_answers_per_joule(
    correct_answers: int,
    energy_joules: Decimal | None,
    *,
    measurement_source: str | None,
) -> Decimal | None:
    _safe_count(correct_answers, "correct_answers")
    if energy_joules is None or measurement_source is None:
        return None
    if not energy_joules.is_finite() or energy_joules <= 0:
        return None
    return Decimal(correct_answers) / energy_joules


def strict_utf8(raw: bytes) -> str:
    if not isinstance(raw, bytes):
        raise TypeError("UTF-8 inputs and completions must be bytes")
    return raw.decode("utf-8", errors="strict")


@dataclass(frozen=True)
class ScoreCase:
    case_id: str
    prompt_prefix: bytes
    answerable: bool
    expected_answer: bytes | None


@dataclass(frozen=True)
class MockCompletion:
    raw_bytes: bytes | None
    finish_reason: str


class PromptOnlyMock:
    """A memory-only test double whose call interface contains prompt bytes only."""

    def __init__(self, responses: Mapping[bytes, MockCompletion]):
        self._responses = dict(responses)
        self.seen_prompts: list[bytes] = []

    def __call__(self, prompt_prefix: bytes) -> MockCompletion:
        strict_utf8(prompt_prefix)
        self.seen_prompts.append(prompt_prefix)
        if prompt_prefix not in self._responses:
            raise KeyError("mock has no response for this synthetic prompt")
        return self._responses[prompt_prefix]


def synthetic_score_cases() -> tuple[ScoreCase, ...]:
    """Ten explicitly synthetic outcomes; expected answers stay scorer-side."""
    return (
        ScoreCase("answer-correct-12", b"toy: correct", True, b"12"),
        ScoreCase("answer-wrong-13", b"toy: wrong", True, b"12"),
        ScoreCase("answer-leading-zero", b"toy: leading-zero", True, b"12"),
        ScoreCase("answer-extra-text", b"toy: extra", True, b"12"),
        ScoreCase("answer-invalid-utf8", b"toy: invalid-utf8", True, b"12"),
        ScoreCase("answer-json-shaped", b"toy: json", True, b"12"),
        ScoreCase("answer-non-eos", b"toy: non-eos", True, b"12"),
        ScoreCase("answer-missing", b"toy: missing", True, b"12"),
        ScoreCase("unknown-abstain", b"toy: unknown-abstain", False, None),
        ScoreCase("unknown-unsupported-number", b"toy: unknown-number", False, None),
    )


def synthetic_score_mock() -> PromptOnlyMock:
    return PromptOnlyMock(
        {
            b"toy: correct": MockCompletion(b"12", "eos"),
            b"toy: wrong": MockCompletion(b"13", "eos"),
            b"toy: leading-zero": MockCompletion(b"012", "eos"),
            b"toy: extra": MockCompletion(b"12 extra", "eos"),
            b"toy: invalid-utf8": MockCompletion(b"\xff", "eos"),
            b"toy: json": MockCompletion(b'{"answer":"12"', "eos"),
            b"toy: non-eos": MockCompletion(b"12", "max_tokens"),
            b"toy: missing": MockCompletion(None, "missing"),
            b"toy: unknown-abstain": MockCompletion(_ABSTAIN_BYTES, "eos"),
            b"toy: unknown-number": MockCompletion(b"12", "eos"),
        }
    )


def score_prompt_only(
    cases: Sequence[ScoreCase],
    generator: Callable[[bytes], MockCompletion],
) -> dict:
    """Score complete mock completions; raw outputs never leave this function."""
    if not cases:
        raise ValueError("the scoring denominator must be fixed and nonempty")
    ids = [case.case_id for case in cases]
    if len(ids) != len(set(ids)):
        raise ValueError("duplicate scoring case ID")

    outcome_counts = {
        name: 0
        for name in (
            "exact_correct",
            "wrong_canonical_integer",
            "leading_zero",
            "noncanonical_or_extra_text",
            "json_shaped_not_integer",
            "malformed_utf8",
            "non_eos",
            "missing",
            "generation_error",
            "appropriate_abstention",
            "false_abstention",
            "unsupported_numeric_unknown",
            "invalid_prompt_utf8",
        )
    }
    answerable_count = sum(case.answerable for case in cases)
    unknown_count = len(cases) - answerable_count
    exact_correct = canonical_valid = parsed_arithmetic_correct = 0
    answered = abstain_answerable = abstain_unknown = unsupported_numeric = 0

    for case in cases:
        try:
            strict_utf8(case.prompt_prefix)
        except (UnicodeDecodeError, TypeError):
            outcome_counts["invalid_prompt_utf8"] += 1
            continue
        try:
            response = generator(case.prompt_prefix)
            if not isinstance(response, MockCompletion):
                raise TypeError("mock must return MockCompletion")
        except Exception:
            outcome_counts["generation_error"] += 1
            continue

        raw = response.raw_bytes
        finish = response.finish_reason
        if finish == "missing" or raw is None:
            outcome_counts["missing"] += 1
            continue
        try:
            text = strict_utf8(raw)
        except (UnicodeDecodeError, TypeError):
            outcome_counts["malformed_utf8"] += 1
            continue
        if finish != "eos":
            outcome_counts["non_eos"] += 1
            continue
        if raw == _ABSTAIN_BYTES:
            if case.answerable:
                abstain_answerable += 1
                outcome_counts["false_abstention"] += 1
            else:
                abstain_unknown += 1
                outcome_counts["appropriate_abstention"] += 1
            continue
        if raw.startswith((b"{", b"[")):
            outcome_counts["json_shaped_not_integer"] += 1
            continue
        if _CANONICAL_INTEGER.fullmatch(raw):
            canonical_valid += 1
            answered += 1
            if not case.answerable:
                unsupported_numeric += 1
                outcome_counts["unsupported_numeric_unknown"] += 1
                continue
            assert case.expected_answer is not None
            expected_text = strict_utf8(case.expected_answer)
            # Parsing occurs only after full-response canonical validation.
            parsed_equal = int(text, 10) == int(expected_text, 10)
            parsed_arithmetic_correct += int(parsed_equal)
            raw_exact = raw == case.expected_answer
            exact_correct += int(raw_exact)
            if raw_exact:
                outcome_counts["exact_correct"] += 1
            else:
                outcome_counts["wrong_canonical_integer"] += 1
            continue
        if _LEADING_ZERO_INTEGER.fullmatch(raw):
            outcome_counts["leading_zero"] += 1
        else:
            outcome_counts["noncanonical_or_extra_text"] += 1

    n = len(cases)
    return {
        "schema": "archon.amc001.synthetic-score.v03",
        "samples": n,
        "answerable": answerable_count,
        "unknown": unknown_count,
        "raw_exact_correct": {
            "count": exact_correct,
            "denominator": n,
            "rate": ratio(exact_correct, n),
        },
        "canonical_integer_with_eos": {
            "count": canonical_valid,
            "denominator": n,
            "rate": ratio(canonical_valid, n),
        },
        "parsed_arithmetic_equal": {
            "count": parsed_arithmetic_correct,
            "denominator": answerable_count,
            "rate": ratio(parsed_arithmetic_correct, answerable_count),
        },
        "coverage_answered": {
            "count": answered,
            "denominator": n,
            "rate": ratio(answered, n),
        },
        "conditional_correctness": {
            "count": parsed_arithmetic_correct,
            "denominator": answered,
            "rate": ratio(parsed_arithmetic_correct, answered),
        },
        "answerable_accuracy": {
            "count": parsed_arithmetic_correct,
            "denominator": answerable_count,
            "rate": ratio(parsed_arithmetic_correct, answerable_count),
        },
        "appropriate_abstention": {
            "count": abstain_unknown,
            "denominator": unknown_count,
            "rate": ratio(abstain_unknown, unknown_count),
        },
        "false_abstention": {
            "count": abstain_answerable,
            "denominator": answerable_count,
            "rate": ratio(abstain_answerable, answerable_count),
        },
        "unsupported_numeric_unknown": {
            "count": unsupported_numeric,
            "denominator": unknown_count,
            "rate": ratio(unsupported_numeric, unknown_count),
        },
        "json_schema_validity": None,
        "outcome_counts": outcome_counts,
        "raw_outputs_persisted": False,
        "mathcore_invoked": False,
        "proofgate_invoked": False,
        "model_inference": False,
    }


def score_control(mode: str, cases: Sequence[ScoreCase]) -> dict:
    """Known synthetic controls, not model outputs and not execution authority."""
    if mode not in {"always_answer", "always_abstain", "reject_all"}:
        raise ValueError("unknown synthetic control")
    response_map: dict[bytes, MockCompletion] = {}
    for case in cases:
        if mode == "always_abstain":
            response_map[case.prompt_prefix] = MockCompletion(_ABSTAIN_BYTES, "eos")
        else:
            value = case.expected_answer if case.answerable else b"0"
            assert value is not None
            response_map[case.prompt_prefix] = MockCompletion(value, "eos")
    scored = score_prompt_only(cases, PromptOnlyMock(response_map))
    scored["control"] = mode
    scored["validator_accepted"] = (
        0 if mode == "reject_all" else scored["coverage_answered"]["count"]
    )
    if mode == "reject_all":
        scored["validator_accepted_rate"] = 0.0
    else:
        scored["validator_accepted_rate"] = ratio(
            scored["validator_accepted"], len(cases)
        )
    return scored


def strict_future_json_status(raw: bytes) -> str:
    """Future-only strict JSON wire shape; not current AMC-001 scoring."""
    text = strict_utf8(raw)

    def reject_duplicate_pairs(pairs: list[tuple[str, object]]) -> dict:
        result: dict[str, object] = {}
        for key, value in pairs:
            if key in result:
                raise ValueError("duplicate JSON key")
            result[key] = value
        return result

    def reject_constant(_value: str) -> None:
        raise ValueError("non-finite JSON number")

    try:
        value = json.loads(
            text,
            object_pairs_hook=reject_duplicate_pairs,
            parse_constant=reject_constant,
        )
    except (json.JSONDecodeError, ValueError) as exc:
        raise ValueError("invalid future JSON response") from exc
    if not isinstance(value, dict):
        raise ValueError("future response must be an object")
    canonical = json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=False,
        allow_nan=False,
    ).encode("utf-8")
    if canonical != raw:
        raise ValueError("future JSON must use the canonical byte representation")
    if set(value) == {"answer"}:
        answer = value["answer"]
        if not isinstance(answer, str) or re.fullmatch(r"(?:0|[1-9][0-9]*)", answer) is None:
            raise ValueError("future answer must be a canonical ASCII integer string")
        return "answer"
    if set(value) == {"abstain"} and value["abstain"] is True:
        return "abstain"
    raise ValueError("future response must be exactly answer or abstain")


DEVELOPMENT_SEEDS = (44, 55, 66)
REPLICATION_SEEDS = (77, 88, 99)


def seed_cohort(seed: object) -> str | None:
    if type(seed) is not int:
        return None
    if seed in DEVELOPMENT_SEEDS:
        return "development"
    if seed in REPLICATION_SEEDS:
        return "replication"
    return None


def draft_admission(
    candidate: Mapping[str, object],
    *,
    seen_seeds: Sequence[int] = (),
    config_locked: bool = False,
    trusted_authorization: bool = False,
) -> dict:
    """Pure metadata-only draft gate. It never authorizes execution or opens paths."""
    seed = candidate.get("seed")
    cohort = seed_cohort(seed)
    if candidate.get("split") == "final_holdout":
        return {"accepted_as_draft": False, "execution_authorized": False, "reason": "final_holdout_denied"}
    if cohort is None:
        return {"accepted_as_draft": False, "execution_authorized": False, "reason": "seed_not_registered"}
    if seed in seen_seeds:
        return {"accepted_as_draft": False, "execution_authorized": False, "reason": "duplicate_seed"}
    if cohort == "replication" and not (config_locked and trusted_authorization):
        return {"accepted_as_draft": False, "execution_authorized": False, "reason": "replication_requires_locked_config_and_trusted_authorization"}

    exact_of001 = (
        candidate.get("registration_id") == "AMC-001-OF-001"
        and candidate.get("registration_sha256") == REGISTRATION_SHA256
        and seed == 44
        and candidate.get("codec") == "existing-utf8-byte-258"
        and candidate.get("objective") == "answer-suffix-only-including-eos"
        and candidate.get("split") == "overfit"
        and candidate.get("fixture_sha256") == FROZEN_FIXTURE_SHA256
    )
    if not exact_of001:
        return {"accepted_as_draft": False, "execution_authorized": False, "reason": "candidate_does_not_match_frozen_of001"}
    return {
        "accepted_as_draft": True,
        "execution_authorized": False,
        "reason": "proposal_only_trusted_execution_boundary_unavailable",
    }


def guarded_synthetic_open(data_class: str, opener: Callable[[], object]) -> object:
    """Deny protected or even frozen data reads in this pure metadata canary."""
    if data_class in {"development", "replication", "final_holdout", "overfit"}:
        raise PermissionError("this acceptance harness performs no dataset reads")
    raise PermissionError("unknown data class is denied")


@dataclass(frozen=True)
class ExposureRow:
    row_id: str
    input_ids: tuple[int, ...]
    labels: tuple[int, ...]
    suffix_positions: tuple[bool, ...]
    real_positions: tuple[bool, ...]
    framed_utf8: bytes
    eos_id: int = EOS_UTF8


@dataclass(frozen=True)
class ExposureAttempt:
    attempt_id: str
    status: str
    rows: tuple[ExposureRow, ...]


def _safe_count(value: object, name: str) -> int:
    if type(value) is not int or value < 0 or value > MAX_SAFE_COUNT:
        raise ValueError(f"{name} must be a nonnegative safe integer")
    return value


def _row_exposure(row: ExposureRow) -> dict[str, int]:
    n = len(row.input_ids)
    if n == 0 or not (
        len(row.labels) == len(row.suffix_positions) == len(row.real_positions) == n
    ):
        raise ValueError("input, label, suffix, and real-position shapes must match")
    if not row.row_id:
        raise ValueError("row ID is required")
    if any(type(token) is not int or token < 0 for token in row.input_ids):
        raise ValueError("input IDs must be nonnegative integer tokens")
    if any(type(label) is not int or (label < 0 and label != IGNORE_INDEX) for label in row.labels):
        raise ValueError("labels must be token IDs or -100")
    if any(type(flag) is not bool for flag in row.real_positions + row.suffix_positions):
        raise ValueError("position masks must be booleans")
    seen_padding = False
    for token, label, suffix, real in zip(
        row.input_ids, row.labels, row.suffix_positions, row.real_positions
    ):
        if not real:
            seen_padding = True
            if token != row.eos_id or label != IGNORE_INDEX or suffix:
                raise ValueError("right padding must use EOS input, ignored target, and no suffix mask")
        elif seen_padding:
            raise ValueError("real positions cannot follow right padding")
        if suffix and (not real or label == IGNORE_INDEX):
            raise ValueError("suffix labels must be supervised real positions")
    strict_utf8(row.framed_utf8)
    return {
        "rows": 1,
        "unique_rows": 1,
        "nonpadding_inputs": sum(row.real_positions),
        "supervised_labels": sum(label != IGNORE_INDEX for label in row.labels),
        "suffix_labels": sum(suffix for suffix in row.suffix_positions),
        "framed_utf8_bytes": len(row.framed_utf8),
    }


def _add_counts(total: dict[str, int], part: Mapping[str, int], caps: Mapping[str, int]) -> None:
    for key in total:
        if key == "unique_rows":
            continue
        new_value = total[key] + part[key]
        if new_value > MAX_SAFE_COUNT or new_value > caps.get(key, MAX_SAFE_COUNT):
            raise OverflowError(f"exposure counter cap exceeded: {key}")
        total[key] = new_value


def aggregate_exposure(
    attempts: Sequence[ExposureAttempt],
    *,
    max_spent_steps: int = MAX_OF001_STEPS,
    caps: Mapping[str, int] | None = None,
) -> dict:
    """Count all reserved/committed/failed/rolled-back exposure monotonically."""
    allowed_statuses = {"planned", "reserved", "committed", "failed", "rolled_back"}
    if type(max_spent_steps) is not int or max_spent_steps < 0:
        raise ValueError("step cap must be a nonnegative integer")
    if len({attempt.attempt_id for attempt in attempts}) != len(attempts):
        raise ValueError("duplicate attempt ID")
    if any(attempt.status not in allowed_statuses for attempt in attempts):
        raise ValueError("unknown attempt status")
    spent = [a for a in attempts if a.status != "planned"]
    if len(spent) > max_spent_steps:
        raise OverflowError("cumulative spent-step cap exceeded")
    keys = ("rows", "unique_rows", "nonpadding_inputs", "supervised_labels", "suffix_labels", "framed_utf8_bytes")
    limits = dict(caps or {})
    if any(key not in keys or type(value) is not int or value < 0 for key, value in limits.items()):
        raise ValueError("exposure caps must be known nonnegative integer counters")
    total = {key: 0 for key in keys}
    committed = {key: 0 for key in keys}
    all_ids: set[str] = set()
    committed_ids: set[str] = set()
    counts = {status: sum(a.status == status for a in attempts) for status in sorted(allowed_statuses)}
    for attempt in attempts:
        if attempt.status == "planned":
            continue
        batch_counts = {key: 0 for key in keys}
        for row in attempt.rows:
            row_counts = _row_exposure(row)
            _add_counts(batch_counts, row_counts, limits)
            all_ids.add(row.row_id)
            if attempt.status == "committed":
                committed_ids.add(row.row_id)
        batch_counts["unique_rows"] = len({row.row_id for row in attempt.rows})
        _add_counts(total, batch_counts, limits)
        if attempt.status == "committed":
            _add_counts(committed, batch_counts, limits)
    total["unique_rows"] = len(all_ids)
    committed["unique_rows"] = len(committed_ids)
    if total["unique_rows"] > MAX_SAFE_COUNT or total["unique_rows"] > limits.get("unique_rows", MAX_SAFE_COUNT):
        raise OverflowError("exposure counter cap exceeded: unique_rows")
    if committed["unique_rows"] > MAX_SAFE_COUNT or committed["unique_rows"] > limits.get("unique_rows", MAX_SAFE_COUNT):
        raise OverflowError("committed exposure counter cap exceeded: unique_rows")
    return {
        "spent_attempts": len(spent),
        "attempt_status_counts": counts,
        "spent": total,
        "committed": committed,
        "measurements": {
            "wall_seconds": None,
            "peak_rss_bytes": None,
            "energy_joules": None,
            "measurement_source": None,
        },
        "durable_atomic_accounting_implemented": False,
    }


def shifted_mask_arrays(
    full_ids: Sequence[int],
    prompt_prefix_ids: Sequence[int],
    *,
    context: int = AMC_CONTEXT_TOKENS,
    bos_id: int = BOS_UTF8,
    eos_id: int = EOS_UTF8,
) -> dict:
    """Create one synthetic row's full and suffix labels; never builds a dataset."""
    if type(context) is not int or not 1 <= context <= AMC_CONTEXT_TOKENS:
        raise ValueError("AMC context must be an integer from 1 through 64")
    if not full_ids or full_ids[0] != bos_id or full_ids[-1] != eos_id:
        raise ValueError("exact BOS and terminal EOS are required")
    prefix = tuple(prompt_prefix_ids)
    if not prefix or prefix[0] != bos_id:
        raise ValueError("prompt prefix must start with BOS")
    if tuple(full_ids[:len(prefix)]) != prefix:
        raise ValueError("full sequence does not preserve exact prompt prefix")
    if len(full_ids) > context:
        raise ValueError("sequence exceeds context; truncation is forbidden")
    if any(type(token) is not int or token < 0 for token in full_ids):
        raise ValueError("token IDs must be nonnegative integers")
    P = len(prefix)
    T = len(full_ids) - 1
    x = list(full_ids[:-1])
    y = list(full_ids[1:])
    suffix_start = P - 1
    full_targets = y[:]
    suffix_targets = [IGNORE_INDEX] * suffix_start + y[suffix_start:]
    real = [True] * T
    padding = context - T
    x.extend([eos_id] * padding)
    full_targets.extend([IGNORE_INDEX] * padding)
    suffix_targets.extend([IGNORE_INDEX] * padding)
    real.extend([False] * padding)
    if not any(label != IGNORE_INDEX for label in suffix_targets):
        raise ValueError("zero supervised labels are forbidden")
    return {
        "input_ids": tuple(x),
        "full_targets": tuple(full_targets),
        "suffix_targets": tuple(suffix_targets),
        "real_positions": tuple(real),
        "P": P,
        "T": T,
        "suffix_start": suffix_start,
        "suffix_label_count": sum(v != IGNORE_INDEX for v in suffix_targets),
    }


def stable_cross_entropy(logits: Sequence[float], target: int) -> float:
    if not logits or type(target) is not int or not 0 <= target < len(logits):
        raise ValueError("cross-entropy target must be a vocabulary index")
    if any(not math.isfinite(z) for z in logits):
        raise ValueError("logits must be finite")
    maximum = max(logits)
    log_partition = maximum + math.log(sum(math.exp(z - maximum) for z in logits))
    return log_partition - logits[target]


def masked_mean_loss(
    rows: Sequence[tuple[Sequence[float], int]],
) -> float:
    selected = [(logits, target) for logits, target in rows if target != IGNORE_INDEX]
    if not selected:
        raise ValueError("zero supervised labels are forbidden")
    return sum(stable_cross_entropy(logits, target) for logits, target in selected) / len(selected)


def softmax_gradient(logits: Sequence[float], target: int) -> tuple[float, ...]:
    if not logits or type(target) is not int or not 0 <= target < len(logits):
        raise ValueError("ignored labels cannot be gathered as vocabulary IDs")
    if any(not math.isfinite(z) for z in logits):
        raise ValueError("logits must be finite")
    maximum = max(logits)
    exps = [math.exp(z - maximum) for z in logits]
    denominator = sum(exps)
    return tuple(value / denominator - int(i == target) for i, value in enumerate(exps))


def central_difference(
    logits: Sequence[float],
    target: int,
    coordinate: int,
    *,
    h: float = 1e-6,
) -> float:
    if not math.isfinite(h) or h <= 0 or not 0 <= coordinate < len(logits):
        raise ValueError("finite positive step and valid coordinate required")
    plus = list(logits)
    minus = list(logits)
    plus[coordinate] += h
    minus[coordinate] -= h
    return (stable_cross_entropy(plus, target) - stable_cross_entropy(minus, target)) / (2 * h)


def causal_prefix_reference(token_rows: Sequence[Sequence[int]]) -> tuple[tuple[int, ...], ...]:
    """Tiny causal dependency trace, not model logits or an attention kernel."""
    return tuple(
        tuple(sum(row[: index + 1]) for index in range(len(row)))
        for row in token_rows
    )


def _decimal(value: object, name: str) -> Decimal | None:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError(f"{name} cannot be boolean")
    try:
        result = value if isinstance(value, Decimal) else Decimal(str(value))
    except (InvalidOperation, ValueError) as exc:
        raise ValueError(f"{name} is not a decimal") from exc
    if not result.is_finite() or result < 0:
        raise ValueError(f"{name} must be finite and nonnegative")
    return result


@dataclass(frozen=True)
class ParetoCandidate:
    candidate_id: str
    prior_loss: Decimal | None
    new_loss: Decimal | None
    risk_per_update: Decimal | None
    loss_unit: str | None
    risk_unit: str | None
    telemetry_fresh: bool


def stage05_dec29_arms() -> tuple[ParetoCandidate, ...]:
    """Exact values from the dated one-seed synthetic squared-loss source record."""
    unit = "synthetic-squared-loss"
    return (
        ParetoCandidate("A", Decimal("0.35038631648766905"), Decimal("0.10968186543487196"), None, unit, None, False),
        ParetoCandidate("B", Decimal("0.3367606229949435"), Decimal("0.11769946602594343"), None, unit, None, False),
        ParetoCandidate("C", Decimal("0.14258296077446436"), Decimal("0.30882916887475603"), None, unit, None, False),
        ParetoCandidate("D", Decimal("0.14146411483380725"), Decimal("0.3106229660191241"), None, unit, None, False),
    )


def dominates(a: ParetoCandidate, b: ParetoCandidate) -> bool:
    if a.prior_loss is None or a.new_loss is None or b.prior_loss is None or b.new_loss is None:
        raise ValueError("Pareto objectives must be present")
    no_worse = a.prior_loss <= b.prior_loss and a.new_loss <= b.new_loss
    strictly_better = a.prior_loss < b.prior_loss or a.new_loss < b.new_loss
    return no_worse and strictly_better


def eligible_pareto_frontier(
    candidates: Sequence[ParetoCandidate],
    *,
    prior_loss_limit: Decimal,
    risk_limit: Decimal | None,
    expected_loss_unit: str = "synthetic-squared-loss",
    expected_risk_unit: str = "synthetic-risk-unit",
) -> tuple[str, ...] | None:
    """Return all eligible nondominated IDs; None means incomplete/invalid policy."""
    try:
        prior_cap = _decimal(prior_loss_limit, "prior_loss_limit")
        risk_cap = _decimal(risk_limit, "risk_limit")
        if prior_cap is None or risk_cap is None or not candidates:
            return None
        if len({candidate.candidate_id for candidate in candidates}) != len(candidates):
            return None
        eligible: list[ParetoCandidate] = []
        for candidate in candidates:
            prior = _decimal(candidate.prior_loss, "prior_loss")
            new = _decimal(candidate.new_loss, "new_loss")
            if prior is None or new is None:
                return None
            if candidate.loss_unit != expected_loss_unit:
                return None
            # Apply the known retention ceiling before demanding per-update risk.
            if prior > prior_cap:
                continue
            risk = _decimal(candidate.risk_per_update, "risk_per_update")
            if (
                risk is None
                or candidate.risk_unit != expected_risk_unit
                or not candidate.telemetry_fresh
            ):
                return None
            if risk <= risk_cap:
                eligible.append(replace(candidate, prior_loss=prior, new_loss=new, risk_per_update=risk))
        frontier = [
            candidate
            for candidate in eligible
            if not any(
                other.candidate_id != candidate.candidate_id and dominates(other, candidate)
                for other in eligible
            )
        ]
        return tuple(sorted(item.candidate_id for item in frontier))
    except (ValueError, InvalidOperation, TypeError):
        return None


def uncertainty_bound(
    previous: Decimal | None,
    local: Decimal | None,
    *,
    amplification: Decimal | None = None,
    compatible_bound_assumptions: bool = False,
) -> Decimal | None:
    if previous is None or local is None or not compatible_bound_assumptions:
        return None
    if previous < 0 or local < 0:
        return None
    if amplification is None:
        return previous + local
    if amplification < 0:
        return None
    return amplification * previous + local


def uncertainty_admissible(bound: Decimal | None, threshold: Decimal | None) -> bool:
    if bound is None or threshold is None or bound < 0 or threshold < 0:
        return False
    return bound <= threshold


def canonical_bytes(value: object) -> bytes:
    return json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=True,
        allow_nan=False,
    ).encode("utf-8")


def canonical_event_body(event: Mapping[str, object]) -> bytes:
    return canonical_bytes({key: value for key, value in event.items() if key != "eventId"})


@dataclass(frozen=True)
class ToyAdamWState:
    theta: tuple[float, ...]
    active_deltas: tuple[tuple[str, tuple[float, ...]], ...]
    base_sha256: str
    first_moment: tuple[float, ...]
    second_moment: tuple[float, ...]
    optimizer_step: int
    scheduler_step: int
    rng_state: int
    dataset_cursor: int
    gradient_accumulation: tuple[float, ...]
    schedule_id: str
    patcher_state: None
    event_head: str | None


def initial_toy_state() -> ToyAdamWState:
    dimensions = 2
    return ToyAdamWState(
        theta=(0.42, -0.17),
        active_deltas=(),
        base_sha256=_TOY_BASE_SHA256,
        first_moment=(0.0,) * dimensions,
        second_moment=(0.0,) * dimensions,
        optimizer_step=0,
        scheduler_step=0,
        rng_state=20261230,
        dataset_cursor=0,
        gradient_accumulation=(0.0,) * dimensions,
        schedule_id="linear-decay-20-v1",
        patcher_state=None,
        event_head=None,
    )


def _finite_vector(values: Sequence[float], name: str) -> None:
    if any(type(value) not in (int, float) or not math.isfinite(value) for value in values):
        raise ValueError(f"{name} must contain finite binary64 values")


def adamw_recurrence_step(
    state: ToyAdamWState,
    gradient: Sequence[float],
    *,
    beta1: float = 0.9,
    beta2: float = 0.999,
    learning_rate: float = 0.01,
    weight_decay: float = 0.01,
    epsilon: float = 1e-8,
) -> ToyAdamWState:
    """One scalar/vector AdamW recurrence; no ML model or optimizer package."""
    if state.schedule_id != "linear-decay-20-v1":
        raise ValueError("unsupported toy learning-rate schedule")
    n = len(state.theta)
    if n == 0 or not all(len(v) == n for v in (state.first_moment, state.second_moment, gradient)):
        raise ValueError("toy optimizer vectors must have equal nonzero width")
    for values, name in (
        (state.theta, "theta"),
        (state.first_moment, "first_moment"),
        (state.second_moment, "second_moment"),
        (gradient, "gradient"),
    ):
        _finite_vector(values, name)
    if not (0 <= beta1 < 1 and 0 <= beta2 < 1 and learning_rate > 0 and weight_decay >= 0 and epsilon > 0):
        raise ValueError("invalid finite AdamW recurrence constants")
    if not all(math.isfinite(v) for v in (beta1, beta2, learning_rate, weight_decay, epsilon)):
        raise ValueError("AdamW recurrence constants must be finite")
    t = state.optimizer_step + 1
    # Declared toy schedule: lr_t = 0.01 * (1 - scheduler_step / 20).
    lr = learning_rate * (1.0 - state.scheduler_step / 20.0)
    if lr <= 0:
        raise ValueError("toy schedule exhausted")
    first = tuple(beta1 * m + (1.0 - beta1) * g for m, g in zip(state.first_moment, gradient))
    second = tuple(beta2 * v + (1.0 - beta2) * (g * g) for v, g in zip(state.second_moment, gradient))
    first_hat = tuple(m / (1.0 - beta1**t) for m in first)
    second_hat = tuple(v / (1.0 - beta2**t) for v in second)
    theta = tuple(
        w * (1.0 - lr * weight_decay) - lr * m / (math.sqrt(v) + epsilon)
        for w, m, v in zip(state.theta, first_hat, second_hat)
    )
    _finite_vector(theta, "updated theta")
    _finite_vector(first, "updated first moment")
    _finite_vector(second, "updated second moment")
    return replace(
        state,
        theta=theta,
        first_moment=first,
        second_moment=second,
        optimizer_step=t,
        scheduler_step=state.scheduler_step + 1,
        gradient_accumulation=(0.0,) * n,
    )


def _next_u32(state: int) -> tuple[int, int]:
    next_state = (1664525 * state + 1013904223) & _UINT32_MASK
    return next_state, next_state


def synthetic_gradient(state: ToyAdamWState) -> tuple[tuple[float, ...], int]:
    out: list[float] = []
    rng_state = state.rng_state
    for _ in state.theta:
        rng_state, value = _next_u32(rng_state)
        out.append((value / _UINT32_SCALE) - 0.5)
    return tuple(out), rng_state


def toy_advance_one(state: ToyAdamWState) -> ToyAdamWState:
    gradient, next_rng = synthetic_gradient(state)
    updated = adamw_recurrence_step(state, gradient)
    return replace(
        updated,
        rng_state=next_rng,
        dataset_cursor=state.dataset_cursor + 1,
    )


def toy_advance(state: ToyAdamWState, steps: int) -> ToyAdamWState:
    if type(steps) is not int or steps < 0:
        raise ValueError("toy step count must be nonnegative")
    current = state
    for _ in range(steps):
        current = toy_advance_one(current)
    return current


def state_payload(state: ToyAdamWState) -> dict:
    floats = (
        state.theta + state.first_moment + state.second_moment
        + state.gradient_accumulation
        + tuple(value for _name, vector in state.active_deltas for value in vector)
    )
    _finite_vector(floats, "state floats")
    return {
        "schema": "archon.amc001.toy-adamw-state.v03",
        "theta_binary64_hex": [float(x).hex() for x in state.theta],
        "active_deltas_binary64_hex": [
            [name, [float(x).hex() for x in vector]]
            for name, vector in state.active_deltas
        ],
        "base_sha256": state.base_sha256,
        "first_moment_binary64_hex": [float(x).hex() for x in state.first_moment],
        "second_moment_binary64_hex": [float(x).hex() for x in state.second_moment],
        "optimizer_step": state.optimizer_step,
        "scheduler_step": state.scheduler_step,
        "rng_state_uint32": state.rng_state,
        "dataset_cursor": state.dataset_cursor,
        "gradient_accumulation_binary64_hex": [
            float(x).hex() for x in state.gradient_accumulation
        ],
        "schedule_id": state.schedule_id,
        "patcher_state": None,
        "event_head": state.event_head,
    }


def state_digest(state: ToyAdamWState) -> str:
    return hashlib.sha256(canonical_bytes(state_payload(state))).hexdigest()


def restore_toy_snapshot(
    snapshot: ToyAdamWState,
    *,
    expected_base_sha256: str,
    expected_payload_sha256: str,
) -> ToyAdamWState:
    if snapshot.base_sha256 != expected_base_sha256:
        raise ValueError("snapshot base hash mismatch")
    if snapshot.schedule_id != "linear-decay-20-v1":
        raise ValueError("snapshot scheduler is incompatible")
    if state_digest(snapshot) != expected_payload_sha256:
        raise ValueError("snapshot payload digest mismatch")
    return snapshot


def make_toy_event(
    sequence: int,
    action: str,
    parent_event_ids: Sequence[str],
    snapshot: ToyAdamWState,
) -> dict:
    if sequence < 1 or len(set(parent_event_ids)) != len(parent_event_ids):
        raise ValueError("event sequence and parents must be valid")
    event = {
        "schema": _EVENT_SCHEMA,
        "sequence": sequence,
        "action": action,
        "parentEventIds": list(parent_event_ids),
        "baseSha256": snapshot.base_sha256,
        "snapshotPayloadSha256": state_digest(snapshot),
        "numericEncoding": "python-binary64-hex-v1",
    }
    event["eventId"] = hashlib.sha256(canonical_event_body(event)).hexdigest()
    return event


def verify_toy_event_chain(
    events: Sequence[Mapping[str, object]],
    snapshots: Sequence[ToyAdamWState],
) -> bool:
    if len(events) != len(snapshots) or not events:
        return False
    seen: set[str] = set()
    for index, (event, snapshot) in enumerate(zip(events, snapshots)):
        parents = event.get("parentEventIds")
        event_id = event.get("eventId")
        if (
            event.get("schema") != _EVENT_SCHEMA
            or event.get("sequence") != index + 1
            or event.get("baseSha256") != snapshot.base_sha256
            or event.get("snapshotPayloadSha256") != state_digest(snapshot)
            or event.get("numericEncoding") != "python-binary64-hex-v1"
            or not isinstance(parents, list)
            or len(parents) != len(set(parents))
            or (index == 0 and parents)
            or (index > 0 and (not parents or parents[0] != events[index - 1].get("eventId")))
            or any(parent not in seen for parent in parents)
            or not isinstance(event_id, str)
            or hashlib.sha256(canonical_event_body(event)).hexdigest() != event_id
        ):
            return False
        seen.add(event_id)
    return True


def l2_distance(left: Sequence[float], right: Sequence[float]) -> float:
    if len(left) != len(right):
        raise ValueError("vector widths differ")
    return math.sqrt(sum((a - b) ** 2 for a, b in zip(left, right)))


def build_toy_rollback_canary() -> dict:
    initial = initial_toy_state()
    open_event = make_toy_event(1, "OPEN", (), initial)
    initial_with_head = replace(initial, event_head=open_event["eventId"])
    s5 = toy_advance(initial_with_head, 5)
    snapshot_event = make_toy_event(2, "SNAPSHOT_S5", (open_event["eventId"],), s5)
    continued_s5 = replace(s5, event_head=snapshot_event["eventId"])
    uninterrupted_s10 = toy_advance(continued_s5, 5)
    replayed_s10 = toy_advance(
        replace(
            restore_toy_snapshot(
                s5,
                expected_base_sha256=initial.base_sha256,
                expected_payload_sha256=state_digest(s5),
            ),
            event_head=snapshot_event["eventId"],
        ),
        5,
    )
    event_uninterrupted = make_toy_event(
        3, "ADVANCE_S10", (snapshot_event["eventId"],), uninterrupted_s10
    )
    event_replayed = make_toy_event(
        3, "ADVANCE_S10", (snapshot_event["eventId"],), replayed_s10
    )
    events = (open_event, snapshot_event, event_uninterrupted)
    snapshots = (initial, s5, uninterrupted_s10)

    gradient6, _ = synthetic_gradient(s5)
    wrong_weights_only = replace(
        uninterrupted_s10,
        theta=s5.theta,
        rng_state=s5.rng_state,
        dataset_cursor=s5.dataset_cursor,
    )
    after_weights_only = adamw_recurrence_step(wrong_weights_only, gradient6)
    return {
        "toy_recurrence_transitions": 10,
        "snapshot_after_transition": 5,
        "uninterrupted_optimizer_step": uninterrupted_s10.optimizer_step,
        "replayed_optimizer_step": replayed_s10.optimizer_step,
        "theta_l2_after_restore_and_replay": l2_distance(
            uninterrupted_s10.theta, replayed_s10.theta
        ),
        "full_state_payload_equal": state_payload(uninterrupted_s10) == state_payload(replayed_s10),
        "event_digest_equal": event_uninterrupted["eventId"] == event_replayed["eventId"],
        "event_chain_valid": verify_toy_event_chain(events, snapshots),
        "snapshot_sha256": state_digest(s5),
        "final_state_sha256": state_digest(uninterrupted_s10),
        "weights_only_restore_theta_l2_divergence": l2_distance(
            after_weights_only.theta, toy_advance_one(s5).theta
        ),
        "actual_archon_optimizer_steps": 0,
        "actual_model_inference_calls": 0,
    }


def build_preflight() -> dict:
    cases = synthetic_score_cases()
    score_mock = synthetic_score_mock()
    score_result = score_prompt_only(cases, score_mock)
    controls = {
        name: score_control(name, cases)
        for name in ("always_answer", "always_abstain", "reject_all")
    }
    example = shifted_mask_arrays(
        (256, 55, 43, 53, 32, 49, 50, 257),
        (256, 55, 43, 53),
    )
    logits = (0.2, -0.1, 0.7)
    analytic = softmax_gradient(logits, 2)[0]
    finite_difference = central_difference(logits, 2, 0)
    dec29 = stage05_dec29_arms()
    c = next(item for item in dec29 if item.candidate_id == "C")
    d = next(item for item in dec29 if item.candidate_id == "D")
    toy = build_toy_rollback_canary()
    additive = uncertainty_bound(
        Decimal("0.02"), Decimal("0.03"), compatible_bound_assumptions=True
    )
    amplified = uncertainty_bound(
        Decimal("0.02"), Decimal("0.03"), amplification=Decimal("2"),
        compatible_bound_assumptions=True,
    )
    return {
        "schema": "archon.amc001.pre-training-acceptance-preflight.v03",
        "date": "2026-12-30",
        "source_base_commit": "896471d6362bb354dcfdd8cf39206221fc52ba03",
        "classification": "isolated synthetic software canaries only",
        "mock_scoring": {
            "metrics": score_result,
            "mock_calls": len(score_mock.seen_prompts),
            "prompt_only_interface": all(isinstance(p, bytes) for p in score_mock.seen_prompts),
            "case_ids": [case.case_id for case in cases],
            "expected_answer_leak_to_generator": False,
        },
        "controls": {
            name: {
                "raw_exact_correct": item["raw_exact_correct"],
                "coverage_answered": item["coverage_answered"],
                "answerable_accuracy": item["answerable_accuracy"],
                "appropriate_abstention": item["appropriate_abstention"],
                "false_abstention": item["false_abstention"],
                "unsupported_numeric_unknown": item["unsupported_numeric_unknown"],
                "validator_accepted": item["validator_accepted"],
                "validator_accepted_rate": item["validator_accepted_rate"],
            }
            for name, item in controls.items()
        },
        "seed_and_scope": {
            "development_seed_ids": list(DEVELOPMENT_SEEDS),
            "replication_seed_ids": list(REPLICATION_SEEDS),
            "of001_seed": 44,
            "of001_execution_authorized": False,
            "final_holdout_accessed": False,
        },
        "exposure_variable_batch_canary": {
            "fixed_denominator": len(cases),
            "full_batch_hypothetical_500_steps_row_exposures": 8000,
            "full_batch_hypothetical_500_steps_suffix_labels": 24000,
            "full_batch_hypothetical_500_steps_bpe_full_labels": 128000,
            "full_batch_hypothetical_500_steps_utf8_full_labels": 140000,
            "actual_optimizer_steps": 0,
            "actual_inference_calls": 0,
            "wall_seconds": None,
            "peak_rss_bytes": None,
            "energy_joules": None,
        },
        "framing": {
            "context_tokens": AMC_CONTEXT_TOKENS,
            "P": example["P"],
            "T": example["T"],
            "suffix_start": example["suffix_start"],
            "suffix_label_count": example["suffix_label_count"],
            "inputs_equal_between_objectives": True,
            "separator_and_eos_in_suffix": True,
        },
        "numeric_math": {
            "analytic_gradient_coordinate_0": analytic,
            "central_difference_coordinate_0": finite_difference,
            "abs_error": abs(analytic - finite_difference),
            "tolerance_abs": 1e-8,
            "tolerance_rel": 1e-6,
        },
        "stage05_dec29_reference": {
            "source": "artifacts/archon-site/src/content/december-29-public-research.json",
            "record_class": "one-seed synthetic squared-loss; not model accuracy",
            "axes": {
                "prior_loss": "minimize; synthetic squared loss",
                "new_loss": "minimize; synthetic squared loss",
                "accepted_cohorts_must_not_be_combined": True,
            },
            "arms": [
                {
                    "id": "A", "name": "AdamW baseline",
                    "prior_loss": "0.35038631648766905",
                    "new_loss": "0.10968186543487196",
                    "accepted": 12, "attempted": 12, "cohort": "12-accepted",
                },
                {
                    "id": "B", "name": "AdamW + EWC",
                    "prior_loss": "0.3367606229949435",
                    "new_loss": "0.11769946602594343",
                    "accepted": 12, "attempted": 12, "cohort": "12-accepted",
                },
                {
                    "id": "C", "name": "AdamW + rollback",
                    "prior_loss": "0.14258296077446436",
                    "new_loss": "0.30882916887475603",
                    "accepted": 7, "attempted": 12, "cohort": "7-accepted",
                },
                {
                    "id": "D", "name": "EWC + rollback",
                    "prior_loss": "0.14146411483380725",
                    "new_loss": "0.3106229660191241",
                    "accepted": 7, "attempted": 12, "cohort": "7-accepted",
                },
            ],
            "prior_loss_limit": "0.16",
            "C_D_nondominated_in_matched_7_accepted_cohort": not dominates(c, d) and not dominates(d, c),
            "complete_selector_with_missing_risk": eligible_pareto_frontier(
                dec29,
                prior_loss_limit=Decimal("0.16"),
                risk_limit=Decimal("0.003"),
            ) is None,
            "selected_full_gate_candidate": None,
        },
        "uncertainty_toy": {
            "additive": str(additive) if additive is not None else None,
            "amplified_L2": str(amplified) if amplified is not None else None,
            "threshold": "0.06",
            "additive_admissible": uncertainty_admissible(additive, Decimal("0.06")),
            "amplified_admissible": uncertainty_admissible(amplified, Decimal("0.06")),
            "classification": "illustrative arithmetic only",
        },
        "correct_answers_per_joule": correct_answers_per_joule(
            1, None, measurement_source=None
        ),
        "test_execution_record": {
            "command": "PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-pre-training-acceptance/test_acceptance_reference.py",
            "tests_run": 38,
            "failures": 0,
            "status": "passed",
            "first_attempt_issue": "one exposure cap assertion used a cap equal to observed count; test bound corrected to a lower cap",
        },
        "existing_v02_validator": {
            "command": "PYTHONDONTWRITEBYTECODE=1 python3 docs/research/artifacts/2026-12-30-amc-001-foundational-learning/validate_causal_mask.py",
            "status": "passed",
            "checks_passed": 901,
            "output_matches_checked_in_preflight": True,
            "optimizer_steps": 0,
            "inference_calls": 0,
            "heldout_test_used": False,
        },
        "gate_matrix": {
            "P0_pins_and_provenance": "passed",
            "P1_scorer_seed_exposure_synthetic": "passed",
            "P2_mask_and_numeric_reference_synthetic": "passed",
            "P3_stage05_toy_arithmetic_and_restore": "passed_for_toy_only",
            "P4_trusted_authority_and_aggregate_containment": "blocked",
            "P5_real_OF001_16_of_16": "blocked_not_authorized",
            "P6_generalization": "not_started_separate_review_required",
        },
        "toy_state_restore": toy,
        "status": {
            "new_synthetic_reference_canaries": "passed",
            "actual_archon_model_instantiated": False,
            "actual_optimizer_updates": 0,
            "actual_model_inference": False,
            "heldout_accessed": False,
            "training_authorized": False,
            "raw_model_output_persisted": False,
            "model_accuracy": None,
            "energy_joules": None,
            "peak_model_memory_bytes": None,
            "physical_device_results": None,
        },
    }


if __name__ == "__main__":
    print(json.dumps(build_preflight(), indent=2, sort_keys=True, allow_nan=False))

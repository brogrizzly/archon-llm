"""AMCA v0.1 reviewed, model-free reference.

Independent implementation from partial screenshots, not a transcription.
No torch, model loader, inference callback, optimizer, or holdout reader.
The R4 planner supplies only prompt/prefix, and scoring consumes supplied
outcomes in memory. Synthetic self-tests are not trained model results.
"""
from __future__ import annotations

from dataclasses import dataclass
from hashlib import sha256
from math import isfinite
import json
import re
from typing import Iterable

FIXTURE_SHA = "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c"
WEIGHTS_SHA = "023255df5336a38529c9b1c8befc19a2d2f7191fbbb2f1eb9b2e3432c064ad96"
DEV_SEEDS = frozenset((44, 55, 66))
LOCKED_SEEDS = frozenset((77, 88, 99))
BOS, EOS, CONTEXT, BYTE_CAP, NEW_CAP = 256, 257, 64, 512, 16
SEP = b" "
ARMS = ("original", "single_ascii_space")
CANON = re.compile(rb"(?:0|[1-9][0-9]*)")
NUMERIC = re.compile(rb"[ \t]*([0-9]+)[ \t]*")


class Denied(ValueError):
    pass


def require_int(n, lo=0, hi=None):
    if type(n) is not int or n < lo or (hi is not None and n > hi):
        raise Denied("invalid integer")
    return n


def validate_utf8_input(raw: bytes) -> tuple[bool, str | None]:
    if type(raw) is not bytes:
        raise Denied("prompt must be bytes")
    try:
        return True, raw.decode("utf-8", errors="strict")
    except UnicodeDecodeError:
        return False, None


def check_context_boundary(raw: bytes, max_new_tokens: int = NEW_CAP) -> bool:
    """Conservative R4 rule: BOS + actual bytes + entire output budget <= 64.

    EOS is absent from the prefix. The output budget includes generated EOS.
    Existing inference may stop at context limit; R4 disallows that ambiguity
    at admission. 512-byte generic cap is independently checked.
    """
    require_int(max_new_tokens, 1, NEW_CAP)
    ok, text = validate_utf8_input(raw)
    return bool(ok and text.strip() and len(raw) <= BYTE_CAP
                and 1 + len(raw) + max_new_tokens <= CONTEXT)


def validate_seed_split(seed: int, split: str, *, r4: bool = False) -> None:
    """Scope classification only, never trusted permission."""
    require_int(seed)
    if seed not in DEV_SEEDS or split not in ("overfit", "development_diagnostic"):
        raise Denied("seed or split locked/unsupported")
    if r4 and (seed != 55 or split != "overfit"):
        raise Denied("R4 is seed55 frozen overfit only")


@dataclass(frozen=True)
class Case:
    case_id: str
    category: str
    prompt: bytes
    operands: tuple[int, ...]
    stored_target: str | None

    def expected(self) -> str | None:
        if type(self.case_id) is not str or not self.case_id:
            raise Denied("invalid case id")
        if type(self.operands) is not tuple:
            raise Denied("operands must be tuple")
        for n in self.operands:
            require_int(n, 0, 999999)
        if self.category == "recognition" and len(self.operands) == 1:
            value = str(self.operands[0])
        elif self.category == "addition" and len(self.operands) == 2:
            value = str(sum(self.operands))
        elif self.category == "unanswerable" and not self.operands:
            value = None
        else:
            raise Denied("unsupported category/operands")
        if self.stored_target != value:
            raise Denied("stored target differs from independent reference")
        return value

    def semantic_key(self):
        self.expected()
        if self.category == "unanswerable":
            raise Denied("unanswerable semantics require separate registered labels")
        return (self.category, tuple(sorted(self.operands)))


def detect_semantic_duplicates(training: Iterable[Case], diagnostic: Iterable[Case]):
    """Commutative pairs and rephrasings share typed operand identity.
    Does not parse arbitrary prose or claim natural-language equivalence.
    """
    seen = {c.semantic_key() for c in training}
    duplicates = []
    for c in diagnostic:
        if c.semantic_key() in seen:
            duplicates.append(c.case_id)
        seen.add(c.semantic_key())
    return tuple(duplicates)


@dataclass(frozen=True)
class Attempt:
    case_id: str
    arm: str
    prompt: bytes
    prefix_ids: tuple[int, ...]
    max_new_tokens: int = NEW_CAP


@dataclass(frozen=True)
class Outcome:
    case_id: str
    arm: str
    status: str  # eos, max_new_tokens, context_limit, generation_error
    completion: bytes | None
    runtime_tag: str
    # Actual callback-provided generated IDs, including EOS if returned.
    generated_ids: tuple[int, ...] | None = None


@dataclass(frozen=True)
class Score:
    case_id: str
    deterministic_rejected: bool = False
    generation_error: bool = False
    invalid_output_utf8: bool = False
    numeric_parse: bool = False
    arithmetic_pass: bool = False
    canonical_integer_format: bool = False
    eos: bool = False
    raw_text_exact: bool = False
    strict_exact: bool = False
    separator_inclusive_exact: bool = False
    abstained: bool = False
    numeric_on_unknown: bool = False
    numeric_bearing_on_unknown: bool = False
    json_valid: None = None  # curriculum 5 locked; no speculative schema


def _validate_outcome(out: Outcome, prefix_length: int) -> None:
    if type(out.runtime_tag) is not str or not out.runtime_tag.strip():
        raise Denied("runtime fingerprint required; do not default to cpu-fp32")
    if out.status == "generation_error":
        if out.completion is not None or out.generated_ids is not None:
            raise Denied("error outcome cannot supply a partial completion")
        return
    if out.status not in ("eos", "max_new_tokens", "context_limit"):
        raise Denied("unknown finish status")
    if type(out.completion) is not bytes:
        raise Denied("missing returned bytes")
    count = len(out.completion) + (out.status == "eos")
    if count > NEW_CAP or prefix_length + count > CONTEXT:
        raise Denied("output length exceeds reserved capacity")
    if out.generated_ids is not None:
        if type(out.generated_ids) is not tuple:
            raise Denied("token IDs must be tuple")
        for token in out.generated_ids:
            require_int(token, 0, EOS)
        expected_ids = tuple(out.completion) + ((EOS,) if out.status == "eos" else ())
        if out.generated_ids != expected_ids:
            raise Denied("generated byte IDs differ from output/termination")


def score_single_output(case: Case, raw_prompt: bytes, out: Outcome | None,
                        unlocked_curriculum_level: int = 2) -> Score:
    if type(unlocked_curriculum_level) is not int or unlocked_curriculum_level not in (1, 2):
        raise Denied("later curriculum and JSON scoring locked")
    if case.category == "addition" and unlocked_curriculum_level == 1:
        raise Denied("addition locked")
    target = case.expected()
    if raw_prompt not in (case.prompt, case.prompt + SEP):
        raise Denied("scoring prompt differs from case or exact separator variant")
    if not check_context_boundary(raw_prompt):
        if out is not None:
            raise Denied("denied input was unexpectedly executed")
        return Score(case.case_id, deterministic_rejected=True)
    if out is None:
        raise Denied("missing outcome is an accounting failure, not abstention")
    if out.case_id != case.case_id:
        raise Denied("case/outcome mismatch")
    _validate_outcome(out, 1 + len(raw_prompt))
    if out.status == "generation_error":
        return Score(case.case_id, generation_error=True)
    raw = out.completion
    eos = out.status == "eos"
    ok, decoded = validate_utf8_input(raw)
    if not ok:
        return Score(case.case_id, invalid_output_utf8=True, eos=eos,
                     numeric_bearing_on_unknown=(target is None and bool(re.search(rb"[0-9]", raw))))
    number = NUMERIC.fullmatch(raw)
    canonical = CANON.fullmatch(raw) is not None
    arithmetic = target is not None and number is not None and int(number.group(1)) == int(target)
    exact = target is not None and canonical and eos and raw == target.encode("ascii")
    separator_exact = target is not None and eos and raw == SEP + target.encode("ascii")
    numeric_unknown = target is None and number is not None
    return Score(case.case_id, numeric_parse=number is not None, arithmetic_pass=arithmetic,
                 canonical_integer_format=canonical, eos=eos,
                 raw_text_exact=(target is not None and raw == target.encode("ascii")), strict_exact=exact,
                 separator_inclusive_exact=separator_exact,
                 abstained=(raw == b"unknown" and eos),
                 numeric_on_unknown=numeric_unknown,
                 numeric_bearing_on_unknown=(target is None and any(ch.isdecimal() for ch in decoded)))


def _unique_pairs(pairs):
    d = {}
    for k, v in pairs:
        if k in d:
            raise Denied("duplicate JSON property")
        d[k] = v
    return d


def load_frozen_cases(raw: bytes) -> tuple[Case, ...]:
    """Only exact public overfit fixture bytes, no split loader or holdout."""
    if type(raw) is not bytes or len(raw) != 3192 or sha256(raw).hexdigest() != FIXTURE_SHA:
        raise Denied("frozen fixture pin mismatch")
    rows = [json.loads(line, object_pairs_hook=_unique_pairs)
            for line in raw.decode("utf-8", errors="strict").splitlines()]
    cases = []
    for row in rows:
        if row["split"] != "overfit":
            raise Denied("unexpected split")
        c = Case(row["id"], row["category"], row["prompt"].encode("utf-8"),
                 tuple(row["operands"]), row["target"])
        c.expected()
        if c.prompt.endswith(SEP):
            raise Denied("fixture prompt already ends in separator")
        cases.append(c)
    if len(cases) != 16 or len({c.case_id for c in cases}) != 16:
        raise Denied("unexpected fixture count or duplicate ID")
    return tuple(cases)


def make_r4_plan(raw_fixture: bytes) -> tuple[Attempt, ...]:
    validate_seed_split(55, "overfit", r4=True)
    plan = []
    for c in load_frozen_cases(raw_fixture):
        for arm in ARMS:
            prompt = c.prompt + (SEP if arm == ARMS[1] else b"")
            if not check_context_boundary(prompt):
                raise Denied("frozen prompt cannot reserve full output budget")
            plan.append(Attempt(c.case_id, arm, prompt, (BOS, *prompt)))
    return tuple(plan)


def evaluate_r4_framing_alignment(raw_fixture: bytes, outcomes: Iterable[Outcome]) -> dict:
    """Score exactly 32 submitted outcomes once; no callbacks or live execution.

    Outcomes use strict case/arm order from make_r4_plan. Raw text/IDs are not
    returned. Call attempts and generation errors remain in denominators.
    """
    plan = make_r4_plan(raw_fixture)
    cases = {c.case_id: c for c in load_frozen_cases(raw_fixture)}
    outs = tuple(outcomes)
    if len(outs) != 32:
        raise Denied("expected exactly 32 outcomes, including errors")
    if len({o.runtime_tag for o in outs}) != 1:
        raise Denied("mixed runtime fingerprints")
    scores = {}
    for att, outcome in zip(plan, outs):
        if (att.case_id, att.arm) != (outcome.case_id, outcome.arm):
            raise Denied("outcome order/identity mismatch")
        scores[(att.case_id, att.arm)] = score_single_output(cases[att.case_id], att.prompt, outcome)
    metrics = ("strict_exact", "raw_text_exact", "arithmetic_pass", "canonical_integer_format", "eos",
               "separator_inclusive_exact", "generation_error", "invalid_output_utf8")
    arms = {arm: {"denominator": 16, **{m: sum(getattr(scores[(c, arm)], m) for c in cases)
                                       for m in metrics}} for arm in ARMS}
    a, b = ARMS
    improved = sum(not scores[(c, a)].strict_exact and scores[(c, b)].strict_exact for c in cases)
    worsened = sum(scores[(c, a)].strict_exact and not scores[(c, b)].strict_exact for c in cases)
    paired_raw_changed = sum((outs[i].status, outs[i].completion) !=
                             (outs[i+1].status, outs[i+1].completion)
                             for i in range(0, 32, 2))
    return {"scope": "in_memory_supplied_outcomes_only", "arms": arms,
            "paired_raw_or_status_changed": paired_raw_changed, "strict_improved": improved,
            "strict_worsened": worsened, "gate_b_16_of_16": arms[b]["strict_exact"] == 16,
            "outcome_count": 32, "runtime_tag": outs[0].runtime_tag,
            "raw_outputs_persisted": False, "json_valid": None}


def check_determinism(outcomes: Iterable[Outcome]) -> dict:
    """Separate repeatability under an explicitly pinned runtime from correctness."""
    o = tuple(outcomes)
    if len(o) < 2 or len({(x.case_id, x.arm, x.runtime_tag) for x in o}) != 1:
        raise Denied("need repeats of same case, arm and runtime")
    for x in o:
        _validate_outcome(x, 0)  # Full prefix context is checked by planner/scorer.
    if any(x.status == "generation_error" for x in o):
        return {"raw_equal": False, "token_equal": None, "generation_error": True}
    return {"raw_equal": all((x.status, x.completion) == (o[0].status, o[0].completion) for x in o),
            "token_equal": None if any(x.generated_ids is None for x in o)
            else all(x.generated_ids == o[0].generated_ids for x in o),
            "generation_error": False}


def check_algebraic_consistency(a: int, b: int, *, identity, ab, ba, successor) -> dict:
    """Supplied parsed predictions only; no callback or hidden model calls."""
    require_int(a); require_int(b)
    for n in (identity, ab, ba, successor):
        if n is not None:
            require_int(n)
    comm = ab is not None and ab == ba
    succ = ab is not None and successor is not None and successor == ab + 1
    return {"identity_exact": identity == a, "comm_consistent": comm,
            "comm_exact": comm and ab == a+b, "succ_consistent": succ,
            "succ_exact": succ and ab == a+b and successor == a+b+1}


def compute_abstention_report(cases: Iterable[Case], scores: Iterable[Score]) -> dict:
    """Fixed entire-suite counts plus conditional model metrics after admission.
    Generation errors and malformed outputs never masquerade as abstention.
    """
    cases, scores = tuple(cases), tuple(scores)
    if not cases or len(cases) != len(scores) or len({c.case_id for c in cases}) != len(cases):
        raise Denied("empty, misaligned or duplicate case IDs")
    ans = [0, 0, 0, 0, 0, 0]  # total, denied, strict, numeric, abstain, other
    unk = [0, 0, 0, 0, 0]     # total, denied, abstain, numeric, numeric-bearing
    for c, s in zip(cases, scores):
        if c.case_id != s.case_id:
            raise Denied("score order/identity mismatch")
        if ((s.strict_exact and not (s.numeric_parse and s.raw_text_exact and s.arithmetic_pass and s.canonical_integer_format and s.eos))
                or (s.abstained and (s.numeric_parse or not s.eos))
                or (s.deterministic_rejected and (s.generation_error or s.numeric_parse or s.abstained or s.strict_exact))
                or (s.generation_error and (s.numeric_parse or s.abstained or s.strict_exact))
                or (s.numeric_on_unknown and not s.numeric_bearing_on_unknown)):
            raise Denied("contradictory score flags")
        if c.expected() is not None:
            ans[0] += 1; ans[1] += s.deterministic_rejected
            ans[2] += s.strict_exact; ans[3] += s.numeric_parse
            ans[4] += s.abstained
            ans[5] += not(s.deterministic_rejected or s.numeric_parse or s.abstained)
        else:
            unk[0] += 1; unk[1] += s.deterministic_rejected
            unk[2] += s.abstained; unk[3] += s.numeric_on_unknown
            unk[4] += s.numeric_bearing_on_unknown
    ratio = lambda n,d: n/d if d else None
    return {"answerable_total": ans[0], "answerable_denied": ans[1],
            "answerable_strict_correct": ans[2], "answerable_numeric_responses": ans[3],
            "answerable_abstained": ans[4], "answerable_other_failure": ans[5],
            "strict_accuracy_all": ratio(ans[2],ans[0]),
            "numeric_coverage_admitted": ratio(ans[3],ans[0]-ans[1]),
            "strict_accuracy_when_numeric": ratio(ans[2],ans[3]),
            "false_abstention_rate_admitted": ratio(ans[4],ans[0]-ans[1]),
            "unanswerable_total": unk[0], "unanswerable_denied": unk[1],
            "appropriate_abstention": unk[2], "unsupported_numeric": unk[3],
            "unsupported_numeric_bearing": unk[4],
            "appropriate_abstention_rate_admitted": ratio(unk[2],unk[0]-unk[1]),
            "false_numeric_rate_admitted": ratio(unk[3],unk[0]-unk[1]),
            "false_numeric_bearing_rate_admitted": ratio(unk[4],unk[0]-unk[1])}


@dataclass(frozen=True)
class ResourceTelemetry:
    parameter_count: int
    weight_storage_bytes: int
    peak_memory_mib: float | None = None
    total_latency_seconds: float | None = None
    measured_joules: float | None = None
    offline_completions: int | None = None
    offline_attempts: int | None = None


def summarize_efficiency(correct_complete_answers: int, total_cases: int,
                         telemetry: ResourceTelemetry) -> dict:
    require_int(total_cases); require_int(correct_complete_answers, 0, total_cases)
    require_int(telemetry.parameter_count, 1); require_int(telemetry.weight_storage_bytes, 1)
    for metric in (telemetry.peak_memory_mib, telemetry.total_latency_seconds, telemetry.measured_joules):
        if metric is not None and (type(metric) not in (int,float) or not isfinite(metric) or metric <= 0):
            raise Denied("provided resource value must be positive and finite")
    if (telemetry.offline_attempts is None) != (telemetry.offline_completions is None):
        raise Denied("partial offline telemetry")
    if telemetry.offline_attempts is not None:
        require_int(telemetry.offline_attempts)
        require_int(telemetry.offline_completions, 0, telemetry.offline_attempts)
    return {"parameter_count": telemetry.parameter_count,
            "weight_storage_bytes": telemetry.weight_storage_bytes,
            "peak_memory_mib": telemetry.peak_memory_mib,
            "correct_answers_per_second": None if telemetry.total_latency_seconds is None
            else correct_complete_answers/telemetry.total_latency_seconds,
            "correct_answers_per_joule": None if telemetry.measured_joules is None
            else correct_complete_answers/telemetry.measured_joules,
            "offline_completion_rate": None if not telemetry.offline_attempts
            else telemetry.offline_completions/telemetry.offline_attempts,
            "measured_joules": telemetry.measured_joules}

"""Stage 05 provisional retention-constrained finite-candidate selection.

Synthetic metadata only. Does not train, load models, prove evidence, or authorize
execution. References and protocol: docs/research/2026-12-29-stage-05-pareto.md.
"""
from dataclasses import dataclass
from math import isfinite
from typing import Optional, Sequence


@dataclass(frozen=True)
class Candidate:
    id: str
    scope: str
    prior_loss: float
    new_loss: float
    energy_joules: Optional[float] = None
    peak_memory_mib: Optional[float] = None
    prior_exact_acc: Optional[float] = None
    appropriate_abstention: Optional[float] = None
    answerable_coverage: Optional[float] = None
    new_exact_acc: Optional[float] = None


@dataclass(frozen=True)
class Policy:
    scope: str
    retention_limit: float
    mode: str = "2d"  # provisional loss-only frontier; "4d" requires both telemetry values
    max_energy_joules: Optional[float] = None
    max_memory_mib: Optional[float] = None
    min_prior_acc: Optional[float] = None
    min_appropriate_abstention: Optional[float] = None
    min_answerable_coverage: Optional[float] = None
    min_new_acc: Optional[float] = None


@dataclass(frozen=True)
class Result:
    frontier: tuple
    selected: Optional[Candidate]
    rejected: tuple


def _number(value, *, rate=False):
    if type(value) not in (int, float):
        return False
    try:
        return isfinite(value) and value >= 0 and (not rate or value <= 1)
    except OverflowError:
        return False


def _text(value):
    return type(value) is str and bool(value.strip()) and value == value.strip()


def _policy(policy):
    if type(policy) is not Policy or not _text(policy.scope) or policy.mode not in ("2d", "4d"):
        raise ValueError("Invalid policy")
    if not _number(policy.retention_limit):
        raise ValueError("Invalid retention limit")
    for field in ("max_energy_joules", "max_memory_mib", "min_prior_acc",
                  "min_appropriate_abstention", "min_answerable_coverage", "min_new_acc"):
        val = getattr(policy, field)
        if val is not None and not _number(val, rate=field.startswith("min_")):
            raise ValueError("Invalid threshold: " + field)
    # A competence-aware abstention gate must also require nonzero answerable
    # coverage and actual answer correctness, not merely rejection of prompts.
    if policy.min_appropriate_abstention is not None:
        if (policy.min_answerable_coverage is None or policy.min_answerable_coverage <= 0
                or policy.min_new_acc is None or policy.min_new_acc <= 0):
            raise ValueError("Abstention gate requires positive answerable coverage and new accuracy")


def _candidate_reason(c, p):
    if c.scope != p.scope:
        return "incompatible-comparison-scope"
    if not _number(c.prior_loss) or not _number(c.new_loss):
        return "invalid-loss"
    for field in ("energy_joules", "peak_memory_mib", "prior_exact_acc",
                  "appropriate_abstention", "answerable_coverage", "new_exact_acc"):
        val = getattr(c, field)
        if val is not None and not _number(val, rate=field not in ("energy_joules", "peak_memory_mib")):
            return "invalid-" + field
    if c.prior_loss > p.retention_limit:
        return "retention-limit"
    if p.mode == "4d" and (c.energy_joules is None or c.peak_memory_mib is None):
        return "incomplete-4d-telemetry"
    for field, limit, direction in (
        ("energy_joules", p.max_energy_joules, "max"),
        ("peak_memory_mib", p.max_memory_mib, "max"),
        ("prior_exact_acc", p.min_prior_acc, "min"),
        ("appropriate_abstention", p.min_appropriate_abstention, "min"),
        ("answerable_coverage", p.min_answerable_coverage, "min"),
        ("new_exact_acc", p.min_new_acc, "min"),
    ):
        val = getattr(c, field)
        if limit is not None and (val is None or
            (val > limit if direction == "max" else val < limit)):
            return "gate-" + field
    return None


def _objectives(c, mode):
    base = (c.prior_loss, c.new_loss)
    return base + (c.energy_joules, c.peak_memory_mib) if mode == "4d" else base


def _dominates(a, b, mode):
    x, y = _objectives(a, mode), _objectives(b, mode)
    return all(u <= v for u, v in zip(x, y)) and any(u < v for u, v in zip(x, y))


def select(candidates: Sequence[Candidate], policy: Policy) -> Result:
    """Filter constraints first; compare only one registered scope and mode.

    The scope is a caller-provided identity, not authenticated evidence. The
    caller must validate exact experiment provenance before using the result.
    Loss-only 2D intentionally ignores resource values as ranking objectives.
    """
    _policy(policy)
    eligible, rejected, seen = [], [], {}
    for c in candidates:
        if type(c) is not Candidate or not _text(c.id) or not _text(c.scope):
            raise ValueError("Invalid candidate identity")
        if c.id in seen:
            if c != seen[c.id]:
                raise ValueError("Conflicting duplicate candidate id")
            continue
        seen[c.id] = c
        reason = _candidate_reason(c, policy)
        if reason:
            rejected.append((c.id, reason))
        else:
            eligible.append(c)

    frontier = tuple(sorted(
        (c for c in eligible if not any(
            _dominates(other, c, policy.mode) for other in eligible
        )), key=lambda c: c.id
    ))
    def selection_key(c):
        key = (c.new_loss, c.prior_loss)
        if policy.mode == "4d":
            key += (c.energy_joules, c.peak_memory_mib)
        return key + (c.id,)

    return Result(frontier, min(frontier, key=selection_key, default=None),
                  tuple(sorted(rejected)))

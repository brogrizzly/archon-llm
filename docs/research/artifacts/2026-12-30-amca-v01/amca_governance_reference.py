"""AMCA governance reference v0.1: no model, tools, IO, or real execution.

Only the pinned unapproved R4 proposal and public frozen overfit fixture are
admissible for this in-memory mock controller. The existing workflow gate
remains authoritative for actual execution. A synthetic disposition is not a
ProofGate, Anchor authorization, permission, or external action.
"""
from __future__ import annotations

from dataclasses import dataclass, asdict
from hashlib import sha256

from archon.workflow_gate import preflight
from amca_v01_harness import (
    ARMS, CONTEXT, NEW_CAP, Attempt, Outcome, Score, Denied,
    load_frozen_cases, make_r4_plan, score_single_output,
)

PROPOSAL_SHA = "7c7320aefa715a0150e6437b8ce73972c26d86fe36cd735f7f7b3b7e2f651d5a"
MOCK_RUNTIME = "synthetic-mock-not-a-model"
CAP = 32


def validate_proposal(raw: bytes) -> None:
    """Only this exact unapproved proposal; edits cannot create authority."""
    if (type(raw) is not bytes or len(raw) != 1995
            or sha256(raw).hexdigest() != PROPOSAL_SHA):
        raise Denied("proposal_pin_mismatch")


def real_r4_preflight() -> dict:
    """Read-only existing gate; this reference has no real launch path."""
    gate = preflight("model-evaluation")
    return {
        "disposition": "blocked",
        "workflow_gate": gate,
        "additional_blockers": [
            "r4_proposal_not_authorized",
            "r4_trusted_execution_adapter_unavailable",
        ],
        "actual_execution_available": False,
    }


@dataclass(frozen=True)
class Reservation:
    ordinal: int
    attempt: Attempt


@dataclass(frozen=True)
class Decision:
    ordinal: int
    case_id: str
    arm: str
    disposition: str
    strict_exact: bool
    arithmetic_pass: bool
    format_valid: bool
    eos: bool
    separator_inclusive_exact: bool


def disposition(score: Score) -> str:
    """No fallback arithmetic answer, output cleaning, or learned policy."""
    if score.deterministic_rejected:
        return "reject_input"
    if score.generation_error:
        return "reject_generation_error"
    if score.invalid_output_utf8:
        return "reject_invalid_utf8"
    if score.abstained:
        # R4 contains only answerable rows. Level 7 is still locked.
        return "reject_false_abstention"
    if not score.eos:
        return "reject_incomplete"
    if not score.canonical_integer_format:
        return "reject_format"
    if not score.arithmetic_pass or not score.strict_exact:
        return "reject_incorrect"
    return "accept_mock_candidate"


class MockR4Governor:
    """Serial, bounded, in-memory protocol over supplied mock observations.

    Reference logic for a cooperating caller, not a security boundary against
    arbitrary Python code. No process control, durable authorization, network,
    external effects or production adapter. Reinstantiating a mock is permitted
    for software tests, not evidence of real run replay protection.
    """
    def __init__(self, proposal: bytes, fixture: bytes):
        validate_proposal(proposal)
        self._plan = make_r4_plan(fixture)
        if len(self._plan) != CAP:
            raise Denied("plan_size_mismatch")
        self._cases = {c.case_id: c for c in load_frozen_cases(fixture)}
        self._attempted = 0
        self._pending: Reservation | None = None
        self._decisions: list[Decision] = []
        self._state = "ready"
        self._reason: str | None = None

    def _require_active(self):
        if self._state in ("failed", "complete"):
            raise Denied("terminal_session")

    def _fail(self, reason: str):
        # Pending reservation remains allocated, never refunded.
        self._state, self._reason = "failed", reason
        raise Denied(reason)

    def reserve(self) -> Reservation:
        """Count a reservation before exposing the prompt-only request."""
        self._require_active()
        if self._pending is not None:
            self._fail("pending_attempt_unsettled")
        if self._attempted >= CAP:
            self._fail("attempt_cap_exhausted")
        self._attempted += 1
        self._pending = Reservation(self._attempted, self._plan[self._attempted - 1])
        self._state = "awaiting_observation"
        return self._pending

    def settle(self, ordinal: int, out: Outcome) -> Decision:
        """Check a supplied mock observation against the reservation.

        Raw bytes/IDs are used transiently for AMCA scoring, never retained by
        the controller. Invalid transport/accounting metadata stops the whole
        mock session. A validly reported generation error is a scored miss.
        """
        self._require_active()
        if self._pending is None:
            self._fail("no_pending_attempt")
        pending = self._pending
        att = pending.attempt
        if type(ordinal) is not int or ordinal != pending.ordinal:
            self._fail("reservation_identity_mismatch")
        if (type(out) is not Outcome or type(out.case_id) is not str
                or type(out.arm) is not str
                or (out.case_id, out.arm) != (att.case_id, att.arm)):
            self._fail("outcome_identity_mismatch")
        if type(out.runtime_tag) is not str or out.runtime_tag != MOCK_RUNTIME:
            self._fail("non_mock_runtime")
        if type(out.status) is not str:
            self._fail("invalid_observation")
        # Require actual mock token observations rather than a synthesized EOS
        # boolean. Every pinned prefix plus its full new-token budget fits
        # strictly inside the context window; context-limit is impossible.
        if out.status != "generation_error":
            if type(out.generated_ids) is not tuple:
                self._fail("generated_ids_required")
            if out.status == "max_new_tokens" and len(out.generated_ids) != NEW_CAP:
                self._fail("inconsistent_finish_length")
            if out.status == "context_limit":
                self._fail("unexpected_context_limit")
            if len(att.prefix_ids) + len(out.generated_ids) > CONTEXT:
                self._fail("context_budget_exceeded")
        try:
            score = score_single_output(self._cases[att.case_id], att.prompt, out)
        except (Denied, TypeError, ValueError, OverflowError):
            self._fail("invalid_observation")
        decision = Decision(
            ordinal, att.case_id, att.arm, disposition(score), score.strict_exact,
            score.arithmetic_pass, score.canonical_integer_format, score.eos,
            score.separator_inclusive_exact,
        )
        self._decisions.append(decision)
        self._pending = None
        if self._attempted == CAP:
            self._state, self._reason = "complete", "registered_schedule_settled"
        else:
            self._state = "ready"
        return decision

    def abort(self) -> None:
        self._require_active()
        self._state, self._reason = "failed", "operator_abort"

    def report(self) -> dict:
        """Metadata-only state, with fixed planned denominators, no raw text."""
        arms = {}
        for arm in ARMS:
            ds = [d for d in self._decisions if d.arm == arm]
            arms[arm] = {
                "planned": 16,
                "settled": len(ds),
                "strict_exact": sum(d.strict_exact for d in ds),
                "arithmetic_pass": sum(d.arithmetic_pass for d in ds),
                "separator_inclusive_exact": sum(d.separator_inclusive_exact for d in ds),
                "eos": sum(d.eos for d in ds),
            }
        a, b = (arms[arm] for arm in ARMS)
        completed = self._state == "complete"
        control = (a["strict_exact"] == 0 and a["separator_inclusive_exact"] == 16
                   and a["eos"] == 16) if completed else None
        strict_b = b["strict_exact"] == 16 if completed else None
        return {
            "schema": "archon.amca.mock-governance.v0.1",
            "scope": "synthetic_only",
            "proposal_sha256": PROPOSAL_SHA,
            "state": self._state,
            "reason": self._reason,
            "planned_attempts": CAP,
            "reserved_mock_attempts": self._attempted,
            "settled_mock_observations": len(self._decisions),
            "unsettled_reserved_attempts": self._attempted-len(self._decisions),
            "unreserved_attempts": CAP-self._attempted,
            "arms": arms,
            "mock_control_matches_r3_profile": control,
            "mock_b_gate": strict_b,
            "mock_pair_contract_pass": (control and strict_b) if completed else None,
            "decisions": [asdict(d) for d in self._decisions],
            "execution_authorized": False,
            "raw_outputs_persisted": False,
            "curriculum_unlocked": False,
            "actual_inference_calls": 0,
            "optimizer_steps": 0,
            "heldout_reads": 0,
            "peak_memory_mib": None,
            "energy_joules": None,
        }

"""Synthetic-only R4 transport contract. No real adapter, model, IO or authority."""
from dataclasses import dataclass
from amca_v01_harness import BOS, EOS, CONTEXT, NEW_CAP, Outcome, Denied, ARMS
from amca_governance_reference import MockR4Governor, MOCK_RUNTIME, CAP, Reservation

@dataclass(frozen=True)
class MockRequest:
    ordinal: int
    prefix_ids: tuple[int, ...]
    max_new_tokens: int

@dataclass(frozen=True)
class MockReply:
    ordinal: int
    finish: str
    ids: tuple[int, ...] | None

class MockGenerationError(Exception):
    """Only explicit synthetic generation errors become a scored miss."""

def make_request(reservation: Reservation) -> MockRequest:
    a = reservation.attempt
    if not (type(reservation.ordinal) is int and 1 <= reservation.ordinal <= CAP
            and a.arm in ARMS and type(a.prefix_ids) is tuple
            and a.prefix_ids == (BOS, *a.prompt)
            and a.max_new_tokens == NEW_CAP
            and len(a.prefix_ids) + NEW_CAP <= CONTEXT):
        raise Denied("bad_request")
    return MockRequest(reservation.ordinal, a.prefix_ids, NEW_CAP)

def decode_reply(reservation: Reservation, reply: MockReply) -> Outcome:
    request = make_request(reservation)
    a = reservation.attempt
    if (type(reply) is not MockReply or type(reply.ordinal) is not int
            or reply.ordinal != request.ordinal or type(reply.finish) is not str):
        raise Denied("reply_identity_or_type")
    if reply.finish == "generation_error":
        if reply.ids is not None:
            raise Denied("error_with_partial_ids")
        return Outcome(a.case_id, a.arm, reply.finish, None, MOCK_RUNTIME, None)
    if reply.finish not in ("eos", "max_new_tokens") or type(reply.ids) is not tuple:
        raise Denied("bad_finish_or_ids")
    ids = reply.ids
    if not 1 <= len(ids) <= request.max_new_tokens or any(
        type(i) is not int or i < 0 or i > EOS or i == BOS for i in ids
    ):
        raise Denied("invalid_token_ids")
    if reply.finish == "eos":
        if ids[-1] != EOS or EOS in ids[:-1]:
            raise Denied("invalid_eos")
        raw = bytes(ids[:-1])
    else:
        if EOS in ids or len(ids) != request.max_new_tokens:
            raise Denied("invalid_max_length")
        raw = bytes(ids)
    return Outcome(a.case_id, a.arm, reply.finish, raw, MOCK_RUNTIME, ids)

def run_mock(proposal: bytes, fixture: bytes, synthetic_callback) -> dict:
    """Cooperating in-memory test stub, NOT a sandbox or production gate."""
    gov = MockR4Governor(proposal, fixture)
    for _ in range(CAP):
        reservation = gov.reserve()
        try:
            req = make_request(reservation)
            try:
                reply = synthetic_callback(req)
            except MockGenerationError:
                reply = MockReply(req.ordinal, "generation_error", None)
            out = decode_reply(reservation, reply)
            gov.settle(req.ordinal, out)
        except Exception:
            # Never return exception content, retry, refund, or invent a result.
            if gov.report()["state"] != "failed":
                gov.abort()
            return {**gov.report(), "transport_completed": False,
                    "transport_terminal_reason": "invalid_or_interrupted_mock_transport"}
    return {**gov.report(), "transport_completed": True,
            "transport_terminal_reason": None}

"""Narrow model-free checks of the AMCA governance reference."""
from dataclasses import replace, fields
from pathlib import Path
import json
import unittest

from amca_governance_reference import (
    MockR4Governor, Decision, MOCK_RUNTIME, validate_proposal, real_r4_preflight,
)
from amca_v01_harness import (ARMS, BOS, EOS, Outcome, Denied, load_frozen_cases,
                              evaluate_r4_framing_alignment)

HERE = Path(__file__).resolve().parent
PROPOSAL = (HERE / "r4-proposal.json").read_bytes()
FIXTURE = (HERE.parent / "2026-12-19-amc-001/overfit.jsonl").read_bytes()
TARGETS = {c.case_id: c.stored_target.encode("ascii") for c in load_frozen_cases(FIXTURE)}


def synthetic_outcome(reservation, text=None, status="eos"):
    # Target-informed test oracle, not a model or generation adapter.
    att = reservation.attempt
    if status == "generation_error":
        return Outcome(att.case_id, att.arm, status, None, MOCK_RUNTIME, None)
    if text is None:
        text = (b" " if att.arm == ARMS[0] else b"") + TARGETS[att.case_id]
    return Outcome(att.case_id, att.arm, status, text, MOCK_RUNTIME,
                   tuple(text) + ((EOS,) if status == "eos" else ()))


def run_control_profile():
    gov = MockR4Governor(PROPOSAL, FIXTURE)
    for _ in range(32):
        request = gov.reserve()
        gov.settle(request.ordinal, synthetic_outcome(request))
    return gov.report()


class Admission(unittest.TestCase):
    def test_actual_gate_remains_blocked(self):
        r = real_r4_preflight()
        self.assertEqual(r["disposition"], "blocked")
        self.assertFalse(r["actual_execution_available"])
        self.assertEqual(r["workflow_gate"]["disposition"], "blocked")
        self.assertFalse(r["workflow_gate"]["authority"]["editable_local_approval_accepted"])
        self.assertIn("aggregate_worker_tree_resource_containment_unavailable",
                      r["workflow_gate"]["blockers"])
        self.assertEqual(r["workflow_gate"]["activity"]["inference_calls"], 0)

    def test_exact_proposal_pin(self):
        validate_proposal(PROPOSAL)
        for bad in (PROPOSAL.replace(b'"execution_authorized": false',
                                     b'"execution_authorized": true'),
                    PROPOSAL+b" ", bytearray(PROPOSAL), b""):
            with self.subTest(bad_type=type(bad)), self.assertRaises(Denied):
                MockR4Governor(bad, FIXTURE)

    def test_fake_scope_and_approval_denied(self):
        p = json.loads(PROPOSAL)
        for field, value in (("seed", 77), ("split", "holdout"), ("owner_approval", True),
                             ("max_optimizer_steps", 1), ("registered_attempts", 33),
                             ("heldout_access_authorized", True)):
            with self.subTest(field=field):
                with self.assertRaises(Denied):
                    MockR4Governor(json.dumps({**p, field: value}).encode(), FIXTURE)

    def test_fixture_pin(self):
        with self.assertRaises(Denied):
            MockR4Governor(PROPOSAL, FIXTURE[:-1])


class Lifecycle(unittest.TestCase):
    def setUp(self):
        self.g = MockR4Governor(PROPOSAL, FIXTURE)

    def assert_terminal_failure(self, reason):
        report = self.g.report()
        self.assertEqual(report["state"], "failed")
        self.assertEqual(report["reason"], reason)
        self.assertIsNone(report["mock_pair_contract_pass"])
        with self.assertRaises(Denied):
            self.g.reserve()
        self.assertEqual(self.g.report(), report)

    def test_reserve_before_observation_and_no_target(self):
        r = self.g.reserve()
        self.assertEqual(r.ordinal, 1)
        self.assertEqual(r.attempt.prefix_ids, (BOS, *r.attempt.prompt))
        self.assertNotIn(EOS, r.attempt.prefix_ids)
        self.assertEqual({f.name for f in fields(r.attempt)},
                         {"case_id", "arm", "prompt", "prefix_ids", "max_new_tokens"})
        self.assertEqual(self.g.report()["unsettled_reserved_attempts"], 1)
        self.assertEqual(self.g.report()["settled_mock_observations"], 0)

    def test_second_reservation_before_settlement(self):
        self.g.reserve()
        with self.assertRaises(Denied):
            self.g.reserve()
        self.assert_terminal_failure("pending_attempt_unsettled")
        self.assertEqual(self.g.report()["reserved_mock_attempts"], 1)

    def test_settle_without_reservation(self):
        r = MockR4Governor(PROPOSAL, FIXTURE).reserve()
        with self.assertRaises(Denied):
            self.g.settle(r.ordinal, synthetic_outcome(r))
        self.assert_terminal_failure("no_pending_attempt")

    def test_replay_result_after_next_reservation(self):
        a = self.g.reserve()
        self.g.settle(a.ordinal, synthetic_outcome(a))
        self.g.reserve()
        with self.assertRaises(Denied):
            self.g.settle(a.ordinal, synthetic_outcome(a))
        self.assert_terminal_failure("reservation_identity_mismatch")
        self.assertEqual(self.g.report()["settled_mock_observations"], 1)
        self.assertEqual(self.g.report()["unsettled_reserved_attempts"], 1)

    def test_wrong_identity(self):
        r = self.g.reserve()
        with self.assertRaises(Denied):
            self.g.settle(r.ordinal, replace(synthetic_outcome(r), arm=ARMS[1]))
        self.assert_terminal_failure("outcome_identity_mismatch")

    def test_bool_ordinal(self):
        r = self.g.reserve()
        with self.assertRaises(Denied):
            self.g.settle(True, synthetic_outcome(r))
        self.assert_terminal_failure("reservation_identity_mismatch")

    def test_runtime_spoof(self):
        r = self.g.reserve()
        with self.assertRaises(Denied):
            self.g.settle(r.ordinal, replace(synthetic_outcome(r), runtime_tag="cpu-fp32"))
        self.assert_terminal_failure("non_mock_runtime")

    def test_abort_leaves_reserved_attempt_unsettled(self):
        self.g.reserve()
        self.g.abort()
        self.assert_terminal_failure("operator_abort")
        self.assertEqual(self.g.report()["unsettled_reserved_attempts"], 1)
        self.assertEqual(self.g.report()["unreserved_attempts"], 31)

    def test_no_token_ids_denies(self):
        r = self.g.reserve()
        with self.assertRaises(Denied):
            self.g.settle(r.ordinal, replace(synthetic_outcome(r), generated_ids=None))
        self.assert_terminal_failure("generated_ids_required")

    def test_invalid_eos_ids_deny(self):
        r = self.g.reserve()
        o = synthetic_outcome(r)
        with self.assertRaises(Denied):
            self.g.settle(r.ordinal, replace(o, generated_ids=o.generated_ids[:-1]))
        self.assert_terminal_failure("invalid_observation")

    def test_short_max_length_denied(self):
        r = self.g.reserve()
        with self.assertRaises(Denied):
            self.g.settle(r.ordinal, synthetic_outcome(r,b"12","max_new_tokens"))
        self.assert_terminal_failure("inconsistent_finish_length")

    def test_context_limit_denied_for_reserved_plan(self):
        r = self.g.reserve()
        with self.assertRaises(Denied):
            self.g.settle(r.ordinal, synthetic_outcome(r,b"12","context_limit"))
        self.assert_terminal_failure("unexpected_context_limit")

    def test_overlong_output_denied(self):
        r = self.g.reserve()
        with self.assertRaises(Denied):
            self.g.settle(r.ordinal, synthetic_outcome(r,b"x"*16))
        self.assert_terminal_failure("invalid_observation")

    def test_order_and_terminal_cap(self):
        for i in range(32):
            r = self.g.reserve()
            self.assertEqual((r.ordinal,r.attempt.arm),(i+1,ARMS[i%2]))
            self.g.settle(r.ordinal, synthetic_outcome(r))
        before = self.g.report()
        self.assertEqual(before["state"], "complete")
        self.assertEqual(before["unreserved_attempts"], 0)
        self.assertEqual(before["settled_mock_observations"], 32)
        with self.assertRaises(Denied):
            self.g.reserve()
        with self.assertRaises(Denied):
            self.g.settle(r.ordinal, synthetic_outcome(r))
        self.assertEqual(before, self.g.report())


class OutputPolicy(unittest.TestCase):
    def first_decision(self, transform):
        g = MockR4Governor(PROPOSAL,FIXTURE)
        r = g.reserve()
        o = transform(r)
        return g.settle(r.ordinal,o), g.report()

    def test_correct_bare_answer(self):
        d,_ = self.first_decision(lambda r: synthetic_outcome(r,TARGETS[r.attempt.case_id]))
        self.assertEqual(d.disposition,"accept_mock_candidate")

    def test_leading_space_not_repaired(self):
        d,_ = self.first_decision(synthetic_outcome)
        self.assertEqual(d.disposition,"reject_format")
        self.assertTrue(d.arithmetic_pass and d.separator_inclusive_exact)
        self.assertFalse(d.strict_exact)

    def test_valid_wrong_number(self):
        d,_ = self.first_decision(lambda r: synthetic_outcome(r,b"999999"))
        self.assertEqual(d.disposition,"reject_incorrect")
        self.assertTrue(d.format_valid and d.eos)

    def test_unknown_on_answerable(self):
        d,_ = self.first_decision(lambda r: synthetic_outcome(r,b"unknown"))
        self.assertEqual(d.disposition,"reject_false_abstention")

    def test_invalid_utf8(self):
        d,_ = self.first_decision(lambda r: synthetic_outcome(r,b"\xff"))
        self.assertEqual(d.disposition,"reject_invalid_utf8")

    def test_full_budget_no_eos(self):
        d,_ = self.first_decision(lambda r: synthetic_outcome(r,b"1"*16,"max_new_tokens"))
        self.assertEqual(d.disposition,"reject_incomplete")

    def test_generation_error_counted_as_miss(self):
        d,r = self.first_decision(lambda r: synthetic_outcome(r,status="generation_error"))
        self.assertEqual(d.disposition,"reject_generation_error")
        self.assertEqual(r["arms"][ARMS[0]]["planned"],16)
        self.assertEqual(r["arms"][ARMS[0]]["settled"],1)
        self.assertEqual(r["arms"][ARMS[0]]["strict_exact"],0)
        self.assertEqual(r["state"],"ready")

    def test_control_profile_and_no_unlock(self):
        r=run_control_profile()
        self.assertEqual(r["arms"][ARMS[0]]["strict_exact"],0)
        self.assertEqual(r["arms"][ARMS[0]]["separator_inclusive_exact"],16)
        self.assertEqual(r["arms"][ARMS[1]]["strict_exact"],16)
        self.assertTrue(r["mock_pair_contract_pass"])
        self.assertFalse(r["execution_authorized"] or r["curriculum_unlocked"])
        self.assertEqual(r["actual_inference_calls"],0)

    def test_b_pass_cannot_hide_control_discrepancy(self):
        g = MockR4Governor(PROPOSAL,FIXTURE)
        for _ in range(32):
            r=g.reserve()
            g.settle(r.ordinal,synthetic_outcome(r,TARGETS[r.attempt.case_id]))
        report=g.report()
        self.assertTrue(report["mock_b_gate"])
        self.assertFalse(report["mock_control_matches_r3_profile"])
        self.assertFalse(report["mock_pair_contract_pass"])

    def test_aggregate_parity_with_frozen_amca(self):
        g=MockR4Governor(PROPOSAL,FIXTURE)
        outcomes=[]
        for i in range(32):
            r=g.reserve()
            o=synthetic_outcome(r,status="generation_error") if i == 8 else synthetic_outcome(r)
            outcomes.append(o)
            g.settle(r.ordinal,o)
        new=g.report()
        old=evaluate_r4_framing_alignment(FIXTURE,outcomes)
        for arm in ARMS:
            for metric in ("strict_exact","arithmetic_pass","separator_inclusive_exact","eos"):
                self.assertEqual(new["arms"][arm][metric],old["arms"][arm][metric])
        self.assertTrue(new["mock_b_gate"])
        self.assertFalse(new["mock_pair_contract_pass"])

    def test_all_incorrect_b_fails(self):
        g=MockR4Governor(PROPOSAL,FIXTURE)
        for _ in range(32):
            r=g.reserve()
            g.settle(r.ordinal,synthetic_outcome(r,b"999999"))
        report=g.report()
        self.assertEqual(report["settled_mock_observations"],32)
        self.assertFalse(report["mock_b_gate"])
        self.assertFalse(report["mock_pair_contract_pass"])
        self.assertEqual(report["arms"][ARMS[1]]["strict_exact"],0)

    def test_metadata_only_and_repeatable(self):
        a=run_control_profile()
        self.assertEqual(a,run_control_profile())
        keys={f.name for f in fields(Decision)}
        self.assertEqual(keys, {"ordinal","case_id","arm","disposition","strict_exact",
                              "arithmetic_pass","format_valid","eos","separator_inclusive_exact"})
        for d in a["decisions"]:
            self.assertEqual(set(d),keys)
        self.assertIsNone(a["energy_joules"])
        self.assertIsNone(a["peak_memory_mib"])


if __name__ == "__main__":
    unittest.main()

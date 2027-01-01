import json
import os
from pathlib import Path
import unittest
from dataclasses import fields
from amca_v01_harness import BOS, EOS, NEW_CAP, ARMS, Denied, load_frozen_cases
from amca_governance_reference import MockR4Governor, real_r4_preflight
from r4_mock_transport import MockReply, MockRequest, MockGenerationError, decode_reply, run_mock

BASE = Path(os.environ["AMCA_REFERENCE_DIR"])
PROP = (BASE / "r4-proposal.json").read_bytes()
FIX = (BASE.parent / "2026-12-19-amc-001/overfit.jsonl").read_bytes()
CASES = load_frozen_cases(FIX)

def target_informed_canary(req):
    # Deliberately target-informed TEST oracle; not a model and not real execution.
    c = CASES[(req.ordinal-1)//2]
    data = (b" " if req.ordinal % 2 else b"") + c.stored_target.encode("ascii")
    return MockReply(req.ordinal, "eos", (*data, EOS))

class TestTransport(unittest.TestCase):
    def setUp(self):
        self.res = MockR4Governor(PROP,FIX).reserve()

    def check_dec(self, ids, status="eos", ordinal=1):
        return decode_reply(self.res, MockReply(ordinal,status,ids))

    def test_01_space_preserved(self):
        self.assertEqual(self.check_dec((32,49,EOS)).completion,b" 1")
    def test_02_empty_eos_not_fabricated(self):
        self.assertEqual(self.check_dec((EOS,)).completion,b"")
    def test_03_no_eos_full_budget(self):
        self.assertEqual(len(self.check_dec((49,)*NEW_CAP,"max_new_tokens").completion),16)
    def test_04_no_eos_short_budget_denied(self):
        with self.assertRaises(Denied): self.check_dec((49,),"max_new_tokens")
    def test_05_embedded_eos_denied(self):
        with self.assertRaises(Denied): self.check_dec((EOS,49,EOS))
    def test_06_bos_denied(self):
        with self.assertRaises(Denied): self.check_dec((BOS,EOS))
    def test_07_out_of_vocab_denied(self):
        with self.assertRaises(Denied): self.check_dec((258,EOS))
    def test_08_bool_denied(self):
        with self.assertRaises(Denied): self.check_dec((True,EOS))
    def test_09_over_budget_denied(self):
        with self.assertRaises(Denied): self.check_dec((49,)*16+(EOS,))
    def test_10_wrong_identity_denied(self):
        with self.assertRaises(Denied): self.check_dec((49,EOS),ordinal=2)
    def test_11_error_partial_denied(self):
        with self.assertRaises(Denied): self.check_dec((49,), "generation_error")
    def test_12_invalid_utf8_raw_preserved(self):
        self.assertEqual(self.check_dec((255,EOS)).completion,b"\xff")
    def test_13_full_schedule_prompt_only(self):
        reqs=[]
        def stub(req):
            reqs.append(req)
            return target_informed_canary(req)
        r=run_mock(PROP,FIX,stub)
        self.assertTrue(r["transport_completed"])
        self.assertEqual(r["actual_inference_calls"],0)
        self.assertFalse(r["execution_authorized"])
        self.assertEqual(len(reqs),32)
        self.assertEqual({f.name for f in fields(MockRequest)},{"ordinal","prefix_ids","max_new_tokens"})
        for k,c in enumerate(CASES):
            self.assertEqual(reqs[2*k].prefix_ids,(BOS,*c.prompt))
            self.assertEqual(reqs[2*k+1].prefix_ids,(BOS,*c.prompt,32))
            self.assertEqual(reqs[2*k].max_new_tokens,16)
        self.assertEqual(r["arms"][ARMS[0]]["strict_exact"],0)
        self.assertEqual(r["arms"][ARMS[1]]["strict_exact"],16)
        self.assertTrue(r["mock_pair_contract_pass"])
        self.assertNotIn("completion",json.dumps(r))
    def test_14_error_is_miss_no_retry(self):
        seen=[]
        def stub(req):
            seen.append(req.ordinal)
            if req.ordinal==2: raise MockGenerationError("not a model")
            return target_informed_canary(req)
        r=run_mock(PROP,FIX,stub)
        self.assertEqual(seen,list(range(1,33)))
        self.assertEqual(r["arms"][ARMS[1]]["planned"],16)
        self.assertEqual(r["arms"][ARMS[1]]["strict_exact"],15)
        self.assertFalse(r["mock_pair_contract_pass"])
    def test_15_invalid_reply_stops_no_refund(self):
        seen=[]
        def stub(req):
            seen.append(req.ordinal)
            return MockReply(req.ordinal+1,"eos",(49,EOS))
        r=run_mock(PROP,FIX,stub)
        self.assertEqual(seen,[1])
        self.assertFalse(r["transport_completed"])
        self.assertEqual(r["reserved_mock_attempts"],1)
        self.assertEqual(r["settled_mock_observations"],0)
        self.assertEqual(r["unsettled_reserved_attempts"],1)
        self.assertIsNone(r["mock_pair_contract_pass"])
    def test_16_unexpected_exception_sanitized_and_terminal(self):
        def stub(req): raise RuntimeError("sensitive example")
        r=run_mock(PROP,FIX,stub)
        self.assertFalse(r["transport_completed"])
        self.assertNotIn("sensitive example",json.dumps(r))
        self.assertEqual(r["reserved_mock_attempts"],1)
    def test_17_real_gate_stays_closed(self):
        self.assertEqual(real_r4_preflight()["disposition"],"blocked")
        self.assertFalse(real_r4_preflight()["actual_execution_available"])
    def test_18_mutated_proposal_no_callback(self):
        def impossible(req): self.fail("callback reached")
        with self.assertRaises(Denied): run_mock(PROP+b" ",FIX,impossible)

if __name__=="__main__":
    unittest.main(verbosity=2)

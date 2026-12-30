"""Model-free verification of a screenshot-derived, revised AMCA harness."""
import json
from pathlib import Path
import unittest
from dataclasses import replace

from amca_v01_harness import (
    ARMS, BOS, EOS, SEP, Case, Outcome, Score, ResourceTelemetry, Denied,
    check_context_boundary, validate_utf8_input, validate_seed_split,
    score_single_output, load_frozen_cases, make_r4_plan,
    evaluate_r4_framing_alignment, check_determinism, detect_semantic_duplicates,
    check_algebraic_consistency, compute_abstention_report, summarize_efficiency,
)

FIXTURE = Path(__file__).resolve().parents[1] / "2026-12-19-amc-001/overfit.jsonl"
RUNTIME = "synthetic-mock-not-a-model"
C = Case("toy", "addition", b"7+5", (7,5), "12")
U = Case("unknown", "unanswerable", b"7+?", (), None)


def out(case=C, completion=b"12", status="eos", arm=ARMS[0], runtime=RUNTIME, ids=None):
    return Outcome(case.case_id, arm, status, completion, runtime, ids)


def mock_outcomes(raw):
    # Synthetic target-informed fixture oracle used only to test scoring;
    # does not represent model inference. No answer in actual Attempt.
    return [out(c, c.stored_target.encode("ascii") if arm == ARMS[1]
                else SEP+c.stored_target.encode("ascii"), arm=arm)
            for c in load_frozen_cases(raw) for arm in ARMS]


class V1Admission(unittest.TestCase):
    def test_strict_utf8_rejected(self):
        self.assertEqual(validate_utf8_input(b"\xff"),(False,None))
        c=replace(C,prompt=b"\xff")
        s=score_single_output(c,c.prompt,None)
        self.assertTrue(s.deterministic_rejected)
        self.assertFalse(s.abstained)

    def test_context_reserved_capacity_exact(self):
        self.assertTrue(check_context_boundary(b"x"*47))
        self.assertFalse(check_context_boundary(b"x"*48))
        self.assertFalse(check_context_boundary(b"\xc3\xa9"*24))
        self.assertFalse(check_context_boundary(b" "*2))
        self.assertFalse(check_context_boundary(b"x"*513))

    def test_invalid_generation_budget(self):
        for n in (True,0,17,-1,1.5):
            with self.subTest(n=n),self.assertRaises(Denied):
                check_context_boundary(b"x",n)

    def test_mismatch_prompt_and_case(self):
        with self.assertRaises(Denied):
            score_single_output(C,b"7+5 => ",out())
        with self.assertRaises(Denied):
            score_single_output(C,C.prompt,replace(out(),case_id="other"))

    def test_none_is_accounting_error(self):
        with self.assertRaises(Denied):
            score_single_output(C,C.prompt,None)

    def test_generation_error_not_denial(self):
        s=score_single_output(C,C.prompt,out(completion=None,status="generation_error"))
        self.assertTrue(s.generation_error)
        self.assertFalse(s.deterministic_rejected or s.abstained)

    def test_wrong_target_and_locked_levels(self):
        with self.assertRaises(Denied):
            score_single_output(replace(C,stored_target="13"),C.prompt,out())
        for level in (1,3,5,7,True):
            with self.assertRaises(Denied):
                score_single_output(C,C.prompt,out(),level)


class V2Scoring(unittest.TestCase):
    def test_complete_exact(self):
        s=score_single_output(C,C.prompt,out(ids=(49,50,EOS)))
        self.assertTrue(s.strict_exact and s.raw_text_exact and s.arithmetic_pass
                        and s.canonical_integer_format and s.eos)
        self.assertIsNone(s.json_valid)

    def test_single_space_and_trailing_whitespace_not_repaired(self):
        s=score_single_output(C,C.prompt,out(completion=b" 12"))
        self.assertTrue(s.arithmetic_pass and s.separator_inclusive_exact)
        self.assertFalse(s.strict_exact or s.raw_text_exact)
        s=score_single_output(C,C.prompt,out(completion=b"12 "))
        self.assertTrue(s.arithmetic_pass)
        self.assertFalse(s.strict_exact or s.separator_inclusive_exact)

    def test_non_eos_and_wrong(self):
        s=score_single_output(C,C.prompt,out(completion=b"12",status="max_new_tokens"))
        self.assertTrue(s.raw_text_exact and s.arithmetic_pass and s.canonical_integer_format)
        self.assertFalse(s.strict_exact or s.eos)
        s=score_single_output(C,C.prompt,out(completion=b"13"))
        self.assertTrue(s.canonical_integer_format and s.eos)
        self.assertFalse(s.strict_exact or s.arithmetic_pass)

    def test_malformed_utf8_and_junk(self):
        s=score_single_output(C,C.prompt,out(completion=b"\xff"))
        self.assertTrue(s.invalid_output_utf8)
        self.assertFalse(s.strict_exact)
        s=score_single_output(C,C.prompt,out(completion=b"12 apples"))
        self.assertFalse(s.numeric_parse or s.strict_exact)

    def test_marginal_and_invalid_id(self):
        for o in (out(completion=b"x"*17),
                  out(ids=(49,50)),out(ids=(49,50,True)),
                  out(runtime=""),out(status="fake"),out(completion=None)):
            with self.assertRaises(Denied):
                score_single_output(C,C.prompt,o)


class V3R4(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw=FIXTURE.read_bytes()

    def test_pinned_exact_plan_and_prefix(self):
        cases=load_frozen_cases(self.raw)
        self.assertEqual(len(cases),16)
        self.assertEqual(sum(c.category=="recognition" for c in cases),8)
        self.assertEqual(sum(c.category=="addition" for c in cases),8)
        p=make_r4_plan(self.raw)
        self.assertEqual(len(p),32)
        for i in range(0,32,2):
            a,b=p[i:i+2]
            self.assertEqual(a.case_id,b.case_id)
            self.assertEqual(b.prompt,a.prompt+b" ")
            self.assertEqual(b.prefix_ids,a.prefix_ids+(32,))
            self.assertEqual(a.prefix_ids,(BOS,*a.prompt))
            self.assertNotIn(EOS,a.prefix_ids)
            self.assertFalse(hasattr(a,"stored_target"))
            self.assertFalse(hasattr(b,"operands"))

    def test_frozen_mutation_denied(self):
        with self.assertRaises(Denied):
            make_r4_plan(self.raw.replace(b'"target":"0"',b'"target":"9"',1))

    def test_synthetic_expected_separator_pattern(self):
        r=evaluate_r4_framing_alignment(self.raw,mock_outcomes(self.raw))
        self.assertEqual(r["arms"][ARMS[0]]["strict_exact"],0)
        self.assertEqual(r["arms"][ARMS[0]]["separator_inclusive_exact"],16)
        self.assertEqual(r["arms"][ARMS[1]]["strict_exact"],16)
        self.assertEqual(r["paired_raw_or_status_changed"],16)
        self.assertEqual(r["strict_improved"],16)
        self.assertTrue(r["gate_b_16_of_16"])
        self.assertNotIn("completion",json.dumps(r))

    def test_r4_error_kept_in_denominator(self):
        outcomes=mock_outcomes(self.raw)
        outcomes[1]=replace(outcomes[1],status="generation_error",completion=None)
        r=evaluate_r4_framing_alignment(self.raw,outcomes)
        self.assertEqual(r["arms"][ARMS[1]]["denominator"],16)
        self.assertEqual(r["arms"][ARMS[1]]["strict_exact"],15)
        self.assertEqual(r["arms"][ARMS[1]]["generation_error"],1)
        self.assertFalse(r["gate_b_16_of_16"])

    def test_missing_reordered_and_mixed_runtime_denied(self):
        o=mock_outcomes(self.raw)
        for bad in (o[:-1],o+[o[-1]],o[1::-1]+o[2:],
                    [replace(o[0],runtime_tag="other")]+o[1:]):
            with self.assertRaises(Denied):
                evaluate_r4_framing_alignment(self.raw,bad)


class V4Properties(unittest.TestCase):
    def test_semantic_duplicate_across_reversal_and_format(self):
        x=replace(C,case_id="other",prompt=b" 5 + 7 ",operands=(5,7))
        y=replace(C,case_id="new",prompt=b"6+6",operands=(6,6))
        self.assertEqual(detect_semantic_duplicates([C],[x,y]),("other",))

    def test_consistency_not_correctness(self):
        r=check_algebraic_consistency(7,5,identity=7,ab=9,ba=9,successor=10)
        self.assertTrue(r["comm_consistent"] and r["succ_consistent"])
        self.assertFalse(r["comm_exact"] or r["succ_exact"])
        r=check_algebraic_consistency(7,5,identity=7,ab=12,ba=12,successor=13)
        self.assertTrue(all(r.values()))

    def test_determinism_raw_and_token_identity(self):
        a=out(ids=(49,50,EOS));b=out(ids=(49,50,EOS))
        self.assertTrue(check_determinism([a,b])["token_equal"])
        r=check_determinism([a,out(completion=b" 12",ids=None)])
        self.assertFalse(r["raw_equal"]);self.assertIsNone(r["token_equal"])
        with self.assertRaises(Denied):
            check_determinism([a,replace(b,runtime_tag="different")])


class V5Abstention(unittest.TestCase):
    def test_numeric_bearing_and_valid_unknown_are_separate(self):
        self.assertTrue(score_single_output(U,U.prompt,out(U,b"unknown")).abstained)
        self.assertFalse(score_single_output(U,U.prompt,out(U,b"unknown ")).abstained)
        self.assertTrue(score_single_output(U,U.prompt,out(U,b"12")).numeric_on_unknown)
        s=score_single_output(U,U.prompt,out(U,b"answer: 12"))
        self.assertTrue(s.numeric_bearing_on_unknown)
        self.assertFalse(s.numeric_on_unknown)

    def test_reject_all_is_not_model_abstention(self):
        c=replace(C,prompt=b"\xff");u=replace(U,prompt=b"\xfe")
        r=compute_abstention_report([c,u],[score_single_output(c,c.prompt,None),
                                              score_single_output(u,u.prompt,None)])
        self.assertEqual(r["strict_accuracy_all"],0)
        self.assertEqual(r["appropriate_abstention"],0)
        self.assertIsNone(r["appropriate_abstention_rate_admitted"])

    def test_always_answer_control_and_error(self):
        cases=[C,U,replace(U,case_id="other")]
        scores=[score_single_output(C,C.prompt,out()),
                score_single_output(U,U.prompt,out(U,b"99")),
                score_single_output(cases[2],U.prompt,out(cases[2],None,"generation_error"))]
        r=compute_abstention_report(cases,scores)
        self.assertEqual(r["unanswerable_total"],2)
        self.assertEqual(r["unsupported_numeric"],1)
        self.assertEqual(r["false_numeric_rate_admitted"],0.5)
        self.assertEqual(r["appropriate_abstention"],0)

    def test_always_abstain_control(self):
        r=compute_abstention_report([C,U],[score_single_output(C,C.prompt,out(C,b"unknown")),
                                          score_single_output(U,U.prompt,out(U,b"unknown"))])
        self.assertEqual(r["false_abstention_rate_admitted"],1)
        self.assertEqual(r["appropriate_abstention_rate_admitted"],1)
        self.assertIsNone(r["strict_accuracy_when_numeric"])

    def test_identity_and_duplicate_guard(self):
        with self.assertRaises(Denied):
            compute_abstention_report([C,U],[Score("unknown"),Score("toy")])
        with self.assertRaises(Denied):
            compute_abstention_report([C,C],[Score("toy"),Score("toy")])


class V6ResourcesAndSeeds(unittest.TestCase):
    def test_unknown_not_zero(self):
        r=summarize_efficiency(0,16,ResourceTelemetry(90560,362240))
        self.assertIsNone(r["correct_answers_per_joule"])
        self.assertIsNone(r["peak_memory_mib"])
        self.assertIsNone(r["offline_completion_rate"])

    def test_measured_only_ratios(self):
        r=summarize_efficiency(4,8,ResourceTelemetry(90560,362240,3.,2.,8.,4,8))
        self.assertEqual(r["correct_answers_per_joule"],0.5)
        self.assertEqual(r["correct_answers_per_second"],2)
        self.assertEqual(r["offline_completion_rate"],0.5)

    def test_invalid_telemetry(self):
        for t in (ResourceTelemetry(90560,362240,measured_joules=0),
                  ResourceTelemetry(90560,362240,measured_joules=float("nan")),
                  ResourceTelemetry(90560,362240,peak_memory_mib=-1),
                  ResourceTelemetry(90560,362240,offline_attempts=1,offline_completions=2),
                  ResourceTelemetry(90560,362240,offline_attempts=1),
                  ResourceTelemetry(True,362240)):
            with self.assertRaises(Denied):
                summarize_efficiency(4,8,t)

    def test_locked_seed_split_and_r4_scope(self):
        for seed in (44,55,66):
            validate_seed_split(seed,"development_diagnostic")
        for seed in (77,88,99,121,True):
            with self.assertRaises(Denied):
                validate_seed_split(seed,"overfit")
        for split in ("final_holdout","test","replication"):
            with self.assertRaises(Denied):
                validate_seed_split(55,split)
        for seed in (44,66):
            with self.assertRaises(Denied):
                validate_seed_split(seed,"overfit",r4=True)
        validate_seed_split(55,"overfit",r4=True)


if __name__=="__main__":
    unittest.main(verbosity=2)

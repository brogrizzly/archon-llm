"""Focused synthetic selector regression tests; no model/runtime imports."""
from dataclasses import replace
import unittest

from archon.stage05_pareto import Candidate, Policy, select


class ParetoTests(unittest.TestCase):
    def setUp(self):
        self.p = Policy("fixture", .15)
        self.c = Candidate("C", "fixture", .1425829608, .3088291689)
        self.d = Candidate("D", "fixture", .1414641148, .3106229660)
        self.a = Candidate("A", "fixture", .3503863165, .1096818654)

    def test_retention_and_empty(self):
        self.assertEqual(select([self.a, self.c, self.d], self.p).selected, self.c)
        self.assertIsNone(select([self.c], replace(self.p, retention_limit=.14)).selected)
        self.assertIsNone(select([], self.p).selected)
        self.assertEqual(select([self.c], replace(self.p, retention_limit=self.c.prior_loss)).selected, self.c)

    def test_dominated_candidate(self):
        worse = replace(self.c, id="worse", new_loss=.35)
        self.assertEqual(select([worse, self.c], self.p).frontier, (self.c,))

    def test_constraints_precede_dominance(self):
        ineligible = Candidate("bad", "fixture", .01, .01, prior_exact_acc=0)
        good = replace(self.c, prior_exact_acc=.90)
        self.assertEqual(select([ineligible, good], replace(self.p, min_prior_acc=.75)).selected, good)

    def test_nonfinite_and_bool(self):
        for val in (float("nan"), float("inf"), -float("inf"), True, -1, "0.1"):
            with self.subTest(val=val):
                bad = replace(self.c, id="bad", prior_loss=val)
                self.assertEqual(select([bad, self.d], self.p).selected, self.d)
                with self.assertRaises(ValueError):
                    select([self.c], replace(self.p, retention_limit=val))
                with self.assertRaises(ValueError):
                    select([self.c], replace(self.p, max_energy_joules=val))

    def test_accuracy_validation(self):
        for val in (float("nan"), float("inf"), True, -0.1, 1.1):
            self.assertIsNone(select([replace(self.c, prior_exact_acc=val)], self.p).selected)

    def test_unknown_telemetry(self):
        p4 = replace(self.p, mode="4d")
        measured = replace(self.d, energy_joules=1.0, peak_memory_mib=2.0)
        self.assertEqual(select([self.c, measured], p4).selected, measured)
        self.assertIsNone(select([self.c], replace(self.p, max_energy_joules=3)).selected)
        self.assertIsNone(select([self.c], replace(self.p, max_memory_mib=3)).selected)

    def test_abstention_requires_competence(self):
        with self.assertRaises(ValueError):
            select([self.c], replace(self.p, min_appropriate_abstention=.8))
        p = replace(self.p, min_appropriate_abstention=.8, min_answerable_coverage=.5, min_new_acc=.5)
        always = replace(self.c, appropriate_abstention=1.0, answerable_coverage=0, new_exact_acc=0)
        self.assertIsNone(select([always], p).selected)

    def test_duplicate_and_order(self):
        tie = replace(self.c, id="B")
        self.assertEqual(select([self.c, tie, tie], self.p), select([tie, self.c], self.p))
        self.assertEqual(select([self.c, tie], self.p).selected, tie)
        with self.assertRaises(ValueError):
            select([self.c, replace(self.c, new_loss=.1)], self.p)

    def test_scope(self):
        self.assertIsNone(select([replace(self.c, scope="other")], self.p).selected)


if __name__ == "__main__":
    unittest.main()

"""T1-T14 synthetic selector contracts; no model/runtime imports."""
from dataclasses import replace
from itertools import permutations
import unittest

from archon.stage05_pareto import Candidate, Policy, select


class ParetoTests(unittest.TestCase):
    def setUp(self):
        self.p = Policy("fixture/seed=1/attempts=12/accepted=7", .16)
        self.c = Candidate("C", self.p.scope, .1425829608, .3088291689)
        self.d = Candidate("D", self.p.scope, .1414641148, .3106229660)
        self.a = Candidate("A", "fixture/seed=1/attempts=12/accepted=12", .3503863165, .1096818654)

    def test_T01_policy_type_scope_mode_and_resource_scope(self):
        for invalid in (
            None, Policy("", .1), Policy(" x", .1), Policy("x", .1, mode=True),
            Policy("x", .1, mode="3d"), Policy("x", .1, resource_scope=" "),
            Policy("x", .1, mode="4d"),
            Policy("x", .1, max_energy_joules=2),
        ):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                select([], invalid)
        legacy_candidate = Candidate("legacy", "fixture", .1, .1, 2, 3, .8, .7, .6, .9)
        self.assertEqual(legacy_candidate.prior_exact_acc, .8)
        legacy_policy = Policy("fixture", 1, "2d", None, None, .8, .7, .6, .9)
        self.assertEqual(legacy_policy.min_prior_acc, .8)
        self.assertEqual(select([legacy_candidate], legacy_policy).selected, legacy_candidate)

    def test_T02_loss_and_resource_threshold_validation(self):
        invalid_values = (float("nan"), float("inf"), -float("inf"), True, -1, "0.1", 10**1000)
        for field in (
            "retention_limit", "max_energy_joules", "max_memory_mib",
            "max_uncertainty_bound", "max_update_risk",
        ):
            for value in invalid_values:
                with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                    select([], replace(self.p, **{field: value}))
        self.assertIsNone(select([], replace(self.p, retention_limit=0)).selected)
        self.assertIsNone(select([], replace(self.p, max_energy_joules=0, resource_scope="meter")).selected)

    def test_T03_every_rate_gate_rejects_invalid_policy_and_candidate_values(self):
        invalid_rates = (float("nan"), float("inf"), -float("inf"), True, -0.01, 1.01, "0.5")
        rate_fields = (
            "min_prior_acc", "min_appropriate_abstention",
            "min_answerable_coverage", "min_new_acc",
        )
        for field in rate_fields:
            for value in invalid_rates:
                extras = {}
                if field == "min_appropriate_abstention":
                    extras = {"min_answerable_coverage": .1, "min_new_acc": .1}
                with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                    select([], replace(self.p, **extras, **{field: value}))
        metric_fields = (
            "prior_exact_acc", "appropriate_abstention",
            "answerable_coverage", "new_exact_acc",
        )
        for field in metric_fields:
            for value in invalid_rates:
                result = select([replace(self.c, **{field: value})], self.p)
                self.assertIsNone(result.selected, (field, value))
                self.assertIn("invalid-" + field, result.rejected[0][1])
        for field in metric_fields:
            self.assertEqual(
                select([replace(self.c, **{field: 0.0})], self.p).selected,
                replace(self.c, **{field: 0.0}),
            )
            self.assertEqual(
                select([replace(self.c, **{field: 1.0})], self.p).selected,
                replace(self.c, **{field: 1.0}),
            )

    def test_T04_prior_and_new_loss_values_fail_closed(self):
        invalid_values = (float("nan"), float("inf"), -float("inf"), True, -0.01, "0.1", 10**1000)
        for field in ("prior_loss", "new_loss"):
            for value in invalid_values:
                bad = replace(self.c, **{field: value})
                with self.subTest(field=field, value=value):
                    self.assertIsNone(select([bad], self.p).selected)
                    self.assertIn("invalid-loss", [reason for _, reason in select([bad], self.p).rejected])
        self.assertEqual(select([replace(self.c, prior_loss=0, new_loss=0)], self.p).selected.prior_loss, 0)

    def test_T05_optional_resource_numbers_are_validated_when_present(self):
        invalid_values = (float("nan"), float("inf"), -float("inf"), True, -0.01, "2", 10**1000)
        for field in (
            "energy_joules", "peak_memory_mib", "uncertainty_bound", "update_risk",
        ):
            for value in invalid_values:
                with self.subTest(field=field, value=value):
                    result = select([replace(self.c, **{field: value})], self.p)
                    self.assertIsNone(result.selected)
                    self.assertEqual(result.rejected[0][1], "invalid-" + field)

    def test_T06_active_resource_gates_fail_closed_on_missing_telemetry(self):
        energy_policy = replace(self.p, max_energy_joules=5, resource_scope="meter-v1")
        memory_policy = replace(self.p, max_memory_mib=5, resource_scope="meter-v1")
        self.assertEqual(select([self.c], energy_policy).rejected[0][1], "gate-energy_joules")
        self.assertEqual(select([self.c], memory_policy).rejected[0][1], "gate-peak_memory_mib")
        p4 = replace(self.p, mode="4d", resource_scope="meter-v1")
        self.assertEqual(select([self.c], p4).rejected[0][1], "incomplete-4d-telemetry")
        only_energy = replace(self.c, energy_joules=1, resource_scope="meter-v1")
        self.assertEqual(select([only_energy], p4).rejected[0][1], "incomplete-4d-telemetry")
        self.assertEqual(
            select([self.c], replace(self.p, max_uncertainty_bound=.01)).rejected[0][1],
            "gate-uncertainty_bound",
        )
        self.assertEqual(
            select([self.c], replace(self.p, max_update_risk=.003)).rejected[0][1],
            "gate-update_risk",
        )

    def test_T07_resource_measurement_scope_must_match_when_active(self):
        policy = replace(self.p, max_energy_joules=5, resource_scope="meter-v1")
        matching = replace(self.c, energy_joules=4, resource_scope="meter-v1")
        missing_scope = replace(matching, resource_scope=None)
        different_scope = replace(matching, resource_scope="other-meter")
        self.assertEqual(select([matching], policy).selected, matching)
        self.assertEqual(select([missing_scope], policy).rejected[0][1], "missing-resource-scope")
        self.assertEqual(select([different_scope], policy).rejected[0][1], "incompatible-resource-scope")
        invalid_scope = replace(matching, resource_scope=True)
        self.assertEqual(select([invalid_scope], policy).rejected[0][1], "invalid-resource-scope")

    def test_T08_eligible_but_dominated_by_ineligible_candidate_survives(self):
        ineligible_dominator = Candidate(
            "bad", self.p.scope, .01, .01, prior_exact_acc=0,
        )
        eligible = replace(self.c, prior_exact_acc=.9)
        result = select([ineligible_dominator, eligible], replace(self.p, min_prior_acc=.75))
        self.assertEqual(result.frontier, (eligible,))
        self.assertEqual(result.selected, eligible)
        self.assertEqual(result.rejected, (("bad", "gate-prior_exact_acc"),))

    def test_T09_duplicate_ids_always_reject(self):
        with self.assertRaisesRegex(ValueError, "Duplicate candidate id"):
            select([self.c, self.c], self.p)
        with self.assertRaisesRegex(ValueError, "Duplicate candidate id"):
            select([self.c, replace(self.c, new_loss=.1)], self.p)
        with self.assertRaisesRegex(ValueError, "Duplicate candidate id"):
            select([self.c, replace(self.c, scope="other")], self.p)

    def test_T10_all_input_permutations_have_same_frontier_and_selection(self):
        candidates = (
            replace(self.c, id="C", prior_loss=.12, new_loss=.12),
            replace(self.c, id="A", prior_loss=.12, new_loss=.12),
            replace(self.c, id="B", prior_loss=.13, new_loss=.11),
        )
        outputs = [select(order, self.p) for order in permutations(candidates)]
        self.assertTrue(all(result == outputs[0] for result in outputs))
        self.assertEqual(tuple(c.id for c in outputs[0].frontier), ("A", "B", "C"))
        self.assertEqual(outputs[0].selected.id, "B")

    def test_T11_provisional_2d_and_measured_4d_frontiers_are_distinct(self):
        low_loss = Candidate(
            "loss", self.p.scope, .10, .10, energy_joules=100,
            peak_memory_mib=100, resource_scope="meter-v1",
        )
        low_resource = Candidate(
            "resource", self.p.scope, .11, .11, energy_joules=1,
            peak_memory_mib=1, resource_scope="meter-v1",
        )
        p2 = self.p
        p4 = replace(self.p, mode="4d", resource_scope="meter-v1")
        result2 = select([low_resource, low_loss], p2)
        result4 = select([low_resource, low_loss], p4)
        self.assertEqual(tuple(c.id for c in result2.frontier), ("loss",))
        self.assertEqual(tuple(c.id for c in result4.frontier), ("loss", "resource"))

    def test_T12_threshold_equalities_pass_and_adjacent_failures_reject(self):
        p = Policy(
            self.p.scope, self.c.prior_loss,
            max_energy_joules=2, max_memory_mib=3, resource_scope="meter-v1",
            max_uncertainty_bound=.01, max_update_risk=.003,
            min_prior_acc=.9, min_appropriate_abstention=.8,
            min_answerable_coverage=.5, min_new_acc=.7,
        )
        exact = replace(
            self.c, energy_joules=2, peak_memory_mib=3, resource_scope="meter-v1",
            uncertainty_bound=.01, update_risk=.003,
            prior_exact_acc=.9, appropriate_abstention=.8,
            answerable_coverage=.5, new_exact_acc=.7,
        )
        self.assertEqual(select([exact], p).selected, exact)
        above_or_below = (
            ("prior_loss", self.c.prior_loss + 1e-12),
            ("energy_joules", 2 + 1e-12),
            ("peak_memory_mib", 3 + 1e-12),
            ("uncertainty_bound", .01 + 1e-12),
            ("update_risk", .003 + 1e-12),
            ("prior_exact_acc", .9 - 1e-12),
            ("appropriate_abstention", .8 - 1e-12),
            ("answerable_coverage", .5 - 1e-12),
            ("new_exact_acc", .7 - 1e-12),
        )
        for field, value in above_or_below:
            with self.subTest(field=field):
                self.assertIsNone(select([replace(exact, **{field: value})], p).selected)

    def test_T13_abstention_cannot_replace_answerable_competence(self):
        with self.assertRaisesRegex(ValueError, "Abstention gate requires"):
            select([], replace(self.p, min_appropriate_abstention=.8))
        policy = replace(
            self.p, min_appropriate_abstention=.8,
            min_answerable_coverage=.1, min_new_acc=.1,
        )
        trivial = replace(
            self.c, appropriate_abstention=1, answerable_coverage=0, new_exact_acc=0,
        )
        competent = replace(
            self.c, appropriate_abstention=.8, answerable_coverage=.1, new_exact_acc=.1,
        )
        self.assertEqual(select([trivial], policy).rejected[0][1], "gate-answerable_coverage")
        poor_abstention = replace(competent, appropriate_abstention=.79)
        self.assertEqual(select([poor_abstention], policy).rejected[0][1], "gate-appropriate_abstention")
        poor_accuracy = replace(competent, new_exact_acc=.09)
        self.assertEqual(select([poor_accuracy], policy).rejected[0][1], "gate-new_exact_acc")
        self.assertEqual(select([competent], policy).selected, competent)

    def test_T14_accepted_count_strata_are_not_comparable(self):
        scope_12 = "fixture=F/seed=20261229/attempts=12/accepted=12"
        scope_7 = "fixture=F/seed=20261229/attempts=12/accepted=7"
        a = replace(self.a, scope=scope_12)
        b = replace(a, id="B", prior_loss=.3367606229949435, new_loss=.11769946602594343)
        c = replace(self.c, scope=scope_7)
        d = replace(self.d, scope=scope_7)
        result_12 = select([a, b], Policy(scope_12, .16))
        result_7 = select([c, d], Policy(scope_7, .16))
        self.assertIsNone(result_12.selected)
        self.assertEqual(result_12.rejected, (("A", "retention-limit"), ("B", "retention-limit")))
        self.assertEqual(tuple(candidate.id for candidate in result_7.frontier), ("C", "D"))
        self.assertEqual(result_7.selected.id, "C")
        mixed = select([a, b, c, d], Policy(scope_7, .16))
        self.assertEqual(mixed.rejected[:2], (("A", "incompatible-comparison-scope"), ("B", "incompatible-comparison-scope")))


if __name__ == "__main__":
    unittest.main()

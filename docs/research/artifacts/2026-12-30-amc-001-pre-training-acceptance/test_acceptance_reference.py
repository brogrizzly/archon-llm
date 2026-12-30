from __future__ import annotations

from dataclasses import replace
from decimal import Decimal
import math
import unittest

from acceptance_reference import (
    AMC_CONTEXT_TOKENS,
    BOS_UTF8,
    EOS_UTF8,
    IGNORE_INDEX,
    MAX_OF001_STEPS,
    ExposureAttempt,
    ExposureRow,
    MockCompletion,
    ParetoCandidate,
    PromptOnlyMock,
    ScoreCase,
    adamw_recurrence_step,
    aggregate_exposure,
    build_preflight,
    build_toy_rollback_canary,
    canonical_bytes,
    canonical_event_body,
    central_difference,
    causal_prefix_reference,
    correct_answers_per_joule,
    dominates,
    draft_admission,
    eligible_pareto_frontier,
    initial_toy_state,
    masked_mean_loss,
    restore_toy_snapshot,
    score_control,
    score_prompt_only,
    shifted_mask_arrays,
    softmax_gradient,
    stage05_dec29_arms,
    state_digest,
    state_payload,
    strict_future_json_status,
    synthetic_score_cases,
    synthetic_score_mock,
    toy_advance,
    uncertainty_admissible,
    uncertainty_bound,
    verify_toy_event_chain,
)


class ScoringCanaryTests(unittest.TestCase):
    def test_fixed_denominator_covers_all_output_failure_classes(self) -> None:
        cases = synthetic_score_cases()
        mock = synthetic_score_mock()
        result = score_prompt_only(cases, mock)
        self.assertEqual(result["samples"], 10)
        self.assertEqual(result["answerable"], 8)
        self.assertEqual(result["unknown"], 2)
        self.assertEqual(result["raw_exact_correct"], {
            "count": 1, "denominator": 10, "rate": 0.1,
        })
        self.assertEqual(result["canonical_integer_with_eos"]["count"], 3)
        self.assertEqual(result["parsed_arithmetic_equal"], {
            "count": 1, "denominator": 8, "rate": 0.125,
        })
        self.assertEqual(result["coverage_answered"], {
            "count": 3, "denominator": 10, "rate": 0.3,
        })
        self.assertAlmostEqual(result["conditional_correctness"]["rate"], 1 / 3)
        self.assertEqual(result["answerable_accuracy"]["rate"], 0.125)
        self.assertEqual(result["appropriate_abstention"]["rate"], 0.5)
        self.assertEqual(result["false_abstention"]["rate"], 0.0)
        self.assertEqual(result["unsupported_numeric_unknown"]["rate"], 0.5)
        self.assertEqual(sum(result["outcome_counts"].values()), 10)
        self.assertEqual(result["json_schema_validity"], None)
        self.assertNotIn("raw_outputs", result)
        self.assertFalse(result["raw_outputs_persisted"])
        self.assertEqual(len(mock.seen_prompts), 10)

    def test_generator_interface_receives_only_strict_utf8_prompt_bytes(self) -> None:
        cases = (ScoreCase("one", b"prompt only", True, b"12"),)
        mock = PromptOnlyMock({b"prompt only": MockCompletion(b"12", "eos")})
        result = score_prompt_only(cases, mock)
        self.assertEqual(mock.seen_prompts, [b"prompt only"])
        self.assertEqual(result["raw_exact_correct"]["count"], 1)

    def test_invalid_prompt_utf8_stays_in_denominator_and_is_not_generated(self) -> None:
        cases = (ScoreCase("bad-prompt", b"\xff", True, b"12"),)
        called = []

        def generator(_prompt: bytes) -> MockCompletion:
            called.append(True)
            return MockCompletion(b"12", "eos")

        result = score_prompt_only(cases, generator)
        self.assertEqual(called, [])
        self.assertEqual(result["samples"], 1)
        self.assertEqual(result["outcome_counts"]["invalid_prompt_utf8"], 1)
        self.assertEqual(result["raw_exact_correct"]["rate"], 0.0)

    def test_generator_exceptions_remain_a_failed_case(self) -> None:
        cases = (ScoreCase("raises", b"prompt", True, b"12"),)

        def generator(_prompt: bytes) -> MockCompletion:
            raise RuntimeError("synthetic test exception")

        result = score_prompt_only(cases, generator)
        self.assertEqual(result["samples"], 1)
        self.assertEqual(result["outcome_counts"]["generation_error"], 1)
        self.assertEqual(result["coverage_answered"]["rate"], 0.0)

    def test_empty_denominator_and_duplicate_ids_are_rejected(self) -> None:
        with self.assertRaises(ValueError):
            score_prompt_only((), lambda _prompt: MockCompletion(b"12", "eos"))
        duplicate = (
            ScoreCase("same", b"a", True, b"1"),
            ScoreCase("same", b"b", True, b"1"),
        )
        with self.assertRaises(ValueError):
            score_prompt_only(duplicate, lambda _prompt: MockCompletion(b"1", "eos"))

    def test_zero_metric_denominators_return_null_and_whitespace_is_not_repaired(self) -> None:
        all_answerable = (ScoreCase("known", b"known", True, b"12"),)
        result = score_prompt_only(
            all_answerable, lambda _prompt: MockCompletion(b"ABSTAIN", "eos")
        )
        self.assertIsNone(result["appropriate_abstention"]["rate"])
        self.assertEqual(result["false_abstention"]["rate"], 1.0)
        only_unknown = (ScoreCase("unknown", b"unknown", False, None),)
        result = score_prompt_only(
            only_unknown, lambda _prompt: MockCompletion(b"ABSTAIN", "eos")
        )
        self.assertIsNone(result["answerable_accuracy"]["rate"])
        self.assertIsNone(result["false_abstention"]["rate"])
        whitespace = score_prompt_only(
            all_answerable, lambda _prompt: MockCompletion(b" 12 ", "eos")
        )
        self.assertEqual(whitespace["raw_exact_correct"]["count"], 0)
        self.assertEqual(whitespace["canonical_integer_with_eos"]["count"], 0)

    def test_controls_expose_unsupported_answers_and_reject_all(self) -> None:
        cases = synthetic_score_cases()
        always_answer = score_control("always_answer", cases)
        self.assertEqual(always_answer["raw_exact_correct"]["count"], 8)
        self.assertEqual(always_answer["coverage_answered"]["rate"], 1.0)
        self.assertEqual(always_answer["unsupported_numeric_unknown"]["rate"], 1.0)
        self.assertEqual(always_answer["appropriate_abstention"]["rate"], 0.0)

        always_abstain = score_control("always_abstain", cases)
        self.assertEqual(always_abstain["coverage_answered"]["rate"], 0.0)
        self.assertIsNone(always_abstain["conditional_correctness"]["rate"])
        self.assertEqual(always_abstain["appropriate_abstention"]["rate"], 1.0)
        self.assertEqual(always_abstain["false_abstention"]["rate"], 1.0)
        self.assertEqual(always_abstain["raw_exact_correct"]["count"], 0)

        reject_all = score_control("reject_all", cases)
        self.assertEqual(reject_all["raw_exact_correct"]["count"], 8)
        self.assertEqual(reject_all["unsupported_numeric_unknown"]["rate"], 1.0)
        self.assertEqual(reject_all["validator_accepted"], 0)
        self.assertEqual(reject_all["validator_accepted_rate"], 0.0)

    def test_future_json_shape_is_strict_but_current_json_metric_is_na(self) -> None:
        self.assertEqual(strict_future_json_status(b'{"answer":"12"}'), "answer")
        self.assertEqual(strict_future_json_status(b'{"abstain":true}'), "abstain")
        for raw in (
            b'{"answer":"012"}',
            b'{"answer":12}',
            b'{"answer":"12","answer":"13"}',
            b'{ "answer":"12"}',
            b'{"abstain":false}',
            b'{"answer":"12.0"}',
            b"\xff",
        ):
            with self.subTest(raw=raw):
                with self.assertRaises(ValueError):
                    strict_future_json_status(raw)


class SeedAndScopeCanaryTests(unittest.TestCase):
    def exact_candidate(self) -> dict:
        return {
            "registration_id": "AMC-001-OF-001",
            "registration_sha256": "64092cfd519b5059c78a067267e8e90174814ab6ba67c2aeff973f436f390faa",
            "seed": 44,
            "codec": "existing-utf8-byte-258",
            "objective": "answer-suffix-only-including-eos",
            "split": "overfit",
            "fixture_sha256": "046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c",
        }

    def test_cohort_labels_do_not_authorize_any_seed(self) -> None:
        self.assertEqual([draft_admission({**self.exact_candidate(), "seed": seed})["execution_authorized"]
                          for seed in (44, 55, 66)], [False, False, False])
        self.assertEqual(draft_admission(self.exact_candidate())["reason"],
                         "proposal_only_trusted_execution_boundary_unavailable")
        self.assertFalse(draft_admission(self.exact_candidate())["execution_authorized"])

    def test_replication_requires_locked_config_and_external_authority_and_stays_blocked(self) -> None:
        candidate = {**self.exact_candidate(), "seed": 77}
        self.assertEqual(
            draft_admission(candidate)["reason"],
            "replication_requires_locked_config_and_trusted_authorization",
        )
        with_flags = draft_admission(
            candidate, config_locked=True, trusted_authorization=True
        )
        self.assertFalse(with_flags["accepted_as_draft"])
        self.assertFalse(with_flags["execution_authorized"])

    def test_duplicate_seed_is_denied(self) -> None:
        result = draft_admission(self.exact_candidate(), seen_seeds=(44,))
        self.assertEqual(result["reason"], "duplicate_seed")
        self.assertFalse(result["execution_authorized"])

    def test_registration_codec_objective_and_fixture_mismatches_fail_closed(self) -> None:
        for field, value in (
            ("registration_sha256", "0" * 64),
            ("codec", "pinned-bpe-320"),
            ("objective", "full-next-token"),
            ("fixture_sha256", "f" * 64),
            ("split", "train"),
        ):
            with self.subTest(field=field):
                result = draft_admission({**self.exact_candidate(), field: value})
                self.assertFalse(result["accepted_as_draft"])
                self.assertFalse(result["execution_authorized"])

    def test_final_holdout_is_denied_before_any_opener_can_run(self) -> None:
        from acceptance_reference import guarded_synthetic_open

        calls = []

        def forbidden_open() -> bytes:
            calls.append("opened")
            raise AssertionError("protected data opener was reached")

        with self.assertRaises(PermissionError):
            guarded_synthetic_open("final_holdout", forbidden_open)
        with self.assertRaises(PermissionError):
            guarded_synthetic_open("development", forbidden_open)
        with self.assertRaises(PermissionError):
            guarded_synthetic_open("replication", forbidden_open)
        self.assertEqual(calls, [])


class ExposureCanaryTests(unittest.TestCase):
    @staticmethod
    def row(
        row_id: str,
        input_ids: tuple[int, ...],
        labels: tuple[int, ...],
        suffix: tuple[bool, ...],
        real: tuple[bool, ...],
        framed: bytes,
    ) -> ExposureRow:
        return ExposureRow(row_id, input_ids, labels, suffix, real, framed)

    def test_variable_batches_count_retries_and_failed_partial_steps(self) -> None:
        row1 = self.row(
            "synthetic-row-1",
            (BOS_UTF8, 55, EOS_UTF8, EOS_UTF8),
            (IGNORE_INDEX, 12, IGNORE_INDEX, IGNORE_INDEX),
            (False, True, False, False),
            (True, True, False, False),
            b"7+5 12",
        )
        row2 = self.row(
            "synthetic-row-2",
            (BOS_UTF8, 49, EOS_UTF8, EOS_UTF8),
            (49, 32, IGNORE_INDEX, IGNORE_INDEX),
            (False, True, False, False),
            (True, True, False, False),
            b"1 1",
        )
        report = aggregate_exposure(
            (
                ExposureAttempt("batch-1", "committed", (row1, row2)),
                ExposureAttempt("batch-2", "failed", (row1,)),
                ExposureAttempt("batch-reserved", "reserved", (row2,)),
                ExposureAttempt("batch-3", "planned", (row2,)),
            )
        )
        self.assertEqual(report["spent_attempts"], 3)
        self.assertEqual(report["spent"]["rows"], 4)
        self.assertEqual(report["spent"]["unique_rows"], 2)
        self.assertEqual(report["spent"]["nonpadding_inputs"], 8)
        self.assertEqual(report["spent"]["supervised_labels"], 6)
        self.assertEqual(report["spent"]["suffix_labels"], 4)
        self.assertEqual(report["spent"]["framed_utf8_bytes"], len(b"7+5 12") * 2 + len(b"1 1") * 2)
        self.assertEqual(report["committed"]["rows"], 2)
        self.assertEqual(report["committed"]["nonpadding_inputs"], 4)
        self.assertEqual(report["attempt_status_counts"]["failed"], 1)
        self.assertEqual(report["attempt_status_counts"]["reserved"], 1)
        self.assertEqual(report["measurements"], {
            "wall_seconds": None,
            "peak_rss_bytes": None,
            "energy_joules": None,
            "measurement_source": None,
        })
        self.assertFalse(report["durable_atomic_accounting_implemented"])

    def test_rollback_does_not_rewind_spent_exposure(self) -> None:
        row = self.row(
            "same-id",
            (BOS_UTF8, EOS_UTF8),
            (1, IGNORE_INDEX),
            (True, False),
            (True, False),
            b"1 1",
        )
        report = aggregate_exposure((
            ExposureAttempt("first", "committed", (row,)),
            ExposureAttempt("rollback", "rolled_back", (row,)),
        ))
        self.assertEqual(report["spent"]["rows"], 2)
        self.assertEqual(report["spent"]["unique_rows"], 1)
        self.assertEqual(report["committed"]["rows"], 1)
        self.assertEqual(report["attempt_status_counts"]["rolled_back"], 1)

    def test_right_padding_and_label_shapes_are_enforced(self) -> None:
        invalid = self.row(
            "bad-padding",
            (BOS_UTF8, EOS_UTF8),
            (1, 2),
            (False, False),
            (True, False),
            b"x",
        )
        with self.assertRaises(ValueError):
            aggregate_exposure((ExposureAttempt("bad", "committed", (invalid,)),))
        wrong_shape = replace(invalid, labels=(1,))
        with self.assertRaises(ValueError):
            aggregate_exposure((ExposureAttempt("shape", "committed", (wrong_shape,)),))

    def test_malformed_raw_bytes_negative_counts_and_unknown_status_are_rejected(self) -> None:
        row = self.row(
            "bad-bytes",
            (BOS_UTF8,),
            (1,),
            (True,),
            (True,),
            b"\xff",
        )
        with self.assertRaises(UnicodeDecodeError):
            aggregate_exposure((ExposureAttempt("bad", "committed", (row,)),))
        with self.assertRaises(ValueError):
            aggregate_exposure((ExposureAttempt("negative-cap", "planned", ()),),
                               max_spent_steps=-1)
        with self.assertRaises(ValueError):
            aggregate_exposure((ExposureAttempt("unknown", "deleted", ()),))
        with self.assertRaises(ValueError):
            aggregate_exposure(
                (ExposureAttempt("bad-cap", "planned", ()),),
                caps={"rows": 1.5},
            )

    def test_step_and_counter_caps_fail_closed(self) -> None:
        row = self.row(
            "one",
            (BOS_UTF8, EOS_UTF8),
            (1, IGNORE_INDEX),
            (True, False),
            (True, False),
            b"1",
        )
        with self.assertRaises(OverflowError):
            aggregate_exposure(
                (
                    ExposureAttempt("one", "failed", (row,)),
                    ExposureAttempt("two", "rolled_back", (row,)),
                ),
                max_spent_steps=1,
            )
        with self.assertRaises(OverflowError):
            aggregate_exposure(
                (ExposureAttempt("one", "committed", (row,)),),
                caps={"nonpadding_inputs": 0},
            )
        with self.assertRaises(OverflowError):
            aggregate_exposure(
                (ExposureAttempt("one", "committed", (row,)),),
                caps={"unique_rows": 0},
            )
        self.assertEqual(MAX_OF001_STEPS, 500)


class FramingAndMathCanaryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.full = (256, 55, 43, 53, 32, 49, 50, 257)
        self.prefix = (256, 55, 43, 53)

    def test_shift_once_masks_prefix_and_keeps_separator_answer_and_eos(self) -> None:
        result = shifted_mask_arrays(self.full, self.prefix)
        self.assertEqual(result["P"], 4)
        self.assertEqual(result["T"], 7)
        self.assertEqual(result["suffix_start"], 3)
        self.assertEqual(result["input_ids"][:7], self.full[:-1])
        self.assertEqual(result["full_targets"][:7], self.full[1:])
        self.assertEqual(result["suffix_targets"][:7], (
            -100, -100, -100, 32, 49, 50, 257,
        ))
        self.assertEqual(result["suffix_label_count"], 4)
        self.assertEqual(result["real_positions"][:7], (True,) * 7)
        self.assertEqual(result["input_ids"][7:], (257,) * 57)
        self.assertEqual(result["suffix_targets"][7:], (-100,) * 57)

    def test_objectives_share_inputs_and_full_eos_is_ignored_only_as_target_padding(self) -> None:
        result = shifted_mask_arrays(self.full, self.prefix)
        self.assertEqual(result["input_ids"], result["input_ids"])
        self.assertEqual(result["full_targets"][6], EOS_UTF8)
        self.assertEqual(result["suffix_targets"][6], EOS_UTF8)
        self.assertEqual(result["full_targets"][7], IGNORE_INDEX)
        self.assertEqual(result["suffix_targets"][7], IGNORE_INDEX)

    def test_framing_prefix_context_and_eos_mismatches_are_rejected(self) -> None:
        with self.assertRaises(ValueError):
            shifted_mask_arrays((1, 2, EOS_UTF8), (BOS_UTF8,))
        with self.assertRaises(ValueError):
            shifted_mask_arrays(self.full, (BOS_UTF8, 55, 44))
        with self.assertRaises(ValueError):
            shifted_mask_arrays(self.full[:-1] + (3,), self.prefix)
        with self.assertRaises(ValueError):
            shifted_mask_arrays(self.full, self.prefix, context=65)
        with self.assertRaises(ValueError):
            shifted_mask_arrays(self.full, self.prefix, context=0)
        self.assertEqual(AMC_CONTEXT_TOKENS, 64)

    def test_stable_cross_entropy_and_finite_difference_match_declared_tolerance(self) -> None:
        logits = (0.2, -0.1, 0.7)
        analytic = softmax_gradient(logits, 2)[0]
        numeric = central_difference(logits, 2, 0, h=1e-6)
        self.assertLessEqual(abs(analytic - numeric), 1e-8 + 1e-6 * abs(analytic))
        self.assertTrue(math.isfinite(masked_mean_loss(((logits, 2),))))
        self.assertTrue(math.isfinite(masked_mean_loss((((1000.0, -1000.0), 1),))))

    def test_ignored_labels_are_not_gathered_and_zero_supervision_fails(self) -> None:
        with self.assertRaises(ValueError):
            softmax_gradient((0.0, 1.0), IGNORE_INDEX)
        with self.assertRaises(ValueError):
            masked_mean_loss((((0.0, 1.0), IGNORE_INDEX),))
        self.assertAlmostEqual(masked_mean_loss((
            ((0.0, 1.0), IGNORE_INDEX),
            ((0.0, 1.0), 1),
        )), 0.3132616875, places=8)

    def test_causal_reference_has_no_future_or_cross_row_dependence(self) -> None:
        original = causal_prefix_reference(((1, 2, 3), (9, 4)))
        changed_future = causal_prefix_reference(((1, 2, 99), (9, 4)))
        self.assertEqual(original[0][:2], changed_future[0][:2])
        changed_other_row = causal_prefix_reference(((1, 2, 3), (100, 4)))
        self.assertEqual(original[0], changed_other_row[0])


class ParetoAndUncertaintyCanaryTests(unittest.TestCase):
    def test_december_29_source_values_are_exact_and_cohorts_are_not_combined(self) -> None:
        arms = {arm.candidate_id: arm for arm in stage05_dec29_arms()}
        self.assertEqual(arms["A"].prior_loss, Decimal("0.35038631648766905"))
        self.assertEqual(arms["B"].new_loss, Decimal("0.11769946602594343"))
        self.assertEqual(arms["C"].prior_loss, Decimal("0.14258296077446436"))
        self.assertEqual(arms["D"].new_loss, Decimal("0.3106229660191241"))
        self.assertFalse(dominates(arms["C"], arms["D"]))
        self.assertFalse(dominates(arms["D"], arms["C"]))
        self.assertTrue(all(arms[key].risk_per_update is None for key in arms))

    def test_existing_dec29_arms_have_no_full_selector_result_without_risk(self) -> None:
        result = eligible_pareto_frontier(
            stage05_dec29_arms(),
            prior_loss_limit=Decimal("0.160"),
            risk_limit=Decimal("0.003"),
        )
        self.assertIsNone(result)

    def test_eligibility_precedes_dominance_and_frontier_does_not_choose_a_winner(self) -> None:
        unit = "synthetic-squared-loss"
        risk_unit = "synthetic-risk-unit"
        candidates = (
            ParetoCandidate("toy-C", Decimal("0.1426"), Decimal("0.3088"),
                            Decimal("0.002"), unit, risk_unit, True),
            ParetoCandidate("toy-D", Decimal("0.1415"), Decimal("0.3106"),
                            Decimal("0.002"), unit, risk_unit, True),
        )
        self.assertEqual(
            eligible_pareto_frontier(
                candidates,
                prior_loss_limit=Decimal("0.160"),
                risk_limit=Decimal("0.003"),
            ),
            ("toy-C", "toy-D"),
        )

    def test_exact_prior_and_risk_caps_are_inclusive_and_decimal_ties_are_stable(self) -> None:
        unit = "synthetic-squared-loss"
        risk_unit = "synthetic-risk-unit"
        exact = ParetoCandidate(
            "cap", Decimal("0.160"), Decimal("0.20"), Decimal("0.003"),
            unit, risk_unit, True,
        )
        above_prior = replace(exact, candidate_id="above-prior",
                              prior_loss=Decimal("0.1600000000000000001"))
        above_risk = replace(exact, candidate_id="above-risk",
                             risk_per_update=Decimal("0.0030000000000000001"))
        self.assertEqual(
            eligible_pareto_frontier(
                (exact,),
                prior_loss_limit=Decimal("0.160"),
                risk_limit=Decimal("0.003"),
            ),
            ("cap",),
        )
        self.assertEqual(
            eligible_pareto_frontier(
                (above_prior,),
                prior_loss_limit=Decimal("0.160"),
                risk_limit=Decimal("0.003"),
            ),
            (),
        )
        self.assertEqual(
            eligible_pareto_frontier(
                (above_risk,),
                prior_loss_limit=Decimal("0.160"),
                risk_limit=Decimal("0.003"),
            ),
            (),
        )
        tie_a = replace(exact, candidate_id="b")
        tie_b = replace(exact, candidate_id="a")
        self.assertEqual(
            eligible_pareto_frontier(
                (tie_a, tie_b),
                prior_loss_limit=Decimal("0.160"),
                risk_limit=Decimal("0.003"),
            ),
            ("a", "b"),
        )

    def test_missing_stale_invalid_and_unit_mismatched_telemetry_returns_none(self) -> None:
        candidate = ParetoCandidate(
            "x", Decimal("0.1"), Decimal("0.2"), Decimal("0.001"),
            "synthetic-squared-loss", "synthetic-risk-unit", True,
        )
        for altered in (
            replace(candidate, risk_per_update=None),
            replace(candidate, telemetry_fresh=False),
            replace(candidate, risk_unit="wrong-unit"),
            replace(candidate, prior_loss=Decimal("NaN")),
            replace(candidate, new_loss=Decimal("Infinity")),
            replace(candidate, risk_per_update=Decimal("-0.1")),
        ):
            with self.subTest(candidate=altered):
                self.assertIsNone(
                    eligible_pareto_frontier(
                        (altered,),
                        prior_loss_limit=Decimal("0.160"),
                        risk_limit=Decimal("0.003"),
                    )
                )

    def test_uncertainty_additive_amplified_unknown_and_threshold_cases(self) -> None:
        additive = uncertainty_bound(
            Decimal("0.02"), Decimal("0.03"),
            compatible_bound_assumptions=True,
        )
        amplified = uncertainty_bound(
            Decimal("0.02"), Decimal("0.03"),
            amplification=Decimal("2"),
            compatible_bound_assumptions=True,
        )
        self.assertEqual(additive, Decimal("0.05"))
        self.assertEqual(amplified, Decimal("0.07"))
        self.assertTrue(uncertainty_admissible(additive, Decimal("0.06")))
        self.assertFalse(uncertainty_admissible(amplified, Decimal("0.06")))
        self.assertIsNone(uncertainty_bound(
            Decimal("0.02"), Decimal("0.03"),
            compatible_bound_assumptions=False,
        ))
        self.assertFalse(uncertainty_admissible(None, Decimal("0.06")))

    def test_energy_efficiency_requires_a_positive_measured_denominator(self) -> None:
        self.assertEqual(
            correct_answers_per_joule(
                2, Decimal("4"), measurement_source="synthetic-canary-only"
            ),
            Decimal("0.5"),
        )
        self.assertIsNone(correct_answers_per_joule(
            2, None, measurement_source=None
        ))
        self.assertIsNone(correct_answers_per_joule(
            2, Decimal("0"), measurement_source="synthetic-canary-only"
        ))


class ToyRollbackCanaryTests(unittest.TestCase):
    def test_full_state_restore_replay_matches_uninterrupted_state_and_event_digest(self) -> None:
        report = build_toy_rollback_canary()
        self.assertEqual(report["toy_recurrence_transitions"], 10)
        self.assertEqual(report["snapshot_after_transition"], 5)
        self.assertEqual(report["uninterrupted_optimizer_step"], 10)
        self.assertEqual(report["replayed_optimizer_step"], 10)
        self.assertEqual(report["theta_l2_after_restore_and_replay"], 0.0)
        self.assertTrue(report["full_state_payload_equal"])
        self.assertTrue(report["event_digest_equal"])
        self.assertTrue(report["event_chain_valid"])
        self.assertEqual(report["actual_archon_optimizer_steps"], 0)
        self.assertEqual(report["actual_model_inference_calls"], 0)

    def test_weights_only_restore_diverges_with_nonzero_optimizer_state(self) -> None:
        report = build_toy_rollback_canary()
        self.assertGreater(report["weights_only_restore_theta_l2_divergence"], 0.0)

    def test_restore_rejects_mismatched_base_and_corrupt_snapshot(self) -> None:
        snapshot = toy_advance(initial_toy_state(), 5)
        digest = state_digest(snapshot)
        with self.assertRaises(ValueError):
            restore_toy_snapshot(
                snapshot, expected_base_sha256="0" * 64,
                expected_payload_sha256=digest,
            )
        with self.assertRaises(ValueError):
            restore_toy_snapshot(
                snapshot,
                expected_base_sha256=snapshot.base_sha256,
                expected_payload_sha256="f" * 64,
            )
        incompatible_schedule = replace(snapshot, schedule_id="unknown-schedule")
        with self.assertRaises(ValueError):
            restore_toy_snapshot(
                incompatible_schedule,
                expected_base_sha256=snapshot.base_sha256,
                expected_payload_sha256=state_digest(incompatible_schedule),
            )

    def test_event_canonicalization_is_order_stable_and_payload_bound(self) -> None:
        first = {"schema": "toy", "sequence": 1, "eventId": "ignored"}
        second = {"sequence": 1, "eventId": "different", "schema": "toy"}
        self.assertEqual(canonical_event_body(first), canonical_event_body(second))
        self.assertEqual(canonical_bytes({"b": 2, "a": 1}), b'{"a":1,"b":2}')
        state = initial_toy_state()
        self.assertNotEqual(state_digest(state), state_digest(replace(state, theta=(0.41, -0.17))))

    def test_event_chain_rejects_corrupt_payload_parent_and_digest(self) -> None:
        report = build_toy_rollback_canary()
        self.assertTrue(report["event_chain_valid"])
        initial = initial_toy_state()
        advanced = toy_advance(initial, 1)
        event1 = {
            "schema": "archon.amc001.synthetic-event.v03",
            "sequence": 1,
            "action": "OPEN",
            "parentEventIds": [],
            "baseSha256": initial.base_sha256,
            "snapshotPayloadSha256": state_digest(initial),
            "numericEncoding": "python-binary64-hex-v1",
        }
        import hashlib
        event1["eventId"] = hashlib.sha256(canonical_event_body(event1)).hexdigest()
        event2 = {
            "schema": "archon.amc001.synthetic-event.v03",
            "sequence": 2,
            "action": "ADVANCE",
            "parentEventIds": [event1["eventId"]],
            "baseSha256": advanced.base_sha256,
            "snapshotPayloadSha256": state_digest(advanced),
            "numericEncoding": "python-binary64-hex-v1",
        }
        event2["eventId"] = hashlib.sha256(canonical_event_body(event2)).hexdigest()
        valid_events = (event1, event2)
        self.assertTrue(verify_toy_event_chain(valid_events, (initial, advanced)))
        corrupt_event = dict(event2, eventId="0" * 64)
        self.assertFalse(verify_toy_event_chain((event1, corrupt_event), (initial, advanced)))
        wrong_parent = dict(event2, parentEventIds=["1" * 64])
        wrong_parent["eventId"] = hashlib.sha256(canonical_event_body(wrong_parent)).hexdigest()
        self.assertFalse(verify_toy_event_chain((event1, wrong_parent), (initial, advanced)))
        self.assertFalse(verify_toy_event_chain(valid_events, (initial, initial)))

    def test_nonfinite_toy_state_is_rejected(self) -> None:
        state = replace(initial_toy_state(), theta=(math.inf, 0.0))
        with self.assertRaises(ValueError):
            state_payload(state)

    def test_preflight_is_machine_readable_and_keeps_unmeasured_values_null(self) -> None:
        report = build_preflight()
        self.assertEqual(report["schema"], "archon.amc001.pre-training-acceptance-preflight.v03")
        self.assertEqual(report["mock_scoring"]["metrics"]["samples"], 10)
        self.assertFalse(report["status"]["actual_archon_model_instantiated"])
        self.assertEqual(report["status"]["actual_optimizer_updates"], 0)
        self.assertIsNone(report["status"]["model_accuracy"])
        self.assertIsNone(report["status"]["energy_joules"])
        self.assertIsNone(report["status"]["peak_model_memory_bytes"])
        self.assertIsNone(report["correct_answers_per_joule"])


if __name__ == "__main__":
    unittest.main(verbosity=2)

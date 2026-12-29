"""Targeted synthetic Stage 05 EWC and full-state rollback contracts."""
from __future__ import annotations

from dataclasses import replace
from decimal import Decimal
import hashlib
import struct
import unittest

from archon.stage05_ewc_rollback import (
    AdamWConfig,
    AuthorizationError,
    LabError,
    StaleStateError,
    ToyAuthority,
    advance_uncertainty_bound,
    canonical_json_bytes,
    capture_snapshot,
    commit_rollback,
    commit_candidate,
    create_tick_patch,
    estimate_diagonal_fisher,
    evaluate_candidate_gate,
    evidence_digest,
    ewc_objective_and_gradient,
    fisher_anchor_risk,
    fisher_update_risk,
    make_initial_state,
    make_uncertainty_certificate,
    parse_canonical_json,
    prepare_adamw_transition,
    prepare_rollback,
    replay_history,
    replay_transitions,
    restore_verified_ancestor,
    restore_snapshot,
    run_four_arm_experiment,
    state_digest,
    tick_uncertainty_gate,
    validate_state,
)


class Stage05EwcRollbackTests(unittest.TestCase):
    def setUp(self) -> None:
        self.config = AdamWConfig()
        self.base = make_initial_state((0.3, -0.2), optimizer=self.config)
        self.cert_source = hashlib.sha256(b"synthetic-test-cert").hexdigest()

    def certificate(self, local: str = "0.001"):
        return make_uncertainty_certificate("1.2", local, source_sha256=self.cert_source)

    def test_canonical_json_rejects_duplicate_float_negative_zero_and_bad_utf8(self) -> None:
        record = {"z": 2, "a": [True, None, "ok"]}
        self.assertEqual(
            canonical_json_bytes(record),
            b'{"a":[true,null,"ok"],"z":2}',
        )
        self.assertEqual(parse_canonical_json(canonical_json_bytes(record)), {"a": [True, None, "ok"], "z": 2})
        for raw in (
            b'{"x":1,"x":2}',
            b'{"x":1.0}',
            b'{"x":-0}',
            b'{"x":NaN}',
            b"\xff",
            b'{ "x":1}',
        ):
            with self.subTest(raw=raw), self.assertRaises(LabError):
                parse_canonical_json(raw)

    def test_complete_state_hash_covers_every_mutable_checkpoint_component(self) -> None:
        original = state_digest(self.base)
        changed_fields = (
            {"parameter_bytes": struct.pack("<dd", 0.31, -0.2)},
            {"adam_m_bytes": struct.pack("<dd", 0.1, 0.0)},
            {"adam_v_bytes": struct.pack("<dd", 0.1, 0.0)},
            {"adam_count": 1},
            {"scheduler_step": 1},
            {"gradient_accumulator_bytes": struct.pack("<dd", 0.1, 0.0)},
            {"gradient_accumulator_count": 1},
            {"rng_state": self.base.rng_state + 1},
            {"data_cursor": 1},
            {"sampler_state_bytes": b"changed"},
            {"patcher_config_bytes": canonical_json_bytes({"algorithm": "changed"})},
            {"active_event_lineage": ("sha256:" + "a" * 64,)},
        )
        for changes in changed_fields:
            with self.subTest(changes=tuple(changes)):
                self.assertNotEqual(state_digest(replace(self.base, **changes)), original)
        with self.assertRaisesRegex(LabError, "Adam count"):
            validate_state(replace(self.base, adam_count=True))
        with self.assertRaisesRegex(LabError, "nonfinite"):
            validate_state(replace(self.base, parameter_bytes=struct.pack("<dd", float("nan"), 0.0)))
        with self.assertRaisesRegex(LabError, "immutable base parameter bytes"):
            validate_state(replace(self.base, immutable_base_parameter_bytes=struct.pack("<dd", 0.31, -0.2)))

        alternate_base = struct.pack("<dd", 0.31, -0.2)
        valid_alternate_base = replace(
            self.base,
            immutable_base_parameter_bytes=alternate_base,
            immutable_base_sha256=hashlib.sha256(alternate_base).hexdigest(),
        )
        self.assertNotEqual(state_digest(valid_alternate_base), original)

        decaying = AdamWConfig(scheduler_decay=0.5)
        scheduled = make_initial_state((0.3, -0.2), optimizer=decaying)
        next_schedule = prepare_adamw_transition(
            scheduled, (0.1, 0.2), decaying, attempt_no=1
        ).state_after
        self.assertNotEqual(state_digest(next_schedule), state_digest(scheduled))

    def test_snapshot_restores_exact_complete_state_and_detects_corruption(self) -> None:
        transition = prepare_adamw_transition(self.base, (0.1, -0.3), self.config, attempt_no=1)
        committed = transition.state_after
        snapshot = capture_snapshot(committed)
        restored = restore_snapshot(snapshot)
        self.assertEqual(restored, committed)
        self.assertEqual(state_digest(restored), snapshot.state_sha256)
        corrupted = replace(snapshot, canonical_state_bytes=snapshot.canonical_state_bytes + b" ")
        with self.assertRaises(LabError):
            restore_snapshot(corrupted)

    def test_inverse_float_adjustment_can_drift(self) -> None:
        before, delta = 0.3, 0.1
        inverse = (before + delta) - delta
        self.assertNotEqual(inverse, before)

    def test_full_adam_restore_replays_but_parameter_only_restore_diverges(self) -> None:
        first = prepare_adamw_transition(self.base, (0.2, -0.4), self.config, attempt_no=1)
        complete_checkpoint = capture_snapshot(first.state_after)
        reference_second = prepare_adamw_transition(
            first.state_after, (-0.1, 0.3), self.config, attempt_no=2
        )
        later = prepare_adamw_transition(
            reference_second.state_after, (0.5, 0.2), self.config, attempt_no=3
        )
        restored = restore_snapshot(complete_checkpoint)
        replayed_second = prepare_adamw_transition(
            restored, (-0.1, 0.3), self.config, attempt_no=2
        )
        self.assertEqual(replayed_second.state_after, reference_second.state_after)

        partial = replace(
            restored,
            adam_m_bytes=later.state_after.adam_m_bytes,
            adam_v_bytes=later.state_after.adam_v_bytes,
            adam_count=later.state_after.adam_count,
            scheduler_step=later.state_after.scheduler_step,
            scheduler_current_lr_hex=later.state_after.scheduler_current_lr_hex,
        )
        partial_result = prepare_adamw_transition(
            partial, (-0.1, 0.3), self.config, attempt_no=2
        )
        self.assertNotEqual(state_digest(partial_result.state_after), state_digest(reference_second.state_after))

    def test_transition_replay_and_stale_descendant_reexecution(self) -> None:
        first = prepare_adamw_transition(self.base, (0.1, 0.0), self.config, attempt_no=1)
        second = prepare_adamw_transition(first.state_after, (0.0, 0.2), self.config, attempt_no=2)
        self.assertEqual(
            replay_transitions(self.base, (first, second), self.config),
            second.state_after,
        )
        with self.assertRaises(StaleStateError):
            replay_transitions(self.base, (second,), self.config)

        checkpoint = capture_snapshot(self.base)
        restored = restore_snapshot(checkpoint)
        reexecuted = prepare_adamw_transition(restored, (0.0, 0.2), self.config, attempt_no=3)
        self.assertNotEqual(reexecuted.event_id, second.event_id)
        self.assertEqual(
            replay_transitions(restored, (reexecuted,), self.config),
            reexecuted.state_after,
        )
        self.assertEqual(second.state_after.active_event_lineage[-1], second.event_id)

    def test_rollback_restores_registered_ancestor_and_requires_descendant_reexecution(self) -> None:
        base_snapshot = capture_snapshot(self.base)
        first = prepare_adamw_transition(self.base, (0.1, 0.0), self.config, attempt_no=1)
        ancestor_snapshot = capture_snapshot(first.state_after)
        second = prepare_adamw_transition(first.state_after, (0.0, 0.2), self.config, attempt_no=2)
        historical = (first, second)
        rollback = prepare_rollback(
            second.state_after,
            ancestor_snapshot,
            known_ancestor_snapshots=(base_snapshot, ancestor_snapshot),
            attempt_no=3,
        )
        restored = commit_rollback(
            second.state_after,
            rollback,
            known_ancestor_snapshots=(base_snapshot, ancestor_snapshot),
        )
        self.assertEqual(restored, first.state_after)
        self.assertEqual(state_digest(restored), ancestor_snapshot.state_sha256)
        self.assertEqual(second.state_after.active_event_lineage[-1], second.event_id)
        self.assertEqual(historical, (first, second))

        authority = ToyAuthority()
        authority.invalidate_descendants(historical, restored)
        stale_receipt = authority.issue(second)
        with self.assertRaises(StaleStateError):
            commit_candidate(
                restored, second, previous_bound=Decimal("0"), certificate=self.certificate(),
                uncertainty_limit=Decimal("1"), authority=authority, authorization=stale_receipt,
            )

        reexecuted = prepare_adamw_transition(
            restored, (0.0, 0.2), self.config, attempt_no=4
        )
        new_receipt = authority.issue(reexecuted)
        committed = commit_candidate(
            restored, reexecuted, previous_bound=Decimal("0"), certificate=self.certificate(),
            uncertainty_limit=Decimal("1"), authority=authority, authorization=new_receipt,
        )
        self.assertTrue(committed.accepted)
        replayed = replay_history(
            self.base,
            (first, second, rollback, reexecuted),
            self.config,
            known_snapshots=(base_snapshot, ancestor_snapshot),
        )
        self.assertEqual(replayed, committed.state)

    def test_rollback_rejects_unregistered_or_nonancestor_snapshot(self) -> None:
        first = prepare_adamw_transition(self.base, (0.1, 0.0), self.config, attempt_no=1)
        unrelated = make_initial_state((0.1, 0.0), optimizer=self.config)
        with self.assertRaisesRegex(LabError, "not in the verified ancestor registry"):
            restore_verified_ancestor(
                first.state_after,
                capture_snapshot(unrelated),
                known_ancestor_snapshots=(capture_snapshot(self.base),),
            )
        with self.assertRaisesRegex(StaleStateError, "different immutable base"):
            restore_verified_ancestor(
                first.state_after,
                capture_snapshot(unrelated),
                known_ancestor_snapshots=(capture_snapshot(unrelated),),
            )

    def test_prepared_rollback_does_not_change_active_state_and_stale_commit_fails(self) -> None:
        base_snapshot = capture_snapshot(self.base)
        first = prepare_adamw_transition(self.base, (0.1, 0.0), self.config, attempt_no=1)
        prepared = prepare_rollback(
            first.state_after, base_snapshot,
            known_ancestor_snapshots=(base_snapshot,), attempt_no=2,
        )
        self.assertEqual(state_digest(first.state_after), prepared.parent_state_sha256)
        self.assertEqual(state_digest(self.base), base_snapshot.state_sha256)
        changed = prepare_adamw_transition(first.state_after, (0.0, 0.1), self.config, attempt_no=3)
        with self.assertRaises(StaleStateError):
            commit_rollback(
                changed.state_after, prepared, known_ancestor_snapshots=(base_snapshot,)
            )

    def test_replay_rejects_changed_parent_or_after_state_digest(self) -> None:
        transition = prepare_adamw_transition(self.base, (0.1, 0.2), self.config, attempt_no=1)
        with self.assertRaises(LabError):
            replay_transitions(self.base, (replace(transition, after_state_sha256="sha256:" + "0" * 64),), self.config)
        with self.assertRaises(LabError):
            replay_transitions(self.base, (replace(transition, parent_state_sha256="sha256:" + "0" * 64),), self.config)

    def test_isolated_candidate_requires_exact_synthetic_authorization_once(self) -> None:
        transition = prepare_adamw_transition(self.base, (0.2, 0.1), self.config, attempt_no=1)
        authority = ToyAuthority()
        cert = self.certificate()
        with self.assertRaises(AuthorizationError):
            commit_candidate(
                self.base, transition, previous_bound=Decimal("0"), certificate=cert,
                uncertainty_limit=Decimal("0.01"), authority=authority, authorization=None,
            )
        receipt = authority.issue(transition)
        wrong_parent = replace(receipt, parent_state_sha256="sha256:" + "f" * 64)
        with self.assertRaises(AuthorizationError):
            commit_candidate(
                self.base, transition, previous_bound=Decimal("0"), certificate=cert,
                uncertainty_limit=Decimal("0.01"), authority=authority, authorization=wrong_parent,
            )
        accepted = commit_candidate(
            self.base, transition, previous_bound=Decimal("0"), certificate=cert,
            uncertainty_limit=Decimal("0.01"), authority=authority, authorization=receipt,
        )
        self.assertTrue(accepted.accepted)
        self.assertEqual(accepted.state, transition.state_after)
        with self.assertRaises(AuthorizationError):
            commit_candidate(
                self.base, transition, previous_bound=Decimal("0"), certificate=cert,
                uncertainty_limit=Decimal("0.01"), authority=authority, authorization=receipt,
            )
        self.assertEqual(receipt.registration_label, "synthetic-test-fixture-only")

    def test_stale_candidate_cannot_commit_after_state_head_changes(self) -> None:
        stale = prepare_adamw_transition(self.base, (0.1, 0.0), self.config, attempt_no=1)
        current = prepare_adamw_transition(self.base, (0.0, 0.1), self.config, attempt_no=2).state_after
        with self.assertRaises(StaleStateError):
            commit_candidate(
                current, stale, previous_bound=Decimal("0"), certificate=self.certificate(),
                uncertainty_limit=Decimal("1"), authority=ToyAuthority(), authorization=None,
            )

    def test_uncertainty_recurrence_fails_closed_and_obeys_ceiling(self) -> None:
        cert = self.certificate("0.1")
        first = advance_uncertainty_bound(Decimal("0"), cert)
        second = advance_uncertainty_bound(first, cert)
        self.assertEqual(first, Decimal("0.1"))
        self.assertEqual(second, Decimal("0.22"))
        with self.assertRaisesRegex(LabError, "missing uncertainty certificate"):
            advance_uncertainty_bound(first, None)
        transition = prepare_adamw_transition(self.base, (0.1, 0.0), self.config, attempt_no=1)
        equal = evaluate_candidate_gate(
            self.base, transition, previous_bound=Decimal("0.75"),
            certificate=self.certificate("0.1"), uncertainty_limit=Decimal("1"),
        )
        over = evaluate_candidate_gate(
            self.base, transition, previous_bound=Decimal("0.7501"),
            certificate=self.certificate("0.1"), uncertainty_limit=Decimal("1"),
        )
        self.assertTrue(equal.passed)
        self.assertFalse(over.passed)
        with self.assertRaisesRegex(LabError, "decimal string"):
            make_uncertainty_certificate("1", float("nan"), source_sha256=self.cert_source)  # type: ignore[arg-type]
        with self.assertRaisesRegex(LabError, "finite and nonnegative"):
            make_uncertainty_certificate("NaN", "0.1", source_sha256=self.cert_source)

    def test_existing_stage05_integer_tick_example_and_boundary_negative_controls(self) -> None:
        first = create_tick_patch(
            "patch-001", w_before=420_000, w_after=435_748,
            u_before=500, u_after=1_200,
        )
        second = create_tick_patch(
            "patch-002", w_before=435_748, w_after=425_748,
            u_before=1_200, u_after=2_600,
        )
        rejected = tick_uncertainty_gate((first,), second, limit_ticks=5_000)
        self.assertEqual(rejected.active_uncertainty_ticks, 1_700)
        self.assertEqual(rejected.proposed_uncertainty_ticks, 3_800)
        self.assertEqual(rejected.candidate_uncertainty_ticks, 5_500)
        self.assertEqual(rejected.reason, "CUMULATIVE_UNCERTAINTY_EXCEEDED")
        self.assertFalse(rejected.passed)

        at_ceiling = create_tick_patch(
            "patch-002", w_before=435_748, w_after=425_748,
            u_before=1_200, u_after=2_100,
        )
        self.assertTrue(tick_uncertainty_gate((first,), at_ceiling, limit_ticks=5_000).passed)
        one_over = create_tick_patch(
            "patch-002", w_before=435_748, w_after=425_748,
            u_before=1_200, u_after=2_101,
        )
        self.assertEqual(
            tick_uncertainty_gate((first,), one_over, limit_ticks=5_000).candidate_uncertainty_ticks,
            5_001,
        )
        equal_delta = create_tick_patch(
            "patch-001", w_before=420_000, w_after=420_100,
            u_before=40, u_after=60,
        )
        self.assertEqual(
            tick_uncertainty_gate((), equal_delta).reason,
            "PATCH_DELTA_NOT_GREATER_THAN_UNCERTAINTY",
        )
        tampered = dict(first)
        tampered["uAfter"] = 0
        with self.assertRaisesRegex(LabError, "arithmetic is inconsistent|digest mismatch"):
            tick_uncertainty_gate((tampered,), second)
        with self.assertRaisesRegex(LabError, "safe integer"):
            create_tick_patch(
                "bool", w_before=True, w_after=10, u_before=0, u_after=0  # type: ignore[arg-type]
            )

    def test_ewc_objective_gradient_and_risks_match_equations(self) -> None:
        objective, gradient, task_loss = ewc_objective_and_gradient(
            theta=(1.0, 2.0),
            new_task_targets=((1.0, 2.0),),
            anchor=(0.0, 0.0),
            fisher_diagonal=(2.0, 3.0),
            regularization_lambda=0.5,
        )
        self.assertEqual(task_loss, 0.0)
        self.assertEqual(objective, 3.5)
        self.assertEqual(gradient, (1.0, 3.0))
        self.assertEqual(fisher_update_risk((0.0, 0.0), (1.0, 2.0), (2.0, 3.0)), 7.0)
        self.assertEqual(fisher_anchor_risk((1.0, 2.0), (0.0, 0.0), (2.0, 3.0)), 7.0)

    def test_toy_diagonal_fisher_is_finite_nonnegative_and_pinned_to_fixture(self) -> None:
        fisher = estimate_diagonal_fisher(
            (0.0, 0.0), ((-0.25, 0.25), (0.25, -0.25)), observation_variance=1.0
        )
        self.assertEqual(fisher, (0.0625, 0.0625))
        with self.assertRaisesRegex(LabError, "nonfinite"):
            estimate_diagonal_fisher((True, 0.0), ((0.0, 0.0),))  # type: ignore[arg-type]
        with self.assertRaisesRegex(LabError, "nonfinite"):
            ewc_objective_and_gradient(
                (0.0,), ((True,),), (0.0,), (1.0,), 1.0  # type: ignore[arg-type]
            )
        with self.assertRaisesRegex(LabError, "positive"):
            estimate_diagonal_fisher((0.0,), ((0.0,),), observation_variance=0.0)
        with self.assertRaisesRegex(LabError, "nonnegative"):
            fisher_update_risk((0.0,), (1.0,), (-1.0,))
        with self.assertRaisesRegex(LabError, "lambda"):
            ewc_objective_and_gradient((0.0,), ((1.0,),), (0.0,), (1.0,), -1.0)

    def test_risk_gate_rejects_exceeded_candidate_without_mutating_state(self) -> None:
        transition = prepare_adamw_transition(self.base, (0.2, 0.1), self.config, attempt_no=1)
        decision = evaluate_candidate_gate(
            self.base, transition, previous_bound=Decimal("0"),
            certificate=self.certificate(), uncertainty_limit=Decimal("1"),
            update_risk=0.2, risk_limit=0.1,
        )
        self.assertFalse(decision.passed)
        self.assertEqual(decision.reason, "FISHER_UPDATE_RISK_EXCEEDED")
        self.assertEqual(state_digest(self.base), transition.parent_state_sha256)

    def test_four_arms_are_deterministic_matched_and_report_unknown_energy(self) -> None:
        first = run_four_arm_experiment()
        second = run_four_arm_experiment()
        self.assertEqual(first, second)
        self.assertEqual([row["arm"] for row in first["arms"]], ["A", "B", "C", "D"])
        self.assertTrue(all(row["attempted"] == 12 for row in first["arms"]))
        self.assertTrue(all(
            row["attempted"] == row["accepted"] + row["rejectedByGate"]
            + row["rolledBackAfterRetentionCheck"]
            for row in first["arms"]
        ))
        self.assertTrue(all(len(row["historicalAttemptRecords"]) == 12 for row in first["arms"]))
        self.assertTrue(all(row["uncertaintyBound"] == "0.0012" for row in first["arms"]))
        self.assertEqual(first["arms"][2]["rolledBackAfterRetentionCheck"], 5)
        self.assertEqual(first["arms"][3]["rolledBackAfterRetentionCheck"], 5)
        self.assertNotEqual(
            first["fixture"]["trainFixtureSha256"],
            first["fixture"]["syntheticValidationFixtureSha256"],
        )
        self.assertIsNone(first["arms"][0]["abstentionMetric"])
        self.assertEqual(first["counts"]["archonOptimizerSteps"], 0)
        self.assertEqual(first["counts"]["archonInferenceCalls"], 0)
        self.assertEqual(first["counts"]["heldoutReads"], 0)
        self.assertIsNone(first["limits"]["energyJoules"])
        self.assertIsNone(first["limits"]["correctnessPerJoule"])
        self.assertTrue(first["limits"]["syntheticOnly"])
        self.assertNotIn("prompt", str(first).lower())
        self.assertEqual(evidence_digest(first), evidence_digest(second))

    def test_prepare_without_commit_and_restore_are_in_memory_only(self) -> None:
        before = capture_snapshot(self.base)
        prepared = prepare_adamw_transition(self.base, (0.1, -0.1), self.config, attempt_no=1)
        self.assertEqual(state_digest(restore_snapshot(before)), state_digest(self.base))
        self.assertNotEqual(prepared.after_state_sha256, state_digest(self.base))
        self.assertEqual(self.base.adam_count, 0)
        self.assertFalse(hasattr(before, "durable_commit"))


if __name__ == "__main__":
    unittest.main()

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
    commit_candidate,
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
    replay_transitions,
    restore_snapshot,
    run_four_arm_experiment,
    state_digest,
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
            {"scheduler_current_lr_hex": float(0.04).hex()},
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
        missing = commit_candidate(
            self.base, transition, previous_bound=Decimal("0"), certificate=cert,
            uncertainty_limit=Decimal("0.01"), authority=authority, authorization=None,
        )
        self.assertFalse(missing.accepted)
        self.assertEqual(missing.state, self.base)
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
            self.base, transition, previous_bound=Decimal("0.9"),
            certificate=self.certificate("0.1"), uncertainty_limit=Decimal("1"),
        )
        over = evaluate_candidate_gate(
            self.base, transition, previous_bound=Decimal("0.9001"),
            certificate=self.certificate("0.1"), uncertainty_limit=Decimal("1"),
        )
        self.assertTrue(equal.passed)
        self.assertFalse(over.passed)
        with self.assertRaisesRegex(LabError, "decimal string"):
            make_uncertainty_certificate("1", float("nan"), source_sha256=self.cert_source)  # type: ignore[arg-type]
        with self.assertRaisesRegex(LabError, "finite and nonnegative"):
            make_uncertainty_certificate("NaN", "0.1", source_sha256=self.cert_source)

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
        with self.assertRaisesRegex(LabError, "positive"):
            estimate_diagonal_fisher((0.0,), ((0.0,),), observation_variance=0.0)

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

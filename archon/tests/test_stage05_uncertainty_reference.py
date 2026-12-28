"""Synthetic Stage 05 uncertainty, hash, replay, and rollback contracts only."""
from __future__ import annotations

import copy
import unittest

from archon.stage05_uncertainty_reference import (
    ContractError,
    DEFAULT_BASE_TICKS,
    SnapshotQuarantined,
    base_digest,
    canonical_json_bytes,
    create_event,
    create_patch,
    create_snapshot,
    domain_digest,
    make_contract_evidence,
    parse_restricted_json,
    restore_snapshot,
    uncertainty_gate,
    verify_event_chain,
)


class Stage05SyntheticReferenceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.patch_001 = create_patch(
            "patch-001",
            w_before=420_000,
            w_after=435_748,
            u_before=500,
            u_after=1_200,
        )
        self.patch_002 = create_patch(
            "patch-002",
            w_before=435_748,
            w_after=425_748,
            u_before=1_200,
            u_after=2_600,
        )

    def test_restricted_canonical_json_and_domain_separated_reference_vector(self) -> None:
        self.assertEqual(
            base_digest(),
            "sha256:0e33c4a9f2cd3e7eca1ff6cc654205792e2fe43755afebf5a30a13493a8dead6",
        )
        ordered = {"alpha": 1, "beta": [True, None, "ok"]}
        reversed_keys = {"beta": [True, None, "ok"], "alpha": 1}
        self.assertEqual(canonical_json_bytes(ordered), canonical_json_bytes(reversed_keys))
        self.assertEqual(
            domain_digest("proof", ordered),
            domain_digest("proof", reversed_keys),
        )
        self.assertNotEqual(domain_digest("proof", ordered), domain_digest("event", ordered))
        self.assertEqual(
            domain_digest("proof", parse_restricted_json(b'{"beta":[true,null,"ok"],"alpha":1}')),
            domain_digest("proof", ordered),
        )

    def test_parser_rejects_duplicate_keys_negative_zero_float_unicode_and_bad_utf8(self) -> None:
        for raw in (
            b'{"x":1,"x":2}',
            b'{"x":-0}',
            b'{"x":1.0}',
            b'{"x":NaN}',
            b'{"x":"\\u00e9"}',
            b"\xff",
        ):
            with self.subTest(raw=raw), self.assertRaises(ContractError):
                parse_restricted_json(raw)

    def test_proposal_arithmetic_rejects_non_integer_negative_and_inconsistent_values(self) -> None:
        with self.assertRaisesRegex(ContractError, "safe integer"):
            create_patch("float", w_before=420_000.0, w_after=420_100, u_before=1, u_after=1)  # type: ignore[arg-type]
        with self.assertRaisesRegex(ContractError, "cannot be negative"):
            create_patch("negative", w_before=420_000, w_after=420_100, u_before=-1, u_after=1)
        changed = dict(self.patch_001)
        changed["delta"] += 1
        with self.assertRaisesRegex(ContractError, "arithmetic is inconsistent"):
            uncertainty_gate([], changed)
        changed = dict(self.patch_001)
        changed["artifactDigest"] = "sha256:" + "0" * 64
        with self.assertRaisesRegex(ContractError, "digest mismatch"):
            uncertainty_gate([], changed)

    def test_reference_example_rejects_5500_ticks_without_mutating_active_patches(self) -> None:
        active = (self.patch_001,)
        result = uncertainty_gate(active, self.patch_002)
        self.assertEqual(result.active_u_delta, 1_700)
        self.assertEqual(result.proposed_u_delta, 3_800)
        self.assertEqual(result.candidate_u_delta, 5_500)
        self.assertEqual(result.reason, "CUMULATIVE_UNCERTAINTY_EXCEEDED")
        self.assertFalse(result.passed)
        self.assertEqual(active, (self.patch_001,))
        self.assertEqual(result.candidate_ids, ("patch-001", "patch-002"))

    def test_exact_cumulative_ceiling_passes_and_one_tick_over_fails(self) -> None:
        at_limit = create_patch(
            "patch-002",
            w_before=435_748,
            w_after=425_748,
            u_before=1_200,
            u_after=2_100,
        )
        passes = uncertainty_gate((self.patch_001,), at_limit)
        self.assertTrue(passes.passed)
        self.assertEqual(passes.candidate_u_delta, 5_000)
        over_limit = create_patch(
            "patch-002",
            w_before=435_748,
            w_after=425_748,
            u_before=1_200,
            u_after=2_101,
        )
        fails = uncertainty_gate((self.patch_001,), over_limit)
        self.assertFalse(fails.passed)
        self.assertEqual(fails.candidate_u_delta, 5_001)

    def test_individual_equality_fails_but_signed_negative_delta_can_pass(self) -> None:
        equal = create_patch(
            "patch-001",
            w_before=420_000,
            w_after=420_100,
            u_before=40,
            u_after=60,
        )
        equal_result = uncertainty_gate((), equal)
        self.assertEqual(equal_result.reason, "PATCH_DELTA_NOT_GREATER_THAN_UNCERTAINTY")
        negative = create_patch(
            "patch-001",
            w_before=420_000,
            w_after=410_000,
            u_before=1_000,
            u_after=1_000,
        )
        self.assertTrue(uncertainty_gate((), negative).passed)

    def test_active_history_rejects_invalid_patches_and_more_than_sixteen_refs(self) -> None:
        invalid_active = create_patch(
            "patch-001",
            w_before=420_000,
            w_after=420_100,
            u_before=50,
            u_after=50,
        )
        next_patch = create_patch(
            "patch-002",
            w_before=420_100,
            w_after=420_300,
            u_before=20,
            u_after=20,
        )
        with self.assertRaisesRegex(ContractError, "individually invalid"):
            uncertainty_gate((invalid_active,), next_patch)

        active = []
        current = DEFAULT_BASE_TICKS
        for index in range(16):
            after = current + 1_000
            active.append(
                create_patch(
                    f"patch-{index:03}",
                    w_before=current,
                    w_after=after,
                    u_before=100,
                    u_after=100,
                )
            )
            current = after
        candidate = create_patch(
            "patch-016",
            w_before=current,
            w_after=current + 1_000,
            u_before=100,
            u_after=100,
        )
        with self.assertRaisesRegex(ContractError, "patch limit"):
            uncertainty_gate(active, candidate)

    def test_opposite_signed_deltas_do_not_cancel_absolute_uncertainty(self) -> None:
        negative_second = create_patch(
            "patch-002",
            w_before=435_748,
            w_after=425_748,
            u_before=1_200,
            u_after=2_600,
        )
        result = uncertainty_gate((self.patch_001,), negative_second)
        self.assertEqual(self.patch_001["delta"], 15_748)
        self.assertEqual(negative_second["delta"], -10_000)
        self.assertEqual(result.candidate_u_delta, 5_500)
        self.assertFalse(result.passed)

    def test_snapshot_rebuilds_from_immutable_base_instead_of_subtracting(self) -> None:
        active_snapshot = create_snapshot((self.patch_001,))
        open_snapshot = create_snapshot(())
        artifacts = {self.patch_001["artifactDigest"]: self.patch_001}
        active_state = restore_snapshot(
            active_snapshot,
            immutable_base_ticks=DEFAULT_BASE_TICKS,
            artifacts=artifacts,
        )
        restored = restore_snapshot(
            open_snapshot,
            immutable_base_ticks=DEFAULT_BASE_TICKS,
            artifacts=artifacts,
        )
        self.assertEqual(active_state["weightTicks"], 435_748)
        self.assertEqual(active_state["activePatchIds"], ["patch-001"])
        self.assertEqual(restored["weightTicks"], DEFAULT_BASE_TICKS)
        self.assertEqual(restored["activePatchIds"], [])
        self.assertFalse(restored["baseWeightsModified"])
        self.assertEqual(base_digest(), open_snapshot["baseWeightsSha256"])

    def test_snapshot_cannot_bypass_cumulative_uncertainty_ceiling(self) -> None:
        with self.assertRaisesRegex(ContractError, "cumulative uncertainty exceeds"):
            create_snapshot((self.patch_001, self.patch_002))

    def test_corrupt_base_snapshot_or_missing_artifact_is_quarantined(self) -> None:
        snapshot = create_snapshot((self.patch_001,))
        artifacts = {self.patch_001["artifactDigest"]: self.patch_001}
        with self.assertRaises(SnapshotQuarantined):
            restore_snapshot(snapshot, immutable_base_ticks=420_001, artifacts=artifacts)
        changed = copy.deepcopy(snapshot)
        changed["weightTicks"] += 1
        with self.assertRaisesRegex(SnapshotQuarantined, "snapshot digest mismatch"):
            restore_snapshot(changed, immutable_base_ticks=DEFAULT_BASE_TICKS, artifacts=artifacts)
        with self.assertRaisesRegex(SnapshotQuarantined, "artifact is missing"):
            restore_snapshot(snapshot, immutable_base_ticks=DEFAULT_BASE_TICKS, artifacts={})

    def test_hash_linked_event_replay_detects_tampering_and_truncation(self) -> None:
        first = create_event(1, "OPEN", None, {"baseWeightsSha256": base_digest()})
        second = create_event(
            2,
            "PROOF_CHECK",
            first["eventId"],
            {"candidateUDelta": 1_700, "passed": True},
        )
        self.assertEqual(verify_event_chain((first, second)), second["eventId"])
        self.assertEqual(
            verify_event_chain((first, second), expected_head=second["eventId"]),
            second["eventId"],
        )
        with self.assertRaisesRegex(ContractError, "externally expected head"):
            verify_event_chain((first,), expected_head=second["eventId"])
        tampered = copy.deepcopy(second)
        tampered["payload"]["passed"] = False
        with self.assertRaisesRegex(ContractError, "digest mismatch"):
            verify_event_chain((first, tampered))
        with self.assertRaisesRegex(ContractError, "raw or sensitive"):
            create_event(1, "OPEN", None, {"raw_output": "not retained"})

    def test_evidence_record_is_reproducible_private_and_has_null_physical_metrics(self) -> None:
        events = (create_event(1, "OPEN", None, {"baseWeightsSha256": base_digest()}),)
        kwargs = {
            "registration_sha256": "a" * 64,
            "fixture_sha256": "b" * 64,
            "policy_sha256": "c" * 64,
            "events": events,
        }
        first = make_contract_evidence(**kwargs)
        second = make_contract_evidence(**kwargs)
        self.assertEqual(first, second)
        self.assertEqual(first["optimizerSteps"], 0)
        self.assertEqual(first["inferenceCalls"], 0)
        self.assertFalse(first["heldoutAccessed"])
        self.assertFalse(first["rawPromptsStored"])
        self.assertFalse(first["rawOutputsStored"])
        self.assertIsNone(first["energyJoules"])
        self.assertFalse(first["physicalValidation"])
        self.assertNotIn("rawOutput", first)
        self.assertEqual(
            first["recordDigest"],
            domain_digest("proof", first, omit="recordDigest"),
        )
        with self.assertRaisesRegex(ContractError, "raw or sensitive"):
            create_event(1, "OPEN", None, {"prompt": "not recorded"})


if __name__ == "__main__":
    unittest.main()

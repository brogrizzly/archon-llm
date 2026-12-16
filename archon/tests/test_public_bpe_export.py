from __future__ import annotations

import json
from pathlib import Path
import shutil
import tempfile
import unittest

import torch

from archon.export_public_bpe_bundles import (
    EXPECTED_PARAMETER_COUNT,
    MAX_BUNDLE_BYTES,
    SOURCE_CHECKPOINT_SHA256,
    SOURCE_DIR,
    export_bundles,
)
from archon.verify_public_bpe_bundles import (
    _verify_bundle,
    verify_and_compare,
)


class PublicBpeBundleExportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.temporary = tempfile.TemporaryDirectory(prefix="archon-public-bpe-")
        cls.bundle_dir = Path(cls.temporary.name)
        cls.manifest = export_bundles(cls.bundle_dir)
        cls.report = verify_and_compare(cls.bundle_dir)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.temporary.cleanup()

    def test_exports_bounded_f32_and_smaller_int8_safetensors(self) -> None:
        self.assertEqual(self.manifest["parameter_count"], EXPECTED_PARAMETER_COUNT)
        self.assertEqual(
            self.manifest["source_checkpoint_sha256"],
            SOURCE_CHECKPOINT_SHA256,
        )
        reference = self.manifest["files"]["reference"]
        quantized = self.manifest["files"]["quantized"]
        self.assertLessEqual(reference["bytes"], MAX_BUNDLE_BYTES)
        self.assertLessEqual(quantized["bytes"], MAX_BUNDLE_BYTES)
        self.assertLess(quantized["bytes"], reference["bytes"])
        self.assertEqual(
            reference["quantization"],
            "float32-reference",
        )
        self.assertEqual(
            quantized["quantization"],
            "symmetric-rowwise-int8-weight-only-v1",
        )
        self.assertTrue((self.bundle_dir / reference["file"]).is_file())
        self.assertTrue((self.bundle_dir / quantized["file"]).is_file())

    def test_actual_exported_bundles_round_trip_without_reading_heldout_data(self) -> None:
        self.assertEqual(self.report["status"], "verified")
        self.assertEqual(self.report["prompt_suite"], "archon-public-bpe-standardized-prompt-suite-v1")
        self.assertEqual(self.report["case_count"], 100)
        self.assertEqual(
            self.report["prompt_family_counts"],
            {
                "g4lo-displacement": 20,
                "short-count": 20,
                "multilingual": 20,
                "utf8-and-punctuation": 20,
                "variable-length": 20,
            },
        )
        self.assertEqual(
            self.report["changed_completion_count"]
            + self.report["unchanged_completion_count"],
            100,
        )
        self.assertGreaterEqual(self.report["changed_completion_count"], 1)
        token_metrics = self.report["token_level_comparison"]
        self.assertEqual(token_metrics["cases"], 100)
        self.assertGreater(token_metrics["compared_token_positions"], 0)
        self.assertGreaterEqual(token_metrics["position_agreement_fraction"], 0)
        self.assertLessEqual(token_metrics["position_agreement_fraction"], 1)
        logit_metrics = self.report["same_reference_prefix_logit_comparison"]
        self.assertGreater(logit_metrics["positions"], 0)
        self.assertGreaterEqual(logit_metrics["mean_top5_jaccard_overlap"], 0)
        self.assertLessEqual(logit_metrics["mean_top5_jaccard_overlap"], 1)
        self.assertTrue(
            torch.isfinite(
                torch.tensor(logit_metrics["mean_full_logit_cosine_similarity"])
            )
        )
        self.assertGreaterEqual(
            logit_metrics["mean_top5_union_jensen_shannon_nats"], 0
        )
        self.assertFalse(self.report["heldout_test_used"])
        self.assertIsNone(self.report["held_out_test_perplexity"])
        block_only = self.report["block_only_int8_intervention"]
        self.assertTrue(block_only["tied_embedding_and_lm_head"])
        self.assertFalse(block_only["independent_embedding_vs_lm_head_intervention_possible"])
        self.assertGreater(block_only["serialized_bytes"], 0)
        self.assertEqual(len(block_only["serialized_sha256"]), 64)
        self.assertEqual(
            self.report["granularity_comparison"]["current_export"],
            "row-wise symmetric INT8, one scale per output row/channel",
        )
        changed = [
            case
            for case in self.report["comparison_cases"]
            if case["completion_changed"]
        ]
        changed_geometry = [
            case for case in changed if case["family"] == "g4lo-displacement"
        ]
        self.assertEqual([case["id"] for case in changed_geometry], ["g4lo-20"])
        self.assertEqual(changed_geometry[0]["float32_finish"], "max_new_tokens")
        self.assertEqual(changed_geometry[0]["int8_finish"], "max_new_tokens")
        self.assertTrue(
            all(case["input_utf8_bytes"] <= 512 for case in self.report["comparison_cases"])
        )
        self.assertTrue(
            all(case["input_token_count"] < 64 for case in self.report["comparison_cases"])
        )
        self.assertTrue(
            all(
                case["first_divergence"]["generated_token_index_zero_based"] is None
                or case["first_divergence"]["generated_token_index_zero_based"] >= 0
                for case in self.report["comparison_cases"]
            )
        )

    def test_corrupted_bundle_is_rejected_by_its_saved_digest(self) -> None:
        reference_record = self.manifest["files"]["reference"]
        source = torch.load(
            SOURCE_DIR / "inference.pt",
            map_location="cpu",
            weights_only=True,
        )
        manifest = json.loads(
            (self.bundle_dir / "archon-bpe-manifest.json").read_text(
                encoding="utf-8"
            )
        )
        corrupted_path = self.bundle_dir / "corrupted-reference.safetensors"
        shutil.copyfile(
            self.bundle_dir / reference_record["file"],
            corrupted_path,
        )
        damaged = bytearray(corrupted_path.read_bytes())
        damaged[-1] ^= 1
        corrupted_path.write_bytes(damaged)
        with self.assertRaisesRegex(ValueError, "SHA-256 does not match"):
            _verify_bundle(
                corrupted_path,
                reference_record,
                "reference",
                source["model_state"],
                manifest,
            )


if __name__ == "__main__":
    unittest.main()

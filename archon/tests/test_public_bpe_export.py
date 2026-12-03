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

    def test_actual_exported_bundles_round_trip_and_match_the_saved_host_comparison(self) -> None:
        self.assertEqual(self.report["status"], "verified")
        self.assertEqual(self.report["case_count"], 20)
        self.assertEqual(self.report["changed_completion_count"], 1)
        self.assertEqual(self.report["unchanged_completion_count"], 19)
        changed = [
            case
            for case in self.report["comparison_cases"]
            if case["completion_changed"]
        ]
        self.assertEqual([case["id"] for case in changed], ["g4lo-20"])
        self.assertEqual(changed[0]["float32_finish"], "max_new_tokens")
        self.assertEqual(changed[0]["int8_finish"], "max_new_tokens")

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

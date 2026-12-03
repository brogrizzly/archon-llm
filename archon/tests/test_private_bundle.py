from __future__ import annotations

import shutil
import tempfile
import unittest
from pathlib import Path

from archon.export_private_bundle import MANIFEST_FILE, OUT_FILE, SOURCE
from archon.verify_private_bundle import verify_bundle


class PrivateBundleTests(unittest.TestCase):
    @unittest.skipUnless(
        OUT_FILE.is_file() and MANIFEST_FILE.is_file() and SOURCE.is_file(),
        "private workspace model artifacts are not present in this checkout",
    )
    def test_selected_bundle_round_trips_all_tensors(self) -> None:
        result = verify_bundle()
        self.assertTrue(result["ok"])
        self.assertEqual(result["seed"], 11)
        self.assertEqual(result["codec"], "archon-utf8-bytes-v1")
        self.assertEqual(result["parameter_count"], 54_096)
        self.assertEqual(result["stored_tensor_count"], 20)
        self.assertEqual(result["round_tripped_tensor_values"], 66_480)
        self.assertLessEqual(result["bundle_bytes"], 1_048_576)

    @unittest.skipUnless(
        OUT_FILE.is_file() and MANIFEST_FILE.is_file() and SOURCE.is_file(),
        "private workspace model artifacts are not present in this checkout",
    )
    def test_corrupted_temporary_copy_is_rejected(self) -> None:
        with tempfile.TemporaryDirectory(prefix="archon-bundle-check-") as directory:
            corrupt_copy = Path(directory) / "corrupt.safetensors"
            shutil.copyfile(OUT_FILE, corrupt_copy)
            with corrupt_copy.open("r+b") as handle:
                handle.seek(-1, 2)
                original = handle.read(1)
                handle.seek(-1, 2)
                handle.write(bytes([original[0] ^ 0x01]))
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                verify_bundle(corrupt_copy)


if __name__ == "__main__":
    unittest.main()

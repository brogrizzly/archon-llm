"""Stable tests for the frozen evidence-pilot data and request boundary."""

from pathlib import Path
import unittest

from evals.evidence.inference import (
    MAX_PROMPT_BYTES,
    EvidenceInferenceFailure,
    run_request,
)
from evals.evidence.prepare import render_split, verify
from evals.evidence.train import CONFIG, prefix
from evals.evidence.codec import Utf8ByteCodec


ROOT = Path(__file__).resolve().parents[2]


class EvidencePilotTests(unittest.TestCase):
    def test_frozen_synthetic_splits_verify_and_keep_template_families_separate(self):
        verify()
        self.assertEqual(len(render_split("train")), 1024)
        self.assertEqual(len(render_split("validation")), 48)
        self.assertEqual(len(render_split("test")), 20)

    def test_training_and_preview_share_prompt_cue_and_byte_framing(self):
        prompt = "tray test: 7 eggs. how many eggs?"
        framed = prefix(prompt)
        self.assertEqual(framed[0], Utf8ByteCodec.bos_id)
        self.assertEqual(
            Utf8ByteCodec().decode([*framed, Utf8ByteCodec.eos_id]),
            prompt + "\nA:",
        )
        self.assertEqual(CONFIG.context_length, 96)

    def test_request_rejects_empty_prompt_before_loading_checkpoint(self):
        with self.assertRaises(EvidenceInferenceFailure) as caught:
            run_request(ROOT / "missing-evidence-run", {"prompt": "  "})
        self.assertEqual(caught.exception.code, "INVALID_REQUEST")

    def test_request_rejects_over_context_prompt_before_loading_checkpoint(self):
        with self.assertRaises(EvidenceInferenceFailure) as caught:
            run_request(
                ROOT / "missing-evidence-run",
                {"prompt": "x" * (MAX_PROMPT_BYTES + 1)},
            )
        self.assertEqual(caught.exception.code, "PROMPT_TOO_LARGE")


if __name__ == "__main__":
    unittest.main()

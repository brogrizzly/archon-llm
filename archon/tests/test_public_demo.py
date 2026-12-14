"""Acceptance checks for the public demo's bundled pilot and evaluation inputs."""

import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from archon.inference import (
    InferenceFailure,
    generate_text,
    load_inference_model,
    run_request,
)


ROOT = Path(__file__).resolve().parents[2]
PUBLIC_PILOT = ROOT / "archon/checkpoints/pilot-smoke-test"


class PublicDemoTests(unittest.TestCase):
    def test_short_query_uses_bundled_public_weights(self):
        request = {"prompt": "A", "max_new_tokens": 4}
        response = run_request(PUBLIC_PILOT, request)
        self.assertTrue(response["ok"])
        result = response["result"]
        expected = hashlib.sha256((PUBLIC_PILOT / "inference.pt").read_bytes()).hexdigest()
        self.assertEqual(result["model_digest"], expected)
        self.assertIsInstance(result["text"], str)
        self.assertIn(result["finish_reason"], {"eos", "max_new_tokens"})
        self.assertEqual(run_request(PUBLIC_PILOT, request), response)
        load_profiles = []
        model, tokenizer, digest = load_inference_model(
            PUBLIC_PILOT,
            on_profile=load_profiles.append,
        )
        generation_profiles = []
        profiled_text, profiled_finish = generate_text(
            model,
            tokenizer,
            request["prompt"],
            request["max_new_tokens"],
            on_profile=generation_profiles.append,
        )
        self.assertEqual(digest, result["model_digest"])
        self.assertEqual((profiled_text, profiled_finish), (result["text"], result["finish_reason"]))
        self.assertEqual(len(load_profiles), 1)
        self.assertEqual(len(generation_profiles), 1)
        self.assertGreater(load_profiles[0]["model_parameter_array_bytes"], 0)
        self.assertGreater(generation_profiles[0]["generation_total_ms"], 0)

    def test_long_prompt_reports_context_limit(self):
        with self.assertRaises(InferenceFailure) as error:
            run_request(PUBLIC_PILOT, {"prompt": "0123456789" * 120, "max_new_tokens": 1})
        self.assertEqual(error.exception.code, "PROMPT_TOO_LONG")

    def test_missing_checkpoint_reports_unavailability(self):
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(InferenceFailure) as error:
                run_request(Path(directory), {"prompt": "A", "max_new_tokens": 4})
        self.assertEqual(error.exception.code, "CHECKPOINT_UNAVAILABLE")

    def test_all_podcast_cases_have_model_inputs(self):
        cases = (ROOT / "evals/podcast/prompts.jsonl").read_text(encoding="utf-8")
        rows = [json.loads(line) for line in cases.splitlines()]
        self.assertEqual(sorted(row["id"] for row in rows), list(range(1, 21)))
        for row in rows:
            with self.subTest(case=row["id"]):
                self.assertTrue(row["prompt"].strip())

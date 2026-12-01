"""Regression for interruption between the two final checkpoint writes."""
import argparse
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import torch

from archon.train import ROOT, train


class FinalCheckpointRecoveryTest(unittest.TestCase):
    def test_resume_completes_paired_report_without_another_update(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            run = directory / "run"
            config = json.loads((ROOT / "configs/pilot.json").read_text())
            config["evaluation_mode"] = "paired-entry"
            config["data"] = {"mode": "explicit"}
            for record_id, split in enumerate(("train", "validation", "test"), 1):
                path = directory / (split + ".jsonl")
                record = {"id": record_id, "text": (split + " sample ") * 256}
                path.write_text(json.dumps(record) + "\n")
                config["data"][split] = {"path": str(path), "expected_ids": [record_id]}
            config["model"]["context_length"] = 4
            config["tokenizer_vocab_target"] = 260
            config_path = directory / "config.json"
            config_path.write_text(json.dumps(config))
            args = argparse.Namespace(config=str(config_path), run_dir=str(run),
                                      steps=1, threads=1, device="cpu", resume=False)
            replace = os.replace

            def interrupt_final_export(source, destination):
                if destination == run / "inference.pt":
                    raise InterruptedError("final export interrupted")
                return replace(source, destination)

            with patch("archon.train.os.replace", side_effect=interrupt_final_export):
                with self.assertRaises(InterruptedError):
                    train(args)
            checkpoint = run / "last.pt"
            original = checkpoint.read_bytes()
            self.assertFalse((run / "inference.pt").exists())
            args.resume = True
            result = train(args)
            self.assertEqual(result["steps_this_run"], 0)
            self.assertEqual(result["paired_test"]["final_step"], 1)
            self.assertEqual(checkpoint.read_bytes(), original)
            saved = torch.load(checkpoint, weights_only=False)
            exported = torch.load(run / "inference.pt", weights_only=True)
            for key in ("global_step", "training_digest", "tokenizer_sha256", "model_config"):
                self.assertEqual(exported[key], saved[key])
            for name, tensor in saved["model_state"].items():
                self.assertTrue(torch.equal(exported["model_state"][name], tensor))

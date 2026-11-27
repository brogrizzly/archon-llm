from __future__ import annotations

import json
from argparse import Namespace
import hashlib
from pathlib import Path
import tempfile
import unittest

import torch

from archon.config import ModelConfig, candidate_config
from archon.data_pipeline import load_and_split, load_explicit_splits
from archon.inference import (
    InferenceFailure,
    generate_text,
    load_inference_model,
    run_request,
)
from archon.model import ArchonDecoder
from archon.tokenizer import ByteBPE
from archon.train import train


ROOT = Path(__file__).resolve().parents[1]


class CandidateArchitectureTests(unittest.TestCase):
    def test_candidate_parameter_count_matches_supplied_claim(self) -> None:
        config, claimed, document = candidate_config(
            ROOT / "configs/candidate-2b.json"
        )
        self.assertEqual(config.layers, 32)
        self.assertEqual(config.context_length, 4096)
        self.assertEqual(config.vocabulary_size, 32768)
        self.assertEqual(config.parameter_count(), 2_013_399_040)
        self.assertEqual(config.parameter_count(), claimed)
        with torch.device("meta"):
            implementation_count = ArchonDecoder(config).parameter_count()
        self.assertEqual(implementation_count, claimed)
        self.assertEqual(document["status"], "candidate-not-approved")


class PilotComponentTests(unittest.TestCase):
    def test_splits_are_repeatable_disjoint_and_cover_corpus(self) -> None:
        corpus = ROOT / "data/pilot_corpus.txt"
        first = load_and_split(corpus, 7331, 0.8, 0.1, 0.1)
        second = load_and_split(corpus, 7331, 0.8, 0.1, 0.1)
        self.assertEqual(first, second)
        self.assertFalse(set(first.train) & set(first.validation))
        self.assertFalse(set(first.train) & set(first.test))
        self.assertFalse(set(first.validation) & set(first.test))
        self.assertEqual(
            len(first.train) + len(first.validation) + len(first.test),
            len(corpus.read_text(encoding="utf-8").splitlines()),
        )

    def test_byte_bpe_round_trips_utf8_and_persists_independently(self) -> None:
        training_text = ["Anchor stores a state.", "Archon predicts a token."]
        tokenizer = ByteBPE.train(training_text, vocab_size=300)
        example = "Unseen café 🚀"
        tokens = tokenizer.encode(example)
        self.assertEqual(tokenizer.decode(tokens), example)
        self.assertLessEqual(tokenizer.vocab_size, 300)

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "tokenizer.json"
            tokenizer.save(path)
            restored = ByteBPE.load(path)
            self.assertEqual(restored.to_dict(), tokenizer.to_dict())
            self.assertEqual(restored.decode(restored.encode(example)), example)

    def test_explicit_split_training_and_resume_use_the_assigned_records(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            data = {"mode": "explicit"}
            texts = {}
            partitions = {
                "train": [32, *range(1, 32)],
                "validation": range(33, 41),
                "test": range(41, 50),
            }
            for name, ids in partitions.items():
                path = root / f"{name}.jsonl"
                texts[name] = [f"Fixture {name} record {record_id}. ☀" for record_id in ids]
                path.write_text(
                    "".join(
                        json.dumps({"id": record_id, "text": text}, ensure_ascii=False) + "\n"
                        for record_id, text in zip(ids, texts[name], strict=True)
                    ),
                    encoding="utf-8",
                )
                data[name] = {"path": str(path), "expected_ids": sorted(ids)}

            config = json.loads((ROOT / "configs/pilot.json").read_text(encoding="utf-8"))
            config["data"] = data
            config_path = root / "config.json"
            config_path.write_text(json.dumps(config), encoding="utf-8")
            run_dir = root / "run"
            options = Namespace(
                config=str(config_path), run_dir=str(run_dir), steps=2,
                device="cpu", threads=1, resume=False,
            )
            report = train(options)
            self.assertEqual(report["data_mode"], "explicit")
            expected_tokenizer = ByteBPE.train(texts["train"], vocab_size=320)
            self.assertEqual(report["tokenizer"], expected_tokenizer.to_dict())
            for name, ids in partitions.items():
                self.assertEqual(report["split_counts"][f"{name}_documents"], len(ids))
                raw = (root / f"{name}.jsonl").read_bytes()
                self.assertEqual(report["split_file_sha256"][name], hashlib.sha256(raw).hexdigest())

            options.resume = True
            self.assertEqual(train(options)["test"], report["test"])
            with (root / "train.jsonl").open("a", encoding="utf-8") as file:
                file.write("\n")
            with self.assertRaisesRegex(ValueError, "Resume config"):
                train(options)

    def test_explicit_split_rejects_invalid_assignments(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            data = {"mode": "explicit"}
            for record_id, name in enumerate(("train", "validation", "test"), 1):
                path = root / f"{name}.jsonl"
                path.write_text(
                    json.dumps({"id": record_id, "text": f"Fixture {record_id}"}),
                    encoding="utf-8",
                )
                data[name] = {"path": path.name, "expected_ids": [record_id]}

            path = root / "test.jsonl"
            cases = [
                ('{"id": 2, "text": "Unseen"}', "duplicate record ID 2"),
                ('{"id": 3, "text": "Fixture 1"}', "duplicate record text"),
                ('{"id": 4, "text": "Unseen"}', r"missing IDs \[3\]; unexpected IDs \[4\]"),
                ('{"id": true, "text": "Unseen"}', "id must be a positive integer"),
                ('{"id": 3, "text": " "}', "text must be a non-empty string"),
            ]
            for contents, error in cases:
                with self.subTest(contents=contents):
                    path.write_text(contents, encoding="utf-8")
                    with self.assertRaisesRegex(ValueError, error):
                        load_explicit_splits(data, root)

    def test_pilot_model_matches_accounting_and_is_causal(self) -> None:
        torch.manual_seed(4)
        config = ModelConfig(
            layers=2,
            hidden_size=32,
            intermediate_size=64,
            attention_heads=4,
            key_value_heads=2,
            head_dimension=8,
            vocabulary_size=300,
            context_length=16,
        )
        model = ArchonDecoder(config).eval()
        self.assertEqual(model.parameter_count(), config.parameter_count())
        self.assertIs(model.output_projection.weight, model.token_embedding.weight)
        prefix = torch.tensor([[1, 2, 3]])
        extended = torch.tensor([[1, 2, 3, 4, 5]])
        with torch.no_grad():
            prefix_logits = model(prefix)
            extended_logits = model(extended)
        self.assertEqual(tuple(prefix_logits.shape), (1, 3, 300))
        torch.testing.assert_close(prefix_logits, extended_logits[:, :3, :])

    def test_training_checkpoint_resumes_and_repeats_from_seed(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            first_run = Path(directory) / "first"
            second_run = Path(directory) / "second"
            options = {
                "config": "archon/configs/pilot.json",
                "steps": 2,
                "device": "cpu",
                "threads": 1,
                "resume": False,
            }
            first_report = train(Namespace(**options, run_dir=str(first_run)))
            self.assertTrue((first_run / "last.pt").is_file())
            self.assertTrue((first_run / "inference.pt").is_file())
            self.assertTrue((first_run / "evaluation.json").is_file())
            self.assertEqual(first_report["completed_steps"], 2)
            self.assertEqual(first_report["tokenizer_training_partition"], "train-only")

            inference_model, inference_tokenizer, model_digest = load_inference_model(
                first_run
            )
            generated_text, finish_reason = generate_text(
                inference_model,
                inference_tokenizer,
                "Answer:",
                max_new_tokens=3,
            )
            self.assertIsInstance(generated_text, str)
            self.assertIn(finish_reason, {"eos", "max_new_tokens", "context_limit"})
            self.assertEqual(len(model_digest), 64)
            response = run_request(
                first_run,
                {"prompt": "Answer:", "max_new_tokens": 3},
            )
            self.assertTrue(response["ok"])
            self.assertIn(response["result"]["finish_reason"], {
                "eos",
                "max_new_tokens",
                "context_limit",
            })

            resumed_report = train(
                Namespace(**{**options, "resume": True}, run_dir=str(first_run))
            )
            second_report = train(Namespace(**options, run_dir=str(second_run)))
            self.assertEqual(first_report["test"], resumed_report["test"])
            self.assertEqual(first_report["test"], second_report["test"])

            first_checkpoint = torch.load(
                first_run / "last.pt",
                map_location="cpu",
                weights_only=False,
            )
            second_checkpoint = torch.load(
                second_run / "last.pt",
                map_location="cpu",
                weights_only=False,
            )
            self.assertEqual(first_checkpoint["global_step"], 2)
            for name, first_tensor in first_checkpoint["model_state"].items():
                torch.testing.assert_close(
                    first_tensor,
                    second_checkpoint["model_state"][name],
                    rtol=0,
                    atol=0,
                )

    def test_missing_checkpoint_fails_explicitly(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(InferenceFailure) as context:
                load_inference_model(Path(directory))
        self.assertEqual(context.exception.code, "CHECKPOINT_UNAVAILABLE")


if __name__ == "__main__":
    unittest.main()

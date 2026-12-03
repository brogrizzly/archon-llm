# Archon

Archon is an open-source language-model project. **Anchor** is the name for
its mathematical foundation.

**New to AI?** A language model learns from examples to predict the next piece
of text. Archon has two small experiments you can follow.

- In the [manual-text experiment](docs/i-chin-ching-corpus-pilot.md#reading-the-results),
  the model saw part of a passage. Training helped it assign more probability
  to the piece that actually came next, across three different starting points.
- In the [counting experiment](docs/evidence-pilot-evaluation.md), the model
  read short notes and answered questions about them. If a note gives a count
  of zero, the answer is `0`. If the count is missing, the answer is
  `unknown`. The selected run answered both questions correctly in 5 of 10
  test pairs. The goal was 9 of 10.

**Project status.** The proposed larger model would have about two billion
parameters, the numbers that training adjusts. It still awaits approval and
training. Some parts of Anchor’s formula still need precise definitions before
the software can use them.

[First physical iPhone result and replay math](#physical-iphone-check-on-3-december-2026)

## Project areas

- [`anchor/`](anchor/README.md) — the mathematical specification and
  deterministic core for Anchor.
- [`archon/`](archon/README.md) — candidate configuration and independent
  tokenizer/model training code.
- [`docs/`](docs/) — project scope, model card, pilot evaluation, roadmap, and
  the [three-seed pilot and offline-device paper](docs/three-seed-pilot-and-offline-device-paper.md).
- [`docs/utf8-byte-direction.md`](docs/utf8-byte-direction.md) — the planned
  next representation and device-validation direction.
- [`AGENTS.md`](AGENTS.md) — contributor governance and evidence status; not a
  compliance attestation.
- [`threat_model.md`](threat_model.md) — prototype trust boundaries and
  security guarantees.
- [`docs/works-cited.md`](docs/works-cited.md) — MLA 9 reference and source credit.

## Current status

| Area | Status |
| --- | --- |
| Project name and relationship | Archon is the model project; Anchor is its math |
| Anchor formula | G4LO formula supplied; `Pi`, numerator semantics, and numeric policy unresolved |
| Large architecture | Candidate count 2,013,399,040 matches the config and implementation; not approved or trained |
| Small training pipeline | Reproducible two-layer CPU pilot, independent byte-BPE tokenizer, random initialization |
| Direct UTF-8 evidence experiment | Three CPU seeds trained; held-out complete-pair scores 5/10, 2/10, 3/10; target not met |
| Pilot data | Tiny project-authored fixture; public CC0 1.0 release confirmed |
| Evaluation | Held-out token loss/perplexity measured; not a language-capability benchmark |
| Pilot artifacts | Tiny 94,528-parameter smoke-test bundle included under CC0 1.0 |
| Full-scale or production weights | None |
| 49-record manual-corpus pilot | Three 80-step CPU seeds completed; owner-authorized CC0 archive published separately |

The December 1 public pilot handoff added explicit corpus splits and paired
per-entry checkpoint scoring. The owner confirmed public redistribution rights
and authorized the corpus and derived weights under CC0 1.0. The complete
[source and run archive](https://github.com/brogrizzly/archon-llm/releases/tag/owner-authorized-pilot-2026-12-03)
is also linked from
[`docs/i-chin-ching-corpus-pilot.md`](docs/i-chin-ching-corpus-pilot.md) and
[`archon/configs/i-chin-ching.json`](archon/configs/i-chin-ching.json).
The phone-build handoff is recorded in
[`docs/archon-phone-build-2026-11-10.json`](docs/archon-phone-build-2026-11-10.json).

The separate direct UTF-8 evidence pilot uses only frozen, project-authored
synthetic pairs. Its selection, full start/selected test outputs, and manual
preview checks are summarized in
[`docs/evidence-pilot-evaluation.md`](docs/evidence-pilot-evaluation.md);
weights and the full report are included in the linked reproducibility archive.

## Direct UTF-8 experiment

The separate direct UTF-8 evidence experiment is a task-limited supervised
model, not a replacement for the BPE pipeline baseline. It uses an eight-byte
generation cap and did not meet its held-out first-pass target. See
[`docs/utf8-byte-direction.md`](docs/utf8-byte-direction.md) and the
[first-device validation plan](docs/archon-first-device-validation.md).

## Working principles

1. Keep mathematical definitions precise, versioned, and independently
   reviewable.
2. Distinguish established decisions from proposals and unanswered questions.
3. Record model, data, and evaluation details before making performance claims.
4. Do not describe a pipeline pilot as a trained full-scale or production-ready
   model.

## Run the pilot

With Python 3.13 and the dependency installed:

```sh
python -m pip install -r archon/requirements.txt
python -m archon.validate_candidate
python -m unittest discover -s archon/tests -v
python -m archon.train --run-dir archon/runs/pilot
```

In this Replit workspace, use `./.pythonlibs/bin/python` instead of `python`
when running these commands.

See [`archon/README.md`](archon/README.md) for settings and
[`docs/pilot-evaluation.md`](docs/pilot-evaluation.md) for measured results and
limitations.

## Included pilot checkpoint

For reproducibility, [`archon/checkpoints/pilot-smoke-test/`](archon/checkpoints/pilot-smoke-test/)
contains the 80-step CPU pilot checkpoint, tokenizer, manifest, and evaluation
record. It is a 94,528-parameter pipeline smoke test, not the proposed 2B model
or a general-purpose language model. The corpus and derived pilot artifacts
are released under CC0 1.0; source code remains under MIT.

## License

The project code is licensed under the MIT License; see [`LICENSE`](LICENSE).
The pilot corpus has a separate declaration in
[`archon/data/README.md`](archon/data/README.md).

## First offline iPhone pilot

The Scriptable import runs the public 94,528-parameter BPE smoke-test model
in a local web view. Each tap runs one prompt with a maximum of eight generated
tokens. The import includes the original floating-point weights. Seed 11 belongs
to the separate counting experiment.

Build and check the import from the repository root:

```sh
python3 scripts/iphone/build.py Archon-Offline-Pilot.scriptable
node scripts/iphone/check.mjs Archon-Offline-Pilot.scriptable
```

On iPhone, install Scriptable, save the import in Files, then share it to
Scriptable and run **Archon Offline Pilot**. Try `Answer:` in Airplane Mode.
The expected output is `"acal o o "`, including the final space.

## Physical iPhone check on 3 December 2026

The owner's 6:19 screenshot shows Scriptable displaying `"acal o o "` with the airplane icon visible and no Wi-Fi indicator visible. The last space is inside the quotation marks. The screen shows the result only. The input and network state throughout the run were not recorded.

For the reference prompt `Answer:`, a fresh replay of the packaged pilot produced token IDs `97, 99, 273, 32, 111, 32, 111, 32`. Token 273 expands to `al`. The other seven tokens each contribute one byte. That gives **8 generated tokens → 9 UTF-8 bytes**. The decimal bytes are `97 99 97 108 32 111 32 111 32`.

Compare the displayed text with the [saved reference](archon/tests/golden/pilot-smoke-inference.json), counting the trailing space and excluding the display quotes. **9 of 9 byte positions agree, with 0 differences across 1 observed phone result.** The token trace comes from the replay. The screenshot supports output agreement for this case. Latency, energy use and device temperature remain unmeasured.

## Compare concurrent iPhone workloads

Build the import with `python3 scripts/iphone/build.py --load-test Archon-Inference-Load-Test.scriptable`.
Check the packaged runner with `node scripts/iphone/check-load.mjs Archon-Inference-Load-Test.scriptable`.

Choose a duration, optionally describe conditions such as music playback, then choose one,
two or three instances. Each has a separate web view and model copy. All receive one
request per round and the next round waits for the slowest response. Setup and the
reference checks finish before timing starts.

For a bright-screen comparison, hold duration, display brightness and playback setup
steady across runs. Compare total output tokens divided by elapsed seconds, alongside
each instance's completed work. The report measures overlapping request intervals on a
common time axis. The OS determines how to schedule them on CPU cores. Brightness and
system volume are start/end settings. Ambient sunlight, headphone sound level and
other apps' CPU use are unmeasured.

### Whole-phone discharge trials

Start your music on the iPhone speaker, set brightness and volume, unplug and
keep Scriptable open. Select **Repeat · Archon until 80%** for one model, or
**Repeat · idle until 80%** for a music-and-screen baseline. Match starting
charge across trials. Playback, audio route and ambient conditions are set by
the operator. Each trial runs continuously and saves a local checkpoint about
every ten minutes. The endpoint is the first sampled charge at or below 80%.
A stop, background event or interrupted power condition ends the trial early.

Each launch writes its own timestamped JSON in Scriptable's local documents
directory under `Archon battery trials`. **Copy last repeat report** retrieves
the latest saved result, including the last completed block if iOS interrupted
the run. Compare elapsed time for the same observed charge interval across
independent trials after recharging. The run reports completed inference work
and whole-phone battery percentage. Energy attribution to individual phone
components remains unmeasured.

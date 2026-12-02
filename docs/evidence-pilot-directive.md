# Archon evidence pilot directive and boundaries

**December 2, 2026 · Experiment plan for Replit**

Train a small CPU pilot to answer one question about a short record. When the requested count is explicit, return its digits. When the count is absent, return the literal word `unknown`. Zero is a valid count. A number attached to a different field is insufficient evidence.

## Why this run exists

Replit evaluated the public 94,528-parameter BPE checkpoint at evaluation revision `429ea662bdb64687f2280885c172a56d79a1d67a` using PyTorch 2.15.0+cpu. All eight [short prompts](../evals/short/prompts.jsonl) fit. Greedy decoding returned an empty completion ending in EOS on every case. There were zero context rejections and zero runtime errors.

In a follow-up probe, removing the card question's final period changed first-token EOS probability from 92.5% to 0.12%. The generated text became eight repetitions of the letter n. Three unfinished training passages also produced repetitive continuations. That punctuation observation applies to the measured card prompt. The next experiment tests whether supervised examples teach the model to use the record.

## Training directive

1. Use a separately versioned direct UTF-8 pilot, following the [representation decision](utf8-byte-direction.md). Check the existing Replit branch for its byte codec, checkpoint metadata and tests before implementing anything. Record the base revision, starting weights or initialization seed, codec identity, and run directory. Keep the published BPE bundle available as a historical reference.
2. Author short paired records using synthetic, project-owned material. In each pair, supply the requested value in one record and omit it in the other. Vary field order, vocabulary, values and punctuation across both answer classes. Include zero and irrelevant numbers. Record provenance and the chosen license in the data manifest.
3. Use the same prompt framing during training and inference. For supervised training, calculate loss on the answer and its terminating EOS. Preserve the input as context. At inference, supply only the prompt and stop at EOS or the recorded generation cap. Verify that the longest prompt leaves room for the longest expected answer and EOS under the actual codec.
4. Score the starting model before training, then the trained candidate on identical cases with the same greedy decoder and cap. Use validation data for checkpoint selection. Record the seed, training steps, configuration, split hashes and checkpoint digest so another Replit checkout can reproduce the comparison.

## Evaluation boundary

Keep both members of a pair and all variants of its wording template in one split. Reserve entire template families for validation and final testing before training starts. Check for duplicated prompts across splits. Keep the original 20 podcast cases, their answer keys and the eight short probes out of training and checkpoint selection. Their results are already known, so use them for regression reporting. Use fresh held-out pairs for the decision below.

**Proposed first pass criterion.** Before training, freeze ten fresh pairs from at least two unseen template families. Cover zero, an irrelevant number, and different sentence endings. Count a pair as correct only when both full answers match after trimming outer whitespace. Aim for at least nine of ten complete pairs, with no invented count on any missing-value case. This is a small experimental milestone for this skill.

Report raw completions and finish reasons, both per-answer and complete-pair scores, invented counts, and empty outputs. Include context failures and runtime errors in the denominator. Report the frozen test once per selected candidate. If its failures inform the next training run, retain it as a regression set and freeze a fresh decision set.

## Scope of the result

The deliverable is a separate candidate checkpoint and a reproducible evaluation report. This run covers single-field extraction and missing evidence. Arithmetic, JSON formatting, tool use, ledger writes, mobile performance, quantization and public deployment each need separate evidence or authorization. Keep the public serving configuration pointed at its owner-selected checkpoint.

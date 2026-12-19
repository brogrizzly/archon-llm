import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [proposal, evidence] = await Promise.all([
  readFile(path.resolve(siteDir, "../../docs/research/2026-12-19-archon-micro-correctness-tuning-v0.1.md"), "utf8"),
  readFile(path.join(siteDir, "public/evidence/index.html"), "utf8"),
]);
const proposalHtml = evidence.match(
  /<section id="archon-micro-correctness-tuning-2026-12-19"[\s\S]*?<\/section>/,
)?.[0];
assert.ok(proposalHtml, "The dated Archon Micro proposal must exist in static Evidence.");
assert.match(proposal, /^# Archon Micro — Correctness Tuning v0\.1/m);
assert.match(proposal, /Status:\*\* Research proposal only · not preregistered · not run/);
assert.match(proposal, /94,528-parameter Seed 7331/);
assert.match(proposal, /2 transformer layers, width 64, 4 attention heads, vocabulary 320/);
assert.match(proposal, /80\s+next-token training steps/);
assert.match(proposal, /0\/100 exact numeric answers/);
assert.match(proposal, /77\/100/);
assert.match(proposal, /diagnostic validation, not an untouched final test/);
assert.match(proposal, /public 100 prompts must remain outside all future training data/);
assert.match(proposal, /a separate,\s+untouched final holdout reserved/);
assert.match(proposal, /three preregistered seeds/);
assert.match(proposal, /split by[\s\n]+template and operand family/i);
assert.match(proposal, /MathCore may generate synthetic examples and independently score outputs/);
assert.match(proposal, /must not provide answers to model-only inference/);
assert.match(proposal, /model-only exact answer\s+accuracy/);
assert.match(proposal, /Teaching Arithmetic to Small Transformers/);
assert.match(proposal, /https:\/\/arxiv\.org\/abs\/2307\.03381/);
assert.match(proposal, /https:\/\/arxiv\.org\/abs\/2203\.15556/);
assert.match(proposal, /energy,\s+battery,\s+and thermal measurements were not measured|energy, battery,\s+and thermal measurements remain unknown/);
assert.match(proposal, /does not unlock the 55-checkpoint/);
assert.match(proposalHtml, /href="#december-16-correctness-audit"/);
assert.match(proposalHtml, /data\/2026-12-19-theme-disclosure-manifest\.json/);
assert.match(proposalHtml, /data\/2026-12-19-theme-disclosure-manifest\.sha256/);
assert.equal((proposalHtml.match(/<table>/g) ?? []).length, 4);
assert.equal((proposalHtml.match(/<caption>Table [1-4] ·/g) ?? []).length, 4);
assert.match(proposalHtml, /Archon Seed<\/th><td>~250,000/);
assert.match(proposalHtml, /99\/100 · proposed target, not a promise/);
assert.match(proposalHtml, /MathCore may generate and independently score synthetic cases/);
assert.match(proposalHtml, /no training, weight change, held-out access/i);
assert.match(evidence, /id="archon-micro-correctness-tuning-2026-12-19"/);
assert.match(evidence, /data\/2026-12-19-theme-disclosure-manifest\.json/);
assert.match(evidence, /data\/2026-12-19-theme-disclosure-manifest\.sha256/);
assert.match(evidence, /micro-proposal-table-region table \{ width: 100%; min-width: 0/);
console.log("Archon Micro proposal checks passed: 34 assertions across proposal scope, source evidence, and four responsive tables.");

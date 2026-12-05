import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = await readFile(path.join(packageRoot, "public/math/index.html"), "utf8");
const glossary = await readFile(
  path.resolve(packageRoot, "../../docs/archon-math-glossary.md"),
  "utf8",
);
const ledger = await readFile(
  path.resolve(packageRoot, "../../docs/archon-epistemic-ledger.md"),
  "utf8",
);
const referenceDoc = await readFile(
  path.resolve(packageRoot, "../../docs/archon-math-reference.md"),
  "utf8",
);
const trainingDoc = await readFile(
  path.resolve(packageRoot, "../../docs/archon-training-math.md"),
  "utf8",
);
const worksCited = await readFile(
  path.resolve(packageRoot, "../../docs/works-cited.md"),
  "utf8",
);

assert.doesNotMatch(html, /<script\b/i, "Static math page must not need JavaScript.");
assert.doesNotMatch(html, /<link\b[^>]*rel=["']stylesheet/i);
assert.doesNotMatch(html, /@import\s+url\s*\(/i);
assert.doesNotMatch(html, /\[[^\]]+\]\([^)]+\)/, "HTML must not contain unrendered Markdown links.");
assert.match(html, /<main\b/);
assert.match(html, /<nav\b[^>]*aria-label=/);
assert.match(html, /<math\b/);
assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
assert.match(html, /prefers-reduced-motion/);
assert.match(html, /font-size:\s*clamp\(/);
assert.match(html, /overflow-x:\s*auto/);

const cardIds = ["energy", "thermal", "state-vector", "anchor", "authority", "model-evidence"];
for (const id of cardIds) {
  assert.match(html, new RegExp(`<section id="${id}" class="math-card"`), `Missing math card ${id}.`);
}
const fivePartHeadings = ["Explain", "Define", "Calculate", "Test", "Disclose"];
for (const heading of fivePartHeadings) {
  const count = [...html.matchAll(new RegExp(`<h3>${heading}</h3>`, "g"))].length;
  assert.equal(count, cardIds.length, `${heading} must appear once in each math card.`);
}

const glossaryEntries = [...glossary.matchAll(/^- \*\*(.+?):\*\* (.+)$/gm)].map(
  ([, term, definition]) => ({ term, definition }),
);
const htmlGlossaryEntries = [...html.matchAll(/<dt>([^<]+)<\/dt><dd>([^<]+)<\/dd>/g)].map(
  ([, term, definition]) => ({ term, definition }),
);
assert.ok(glossaryEntries.length >= 18, "Canonical glossary should include the required core terms.");
assert.deepEqual(htmlGlossaryEntries, glossaryEntries, "Static glossary must match its canonical source.");
for (const { term, definition } of glossaryEntries) {
  assert.equal((definition.match(/[.!?]/g) ?? []).length, 1, `${term} must be one sentence.`);
}

const requiredTerms = [
  "Archon", "Archon LLM", "Anchor", "Model", "Training", "Prompt", "Inference", "Checkpoint",
  "Seed", "Held-out test pair", "Token", "UTF-8 byte", "EOS",
  "Experimental quantized runtime", "Independent quantized model", "G4LO",
  "6+1 architecture", "MathCore", "ProofGate", "Ledger", "Morgan", "BLT",
  "Triangle Doctrine",
];
for (const term of requiredTerms) {
  assert.ok(glossaryEntries.some((entry) => entry.term === term), `Missing glossary term: ${term}`);
}

const mathCount = [...html.matchAll(/<math\b/g)].length;
const labelledMathCount = [...html.matchAll(/<math\b[^>]*aria-label=/g)].length;
assert.ok(mathCount >= 5, "The static page should include MathML for the main formulas.");
assert.equal(labelledMathCount, mathCount, "Every MathML equation needs a plain accessible label.");
assert.match(html, /tabindex="0" role="region" aria-label="Scrollable/);
assert.match(html, /3,600,000/);
assert.match(html, /5 W × 1,800,000 ms ÷ 3,600,000 = 2\.5 Wh/);
assert.doesNotMatch(html, /milliwatt-milliseconds|mW\s*[·×]\s*ms/i);
assert.match(html, /charge\/discharge direction/);
assert.match(html, /recovery state is supplied/);
assert.match(html, /31\.2 °C/);
assert.match(html, /S=\(x,y,t,d,a,e\)/);
assert.match(html, /<code>m<\/code> is the number of timestamped readings/);
assert.match(html, /<code>N<\/code> must be greater than zero/);
assert.match(html, /seven interface layers/);
assert.match(html, /6\+1 architecture/);
assert.match(html, /Π/);
assert.match(html, /numeric precision/);
assert.match(html, /clamping behavior/);
assert.match(html, /2,013,399,040/);
assert.match(html, /94,528-parameter/);
assert.match(html, /not rerun in Archon/);
assert.match(html, /physical iPhone/i);
assert.match(ledger, /source-reported, not independently verified/i);
assert.match(ledger, /candidate-not-approved/);
assert.match(ledger, /clamping behavior/);
assert.match(referenceDoc, /five questions/);
assert.match(referenceDoc, /archon-training-math\.md/);
assert.match(html, /Advanced: how training computes weight updates/);
assert.match(html, /column-batch matrix-gradient equations/);
assert.match(html, /not literally a signal-to-noise ratio/);
assert.match(trainingDoc, /stores each batch example as a \*\*column\*\*/);
assert.match(trainingDoc, /AdamW/);
assert.match(trainingDoc, /not literally a signal-to-noise ratio/);
for (const source of [
  "https://cs231n.github.io/optimization-2/",
  "https://doi.org/10.48550/arXiv.1609.04747",
  "https://doi.org/10.48550/arXiv.1412.6980",
]) {
  assert.ok(worksCited.includes(source), `Works Cited is missing ${source}`);
}
assert.match(worksCited, /Nielsen, Michael A\./);

console.log(
  `Static math reference: ${cardIds.length} five-part cards, ${glossaryEntries.length} one-sentence glossary entries, ${mathCount} labelled MathML equations, no JavaScript dependency.`,
);

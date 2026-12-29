import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = await readFile(path.join(packageRoot, "public/math/index.html"), "utf8");
const cardContent = JSON.parse(
  await readFile(path.join(packageRoot, "src/content/anchor-math-cards.json"), "utf8"),
);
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

assert.match(html, /<script\b/i, "The static guide may enhance accessibility controls.");
assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/i, "The guide must not depend on a remote script.");
assert.match(html, /<noscript>/i, "The guide must explain that settings controls need JavaScript.");
assert.match(html, /disabled settings do not work or persist/i);
assert.match(html, /the language setting does not translate Math content/i);
assert.doesNotMatch(html, /<link\b[^>]*rel=["']stylesheet/i);
assert.doesNotMatch(html, /@import\s+url\s*\(/i);
assert.doesNotMatch(html, /\[[^\]]+\]\([^)]+\)/, "HTML must not contain unrendered Markdown links.");
assert.match(html, /<main\b/);
assert.match(html, /G4LO is a fancy calculator with trust issues and a ledger/);
assert.match(html, /Claims are not truth\. Outputs are not proof\. Logs are not reality\. State is not authority\./);
assert.match(html, /human remains the “12th Gate/);
assert.match(html, /Morgan is a prospective bounded creativity demonstration/);
assert.match(html, /class="trust-note"/);
assert.match(html, /<nav\b[^>]*aria-label=/);
assert.match(html, /<math\b/);
assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
assert.match(html, /prefers-reduced-motion/);
assert.match(html, /font-size:\s*clamp\(/);
assert.match(html, /overflow-x:\s*auto/);

const cardIds = [
  "energy",
  "thermal",
  "state-vector",
  "anchor",
  "authority",
  "model-evidence",
  "state-example",
  "correlation-model",
  "resource-budget",
];
assert.deepEqual(
  cardContent.cards.map((card) => card.id),
  ["state-example", "correlation-model", "resource-budget"],
  "The generated cards must have one structured source for static output.",
);
for (const id of cardIds) {
  assert.match(html, new RegExp(`<section id="${id}" class="math-card"`), `Missing math card ${id}.`);
}
const fivePartHeadings = ["Explain", "Define", "Calculate", "Test", "Disclose"];
for (const heading of fivePartHeadings) {
  const count = [...html.matchAll(new RegExp(`<h3>${heading}</h3>`, "g"))].length;
  assert.equal(
    count,
    cardIds.length + 1 + (heading === "Define" ? 1 : 0),
    `${heading} must preserve the existing cards and the new proposed ragged reference content.`,
  );
}
assert.match(html, /id="dynamic-ragged-tensors-title">Dynamic-length ragged tensors \(proposed reference\)<\/h2>/);

const glossaryEntries = [...glossary.matchAll(/^- \*\*(.+?):\*\* (.+)$/gm)].map(
  ([, term, definition]) => ({ term, definition }),
);
const glossaryStart = html.indexOf('<section id="glossary"');
const glossaryEnd = html.indexOf("</section>", glossaryStart);
assert.ok(glossaryStart >= 0 && glossaryEnd > glossaryStart, "The canonical glossary section must remain present.");
const glossarySection = html.slice(glossaryStart, glossaryEnd);
const htmlGlossaryEntries = [...glossarySection.matchAll(/<dt>([^<]+)<\/dt><dd>([^<]+)<\/dd>/g)].map(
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
  "Battery is Truth — Resource Budget",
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
assert.match(html, /S\s*=\s*\(x,\s*y,\s*t,\s*d,\s*a,\s*e\)/);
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
assert.match(html, /viewport-fit=cover/);
assert.match(html, /safe-area-inset-top/);
assert.match(html, /N_eff = N \/ \(1 \+ \(N - 1\)ρ\)/);
assert.match(html, /N = 10 and ρ = 1/);
assert.match(html, /V = 0/);
assert.match(html, /does not calculate this statistical formula or w/);
assert.match(html, /do not establish ρ = 1/);
assert.match(html, /d ≤ d_max is not used as a distance bound/);
assert.match(html, /τ_clock = 500 ms and E_electric = 0.002 Wh/);
assert.match(html, /r ≤ r_max/);
assert.match(html, /11 \.test\.ts files under prototypes\/day26/);
const resourceBudgetStart = html.indexOf("<!-- BEGIN GENERATED MATH CARD: resource-budget -->");
const resourceBudgetEnd = html.indexOf("<!-- END GENERATED MATH CARD: resource-budget -->");
assert.ok(resourceBudgetStart >= 0 && resourceBudgetEnd > resourceBudgetStart);
const resourceBudgetCard = html.slice(resourceBudgetStart, resourceBudgetEnd);
for (const text of [
  "Battery is truth — resource budget",
  "PROPOSED DOCTRINE · NOT A VALIDATED METRIC",
  "B = (E, M, T, S, H)",
  "not terms to add into one score",
  "correctness and useful output quality",
  "repeatedly fails",
  "joules (J)",
  "bytes of peak memory",
  "seconds (s)",
  "bytes of storage",
  "joules of dissipated heat",
  "Temperature rise is a separately labeled thermal proxy",
  "unknown, not zero or an estimate",
  "computational resources people already possess",
  "not evidence of environmental benefit or privacy",
  "BPE, BLT, direct bytes, and possible hybrids",
]) {
  assert.ok(resourceBudgetCard.includes(text), `Resource budget card is missing: ${text}`);
}
assert.match(
  resourceBudgetCard,
  /<math display="block" aria-label="Proposed resource-budget vector B contains five distinct components/,
);
for (const card of cardContent.cards) {
  const start = `<!-- BEGIN GENERATED MATH CARD: ${card.id} -->`;
  const end = `<!-- END GENERATED MATH CARD: ${card.id} -->`;
  const startIndex = html.indexOf(start);
  const endIndex = html.indexOf(end);
  assert.ok(startIndex >= 0 && endIndex > startIndex, `Missing generated region for ${card.id}.`);
  const rendered = html.slice(startIndex, endIndex);
  const renderedText = rendered
    .replaceAll("&quot;", "\"")
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
  assert.match(rendered, new RegExp(`<section id="${card.id}" class="math-card"`));
  for (const part of card.parts) {
    assert.match(rendered, new RegExp(`<h3>${part.heading}</h3>`));
    for (const paragraph of part.paragraphs ?? []) {
      assert.ok(renderedText.includes(paragraph), `Static output omitted source copy for ${card.id}/${part.heading}.`);
    }
    for (const bullet of part.bullets ?? []) {
      assert.ok(renderedText.includes(bullet), `Static output omitted source definition for ${card.id}/${part.heading}.`);
    }
    if (part.equation) {
      assert.ok(renderedText.includes(part.equation.label));
      assert.ok(renderedText.includes(part.equation.text));
    }
    for (const link of part.links ?? []) {
      assert.ok(rendered.includes(`href="${link.href}"`));
      assert.ok(renderedText.includes(link.label));
    }
  }
}
assert.match(ledger, /source-reported historical result, not independently reproduced/i);
assert.ok(ledger.includes("11 `.test.ts` files under `prototypes/day26`"));
assert.match(ledger, /The difference between snapshots is not reconciled/);
assert.match(ledger, /candidate-not-approved/);
assert.match(ledger, /clamping behavior/);
assert.match(referenceDoc, /five questions/);
assert.match(referenceDoc, /Battery is Truth — Resource Budget/);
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
assert.match(worksCited, /correlatedAuthority\.ts/);
assert.match(worksCited, /correlatedAuthority\.redteam\.test\.ts/);

console.log(
  `Static math reference: ${cardIds.length} five-part cards, ${glossaryEntries.length} one-sentence glossary entries, ${mathCount} labelled MathML equations, no JavaScript dependency.`,
);

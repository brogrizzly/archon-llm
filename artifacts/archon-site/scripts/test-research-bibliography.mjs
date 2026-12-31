import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bibliography from "../src/content/research-bibliography.json" with { type: "json" };
import { siteRouteCopy } from "../src/components/site-route-copy.ts";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const languages = ["en-US", "en-GB", "es", "fr", "ja", "ko", "uk"];
const englishOnlyNotice = {
  "en-US": "in English",
  "en-GB": "in English",
  es: "en inglés",
  fr: "en anglais",
  ja: "英語",
  ko: "영어",
  uk: "англійською",
};
const citations = bibliography.groups.flatMap((group) => group.sources);
const researchBibliographyText = JSON.stringify(bibliography);

assert.equal(bibliography.sourceRevision, "d337ceeb4d377c6fdacea752ab625a9c89c0c3b5");
assert.equal(bibliography.sourceBlob, "206f62c1864d0c005d527120e1e1313e18aa232d");
const worksCited = await readFile(path.resolve(siteDir, "../../docs/works-cited.md"));
assert.equal(
  createHash("sha256").update(worksCited).digest("hex"),
  bibliography.sourceSha256,
  "the copied bibliography is byte-identical to the pinned public source",
);
assert.equal(worksCited.byteLength, 24285, "the pinned bibliography byte length is unchanged");

assert.equal(citations.length, 47, "all curated public source entries are present");
assert.equal(new Set(citations.map((citation) => citation.title)).size, citations.length, "public titles are unique");
for (const title of [
  "MLPerf Tiny Benchmark",
  "The JavaScript Object Notation (JSON) Data Interchange Format",
  "Metamorphic Testing: A Review of Challenges and Opportunities",
  "TinyStories: How Small Can Language Models Be and Still Speak Coherent English?",
  "Book I: Definitions, Postulates, and Common Notions",
  "Book I, Proposition 48",
  "Book VII: Definitions",
  "Selective Classification for Deep Neural Networks",
  "What Every Computer Scientist Should Know About Floating-Point Arithmetic",
  "On Calibration of Modern Neural Networks",
  "Towards the Systematic Reporting of the Energy and Carbon Footprints of Machine Learning",
  "An Axiomatic Basis for Computer Programming",
  "Training Compute-Optimal Large Language Models",
  "Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference",
  "Scaling Laws for Neural Language Models",
  "Overcoming Catastrophic Forgetting in Neural Networks",
  "MCUNet: Tiny Deep Learning on IoT Devices",
  "Decoupled Weight Decay Regularization",
  "Secure Hash Standard (SHS)",
  "Improving Reproducibility in Machine Learning Research (A Report from the NeurIPS 2019 Reproducibility Program)",
  "Reproducibility",
  "Learning Representations by Back-Propagating Errors",
  "Archon: An Architecture Search Framework for Inference-Time Techniques",
  "An Architecture Search Framework for Inference-Time Techniques",
  "The Protection of Information in Computer Systems",
  "On Computable Numbers, with an Application to the Entscheidungsproblem",
  "Web Content Accessibility Guidelines (WCAG) 2.2",
  "UTF-8, a Transformation Format of ISO 10646",
]) {
  assert.ok(citations.some((citation) => citation.title === title), `new bibliography citation included: ${title}`);
}

for (const citation of [...citations, ...bibliography.projectRecords]) {
  assert.match(citation.href, /^https:\/\//, `${citation.title} has a direct HTTPS source`);
  assert.ok(citation.authors && citation.title && citation.publication && citation.date, `${citation.title} includes citation metadata`);
}

for (const language of languages) {
  const copy = siteRouteCopy[language];
  for (const key of ["bibliographyEyebrow", "bibliographyTitle", "bibliographyIntro", "bibliographyLanguageNote"]) {
    assert.ok(copy[key].trim(), `${language} has localized ${key}`);
  }
  assert.ok(copy.bibliographyLanguageNote.includes(englishOnlyNotice[language]),
    `${language} clearly marks the English-only detailed guide in the selected language`);
}

assert.ok(!/github\.com\/brogrizzly\/4lo|G4LO|private/i.test(researchBibliographyText),
  "the public bibliography component data excludes private repository references and details");
assert.match(bibliography.nameClarification.body, /do not establish affiliation, shared implementation, or a common research lineage/);
assert.match(bibliography.nameClarification.body, /provisional research designations/);
assert.equal(bibliography.projectRecords.length, 3, "R3 and both AMCA records are separated as first-party evidence");
assert.match(bibliography.projectRecords[0].note, /Strict score 0\/16; separate separator-inclusive training-format diagnostic 16\/16/);
assert.match(bibliography.projectRecords[1].note, /proposed and unexecuted/);

const evidence = await readFile(path.join(siteDir, "public/evidence/index.html"), "utf8");
const research = await readFile(path.join(siteDir, "public/research/index.html"), "utf8");
const math = await readFile(path.join(siteDir, "public/math/index.html"), "utf8");
assert.equal((evidence.match(/id="bibliography"/g) ?? []).length, 1, "static Evidence has one canonical bibliography anchor");
const bibliographyHtml = evidence.match(/<section id="bibliography"[\s\S]*?<\/section>/)?.[0];
assert.ok(bibliographyHtml, "static Evidence bibliography section is present");
assert.match(bibliographyHtml, /References &amp; related work/, "static Evidence exposes the section heading");
assert.match(bibliographyHtml, /Archon name disambiguation \(30 December 2026\)/);
assert.match(bibliographyHtml, /0\/16[\s\S]*16\/16/, "static project record preserves the strict/diagnostic distinction");
assert.match(bibliographyHtml, /29 tests are model-free software tests/);
assert.match(bibliographyHtml, /30 model-free tests do not authorize execution/);
assert.match(bibliographyHtml, /206f62c1864d0c005d527120e1e1313e18aa232d/, "static bibliography shows its source blob pin");
assert.doesNotMatch(bibliographyHtml, /github\.com\/brogrizzly\/4lo|G4LO|private GitHub repository/i);
assert.match(bibliographyHtml, /<details[\s\S]*Book I, Proposition 47[\s\S]*<\/details>/, "references use native no-JavaScript disclosures");
assert.match(research, /href="\.\.\/evidence\/#bibliography"/, "Research questions link to the canonical Evidence bibliography");
assert.equal((research.match(/id="bibliography"/g) ?? []).length, 0, "Research route avoids duplicating the full bibliography");
assert.match(math, /href="\.\.\/evidence\/#bibliography">References &amp; related work<\/a>/, "Math guide links directly to the bibliography anchor");

const searchScript = await readFile(path.join(siteDir, "scripts/generate-site-search-index.mjs"), "utf8");
assert.match(searchScript, /"bibliography"/, "bibliography anchor is included in stable search anchors");
console.log(`Research bibliography contract passed: ${citations.length} curated public citations, ${bibliography.projectRecords.length} pinned project records, ${languages.length} localized UI sets, source hash and static cross-links verified.`);

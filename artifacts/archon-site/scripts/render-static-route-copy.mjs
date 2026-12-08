import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const copy = JSON.parse(
  await readFile(path.join(siteDir, "src/content/release-route-copy.json"), "utf8"),
);
const int4Copy = JSON.parse(
  await readFile(path.join(siteDir, "src/content/int4-research-copy.json"), "utf8"),
);

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderInt4ResearchSection() {
  const low = int4Copy.packingDefaultLow;
  const high = int4Copy.packingDefaultHigh;
  const packedByte = (high << 4) | low;
  const byteHex = packedByte.toString(16).toUpperCase().padStart(2, "0");
  const byteBits = packedByte.toString(2).padStart(8, "0");
  const formatBytes = (parameterCount, bitsPerParameter) => {
    const byteCount = Math.ceil((parameterCount * bitsPerParameter) / 8);
    return `${new Intl.NumberFormat("en-US").format(byteCount)} B`;
  };
  const candidates = int4Copy.controlTrack.candidates.map((candidate) =>
    `<li class="panel"><h4>${escapeHtml(candidate.name)}</h4><p>${escapeHtml(candidate.details)}</p></li>`,
  ).join("\n");
  const pipeline = int4Copy.pipeline.map((step) => `<li>${escapeHtml(step)}</li>`).join("\n");
  const examples = int4Copy.examples.map((example) => `<li>${escapeHtml(example)}</li>`).join("\n");
  const measurements = int4Copy.measurements.map((measurement) => `<li>${escapeHtml(measurement)}</li>`).join("\n");
  const tableHead = int4Copy.storageFormats.map((format) =>
    `<th scope="col" style="padding:.65rem;border-bottom:1px solid #36565a">${escapeHtml(format.label)}</th>`,
  ).join("");
  const tableRows = int4Copy.storageCounts.map((row) => {
    const cells = int4Copy.storageFormats.map((format) =>
      `<td style="padding:.65rem;border-bottom:1px solid #36565a;font-family:ui-monospace,monospace">${formatBytes(row.parameters, format.bits)}</td>`,
    ).join("");
    return `<tr><th scope="row" style="padding:.65rem;border-bottom:1px solid #36565a;text-align:left">${escapeHtml(row.label)}</th>${cells}</tr>`;
  }).join("\n");
  const questionBlock = (label, question) => (
    `<blockquote class="runtime-note"><strong>${escapeHtml(label)}</strong><p>${escapeHtml(question)}</p></blockquote>`
  );
  return [
    '<section id="int4-research-checkpoint" class="panel" aria-labelledby="int4-research-title" data-testid="int4-research-explainer">',
    `  <p class="kicker">${escapeHtml(int4Copy.eyebrow)}</p>`,
    `  <h2 id="int4-research-title">${escapeHtml(int4Copy.heading)}</h2>`,
    `  <p>${escapeHtml(int4Copy.intro)}</p>`,
    `  ${questionBlock("Central research question", int4Copy.centralQuestion)}`,
    `  ${questionBlock("Secondary question", int4Copy.secondaryQuestion)}`,
    `  <p class="runtime-note">${escapeHtml(int4Copy.status)}</p>`,
    '  <details><summary>Track 1 · existing models as controls</summary>',
    `    <p>${escapeHtml(int4Copy.controlTrack.summary)}</p>`,
    `    <ul class="grid">${candidates}</ul>`,
    '  </details>',
    `  <section aria-labelledby="int4-archon-track-title"><h3 id="int4-archon-track-title">${escapeHtml(int4Copy.archonTrack.heading)}</h3>`,
    `    <p>${escapeHtml(int4Copy.archonTrack.summary)}</p>`,
    `    <p>${escapeHtml(int4Copy.archonTrack.variants)}</p>`,
    `    <p>${escapeHtml(int4Copy.archonTrack.fairness)}</p>`,
    '  </section>',
    `  <details><summary>${escapeHtml(int4Copy.pipelineHeading)}</summary><ol>${pipeline}</ol></details>`,
    `  <details><summary>${escapeHtml(int4Copy.examplesHeading)}</summary><ul>${examples}</ul><p>${escapeHtml(int4Copy.referenceCaveat)}</p></details>`,
    '  <section id="int4-packing" aria-labelledby="int4-packing-title">',
    `    <h3 id="int4-packing-title">${escapeHtml(int4Copy.packingHeading)}</h3>`,
    `    <p>${escapeHtml(int4Copy.packingIntro)}</p>`,
    `    <p><strong>${escapeHtml(int4Copy.packingHighLabel)}:</strong> ${high} (0x${high.toString(16).toUpperCase()}) · <strong>${escapeHtml(int4Copy.packingLowLabel)}:</strong> ${low} (0x${low.toString(16).toUpperCase()})</p>`,
    `    <p><code>${escapeHtml(int4Copy.packingFormula)}</code></p>`,
    `    <p><strong>Packed byte:</strong> <code>0x${byteHex}</code> · binary <code>${byteBits}</code></p>`,
    `    <p>${escapeHtml(int4Copy.packingExampleNote)}</p>`,
    `    <p><code>${escapeHtml(int4Copy.affineFormula)}</code></p>`,
    '  </section>',
    `  <section aria-labelledby="int4-storage-title"><h3 id="int4-storage-title">${escapeHtml(int4Copy.storageHeading)}</h3>`,
    `    <p>${escapeHtml(int4Copy.storageIntro)}</p>`,
    '    <div role="region" aria-label="Theoretical raw weight bytes by parameter count and format" tabindex="0" style="overflow-x:auto;max-width:100%">',
    '      <table style="width:100%;min-width:40rem;border-collapse:collapse;text-align:left"><caption class="sr-only">Theoretical raw weight bytes, excluding quantization and runtime overhead</caption>',
    `        <thead><tr><th scope="col" style="padding:.65rem;border-bottom:1px solid #36565a">Parameter count</th>${tableHead}</tr></thead>`,
    `        <tbody>${tableRows}</tbody>`,
    '      </table>',
    '    </div>',
    `    <p>${escapeHtml(int4Copy.storageExclusions)}</p>`,
    '  </section>',
    `  <details><summary>${escapeHtml(int4Copy.measurementHeading)}</summary><ul>${measurements}</ul>`,
    `    <p>${escapeHtml(int4Copy.governanceNote)}</p><p>${escapeHtml(int4Copy.limitsNote)}</p></details>`,
    '  <p><a href="https://github.com/brogrizzly/archon-llm/blob/main/docs/research/archon-int4-research-directions-2026-12-08.md">Read the dated INT4 research checkpoint</a></p>',
    '</section>',
  ].join("\n");
}

function flatten(value, prefix = "") {
  const entries = [];
  for (const [key, child] of Object.entries(value)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(child)) {
      child.forEach((item, index) => {
        if (item && typeof item === "object") {
          entries.push(...flatten(item, `${name}.${index}`));
        } else if (typeof item === "string") {
          entries.push([`${name}.${index}`, item]);
        }
      });
    } else if (child && typeof child === "object") {
      entries.push(...flatten(child, name));
    } else if (typeof child === "string") {
      entries.push([name, child]);
    }
  }
  return entries;
}

const routeStrings = new Map(flatten(copy));
const computeDirectionKeys = [...routeStrings.keys()].filter((key) =>
  key.startsWith("research.computeDirection."),
);
const utf8PilotKeys = [...routeStrings.keys()].filter((key) =>
  key.startsWith("research.utf8Pilot.") && !key.endsWith(".href"),
);

function replaceMarkedCopy(html, keys, fileName) {
  let output = html;
  for (const key of keys) {
    const value = routeStrings.get(key);
    if (typeof value !== "string") {
      throw new Error(`Missing shared route copy: ${key}`);
    }
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(
      `(<([a-z][a-z0-9-]*)\\b(?=[^>]*\\bdata-route-copy="${escapedKey}")[^>]*>)([^<]*)(</\\2>)`,
      "gi",
    );
    let replacements = 0;
    output = output.replace(pattern, (_match, open, _tag, _text, close) => {
      replacements += 1;
      return `${open}${escapeHtml(value)}${close}`;
    });
    if (replacements === 0) {
      throw new Error(`${fileName} is missing a data-route-copy marker for ${key}`);
    }
  }
  return output;
}

const routeFiles = [
  {
    file: "scripts/landing-page-template.html",
    keys: ["home.pilotEvidenceNote", "home.pilotEvidenceLink"],
  },
  {
    file: "public/evidence/index.html",
    keys: [
      "research.documentTitle",
      "research.pageTitle",
      "research.subtitle",
      "research.intro",
      "research.languageScope",
      "research.evidenceHeading",
      "research.evidenceCards.0.title",
      "research.evidenceCards.0.body",
      "research.evidenceCards.1.title",
      "research.evidenceCards.1.body",
      "research.releaseChecklistHeading",
      "research.releaseChecklist.0",
      "research.releaseChecklist.1",
      "research.releaseChecklist.2",
      "research.sourceLinks.0.label",
      "research.sourceLinks.1.label",
      "research.sourceLinks.2.label",
      "research.sourceLinks.3.label",
      "research.sourceLinks.4.label",
      "research.sourceLinks.5.label",
      "research.sourceLinks.6.label",
      "research.sourceLinks.7.label",
      "labs.runtimePublicBpe",
      ...computeDirectionKeys,
      ...utf8PilotKeys,
    ],
  },
  {
    file: "public/research/index.html",
    keys: [
      "research.documentTitle",
      "research.pageTitle",
      "research.subtitle",
      "research.intro",
      "research.languageScope",
      "research.evidenceHeading",
      "research.evidenceCards.0.title",
      "research.evidenceCards.0.body",
      "research.evidenceCards.1.title",
      "research.evidenceCards.1.body",
      "research.releaseChecklistHeading",
      "research.releaseChecklist.0",
      "research.releaseChecklist.1",
      "research.releaseChecklist.2",
      "research.sourceLinks.0.label",
      "research.sourceLinks.1.label",
      "research.sourceLinks.2.label",
      "research.sourceLinks.3.label",
      "research.sourceLinks.4.label",
      "research.sourceLinks.5.label",
      "research.sourceLinks.6.label",
      "research.sourceLinks.7.label",
      ...computeDirectionKeys,
      ...utf8PilotKeys,
    ],
  },
  {
    file: "public/labs/index.html",
    keys: [
      "labs.documentTitle",
      "labs.pageTitle",
      "labs.lead",
      "labs.runtimePublicBpe",
    ],
  },
];

for (const { file, keys } of routeFiles) {
  const filePath = path.join(siteDir, file);
  const html = await readFile(filePath, "utf8");
  await writeFile(filePath, replaceMarkedCopy(html, keys, file), "utf8");
}

const evidencePath = path.join(siteDir, "public/evidence/index.html");
let evidenceHtml = await readFile(evidencePath, "utf8");
const researchHtml = await readFile(
  path.join(siteDir, "public/research/index.html"),
  "utf8",
);
const roundSections = [
  ...researchHtml.matchAll(/<section id="round-0[1-7]"[\s\S]*?<\/section>/g),
].map(([section]) => section);
if (roundSections.length !== 7) {
  throw new Error(`Expected 7 static research rounds, found ${roundSections.length}.`);
}
const roundsNav = roundSections.map((_section, index) => {
  const number = String(index + 1).padStart(2, "0");
  return `<a href="#round-${number}">${number} · Research round ${number}</a>`;
}).join("\n            ");
const roundsBlock = [
  '<section id="research-rounds-static" class="panel" aria-labelledby="research-rounds-static-title">',
  '  <p class="kicker">RESEARCH PLAN · PROPOSED ROUNDS STAY OPEN</p>',
  '  <h2 id="research-rounds-static-title">Seven rounds. Evidence before claims.</h2>',
  '  <nav aria-label="Research round navigation">',
  `    ${roundsNav}`,
  '  </nav>',
  `  ${roundSections.join("\n  ")}`,
  '</section>',
].join("\n");
const roundMarker = "<!-- ARCHON_RESEARCH_ROUND_SECTIONS -->";
const roundStart = "<!-- ARCHON_RESEARCH_ROUND_SECTIONS_START -->";
const roundEnd = "<!-- ARCHON_RESEARCH_ROUND_SECTIONS_END -->";
if (evidenceHtml.includes(roundStart) && evidenceHtml.includes(roundEnd)) {
  const start = evidenceHtml.indexOf(roundStart);
  const end = evidenceHtml.indexOf(roundEnd, start);
  if (end < 0) throw new Error("Static Evidence research-round markers are out of order.");
  evidenceHtml = `${evidenceHtml.slice(0, start)}${roundStart}\n${roundsBlock}\n${evidenceHtml.slice(end)}`;
} else if (evidenceHtml.includes(roundMarker)) {
  evidenceHtml = evidenceHtml.replace(
    roundMarker,
    `${roundStart}\n${roundsBlock}\n${roundEnd}`,
  );
} else {
  throw new Error("Static Evidence is missing its research-round insertion marker.");
}
await writeFile(evidencePath, evidenceHtml, "utf8");

evidenceHtml = await readFile(evidencePath, "utf8");
const int4Start = "<!-- ARCHON_INT4_RESEARCH_SECTION_START -->";
const int4End = "<!-- ARCHON_INT4_RESEARCH_SECTION_END -->";
const int4Block = renderInt4ResearchSection();
if (evidenceHtml.includes(int4Start) && evidenceHtml.includes(int4End)) {
  const start = evidenceHtml.indexOf(int4Start);
  const end = evidenceHtml.indexOf(int4End, start);
  if (end < 0) throw new Error("Static Evidence INT4 markers are out of order.");
  evidenceHtml = `${evidenceHtml.slice(0, start)}${int4Start}\n${int4Block}\n${evidenceHtml.slice(end)}`;
} else if (evidenceHtml.includes("<!-- ARCHON_INT4_RESEARCH_SECTION -->")) {
  evidenceHtml = evidenceHtml.replace(
    "<!-- ARCHON_INT4_RESEARCH_SECTION -->",
    `${int4Start}\n${int4Block}\n${int4End}`,
  );
} else {
  throw new Error("Static Evidence is missing its INT4 research insertion marker.");
}
await writeFile(evidencePath, evidenceHtml, "utf8");

console.log("Rendered shared route copy, INT4 research explainer, and seven no-JavaScript rounds.");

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
const triangleSliceCopy = JSON.parse(
  await readFile(path.join(siteDir, "src/content/offline-phone-slice-01-copy.json"), "utf8"),
);
const december28Copy = JSON.parse(
  await readFile(path.join(siteDir, "src/content/december-28-research-assimilation.json"), "utf8"),
);

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderDecemberLinks(links, { localPrefix = "" } = {}) {
  return links.map(({ label, href }) => {
    const resolvedHref = href.startsWith("https://") ? href : `${localPrefix}${href}`;
    return `<a class="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="${escapeHtml(resolvedHref)}">${escapeHtml(label)}</a>`;
  }).join("\n");
}

function renderDecemberHomeStatus() {
  const home = december28Copy.home;
  return [
    `<p class="home-kicker">${escapeHtml(home.eyebrow)}</p>`,
    `<p><strong>${escapeHtml(home.lead)}</strong> ${escapeHtml(home.summary)}</p>`,
    `<nav aria-label="Latest checkpoint links">${renderDecemberLinks(home.links)}</nav>`,
  ].join("\n");
}

function renderDecemberResearchStatus() {
  const research = december28Copy.research;
  const statuses = research.statuses.map(({ name, status, detail }) => [
    '<article class="panel">',
    `<h3>${escapeHtml(name)}</h3>`,
    `<p><strong>${escapeHtml(status)}</strong></p>`,
    `<p>${escapeHtml(detail)}</p>`,
    '</article>',
  ].join("\n")).join("\n");
  const gates = research.gates.map(({ title, detail }) =>
    `<li><strong>${escapeHtml(title)}.</strong> ${escapeHtml(detail)}</li>`,
  ).join("\n");
  return [
    '<section id="december-28-research-status" class="panel" aria-labelledby="december-28-research-status-title">',
    '<p class="kicker">28 December 2026 · status as of the pinned reports</p>',
    `<h2 id="december-28-research-status-title">${escapeHtml(research.heading)}</h2>`,
    `<p>${escapeHtml(research.intro)}</p>`,
    `<div class="grid">${statuses}</div>`,
    `<h3>${escapeHtml(research.gateHeading)}</h3>`,
    `<ul>${gates}</ul>`,
    `<nav aria-label="Pinned December research reports, proposals, manifests, and pull request">${renderDecemberLinks(research.links)}</nav>`,
    '<p><a href="../evidence/#december-28-evidence">Read the dated Evidence table</a> · <a href="../math/#stage05-cumulative-uncertainty">Read the static synthetic Stage 05 example</a></p>',
    '</section>',
  ].join("\n");
}

function renderDecemberEvidence() {
  const evidence = december28Copy.evidence;
  const rows = evidence.rows.map(({ id, date, checkpoint, source, result, limit }) =>
    `<tr${id ? ` id="${escapeHtml(id)}"` : ""}><th scope="row">${escapeHtml(date)}<br><code>${escapeHtml(checkpoint)}</code><br><a href="${escapeHtml(source)}">Open source</a></th><td>${escapeHtml(result)}</td><td>${escapeHtml(limit)}</td></tr>`,
  ).join("\n");
  return [
    '<section id="december-28-evidence" class="panel" aria-labelledby="december-28-evidence-title">',
    '<p class="kicker">28 December 2026 · dated evidence</p>',
    `<h2 id="december-28-evidence-title">${escapeHtml(evidence.heading)}</h2>`,
    '<p>This record keeps the merged engineering baseline separate from the hardening draft. It does not validate the draft with the earlier website/PWA checks.</p>',
    '<div class="december-evidence-table-region mt-4" role="region" tabindex="0" aria-label="December 27 and 28 evidence table">',
    '<p class="december-evidence-table-hint">On narrow screens, scroll horizontally to compare all three columns.</p>',
    `<table class="december-evidence-table"><caption>${escapeHtml(evidence.caption)}</caption><thead><tr><th scope="col">Date and source</th><th scope="col">Recorded result</th><th scope="col">Limit</th></tr></thead><tbody>${rows}</tbody></table>`,
    '</div>',
    `<p>${escapeHtml(evidence.unknowns)}</p>`,
    '<nav aria-label="Related research and Math pages"><a href="../research/#december-28-research-status">Open the Research status</a> · <a href="../math/#stage05-cumulative-uncertainty">Open the static Math example</a></nav>',
    '</section>',
  ].join("\n");
}

function renderDecemberStage05() {
  const stage = december28Copy.stage05;
  const equations = stage.equations.map((line) => `<li>${escapeHtml(line)}</li>`).join("\n");
  const examples = stage.examples.map(({ candidate, delta, uncertainty, decision }) =>
    `<tr><th scope="row">${escapeHtml(candidate)}</th><td>${escapeHtml(delta)}</td><td>${escapeHtml(uncertainty)}</td><td>${escapeHtml(decision)}</td></tr>`,
  ).join("\n");
  return [
    '<section id="stage05-cumulative-uncertainty" class="math-card" aria-labelledby="stage05-cumulative-uncertainty-title">',
    `<p class="eyebrow">${escapeHtml(stage.eyebrow)}</p>`,
    `<h2 id="stage05-cumulative-uncertainty-title">${escapeHtml(stage.heading)}</h2>`,
    `<p>${escapeHtml(stage.scope)}</p>`,
    `<p>${escapeHtml(stage.units)}</p>`,
    `<ul>${equations}</ul>`,
    '<p class="december-evidence-table-hint">On narrow screens, scroll horizontally to compare all four columns.</p>',
    '<div class="table-scroll" role="region" tabindex="0" aria-label="Synthetic cumulative-uncertainty worked examples">',
    `<table class="december-stage05-table"><caption>All values are synthetic exact integer ticks of 10⁻⁶; the cumulative ceiling is B = 5,000 ticks.</caption><thead><tr><th scope="col">Candidate</th><th scope="col">Delta</th><th scope="col">Uncertainty</th><th scope="col">Decision</th></tr></thead><tbody>${examples}</tbody></table>`,
    '</div>',
    `<p>${escapeHtml(stage.boundary)}</p>`,
    `<p>${escapeHtml(stage.records)}</p>`,
    `<nav aria-label="Stage 05 research and evidence links">${renderDecemberLinks(stage.links, { localPrefix: "../" })}</nav>`,
    '</section>',
  ].join("\n");
}

function renderOfflinePhoneSlice01({ evidence = false } = {}) {
  const copy = triangleSliceCopy;
  const statuses = copy.statuses.map(({ label, value }) =>
    `<li class="panel"><strong>${escapeHtml(label)}</strong><p>${escapeHtml(value)}</p></li>`,
  ).join("\n");
  const docsHref = "https://github.com/brogrizzly/archon-llm/blob/main/docs/research/archon-g4lo-offline-phone-slice-01-2026-12-08.md";
  if (evidence) {
    return [
      `<section id="offline-phone-slice-evidence" class="panel" aria-labelledby="offline-phone-slice-evidence-title">`,
      `  <p class="kicker">${escapeHtml(copy.eyebrow)} · ${escapeHtml(copy.maturity)}</p>`,
      `  <h2 id="offline-phone-slice-evidence-title">${escapeHtml(copy.heading)}</h2>`,
      `  <p>${escapeHtml(copy.summary)}</p>`,
      `  <ul class="grid">${statuses}</ul>`,
      `  <h3>${escapeHtml(copy.reproductionHeading)}</h3>`,
      `  <p>${escapeHtml(copy.reproductionSummary)}</p>`,
      `  <p>${escapeHtml(copy.reproductionAcceptance)}</p>`,
      `  <p class="runtime-note">${escapeHtml(copy.notProof)}</p>`,
      `  <nav aria-label="One Triangle research checkpoint"><a href="../labs/#offline-phone-slice-01">Open the interactive Device Lab fixture</a> · <a href="${docsHref}">${escapeHtml(copy.documentationLinkLabel)}</a></nav>`,
      `</section>`,
    ].join("\n");
  }

  const pipeline = copy.pipeline.map((step) => `<li>${escapeHtml(step)}</li>`).join("\n");
  const modes = copy.modes.map(({ label, status }) =>
    `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(status)}</td></tr>`,
  ).join("\n");
  const resourceTargets = copy.resourceTargets.map((target) => `<li>${escapeHtml(target)}</li>`).join("\n");
  const reproductionSteps = copy.reproductionSteps.map((step) => `<li>${escapeHtml(step)}</li>`).join("\n");
  const stages = copy.statuses.map(({ label, value }) =>
    `<article class="panel"><h3>${escapeHtml(label)}</h3><p>${escapeHtml(value)}</p></article>`,
  ).join("\n");
  return [
    `<section id="offline-phone-slice-01" class="panel" aria-labelledby="offline-phone-slice-title" data-testid="offline-phone-slice-static">`,
    `  <p class="kicker">${escapeHtml(copy.eyebrow)} · proposed branch prototype/offline-phone-slice-01</p>`,
    `  <h2 id="offline-phone-slice-title">${escapeHtml(copy.heading)}</h2>`,
    `  <p class="runtime-note"><strong>Maturity: ${escapeHtml(copy.maturity)}.</strong> ${escapeHtml(copy.summary)}</p>`,
    `  <h3>${escapeHtml(copy.fixture.heading)}</h3>`,
    `  <p><code>${escapeHtml(copy.fixture.points)}</code></p>`,
    `  <p><code>${escapeHtml(copy.fixture.area)}</code></p>`,
    `  <p><code>${escapeHtml(copy.fixture.perimeter)}</code></p>`,
    `  <details><summary>${escapeHtml(copy.fixture.textHeading)}</summary><pre>${escapeHtml(copy.fixture.textExample)}</pre></details>`,
    `  <details><summary>${escapeHtml(copy.fixture.jsonHeading)}</summary><pre>${escapeHtml(JSON.stringify(copy.fixture.jsonExample, null, 2))}</pre></details>`,
    `  <p>${escapeHtml(copy.fixture.parserLimit)}</p><p>${escapeHtml(copy.fixture.canonicalization)}</p>`,
    `  <h3>${escapeHtml(copy.pipelineHeading)}</h3><ol>${pipeline}</ol>`,
    `  <h3>${escapeHtml(copy.modesHeading)}</h3>`,
    `  <div class="table-scroll" role="region" tabindex="0" aria-label="Slice 01 comparison modes"><table><caption>Actual local BPE comparison reuses the verified shared browser worker; canonical G4LO integration remains proposed.</caption><thead><tr><th scope="col">Mode</th><th scope="col">Status</th></tr></thead><tbody>${modes}</tbody></table></div>`,
    `  <h3>${escapeHtml(copy.statusHeading)}</h3><div class="grid">${stages}</div>`,
    `  <h3>${escapeHtml(copy.resourceHeading)}</h3><ul>${resourceTargets}</ul>`,
    `  <h3>${escapeHtml(copy.reproductionHeading)}</h3><p>${escapeHtml(copy.reproductionSummary)}</p><ol>${reproductionSteps}</ol><p>${escapeHtml(copy.reproductionAcceptance)}</p>`,
    `  <h3>${escapeHtml(copy.physicalHeading)}</h3><p>${escapeHtml(copy.physicalProtocol)}</p>`,
    `  <p class="runtime-note">${escapeHtml(copy.integrityBoundary)}</p>`,
    `  <p>${escapeHtml(copy.notProof)}</p>`,
    `  <nav aria-label="One Triangle documentation"><a href="../evidence/#offline-phone-slice-evidence">${escapeHtml(copy.evidenceLinkLabel)}</a> · <a href="${docsHref}">${escapeHtml(copy.documentationLinkLabel)}</a></nav>`,
    `  <p>JavaScript is required for interactive experiments. Browser-local inference retrieves public model weights only after the visitor starts it, then checks their pinned integrity. The no-JavaScript guide remains readable but cannot run inference.</p>`,
    `</section>`,
  ].join("\n");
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

function renderImplementationRoadmap() {
  const roadmap = copy.research.implementationRoadmap;
  const stages = roadmap.stages.map((stage, index) =>
    `<li class="panel"><p class="kicker">${String(index + 1).padStart(2, "0")} · ${escapeHtml(stage.status)}</p><h3>${escapeHtml(stage.title)}</h3><p>${escapeHtml(stage.body)}</p></li>`,
  ).join("\n");
  return [
    '<section id="implementation-roadmap" class="panel" aria-labelledby="implementation-roadmap-title">',
    `  <p class="kicker">RESEARCH PATH · STATUS KEPT EXPLICIT</p>`,
    `  <h2 id="implementation-roadmap-title">${escapeHtml(roadmap.heading)}</h2>`,
    `  <p>${escapeHtml(roadmap.intro)}</p>`,
    `  <ol class="grid">${stages}</ol>`,
    `</section>`,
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
      "research.roadmapDocumentTitle",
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

async function renderMarkedSection(file, startMarker, endMarker, html, label) {
  const filePath = path.join(siteDir, file);
  const source = await readFile(filePath, "utf8");
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  if (start < 0 || end < 0) throw new Error(`${file} is missing ${label} insertion markers.`);
  if (end < start) throw new Error(`${file} has out-of-order ${label} insertion markers.`);
  const startAfterMarker = start + startMarker.length;
  await writeFile(
    filePath,
    `${source.slice(0, startAfterMarker)}\n${html}\n${source.slice(end)}`,
    "utf8",
  );
}

async function moveMarkedSectionBefore(file, startMarker, endMarker, targetNeedle, label) {
  const filePath = path.join(siteDir, file);
  const source = await readFile(filePath, "utf8");
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  if (start < 0 || end < 0) throw new Error(`${file} is missing ${label} insertion markers.`);
  if (end < start) throw new Error(`${file} has out-of-order ${label} insertion markers.`);
  const endAfterMarker = end + endMarker.length;
  const block = source.slice(start, endAfterMarker).trim();
  const withoutBlock = `${source.slice(0, start)}${source.slice(endAfterMarker)}`;
  const target = withoutBlock.indexOf(targetNeedle);
  if (target < 0) throw new Error(`${file} is missing the ${label} destination.`);
  await writeFile(
    filePath,
    `${withoutBlock.slice(0, target).trimEnd()}\n${block}\n\n${withoutBlock.slice(target)}`,
    "utf8",
  );
}

await renderMarkedSection(
  "public/labs/index.html",
  "<!-- ARCHON_OFFLINE_PHONE_SLICE_START -->",
  "<!-- ARCHON_OFFLINE_PHONE_SLICE_END -->",
  renderOfflinePhoneSlice01(),
  "One Triangle Device Lab",
);
await moveMarkedSectionBefore(
  "public/labs/index.html",
  "<!-- ARCHON_OFFLINE_PHONE_SLICE_START -->",
  "<!-- ARCHON_OFFLINE_PHONE_SLICE_END -->",
  '<section id="iphone-install-guide"',
  "One Triangle Device Lab",
);
await renderMarkedSection(
  "public/evidence/index.html",
  "<!-- ARCHON_OFFLINE_PHONE_SLICE_EVIDENCE_START -->",
  "<!-- ARCHON_OFFLINE_PHONE_SLICE_EVIDENCE_END -->",
  renderOfflinePhoneSlice01({ evidence: true }),
  "One Triangle Evidence",
);
await renderMarkedSection(
  "public/evidence/index.html",
  "<!-- ARCHON_IMPLEMENTATION_ROADMAP_START -->",
  "<!-- ARCHON_IMPLEMENTATION_ROADMAP_END -->",
  renderImplementationRoadmap(),
  "implementation roadmap",
);
await renderMarkedSection(
  "public/research/index.html",
  "<!-- ARCHON_IMPLEMENTATION_ROADMAP_START -->",
  "<!-- ARCHON_IMPLEMENTATION_ROADMAP_END -->",
  renderImplementationRoadmap(),
  "implementation roadmap",
);

await renderMarkedSection(
  "index.html",
  "<!-- ARCHON_DECEMBER_28_HOME_STATUS_START -->",
  "<!-- ARCHON_DECEMBER_28_HOME_STATUS_END -->",
  renderDecemberHomeStatus(),
  "December 28 static homepage status",
);
await renderMarkedSection(
  "scripts/landing-page-template.html",
  "<!-- ARCHON_DECEMBER_28_HOME_STATUS_START -->",
  "<!-- ARCHON_DECEMBER_28_HOME_STATUS_END -->",
  renderDecemberHomeStatus(),
  "December 28 static landing-template status",
);
await renderMarkedSection(
  "public/research/index.html",
  "<!-- ARCHON_DECEMBER_28_RESEARCH_STATUS_START -->",
  "<!-- ARCHON_DECEMBER_28_RESEARCH_STATUS_END -->",
  renderDecemberResearchStatus(),
  "December 28 Research status",
);
await renderMarkedSection(
  "public/evidence/index.html",
  "<!-- ARCHON_DECEMBER_28_EVIDENCE_START -->",
  "<!-- ARCHON_DECEMBER_28_EVIDENCE_END -->",
  renderDecemberEvidence(),
  "December 28 Evidence",
);
await renderMarkedSection(
  "public/math/index.html",
  "<!-- ARCHON_DECEMBER_28_STAGE05_START -->",
  "<!-- ARCHON_DECEMBER_28_STAGE05_END -->",
  renderDecemberStage05(),
  "December 28 static Stage 05 example",
);

console.log("Rendered static research copy, One Triangle explainer, and seven no-JavaScript rounds.");

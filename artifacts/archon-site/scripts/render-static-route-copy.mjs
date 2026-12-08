import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const copy = JSON.parse(
  await readFile(path.join(siteDir, "src/content/release-route-copy.json"), "utf8"),
);

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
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

console.log("Rendered shared route copy and all seven no-JavaScript research rounds.");

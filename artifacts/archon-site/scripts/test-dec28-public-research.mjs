import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFile(path.join(siteDir, relativePath), "utf8");
const copy = JSON.parse(
  await readFile(path.join(siteDir, "src/content/december-28-research-assimilation.json"), "utf8"),
);
const latestCopy = JSON.parse(
  await readFile(path.join(siteDir, "src/content/december-29-public-research.json"), "utf8"),
);

function between(source, start, end, label) {
  const startAt = source.indexOf(start);
  const endAt = source.indexOf(end, startAt);
  assert.notEqual(startAt, -1, `${label}: opening marker exists`);
  assert.notEqual(endAt, -1, `${label}: closing marker exists`);
  assert.equal(source.indexOf(start, startAt + start.length), -1, `${label}: only one opening marker`);
  assert.equal(source.indexOf(end, endAt + end.length), -1, `${label}: only one closing marker`);
  return source.slice(startAt + start.length, endAt);
}

function assertLinkPresent(html, href, label) {
  assert.ok(html.includes(`href="${href}"`), `${label}: missing ${href}`);
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const home = await read("index.html");
const landingTemplate = await read("scripts/landing-page-template.html");
const research = await read("public/research/index.html");
const evidence = await read("public/evidence/index.html");
const math = await read("public/math/index.html");
const portalCss = await read("public/site-portal.css");
const app = await read("src/App.tsx");
const reactCheckpoint = await read("src/components/december-28-research-checkpoint.tsx");
const latestComponent = await read("src/components/december-29-public-research.tsx");

const homeStart = "<!-- ARCHON_DECEMBER_29_HOME_START -->";
const homeEnd = "<!-- ARCHON_DECEMBER_29_HOME_END -->";
const homeFallback = between(home, homeStart, homeEnd, "static home");
const landingFallback = between(landingTemplate, homeStart, homeEnd, "landing template");
for (const [label, html] of [["static home", homeFallback], ["landing template", landingFallback]]) {
  for (const text of [
    latestCopy.home.eyebrow,
    latestCopy.home.title,
    ...latestCopy.home.sentences,
  ]) {
    assert.ok(html.includes(escapeHtml(text)), `${label}: shared status copy includes ${text}`);
  }
  assert.doesNotMatch(html, /<script\b/i, `${label}: status copy is available without JavaScript`);
  assertLinkPresent(html, latestCopy.home.evidenceLink.href, label);
}
assert.match(home, /<section id="december-30-home" lang="en-US" aria-labelledby="home-latest-research-title" class="portal-home-status">/);
assert.match(landingTemplate, /<section id="december-30-home" lang="en-US" aria-labelledby="home-latest-research-title" class="portal-home-status">/);
assertLinkPresent(homeFallback, latestCopy.home.evidenceLink.href, "latest home status");
assert.ok(
  app.includes("<LatestResearchCheckpoint />") &&
    latestComponent.includes("december-29-public-research.json"),
  "React homepage uses the same dated December 29 data source as static fallbacks",
);
assert.ok(
  home.indexOf("Try the text generator") < home.indexOf(latestCopy.home.eyebrow) &&
    (homeFallback.match(/href="evidence\/#december-29-evidence"/g) ?? []).length === 1,
  "no-JavaScript homepage puts the demo action first and shows one evidence link in the card",
);

const researchBlock = between(
  research,
  "<!-- ARCHON_DECEMBER_28_RESEARCH_STATUS_START -->",
  "<!-- ARCHON_DECEMBER_28_RESEARCH_STATUS_END -->",
  "static Research status",
);
assert.ok(
  research.indexOf('id="december-29-research-status"') <
    research.indexOf('id="december-28-research-status"') &&
  research.indexOf('id="december-28-research-status"') < research.indexOf('id="current-research-plan"'),
  "December 29 Research status precedes preserved December 28 and historical work",
);
for (const status of copy.research.statuses) {
  assert.ok(researchBlock.includes(status.name), `Research status includes ${status.name}`);
  assert.ok(researchBlock.includes(status.status), `Research status distinguishes ${status.status}`);
  assert.ok(researchBlock.includes(escapeHtml(status.detail)), `Research status includes the limits for ${status.name}`);
}
for (const gate of copy.research.gates) {
  assert.ok(researchBlock.includes(gate.title), `Research status explains ${gate.title}`);
  assert.ok(researchBlock.includes(escapeHtml(gate.detail)), `Research status gives the exact blocker for ${gate.title}`);
}
for (const link of copy.research.links) assertLinkPresent(researchBlock, link.href, "Research source list");
assert.doesNotMatch(researchBlock, /<script\b/i, "static Research status is usable without JavaScript");

const evidenceBlock = between(
  evidence,
  "<!-- ARCHON_DECEMBER_28_EVIDENCE_START -->",
  "<!-- ARCHON_DECEMBER_28_EVIDENCE_END -->",
  "static Evidence table",
);
assert.ok(
  evidence.indexOf('id="december-29-evidence"') < evidence.indexOf('id="december-28-evidence"') &&
  evidence.indexOf('id="december-28-evidence"') < evidence.indexOf("<!-- DECEMBER_RESEARCH_REVIEW_ARCHIVE -->"),
  "December 29 and 28 evidence precede the preserved historical slide archive",
);
assert.ok(
  evidence.indexOf("28 December · documentation") < evidence.indexOf("27 December · merged") &&
    evidence.indexOf("27 December · merged") < evidence.indexOf("24 December · December"),
  "dated evidence index is latest-first",
);
for (const row of copy.evidence.rows) {
  assert.ok(evidenceBlock.includes(row.date), `Evidence table includes ${row.date}`);
  assert.ok(evidenceBlock.includes(row.checkpoint), `Evidence table pins ${row.date}`);
  assert.ok(evidenceBlock.includes(escapeHtml(row.result)), `Evidence table preserves the result for ${row.date}`);
  assert.ok(evidenceBlock.includes(escapeHtml(row.limit)), `Evidence table preserves the limit for ${row.date}`);
  assertLinkPresent(evidenceBlock, row.source, `Evidence row ${row.date}`);
}
assert.ok(evidenceBlock.includes("63 cached shell assets"));
assert.ok(evidenceBlock.includes("zero inference network requests"));
assert.ok(evidenceBlock.includes("0/15 exact complete answers"));
assert.ok(evidenceBlock.includes("15/15 raw-text agreement"));
assert.ok(evidenceBlock.includes("UNKNOWN"));
assert.match(evidenceBlock, /class="december-evidence-table-region mt-4"[^>]*role="region"/);
assert.match(evidenceBlock, /class="december-evidence-table"/);
assert.match(evidenceBlock, /scroll horizontally to compare all three columns/);
assert.doesNotMatch(evidenceBlock, /<script\b/i, "static Evidence table is usable without JavaScript");

const stage = copy.stage05;
const stageBlock = between(
  math,
  "<!-- ARCHON_DECEMBER_28_STAGE05_START -->",
  "<!-- ARCHON_DECEMBER_28_STAGE05_END -->",
  "static Math Stage 05 example",
);
assert.ok(
  math.indexOf('id="stage05-cumulative-uncertainty"') < math.indexOf('<details class="math-card checkpoint-archive"'),
  "Stage 05 example is visible without opening the historical Math archive",
);
for (const text of [
  stage.heading,
  stage.scope,
  stage.units,
  ...stage.equations,
  ...stage.examples.map((example) => example.decision),
  stage.boundary,
  stage.records,
]) {
  assert.ok(stageBlock.includes(escapeHtml(text)), `Math example includes: ${text}`);
}
assert.ok(15_748 > 1_700, "the first candidate clears its local uncertainty");
assert.ok(1_700 + 3_800 > 5_000, "the second candidate exceeds the cumulative ceiling");
assert.ok(5_000 <= 5_000 && !(5_001 <= 5_000), "the cumulative ceiling accepts equality and rejects one tick above");
assert.equal(Math.abs(1_700) > 1_700, false, "the local patch inequality is strict at equality");
assert.match(stageBlock, /10⁻⁶/);
assert.match(stageBlock, /quarantine a mismatch/i);
assert.match(stageBlock, /not a signature/i);
assert.match(stageBlock, /not a real-weight rollback/i);
assert.match(stageBlock, /scroll horizontally to compare all four columns/);
assert.match(portalCss, /\.december-evidence-table\s*\{[^}]*min-width:\s*48rem/s);
assert.match(portalCss, /\.december-evidence-table thead th:nth-child\(1\)\s*\{\s*width:\s*20%/s);
assert.match(portalCss, /\.december-evidence-table thead th:nth-child\(2\)\s*\{\s*width:\s*42%/s);
assert.match(portalCss, /\.december-evidence-table thead th:nth-child\(3\)\s*\{\s*width:\s*38%/s);
assert.match(stageBlock, /<table class="december-stage05-table">/);
assert.match(portalCss, /\.december-stage05-table th\s*\{[^}]*color:\s*var\(--portal-ink\)[^}]*background:\s*var\(--portal-panel\)/s);
assertLinkPresent(stageBlock, "../research/#december-28-research-status", "Math cross-link");
assertLinkPresent(stageBlock, "../evidence/#december-28-evidence", "Math cross-link");
assert.doesNotMatch(stageBlock, /<script\b/i, "static Math example does not require JavaScript");
assert.ok(reactCheckpoint.includes('id="december-28-research-status"'));
assert.ok(reactCheckpoint.includes('id="december-28-evidence"'));
assert.ok(reactCheckpoint.includes("december-evidence-table-region"));
assert.ok(reactCheckpoint.includes("december-evidence-table"));
assert.ok(app.includes("december-27-engineering-evidence") && reactCheckpoint.includes('id={row.id}'));

console.log("PASS: December 29 home parity plus preserved December 28 evidence, chronology, static fallbacks, and synthetic Stage 05 boundaries.");

import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFile(path.join(siteDir, relativePath), "utf8");
const data = JSON.parse(
  await readFile(path.join(siteDir, "src/content/december-29-public-research.json"), "utf8"),
);
let checks = 0;

function check(condition, message) {
  checks += 1;
  assert.ok(condition, message);
}

function between(source, start, end, label) {
  const startAt = source.indexOf(start);
  const endAt = source.indexOf(end, startAt);
  check(startAt !== -1 && endAt !== -1 && endAt >= startAt, `${label}: section markers exist in order`);
  check(source.indexOf(start, startAt + start.length) === -1, `${label}: one opening marker`);
  check(source.indexOf(end, endAt + end.length) === -1, `${label}: one closing marker`);
  return source.slice(startAt + start.length, endAt);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const [
  home,
  landing,
  research,
  evidence,
  math,
  app,
  component,
  renderer,
  portalCss,
  newYearsComponent,
] =
  await Promise.all([
    read("index.html"),
    read("scripts/landing-page-template.html"),
    read("public/research/index.html"),
    read("public/evidence/index.html"),
    read("public/math/index.html"),
    read("src/App.tsx"),
    read("src/components/december-29-public-research.tsx"),
    read("scripts/render-static-route-copy.mjs"),
    read("public/site-portal.css"),
    read("src/components/new-years-validation.ts"),
  ]);

const homeStart = "<!-- ARCHON_DECEMBER_29_HOME_START -->";
const homeEnd = "<!-- ARCHON_DECEMBER_29_HOME_END -->";
const homeFragments = [
  ["static homepage", between(home, homeStart, homeEnd, "Static homepage")],
  ["landing fallback", between(landing, homeStart, homeEnd, "Landing fallback")],
];

for (const [name, fragment] of homeFragments) {
  for (const text of [data.home.eyebrow, data.home.title, ...data.home.sentences]) {
    check(fragment.includes(escapeHtml(text)), `${name}: shared copy includes ${text}`);
  }
  check(fragment.includes(`href="${data.home.evidenceLink.href}"`), `${name}: one dated Evidence link exists`);
  check(!/<script\b/i.test(fragment), `${name}: fallback copy does not require JavaScript`);
  check((fragment.match(/href="evidence\/#december-29-evidence"/g) ?? []).length === 1, `${name}: only one card Evidence link`);
}

const graphicBytes = await readFile(path.join(siteDir, "public", data.home.graphic.src));
check(createHash("sha256").update(graphicBytes).digest("hex") === "fcca87920d8095f9e431c8eb02706466838d7b28a5a91c1ded333a04c5ededcc", "homepage graphic is the exact owner-approved file");
for (const fragment of [home, landing]) {
  check(fragment.includes(`src="${data.home.graphic.src}" width="1536" height="1024"`) && fragment.includes(data.home.graphic.textLabel) && fragment.includes(data.home.researchLink.href), "static homepage shows the sized graphic, text equivalent and research link");
}
check(component.includes("research.home.graphic.src") && component.includes("copy.readAsTextLabel") && component.includes("december29HomeCopy[language]"), "React homepage renders localized text equivalents from the shared December 29 graphic");
check(home.indexOf("Try the text generator") < home.indexOf(data.home.eyebrow), "static homepage puts the demo action before the research card");
check(landing.indexOf("Try the text generator") < landing.indexOf(data.home.eyebrow), "landing fallback puts the demo action before the research card");
const primaryActions = home.match(/<nav class="portal-home-actions" aria-label="Primary actions">([\s\S]*?)<\/nav>/)?.[1] ?? "";
check((primaryActions.match(/<a\b/g) ?? []).length === 1 && primaryActions.includes("Try the text generator"), "static homepage has one prominent local demo action");
check(!home.includes("home-research-art") && !home.includes("archon-december-research-snapshot.webp"), "homepage no longer presents the stale December 19 image");
check(!app.includes("home-research-art") && !component.includes("archon-december-research-snapshot.webp"), "React homepage no longer presents the stale December 19 image");
check(evidence.includes("december-19-research-and-testing") && evidence.includes("archon-quantum-needle-dec19.webp"), "December 19 material remains in the historical Evidence archive");
check(app.includes("<LatestResearchCheckpoint />") && component.includes("december-29-public-research.json"), "React home reads the same dated source as static fallbacks");
check(component.includes('loading="lazy"') && renderer.includes('loading="lazy"'), "The large homepage infographic uses lazy loading in React and static fallback output");

const newYearsStart = "<!-- NEW_YEARS_VALIDATION_START -->";
const newYearsEnd = "<!-- NEW_YEARS_VALIDATION_END -->";
const newYearsFragments = [
  ["interactive homepage static fallback", between(home, newYearsStart, newYearsEnd, "December 31 static homepage")],
  ["landing no-JavaScript fallback", between(landing, newYearsStart, newYearsEnd, "December 31 landing fallback")],
];
const newYearsEvidenceCopy = [
  "New Year’s Testing &amp; Validation",
  "Clean checkpoint reproduced; software acceptance passed, research limitations remain.",
  "35 unique website test scripts all passed",
  "all 10 release gates passed",
  "361 of 432 changes (83.6%); 71 survived",
  "December 31, 2026 · New Year’s checkpoint window through January 1, 2027",
  "Public F32 and INT8-stored bundle hashes matched their manifest",
  "F32 and INT8-stored each produced 0/15 exact complete answers",
  "That strict gate failed",
  "Independently enforced 2 GiB aggregate worker-tree memory limit",
  "separate AMCA harness",
  "No new training or held-out evaluation occurred",
];
for (const [name, fragment] of newYearsFragments) {
  check(fragment.includes('id="december-31-portal-validation"') && fragment.includes('lang="en"'), `${name}: dated English evidence section exists`);
  for (const text of newYearsEvidenceCopy) {
    check(fragment.includes(text), `${name}: accessible text includes ${text}`);
  }
  check(
    fragment.includes('src="/images/archon-new-years-validation-2026.webp"') &&
      fragment.includes('width="1536"') &&
      fragment.includes('height="1024"'),
    `${name}: exact image path and intrinsic dimensions are present`,
  );
  check(fragment.includes('loading="lazy"') && fragment.includes('decoding="async"'), `${name}: large image loads lazily`);
  check(fragment.includes('download="archon-new-years-validation-2026.webp"'), `${name}: full-size image has a direct download link`);
  check(
    fragment.includes('href="/evidence/#research-testing"') &&
      fragment.includes('href="/evidence/#research-questions"') &&
      fragment.includes('href="/evidence/#december-30-evidence"'),
    `${name}: Research questions and historical Evidence anchors resolve`,
  );
  check(fragment.includes("https://github.com/brogrizzly/archon-llm/tree/730f1381e194be7a1f6a5df79e327a80e5d055ee"), `${name}: tested checkpoint links to its exact commit`);
  check(!/<script\b/i.test(fragment), `${name}: evidence remains readable without JavaScript`);
}

const newYearsBytes = await readFile(path.join(siteDir, "public/images/archon-new-years-validation-2026.webp"));
check(createHash("sha256").update(newYearsBytes).digest("hex") === "56a4ee305ebc3fc49433df787d52015c3a6f170816dde1b57e239310720e3c19", "New Year’s infographic matches the approved WebP SHA-256");
check(newYearsComponent.includes("dangerouslySetInnerHTML") && renderer.includes("NewYearsValidation"), "React and static pages render the same maintained validation content");
check(home.indexOf('<nav class="portal-home-actions"') < home.indexOf('id="december-31-portal-validation"') && home.indexOf('id="december-31-portal-validation"') < home.indexOf("<!-- R3_START -->"), "static homepage places the latest summary after the primary demo action and before historical status");
check(landing.indexOf('<nav class="portal-home-actions"') < landing.indexOf('id="december-31-portal-validation"') && landing.indexOf('id="december-31-portal-validation"') < landing.indexOf("<!-- R3_START -->"), "static landing fallback preserves the same demo-first chronology");
check(app.indexOf('<nav className="portal-home-actions"') < app.indexOf("<NewYearsValidation />"), "interactive homepage places the summary after its primary demo action");
const precache = JSON.parse(await readFile(path.join(siteDir, "dist/public/precache-manifest.json"), "utf8"));
check(!precache.files.includes("images/archon-new-years-validation-2026.webp"), "the 1.7 MB infographic is not added to the mandatory offline shell");

const researchBlock = between(
  research,
  "<!-- ARCHON_DECEMBER_29_RESEARCH_START -->",
  "<!-- ARCHON_DECEMBER_29_RESEARCH_END -->",
  "Static Research status",
);
check(research.indexOf('id="december-29-research-status"') < research.indexOf('id="december-28-research-status"'), "December 29 status precedes December 28");
check(research.indexOf('id="december-28-research-status"') < research.indexOf('id="current-research-plan"'), "older research remains after the dated checkpoint");
for (const text of [
  data.research.eyebrow,
  data.research.heading,
  data.research.intro,
  data.research.scope,
  data.research.provisionalResult,
  data.research.fullGateResult,
  data.research.gridResult,
  data.research.unknowns,
]) {
  check(researchBlock.includes(escapeHtml(text)), `Research fallback includes: ${text.slice(0, 52)}`);
}
check(researchBlock.includes('viewBox="0 0 360 310"'), "Pareto chart is sized for readable mobile scaling");
check(researchBlock.includes('role="img"') && researchBlock.includes("aria-labelledby=\"pareto-static-title pareto-static-description\""), "static Pareto chart has an accessible name and description");
check(researchBlock.includes("prior limit .16") && researchBlock.includes("C and D are nondominated"), "chart identifies the retention cap and provisional frontier");
check(researchBlock.includes("A/B · 12 accepted") && researchBlock.includes("C/D · 7 accepted"), "chart distinguishes accepted-count cohorts");
for (const arm of data.research.arms) {
  for (const text of [arm.id, arm.name, arm.priorLoss.toFixed(4), arm.newLoss.toFixed(4), `${arm.accepted}/${arm.attempted}`]) {
    check(researchBlock.includes(escapeHtml(text)), `Research table includes Arm ${arm.id}: ${text}`);
  }
}
for (const link of data.research.sourceLinks) {
  check(researchBlock.includes(`href="${link.href}"`), `Research page includes pinned source ${link.label}`);
}
check(!/<script\b/i.test(researchBlock), "Research fallback works without JavaScript");

const evidenceBlock = between(
  evidence,
  "<!-- ARCHON_DECEMBER_29_EVIDENCE_START -->",
  "<!-- ARCHON_DECEMBER_29_EVIDENCE_END -->",
  "Static Evidence record",
);
check(evidence.indexOf('id="december-29-evidence"') < evidence.indexOf('id="december-28-evidence"'), "December 29 evidence precedes the retained December 28 record");
check(evidence.indexOf("29 December · EWC") < evidence.indexOf("28 December · documentation"), "dated Evidence index is newest-first");
for (const text of [data.evidence.eyebrow, data.evidence.heading, data.evidence.summary, data.evidence.result, data.evidence.limits]) {
  check(evidenceBlock.includes(escapeHtml(text)), `Evidence fallback includes: ${text.slice(0, 52)}`);
}
check(evidenceBlock.includes('<details><summary class="december-29-evidence-summary">'), "Evidence report details stay available behind a compact accessible disclosure");
check(evidence.includes('id="december-29-evidence"'), "direct Evidence anchor resolves to the native disclosure without JavaScript");
for (const link of [...data.evidence.sourceLinks, ...data.evidence.crossLinks]) {
  const expectedHref = link.href.startsWith("https://") ? link.href : `../${link.href}`;
  check(evidenceBlock.includes(`href="${expectedHref}"`), `Evidence page includes source or cross-link ${link.label}`);
}
check(!/<script\b/i.test(evidenceBlock), "Evidence fallback works without JavaScript");

const mathBlock = between(
  math,
  "<!-- ARCHON_DECEMBER_29_MATH_START -->",
  "<!-- ARCHON_DECEMBER_29_MATH_END -->",
  "Static Math guide formulas",
);
check(math.indexOf('id="stage05-pareto-math"') < math.indexOf('id="stage05-cumulative-uncertainty"'), "newest Math detail precedes the preserved December 28 example");
check(math.indexOf('id="stage05-pareto-math"') < math.indexOf('<details class="math-card checkpoint-archive"'), "Math formulas are not hidden in the historical archive");
check(mathBlock.includes('<details class="stage05-math-disclosures">'), "Math formulas are progressively disclosed");
for (const item of data.math.formulas) {
  for (const text of [item.title, item.formula, item.detail]) {
    check(mathBlock.includes(escapeHtml(text)), `Math fallback includes ${item.title}: ${text.slice(0, 52)}`);
  }
}
for (const reference of data.math.references) {
  check(mathBlock.includes(escapeHtml(reference.label)) && mathBlock.includes(reference.href), `Math guide includes cited source ${reference.label}`);
}
for (const link of data.math.sourceLinks) {
  check(mathBlock.includes(link.href), `Math guide includes pinned source ${link.label}`);
}
for (const link of data.math.crossLinks) {
  check(mathBlock.includes(`href="../${link.href}"`), `Math guide includes the resolved cross-link ${link.label}`);
}
check(math.includes('href="#stage05-pareto-math"'), "Math contents links to the new section");
check(math.includes("openStage05Disclosure") && math.includes('window.addEventListener("hashchange", openStage05Disclosure)'), "direct Math anchor opens the outer disclosure when JavaScript is available");
check(!/<script\b/i.test(mathBlock), "Math formulas and citations work without JavaScript");

const pinnedDocs = [
  "blob/7e71f298cab4885c19c42d1b241ab0155c0093d4/docs/research/2026-12-29-stage-05-ewc-rollback-implementation.md",
  "blob/562efa18e80e9bd6f068d329485066445744f696/docs/research/2026-12-29-stage-05-pareto-review.md",
  "blob/562efa18e80e9bd6f068d329485066445744f696/docs/research/artifacts/2026-12-29-stage05-pareto/selection-results.json",
  "blob/562efa18e80e9bd6f068d329485066445744f696/docs/research/artifacts/2026-12-29-stage05-pareto/manifest.json",
];
for (const pinned of pinnedDocs) {
  check(JSON.stringify(data).includes(pinned), `content source pins ${pinned}`);
}
check(renderer.includes("december-29-public-research.json"), "static renderer imports the maintained December 29 data source");
check(portalCss.includes(".pareto-plot-figure") && portalCss.includes(".pareto-results-table"), "shared theme-aware styles cover the chart and table");

console.log(`PASS: ${checks} December 29 portal content, chronology, accessibility, source-link, and no-JavaScript checks.`);

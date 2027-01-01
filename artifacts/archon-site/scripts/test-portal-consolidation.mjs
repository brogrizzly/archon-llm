import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { siteRouteCopy } from "../src/components/site-route-copy.ts";
import { december29HomeCopy } from "../src/components/december-29-home-copy.ts";
import r3 from "../src/content/december-30-r3.json" with { type: "json" };

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFile(path.join(siteDir, relativePath), "utf8");
const [
  app,
  pageTemplate,
  validation,
  governance,
  routeStyles,
  accessibilityCopy,
  learnJourney,
  labs,
  legal,
  support,
  staticEvidence,
] = await Promise.all([
  read("src/App.tsx"),
  read("scripts/landing-page-template.html"),
  read("src/components/new-years-validation.ts"),
  read("src/components/january-01-governance.ts"),
  read("public/site-portal.css"),
  read("src/components/accessibility-settings.tsx"),
  read("src/components/learn-journey.tsx"),
  read("public/labs/index.html"),
  read("public/legal/index.html"),
  read("public/support/index.html"),
  read("public/evidence/index.html"),
]);

const validationAsset = await readFile(
  path.join(siteDir, "public/images/archon-new-years-validation-2026.webp"),
);
const validationHash = createHash("sha256").update(validationAsset).digest("hex");
assert.equal(
  validationHash,
  "56a4ee305ebc3fc49433df787d52015c3a6f170816dde1b57e239310720e3c19",
  "Home uses the approved, unchanged New Year validation artwork",
);
assert.equal(validationAsset.byteLength, 1_701_502, "approved artwork byte size");

const interactiveHomeOrder = [
  app.indexOf('<nav className="portal-home-actions"'),
  app.indexOf("<January01Governance />"),
  app.indexOf("<NewYearsValidation />"),
  app.indexOf('<R3Record page="home"'),
  app.indexOf("<LatestResearchCheckpoint />"),
];
assert.ok(interactiveHomeOrder.every((index) => index >= 0), "interactive Home contains the CTA and four dated summaries");
assert.deepEqual(
  interactiveHomeOrder,
  [...interactiveHomeOrder].sort((a, b) => a - b),
  "the local-demo action remains before newest-first January 1, December 31, December 30, and December 29 summaries",
);

const staticHomeOrder = [
  pageTemplate.indexOf('class="portal-home-actions"'),
  pageTemplate.indexOf('id="january-01-governance"'),
  pageTemplate.indexOf('id="december-31-portal-validation"'),
  pageTemplate.indexOf('id="december-30-home"'),
  pageTemplate.indexOf('id="home-december-29-title"'),
];
assert.ok(staticHomeOrder.every((index) => index >= 0), "static Home contains the CTA and all four dated summaries");
assert.deepEqual(
  staticHomeOrder,
  [...staticHomeOrder].sort((a, b) => a - b),
  "no-JavaScript Home keeps the local demo CTA first and research history newest-first",
);
assert.match(pageTemplate, /class="portal-primary-action" href="#use-archon">Try the text generator<\/a>/);
assert.match(pageTemplate, /December 29, 2026/);
assert.match(pageTemplate, /December 30, 2026/);
assert.match(validation, /December 31, 2026 · New Year’s checkpoint window through January 1, 2027/);
assert.doesNotMatch(validation, /December 31, 2026–January 1, 2027/);
assert.match(governance, /January 1, 2027 · Boundaries &amp; Governance checkpoint/);

for (const source of [app, pageTemplate]) {
  assert.doesNotMatch(source, /magical companion|Happy holidays · Morgan/i, "outdated product promise and seasonal Home message stay out of current Home");
}
assert.doesNotMatch(app, /id="home-holiday-stamp"/, "seasonal art is no longer in the active Home page");
assert.match(app, /Retrieve, verify &amp; generate/);
assert.match(app, /Generate text locally/);
assert.match(app, /Model files load only after you choose/);
assert.match(app, /research aims, not demonstrated capabilities/);

for (const source of [validation, pageTemplate]) {
  assert.match(source, /width="1536"/, "New Year image retains the source width");
  assert.match(source, /height="1024"/, "New Year image retains the source height");
  assert.match(source, /loading="lazy"/, "below-fold infographic stays lazy-loaded");
  assert.match(source, /alt="C64 pixel-art New Year’s validation infographic/);
  assert.match(source, /Open full-size infographic \(WebP\)/);
  assert.match(source, /download="archon-new-years-validation-2026\.webp"/);
  assert.match(source, /href="\/evidence\/#research-questions"/);
  assert.match(source, /href="https:\/\/github\.com\/brogrizzly\/archon-llm\/tree\/730f1381e194be7a1f6a5df79e327a80e5d055ee"/);
}
for (const phrase of [
  "35 unique website test scripts all passed",
  "361 of 432 changes (83.6%)",
  "Eight offline routes rendered after relaunch",
  "586 internal links, and 307 fragments",
  "0/15 exact complete answers",
  "16/16 only on the separator-plus-EOS training-format diagnostic and 0/16 on the strict gate",
  "No new training or held-out evaluation occurred",
  "Independently enforced 2 GiB aggregate worker-tree memory limit",
]) {
  assert.ok(validation.includes(phrase) && pageTemplate.includes(phrase), `Interactive and no-JavaScript evidence transcript both preserve: ${phrase}`);
}
assert.match(validation, /Software acceptance is not model accuracy/);
assert.match(validation, /0\/15 exact complete answers/);
assert.match(validation, /0\/16 on the strict gate/);
assert.match(validation, /71 survived/);
assert.match(validation, /No new training or held-out evaluation occurred/);
assert.match(validation, /The checkpoint was not deployed/);
for (const id of ["research-testing", "research-questions", "december-30-evidence"]) {
  assert.ok(staticEvidence.includes(`id="${id}"`), `New Year card destination #${id} exists on Evidence`);
}

const localeDateTerms = {
  "en-US": ["December 31", "January 1"],
  "en-GB": ["31 December", "1 January"],
  es: ["31 de diciembre", "1 de enero"],
  fr: ["31 décembre", "1er janvier"],
  ja: ["12月31日", "1月1日"],
  ko: ["12월 31일", "1월 1일"],
  uk: ["31 грудня", "1 січня"],
};
for (const [language, terms] of Object.entries(localeDateTerms)) {
  for (const field of ["homeLanguageScope", "evidenceLanguageScope", "researchLanguageScope"]) {
    const scope = siteRouteCopy[language][field];
    for (const term of terms) {
      assert.ok(scope.includes(term), `${language} ${field} accurately identifies the English-only dated cards`);
    }
  }
  for (const term of terms) {
    assert.ok(accessibilityCopy.includes(term), `${language} Aa Access language scope identifies the dated English-only cards`);
  }
}
for (const language of ["en-US", "en-GB"]) {
  assert.match(december29HomeCopy[language].eyebrow, /December 29, 2026/);
}
assert.match(learnJourney, /: "beginner"/);
assert.match(siteRouteCopy["en-US"].learnIntro, /beginner explanation/);

assert.match(routeStyles, /--portal-heading-1-size:/);
assert.match(routeStyles, /--portal-card-heading-size:/);
assert.doesNotMatch(routeStyles, /home-holiday-stamp/);
assert.match(routeStyles, /\.portal-home-status h2,[\s\S]*?\.new-years-validation h2/);
assert.match(routeStyles, /width: min\(100%, 58rem\)/);
assert.match(routeStyles, /height: auto;[\s\S]*?object-fit: contain/);
assert.ok(
  routeStyles.includes(".portal-header .static-wordmark,\n.legal-page .static-wordmark {\n  text-decoration: none;"),
  "static Legal and header wordmarks do not gain an underline",
);
assert.match(routeStyles, /#december-30-math > div > div\[lang="en"\][\s\S]*?gap: 0\.9rem/);

assert.ok(r3.columns.includes("EOS") && r3.columns.includes("Errors"), "December 30 table retains EOS and Errors columns");
assert.match(await read("src/components/december-30-r3.ts"), /scope: 'col', style: \{ whiteSpace: 'nowrap' \}/);
assert.match(routeStyles, /\.december-evidence-table-region[\s\S]*?overflow-x: auto/);
assert.match(routeStyles, /\.december-evidence-table thead th[\s\S]*?white-space: nowrap/);

assert.match(labs, /<footer class="route-footer" aria-label="Site footer">/);
assert.ok(labs.indexOf("</main>") < labs.indexOf("<footer class=\"route-footer\""), "Labs footer is outside main and exposed as a contentinfo landmark");
assert.match(legal, /class="static-wordmark"/);
assert.match(routeStyles, /\.portal-header \.static-wordmark,[\s\S]*?text-decoration: none/);

const sharedSupportText =
  "No checkout, payment flow, funding target, or direct support contact channel is published here. This site does not process or accept payments.";
const sharedContactNote =
  "<strong>Contact:</strong> No direct support contact address is published on this page. The repository links are project references, not a support channel; no address or payment link is invented here.";
assert.ok(app.includes(sharedSupportText) && support.includes(sharedSupportText), "interactive and static Support availability copy agrees");
assert.ok(app.includes(sharedContactNote) && support.includes(sharedContactNote), "interactive and static Support contact note agrees without inventing details");

console.log(
  `Portal consolidation contract passed: approved infographic SHA-256 ${validationHash}; interactive and static Home chronology; dated evidence links and limits; 7 locale notices; beginner Learn default; responsive text/image rules; table headers; Labs footer; Legal wordmark; and consistent Support wording.`,
);

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { siteRouteCopy } from "../src/components/site-route-copy.ts";
import { december29HomeCopy } from "../src/components/december-29-home-copy.ts";
import december29 from "../src/content/december-29-public-research.json" with { type: "json" };
import learnCopy from "../src/content/learn-journey-copy.json" with { type: "json" };
import releaseRouteCopy from "../src/content/release-route-copy.json" with { type: "json" };

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const languages = ["en-US", "en-GB", "es", "fr", "ja", "ko", "uk"];
const glossaryIds = [
  "ewc",
  "deterministic-rollback",
  "stability-plasticity",
  "pareto-frontier",
  "uncertainty",
  "fail-closed",
  "abstention",
  "measured-joules",
];
const routeFiles = {
  "/": "index.html",
  "/learn/": "public/learn/index.html",
  "/evidence/": "public/evidence/index.html",
  "/research/": "public/research/index.html",
  "/labs/": "public/labs/index.html",
  "/math/": "public/math/index.html",
  "/support/": "public/support/index.html",
  "/legal/": "public/legal/index.html",
};
const expectedAnchors = {
  "/": ["main", "home-latest-research-title", "learn-journey", "use-archon", "g4lo-math"],
  "/learn/": ["main", "journey-discover", "journey-understand", "journey-experiment", "journey-inspect", "journey-launch"],
  "/evidence/": ["route-reading", "research-questions", "research-sufficiency-thesis", "research-sufficiency-thesis-question", "bibliography", "december-29-evidence"],
  "/research/": ["route-reading", "research-questions", "research-sufficiency-thesis", "research-sufficiency-thesis-question", "december-29-research-status"],
  "/labs/": ["route-reading", "device-study", "training-history", "offline-model-lab", "benchmark-lab"],
  "/math/": ["main", "stage05-pareto-math", "stage05-cumulative-uncertainty", "accessibility-controls"],
  "/support/": ["main", "support-the-project"],
  "/legal/": ["main", "data-title", "research-title"],
};

assert.deepEqual(Object.keys(siteRouteCopy).sort(), [...languages].sort(), "locale list must stay fixed");
assert.deepEqual(Object.keys(december29HomeCopy).sort(), [...languages].sort(), "December 29 copy must cover exactly the supported locales");
assert.equal(siteRouteCopy["en-US"].home, "Home", "US English remains the default navigation locale");
const r4StatusPhrases = {
  "en-US": "R4 remains proposed and unexecuted.",
  "en-GB": "R4 remains proposed and unexecuted.",
  es: "R4 sigue siendo una propuesta y no se ha ejecutado.",
  fr: "R4 reste une proposition et n’a pas été exécuté.",
  ja: "R4は提案段階で、まだ実行されていません。",
  ko: "R4는 제안 상태이며 실행되지 않았습니다.",
  uk: "R4 залишається пропозицією і ще не запускався.",
};
for (const language of languages) {
  assert.ok(siteRouteCopy[language].researchThesisStatus.includes(r4StatusPhrases[language]),
    `${language} R4 status stays proposed and unexecuted`);
}

for (const language of languages) {
  const copy = december29HomeCopy[language];
  assert.equal(copy.notes.length, 6, `${language} December 29 text notes`);
  for (const exactValue of ["0.160", "7/12", "12/12", "14/14", "19/19", "217/217", "6"]) {
    assert.ok([...copy.summary, ...copy.notes].join(" ").includes(exactValue), `${language} must preserve exact research value ${exactValue}`);
  }
  for (const key of ["title", "summary", "imageAlt", "imageLanguageNote", "imageOpenLabel", "readAsTextLabel", "linksLabel", "researchLink", "evidenceLink"]) {
    assert.ok(copy[key], `${language} December 29 ${key} must be populated`);
  }
  const learn = learnCopy[language];
  for (const id of glossaryIds) {
    const entry = learn.extraGlossary.find((item) => item.id === id);
    assert.ok(entry?.term && entry.definition, `${language} glossary ${id}`);
  }
}

assert.equal(december29.research.priorLossLimit, 0.16, "canonical prior-loss limit remains unchanged");
assert.deepEqual(
  december29.research.arms.map(({ id, priorLoss, newLoss, accepted, attempted }) => ({ id, priorLoss, newLoss, accepted, attempted })),
  [
    { id: "A", priorLoss: 0.35038631648766905, newLoss: 0.10968186543487196, accepted: 12, attempted: 12 },
    { id: "B", priorLoss: 0.3367606229949435, newLoss: 0.11769946602594343, accepted: 12, attempted: 12 },
    { id: "C", priorLoss: 0.14258296077446436, newLoss: 0.30882916887475603, accepted: 7, attempted: 12 },
    { id: "D", priorLoss: 0.14146411483380725, newLoss: 0.3106229660191241, accepted: 7, attempted: 12 },
  ],
  "canonical research values and accepted-update counts must remain unchanged",
);
assert.match(siteRouteCopy["en-GB"].labsLead, /labelled/);
assert.match(siteRouteCopy["en-US"].labsLead, /labeled/);
assert.match(siteRouteCopy["en-GB"].december29EvidenceSummary, /behaviour/);
assert.match(siteRouteCopy["en-US"].december29EvidenceSummary, /behavior/);

const staticFiles = {};
for (const [route, relative] of Object.entries(routeFiles)) {
  const html = await readFile(path.join(siteDir, relative), "utf8");
  staticFiles[route] = html;
  assert.match(html, /<html\b[^>]*\blang="(?:en|en-US)"/i, `${route} static document language`);
  assert.match(html, /<main\b[^>]*\blang="(?:en|en-US)"/i, `${route} main content language`);
  for (const anchor of expectedAnchors[route]) {
    assert.ok(new RegExp(`\\bid="${anchor}"`).test(html), `${route} expected anchor #${anchor}`);
  }
}

const thesis = releaseRouteCopy.research.sufficiencyThesis;
const researchThesis = staticFiles["/research/"];
for (const [interactiveKey, staticKey] of [
  ["researchThesisQuestion", "question"],
  ["researchThesisBody", "body"],
  ["researchThesisStatus", "status"],
  ["researchThesisUses", "uses"],
  ["researchThesisEfficiencyLink", "efficiencyLink"],
  ["researchThesisEfficiencyNote", "efficiencyNote"],
]) {
  assert.equal(siteRouteCopy["en-US"][interactiveKey], thesis[staticKey], `US interactive and static thesis copy: ${staticKey}`);
  for (const route of ["/research/", "/evidence/"]) {
    assert.ok(staticFiles[route].includes(thesis[staticKey]), `static ${route} fallback includes ${staticKey}`);
  }
}
assert.match(siteRouteCopy["en-GB"].researchThesisBody, /behaviour/);
assert.match(siteRouteCopy["en-GB"].researchQuestions[0].label, /generalisation/);
assert.match(researchThesis, /href="\.\.\/math\/#efficiency-standard"/, "Research links to the local Math measurement anchor");
assert.match(staticFiles["/math/"], /id="efficiency-standard"/, "the linked Math measurement anchor exists");
assert.doesNotMatch(researchThesis, /Research question: How much useful intelligence/, "the old competing question is removed");
for (const route of ["/research/", "/evidence/"]) {
  const html = staticFiles[route];
  assert.equal(html.split(thesis.question).length - 1, 1, `${route} shows the shared central question exactly once`);
  for (const { label, question } of thesis.questions) {
    assert.ok(html.includes(label) && html.includes(question), `${route} includes the ${label} open question`);
  }
  assert.match(html, /These are open hypotheses, not results\./, `${route} marks questions as unproven`);
}
assert.ok(staticFiles["/"].includes('id="research-questions-link"'), "homepage exposes the research questions link in searchable text");
assert.match(staticFiles["/"], /href="evidence\/#research-questions"/, "homepage research link targets the shared Evidence anchor");
assert.match(siteRouteCopy["en-US"].researchQuestionsLink, /^Research questions$/);

assert.match(staticFiles["/"], /<noscript><p class="portal-callout"[^>]*>.*?English \(US\).*?December 29/i);
for (const route of ["/learn/", "/labs/", "/support/", "/legal/"]) {
  assert.match(staticFiles[route], /Static reader language: English/i, `${route} must disclose English-only static content`);
}
for (const route of ["/evidence/", "/research/"]) {
  assert.match(staticFiles[route], /This static reader is English-only and does not apply language preferences/i, `${route} must disclose static preference limitations`);
  assert.doesNotMatch(staticFiles[route], /translation is still in progress|still being translated|Research &amp; testing is in English\./i);
}

const math = staticFiles["/math/"];
for (const language of languages) assert.ok(math.includes(`value="${language}"`), `Math selector retains locale ${language}`);
for (const value of ["day", "low-glare", "red-relief"]) assert.ok(math.includes(`value="${value}"`), `Math keeps theme choice ${value}`);
assert.match(math, /Language for this notice/);
assert.match(math, /This setting translates only this notice and the accessibility setting labels/);
assert.match(math, /The Math guide and page navigation are English-only.*disabled settings do not work or persist/s);
assert.match(math, /The Math guide, navigation, equations, and explanations remain in English/);
assert.doesNotMatch(math, /root\.lang\s*=\s*preferences\.language/);
assert.match(math, /scope\.lang = preferences\.language/);
assert.match(math, /mathUiCopy/);
assert.match(math, /name="language" disabled/);

const staleClaims = [
  "still being translated",
  "are being translated",
  "still in translation",
  "encore en cours de traduction",
  "翻訳作業中",
  "번역 중입니다",
  "ще перекладаються",
];
const sharedLocaleText = [
  ...Object.values(siteRouteCopy).flatMap((copy) => Object.values(copy).filter((value) => typeof value === "string")),
  ...Object.values(december29HomeCopy).flatMap((copy) => [copy.imageLanguageNote, ...copy.summary, ...copy.notes]),
].join("\n");
for (const staleClaim of staleClaims) assert.ok(!sharedLocaleText.includes(staleClaim), `outdated translation-scope wording removed: ${staleClaim}`);

console.log(`Localization contract passed: 7 locales, 8 static routes, 8 glossary terms, exact December 29 values, scope and anchor checks.`);

// Render without a browser or model. The four static readers must be the same
// component as the interactive US view, apart from the link base.
import { renderToStaticMarkup } from 'react-dom/server';
import { R3Record } from '../src/components/december-30-r3.ts';
import r3 from '../src/content/december-30-r3.json' with { type: 'json' };
import results from '../../../docs/research/artifacts/2026-12-30-amc-001-r3-seed55/results.json' with { type: 'json' };
assert.deepEqual(Object.keys(r3.locales).sort(), [...languages].sort());
for (const [page, route] of Object.entries({home:'/', evidence:'/evidence/', research:'/research/', math:'/math/'})) {
  const base = page === 'home' ? '' : '../';
  for (const language of page === 'math' ? ['en-US'] : languages) {
    const html = renderToStaticMarkup(R3Record({page, language, base}));
    const expectedLocale = page === "math" ? "en-US" : language;
    const expectedLang = page === "math" ? "en" : language;
    assert.ok(html.includes(`lang="${expectedLang}"`) && html.includes(r3.locales[expectedLocale].summary));
    assert.match(html, /0\/16/);
    if (language === 'en-US') assert.ok(staticFiles[route].includes(html), route);
    else if (!language.startsWith('en')) assert.ok(!html.includes(r3.locales['en-US'].summary));
  }
}
assert.equal(r3.rows.length, 6);
for (const [i, ev] of results.worker.scheduled_evaluations.entries()) {
  const [step, strict, diagnostic, eos, errors, loss] = r3.rows[i];
  assert.deepEqual([step, strict, diagnostic, eos, errors], [ev.step, ev.exact_complete_eos,
    ev.diagnostic_exact_single_space_then_answer_eos, ev.eos_terminated, ev.generation_errors]);
  if (step === 0) assert.equal(loss, 'N/A');
  else assert.ok(Math.abs(Number(loss) / ev.last_pre_update_loss - 1) < 0.00001);
}
for (const href of Object.values(r3.sources)) assert.ok(staticFiles['/evidence/'].includes(href));
const infographic = await readFile(path.join(siteDir, "public/assets/archon-december-30-r3-seed55.png"));
assert.equal(infographic.byteLength, 2879784);
assert.equal(createHash("sha256").update(infographic).digest("hex"), "04eef232373bb45805946060877d9541e10886b65945178098906b776d0756d9");
for (const language of languages) assert.ok(r3.locales[language].imageAlt.includes("16/16"));
console.log('R3: 22 locale/page renders, four static equivalents and six scored rows verified.');

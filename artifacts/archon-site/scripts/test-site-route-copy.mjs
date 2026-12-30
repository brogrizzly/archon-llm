import assert from "node:assert/strict";
import { siteRouteCopy } from "../src/components/site-route-copy.ts";

const languages = ["en-US", "en-GB", "es", "fr", "ja", "ko", "uk"];
const requiredKeys = [
  "skip",
  "mainNavigation",
  "footerNavigation",
  "home",
  "evidence",
  "labs",
  "math",
  "support",
  "legal",
  "search",
  "searchLabel",
  "searchButton",
  "searchHint",
  "noScriptSearch",
  "mainMenuOpen",
  "mainMenuClose",
  "homeLanguageScope",
  "learnEyebrow",
  "learnIntro",
  "evidenceEyebrow",
  "evidenceTitle",
  "evidenceSubtitle",
  "evidenceIntro",
  "researchThesisQuestion",
  "researchThesisBody",
  "researchThesisStatus",
  "researchThesisUses",
  "researchThesisEfficiencyLink",
  "researchThesisEfficiencyNote",
  "researchLanguageScope",
  "evidenceLanguageScope",
  "supportLanguageScope",
  "december29Checkpoint",
  "december29SummaryHeading",
  "december29ResearchSummary",
  "december29EvidenceSummary",
  "labsLanguageScope",
  "latestCheckpoints",
  "allCheckpoints",
  "labsEyebrow",
  "labsTitle",
  "labsLead",
  "labsRuntime",
  "labsSectionLabels",
];

assert.deepEqual(Object.keys(siteRouteCopy).sort(), [...languages].sort());
assert.equal(siteRouteCopy["en-US"].legal, "Legal");
for (const language of languages) {
  const copy = siteRouteCopy[language];
  for (const key of requiredKeys) {
    if (key === "labsSectionLabels") {
      assert.equal(copy[key].length, 10, `${language}.${key} must preserve all lab anchors`);
      assert.ok(copy[key].every((label) => label.trim()), `${language}.${key} must not contain empty labels`);
      continue;
    }
    assert.equal(typeof copy[key], "string", `${language}.${key} must be text`);
    assert.ok(copy[key].trim(), `${language}.${key} must not be empty`);
  }
}

assert.match(siteRouteCopy.ja.labsRuntime, /19\/20/);
assert.match(siteRouteCopy.ja.labsRuntime, /正解率ではありません/);
assert.match(siteRouteCopy.es.labsRuntime, /no una medida de precisión/);
assert.match(siteRouteCopy.fr.labsRuntime, /pas à la précision/);
assert.match(siteRouteCopy.ko.labsRuntime, /정확도가 아닙니다/);
assert.match(siteRouteCopy.uk.labsRuntime, /а не точність/);
assert.equal(
  siteRouteCopy["en-US"].researchThesisQuestion,
  "How little intelligence is sufficient to accomplish a useful task reliably?",
);
assert.equal(
  siteRouteCopy["en-US"].researchThesisBody,
  "Archon investigates sufficient intelligence: the smallest task-specific model that can reliably meet a clearly defined correctness threshold under realistic device constraints. Instead of assuming more parameters are the answer, we ask how far we can reduce the model while preserving useful behavior, verifiable outputs, calibrated abstention and offline operation.",
);
assert.match(siteRouteCopy["en-US"].researchThesisStatus, /90,560 parameters/);
assert.match(siteRouteCopy["en-US"].researchThesisStatus, /16\/16 complete exact answers/);
assert.match(siteRouteCopy["en-US"].researchThesisStatus, /seed-55 R2 run remain unmeasured/);
const thesisScopeMarkers = {
  "en-US": "research thesis",
  "en-GB": "research thesis",
  es: "tesis de investigación",
  fr: "thèse de recherche",
  ja: "研究テーマ",
  ko: "연구 논지",
  uk: "дослідницьку тезу",
};
for (const language of languages) {
  assert.ok(
    siteRouteCopy[language].researchLanguageScope.includes(thesisScopeMarkers[language]),
    `${language} scope note includes the translated research thesis`,
  );
}
for (const language of ["es", "fr", "ja", "ko", "uk"]) {
  const copy = siteRouteCopy[language];
  for (const key of [
    "researchThesisQuestion",
    "researchThesisBody",
    "researchThesisStatus",
    "researchThesisUses",
    "researchThesisEfficiencyLink",
    "researchThesisEfficiencyNote",
    "researchLanguageScope",
  ]) {
    assert.notEqual(copy[key], siteRouteCopy["en-US"][key], `${language}.${key} must not fall back to English`);
  }
  assert.match(copy.researchThesisStatus, /90[, ]?560/);
  assert.match(copy.researchThesisStatus, /16\/16/);
  assert.match(copy.researchThesisStatus, /50[, ]?000/);
  assert.match(copy.researchThesisStatus, /R2/);
  assert.match(copy.researchThesisStatus, /55/);
}
console.log(`Shared route copy passed: ${languages.length} locales, ${requiredKeys.length} required labels each.`);

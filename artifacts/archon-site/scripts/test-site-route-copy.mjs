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
console.log(`Shared route copy passed: ${languages.length} locales, ${requiredKeys.length} required labels each.`);

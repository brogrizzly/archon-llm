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
  "researchQuestionsEyebrow",
  "researchThesisQuestion",
  "researchThesisBody",
  "researchThesisStatus",
  "researchThesisUses",
  "researchThesisEfficiencyLink",
  "researchThesisEfficiencyNote",
  "researchQuestionsHeading",
  "researchQuestionsOpenNote",
  "researchQuestions",
  "researchQuestionsBaselineNote",
  "researchQuestionsLink",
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
    if (key === "researchQuestions") {
      assert.equal(copy[key].length, 4, `${language}.${key} must contain four questions`);
      assert.ok(copy[key].every(({ label, question }) => label.trim() && question.trim()), `${language}.${key} must be complete`);
      continue;
    }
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
assert.match(siteRouteCopy["en-US"].researchThesisStatus, /0\/16 under the strict/);
assert.match(siteRouteCopy["en-US"].researchThesisStatus, /diagnostic reached 16\/16/);
assert.deepEqual(
  siteRouteCopy["en-US"].researchQuestions.map(({ label }) => label),
  ["Correctness and generalization", "Calibration", "Sufficiency", "Efficiency and locality"],
);
const thesisScopeMarkers = {
  "en-US": "research questions",
  "en-GB": "research questions",
  es: "preguntas de investigación",
  fr: "questions de recherche",
  ja: "研究上の問い",
  ko: "연구 질문",
  uk: "дослідницькі запитання",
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
    "researchQuestionsEyebrow",
    "researchQuestionsHeading",
    "researchQuestionsOpenNote",
    "researchQuestionsBaselineNote",
    "researchQuestionsLink",
    "researchLanguageScope",
  ]) {
    assert.notEqual(copy[key], siteRouteCopy["en-US"][key], `${language}.${key} must not fall back to English`);
  }
  assert.match(copy.researchThesisStatus, /90[, ]?560/);
  assert.match(copy.researchThesisStatus, /16\/16/);
  assert.match(copy.researchThesisStatus, /50[, ]?000/);
  assert.match(copy.researchThesisStatus, /R2.*R3/);
  assert.match(copy.researchThesisStatus, /55/);
  for (const [index, item] of copy.researchQuestions.entries()) {
    assert.notEqual(item.label, siteRouteCopy["en-US"].researchQuestions[index].label, `${language} question ${index + 1} label is translated`);
    assert.notEqual(item.question, siteRouteCopy["en-US"].researchQuestions[index].question, `${language} question ${index + 1} text is translated`);
  }
}
assert.match(siteRouteCopy["en-GB"].researchQuestions[0].label, /generalisation/);
assert.match(siteRouteCopy["en-GB"].researchQuestions[0].question, /memorising/);
console.log(`Shared route copy passed: ${languages.length} locales, ${requiredKeys.length} required labels each.`);

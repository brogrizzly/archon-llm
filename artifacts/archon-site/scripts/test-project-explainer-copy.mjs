import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(
  path.join(packageRoot, "src/components/project-explainer-copy.ts"),
  "utf8",
);
const componentSource = await readFile(
  path.join(packageRoot, "src/components/project-explainer.tsx"),
  "utf8",
);
const appSource = await readFile(path.join(packageRoot, "src/App.tsx"), "utf8");
const pwaSource = await readFile(
  path.join(packageRoot, "src/components/pwa-install-copy.ts"),
  "utf8",
);
function loadCopy(sourceText) {
  const compiledSource = ts.transpile(sourceText, {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  });
  const loaded = { exports: {} };
  new Function("exports", "require", "module", compiledSource)(
    loaded.exports,
    () => {
      throw new Error("Translation copy must not load runtime dependencies.");
    },
    loaded,
  );
  return loaded.exports;
}

const copy = loadCopy(source).projectExplainerCopy;
const installCopy = loadCopy(pwaSource).pwaInstallCopy;
const locales = ["en-US", "en-GB", "es", "fr", "ja", "ko", "uk"];
const englishTerms = [
  "Model",
  "Training",
  "Prompt",
  "Inference",
  "Checkpoint",
  "Seed",
  "Held-out test pair",
  "Validation set",
  "Token",
  "UTF-8 byte",
  "EOS",
  "Archon and Anchor",
];

assert.deepEqual(Object.keys(copy).sort(), [...locales].sort());
for (const locale of locales) {
  const strings = copy[locale];
  assert.equal(strings.glossary.length, englishTerms.length, `${locale}: glossary size`);
  assert.equal(strings.steps.length, 3, `${locale}: walkthrough steps`);
  assert.ok(strings.title && strings.example.includes("3") && strings.example.includes("8"));
  assert.ok(strings.previewText && strings.goalText && strings.tryButton);
  assert.equal(installCopy[locale].steps.length, 5, `${locale}: iPhone setup steps`);
  assert.equal(Object.keys(installCopy[locale].appStates).length, 6);
  assert.ok(installCopy[locale].title && installCopy[locale].modelFilesNote);

  for (const entry of strings.glossary) {
    assert.ok(entry.term && entry.definition, `${locale}: empty glossary entry`);
    const sentenceStops = entry.definition.match(/[.!?。！？]/g) ?? [];
    assert.equal(
      sentenceStops.length,
      1,
      `${locale}: ${entry.term} must have one plain-language sentence`,
    );
  }
}

assert.deepEqual(
  copy["en-US"].glossary.map((entry) => entry.term),
  englishTerms,
  "English glossary must retain all required AI terms",
);
assert.ok(
  installCopy["en-US"].steps.join(" ").includes("Compare model outputs"),
  "Offline instructions must retain the real compare button label",
);
for (const anchor of [
  'id="plain-language"',
  'href="#evidence-pilot"',
  'href="#ai-glossary"',
  'id="ai-glossary"',
]) {
  assert.ok(componentSource.includes(anchor), `Stable guide link missing: ${anchor}`);
}
for (const controlLabel of [
  "Known count",
  "Zero count",
  "Missing count",
  "Run evidence pilot",
  "Expected answer",
  "Actual model output",
]) {
  assert.ok(componentSource.includes(controlLabel), `Demo label missing: ${controlLabel}`);
}
assert.ok(appSource.includes('data-testid="conversation-starter"'));
assert.ok(appSource.includes("A conversation starter · not a product pitch"));
assert.ok(
  appSource.includes(
    "I’m building Archon to make on-device AI inspectable. Here’s a tiny demo that shows what the model said, what the math actually proves, and where they disagree. Would that help your team debug anything?",
  ),
  "The homepage must preserve the owner’s conversation-first invitation",
);

console.log(
  `Passed: ${locales.length} locales, ${locales.length * englishTerms.length} one-sentence glossary entries, three beginner steps, and five iPhone setup steps per locale.`,
);

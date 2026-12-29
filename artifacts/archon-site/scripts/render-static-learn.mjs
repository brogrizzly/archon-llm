import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { renderLearnJourneyStatic } from "./render-learn-journey-static.mjs";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const journey = JSON.parse(
  await readFile(path.join(siteDir, "src/content/learn-journey-copy.json"), "utf8"),
);
const explainerSource = await readFile(
  path.join(siteDir, "src/components/project-explainer-copy.ts"),
  "utf8",
);
const compiledExplainer = ts.transpile(explainerSource, {
  module: ts.ModuleKind.CommonJS,
  target: ts.ScriptTarget.ES2022,
});
const explainerModule = { exports: {} };
new Function("exports", "require", "module", compiledExplainer)(
  explainerModule.exports,
  () => {
    throw new Error("Glossary source must not load runtime dependencies.");
  },
  explainerModule,
);

const glossaryIds = [
  "model", "training", "prompt", "inference", "checkpoint", "seed",
  "held-out-test-pair", "validation-set", "token", "utf-8-byte", "eos",
  "archon", "archon-llm", "anchor", "mathcore", "proofgate", "ledger",
  "g4lo", "morgan", "independent-quantized-model", "blt",
];
const data = journey["en-US"];
if (!data || data.extraGlossary.length !== 15) {
  throw new Error("The static Learn page requires the reviewed English learning source and eight shared research glossary entries.");
}
const baseGlossary = explainerModule.exports.getProjectExplainerCopy("en-US").glossary;
if (baseGlossary.length !== glossaryIds.length) {
  throw new Error("The static Learn glossary source does not match its stable IDs.");
}
const glossary = [
  ...baseGlossary.map((entry, index) => ({ id: glossaryIds[index], ...entry })),
  ...data.extraGlossary,
];
const rendered = renderLearnJourneyStatic(data, glossary, "en-US");
const pagePath = path.join(siteDir, "public/learn/index.html");
const page = await readFile(pagePath, "utf8");
const start = "<!-- ARCHON_LEARN_JOURNEY_STATIC_START -->";
const end = "<!-- ARCHON_LEARN_JOURNEY_STATIC_END -->";
const startIndex = page.indexOf(start);
const endIndex = page.indexOf(end);
if (startIndex < 0 || endIndex < 0 || endIndex < startIndex) {
  throw new Error("The no-JavaScript Learn-content marker is missing or malformed.");
}
const nextPage =
  page.slice(0, startIndex + start.length) +
  `\n${rendered}\n` +
  page.slice(endIndex);
await writeFile(pagePath, nextPage, "utf8");
console.log(`Rendered ${data.stages.length} static learning stages and ${glossary.length} glossary entries.`);

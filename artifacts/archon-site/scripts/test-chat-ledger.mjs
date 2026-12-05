import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = await readFile(
  path.join(packageRoot, "src/lib/archon-chat-ledger.ts"),
  "utf8",
);
const compiled = ts.transpile(source, {
  module: ts.ModuleKind.CommonJS,
  target: ts.ScriptTarget.ES2022,
});
const loaded = { exports: {} };
new Function("exports", "require", "module", compiled)(
  loaded.exports,
  () => {
    throw new Error("The chat ledger must not load runtime dependencies.");
  },
  loaded,
);
const { createChatLedgerEntry, exportChatLedgerJson } = loaded.exports;

const privatePrompt = "There are 🍎 apples in box 8.";
const privateOutput = "The model's raw answer must not be exported.";
const record = createChatLedgerEntry({
  id: "test-1",
  timestamp: "2026-12-05T12:00:00.000Z",
  source: "unknown",
  prompt: privatePrompt,
  connectivityHint: "offline",
  modelDigest: "a".repeat(64),
});

assert.equal(record.characterCount, Array.from(privatePrompt).length);
assert.equal(record.characterUnit, "unicode-code-points");
assert.equal(record.connectivityHint, "offline");
assert.equal(record.source, "unknown");
assert.equal(record.outcome, "pending");
assert.equal(record.copyOutcome, "not-attempted");
assert.equal("prompt" in record, false);
assert.equal("output" in record, false);
assert.deepEqual(
  Object.keys(record).sort(),
  [
    "characterCount",
    "characterUnit",
    "connectivityHint",
    "copyOutcome",
    "firstTokenMs",
    "generatedTokenCount",
    "id",
    "inferenceDurationMs",
    "modelDigest",
    "outcome",
    "source",
    "timestamp",
  ].sort(),
);

const exportText = exportChatLedgerJson({
  exportedAt: "2026-12-05T12:01:00.000Z",
  buildVersion: "test",
  buildCommit: "test-commit",
  modelDigest: "a".repeat(64),
  records: [record],
});
const parsed = JSON.parse(exportText);
assert.equal(parsed.format, "archon-chat-metadata-ledger-v1");
assert.equal(parsed.privacy.contentsIncluded, false);
assert.equal(parsed.records[0].characterCount, Array.from(privatePrompt).length);
assert.equal(exportText.includes(privatePrompt), false);
assert.equal(exportText.includes(privateOutput), false);
assert.equal(exportText.includes("G4LO coordinates"), true);
assert.equal(parsed.model.computation, "dequantized-floating-point-browser-operations");

console.log("Passed: metadata-only export, Unicode code-point count, offline/source fields, and no prompt or output text.");

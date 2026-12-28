import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(siteDir, "../..");
const content = JSON.parse(await readFile(path.join(siteDir, "src/content/research-review-2026-12.json"), "utf8"));
const sourceManifest = JSON.parse(await readFile(path.join(workspaceRoot, "docs/research/artifacts/2026-12-24-research-review/manifest.json"), "utf8"));
const sourcePdf = await readFile(path.join(workspaceRoot, content.sourcePdfPath));
const staticEvidence = await readFile(path.join(siteDir, "public/evidence/index.html"), "utf8");
const sha256 = createHash("sha256").update(sourcePdf).digest("hex");
const slideText = content.slides.map((slide) => `${slide.title}\n${slide.summary}\n${slide.qualification}`).join("\n");

assert.equal(content.schemaVersion, 1);
assert.equal(content.edition, "2026-12");
assert.equal(content.date, "24 December 2026");
assert.equal(content.pageCount, 8);
assert.equal(content.slides.length, 8, "All original presentation pages need an accessible editorial equivalent.");
assert.equal(content.sourceBytes, sourcePdf.byteLength);
assert.equal(content.sourceBytes, sourceManifest.bytes);
assert.equal(content.sourceSha256, sha256);
assert.equal(content.sourceSha256, sourceManifest.sha256);
assert.equal(content.pageCount, sourceManifest.pages);
assert.deepEqual([content.pageWidth, content.pageHeight], sourceManifest.page_size_points);
assert.ok(content.slides.every((slide, index) =>
  slide.number === index + 1 && slide.title && slide.alt && slide.summary && slide.qualification,
));
assert.match(content.rightsNote, /owner confirms they created the embedded presentation artwork and approves its release/i);
assert.match(content.rightsNote, /not an independent provenance or legal review/i);
assert.match(content.slides[0].qualification, /not the current website build/i);
assert.match(content.slides[2].qualification, /71\.8%.*stored-file-size reduction only/i);
assert.match(content.slides[2].qualification, /19\/20.*not an accuracy result/i);
assert.match(content.slides[2].qualification, /77\/100.*0\/100/i);
assert.match(content.slides[3].qualification, /separate dataset and protocol/i);
assert.match(content.slides[4].qualification, /not an observed FLOP, speed, energy, or battery result/i);
assert.match(content.slides[5].qualification, /G4LO remains private/i);
assert.match(content.slides[6].qualification, /Physical iPhone energy, memory, and thermal measurements remain unknown/i);
assert.match(content.slides[6].qualification, /0\/15 exact answers.*15\/15 raw-text agreement/i);
assert.match(content.slides[7].qualification, /artwork, not an independent provenance audit/i);
assert.match(slideText, /5\/10.*2\/10.*3\/10/);
assert.equal(content.relatedSources.length, 4);
assert.ok(content.relatedSources.every((source) =>
  source.href.startsWith("https://github.com/brogrizzly/archon-llm/blob/main/docs/research/"),
));
assert.doesNotMatch(JSON.stringify(content), /g4lo[^/]*\/(?:source|implementation|internal)/i);
assert.equal((staticEvidence.match(/<!-- DECEMBER_RESEARCH_REVIEW_ARCHIVE -->/g) ?? []).length, 1);
assert.equal((staticEvidence.match(/<!-- \/DECEMBER_RESEARCH_REVIEW_ARCHIVE -->/g) ?? []).length, 1);
assert.ok(
  staticEvidence.indexOf("24 December · December 2026 Research Review") <
    staticEvidence.indexOf("22 December · Evidence readability and responsive verification"),
  "The static dated evidence index must remain newest-first.",
);

console.log("Research review source contract: original PDF hash/bytes, eight qualified slide summaries, verified references, rights disclosure, privacy boundaries, and chronological static index passed.");

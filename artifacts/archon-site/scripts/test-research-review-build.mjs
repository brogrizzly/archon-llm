import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(siteDir, "../..");
const publicDir = path.join(siteDir, "dist/public");
const content = JSON.parse(await readFile(path.join(siteDir, "src/content/research-review-2026-12.json"), "utf8"));
const archiveDir = path.join(publicDir, "evidence/reviews/2026-12");
const buildManifest = JSON.parse(await readFile(path.join(archiveDir, "manifest.json"), "utf8"));
const evidenceHtml = await readFile(path.join(publicDir, "evidence/index.html"), "utf8");
const precache = JSON.parse(await readFile(path.join(publicDir, "precache-manifest.json"), "utf8"));
const archiveStart = evidenceHtml.indexOf('<section id="december-2026-research-review"');
const archiveEnd = evidenceHtml.indexOf("<!-- /DECEMBER_RESEARCH_REVIEW_ARCHIVE -->", archiveStart);
assert.ok(archiveStart >= 0 && archiveEnd > archiveStart, "Built Evidence route must contain the generated static archive.");
const archiveHtml = evidenceHtml.slice(archiveStart, archiveEnd);
const decodeHtmlEntities = (value) => value
  .replaceAll("&amp;", "&")
  .replaceAll("&lt;", "<")
  .replaceAll("&gt;", ">")
  .replaceAll("&quot;", '"')
  .replaceAll("&#39;", "'");
const archiveText = decodeHtmlEntities(archiveHtml);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const originalPdf = await readFile(path.join(workspaceRoot, content.sourcePdfPath));
const servedPdf = await readFile(path.join(archiveDir, content.pdfFileName));

assert.equal(buildManifest.source.sha256, content.sourceSha256);
assert.equal(buildManifest.source.bytes, content.sourceBytes);
assert.equal(buildManifest.source.pageCount, 8);
assert.deepEqual(buildManifest.source.pageSizePixelsAt72Dpi, [1344, 756]);
assert.equal(buildManifest.servedPdf.mediaType, "application/pdf");
assert.equal(buildManifest.servedPdf.sha256, content.sourceSha256);
assert.equal(buildManifest.servedPdf.bytes, originalPdf.byteLength);
assert.deepEqual(servedPdf, originalPdf, "The web-served PDF must remain byte-identical to the archival source.");
assert.equal(buildManifest.cover.width, 448);
assert.equal(buildManifest.cover.height, 252);
assert.equal(buildManifest.cover.sha256, sha256(await readFile(path.join(archiveDir, buildManifest.cover.path))));
assert.equal(buildManifest.slides.length, 8);

for (const slide of buildManifest.slides) {
  const bytes = await readFile(path.join(archiveDir, slide.path));
  assert.equal(slide.width, 1344);
  assert.equal(slide.height, 756);
  assert.equal(slide.bytes, bytes.byteLength);
  assert.equal(slide.sha256, sha256(bytes));
  const dimensions = execFileSync("magick", ["identify", "-format", "%w %h", path.join(archiveDir, slide.path)], { encoding: "utf8" }).trim();
  assert.equal(dimensions, "1344 756", `Rendered slide ${slide.number} dimensions`);
}

assert.match(archiveHtml, /id="december-2026-research-review"/);
assert.match(archiveHtml, /aria-label="Static slide reader"/);
assert.match(archiveHtml, /Download original PDF · 9\.55 MB/);
assert.match(archiveHtml, /research-review-transcript/);
assert.match(archiveHtml, /not a verbatim OCR transcript/);
assert.match(archiveHtml, /owner confirms they created the embedded presentation artwork and approves its release/);
assert.match(archiveHtml, /href="\.\/reviews\/2026-12\/Archon-LLM-Research-Review\.pdf" download=/);
assert.equal((archiveHtml.match(/class="research-review-slide" id="research-review-slide-\d+"/g) ?? []).length, 8);
assert.equal((archiveHtml.match(/loading="lazy"/g) ?? []).length, 1, "Only the visible cover is embedded; no-JavaScript slide files open only on explicit links.");
for (let slide = 1; slide <= 8; slide += 1) {
  const number = String(slide).padStart(2, "0");
  assert.ok(
    archiveHtml.includes(`href="./reviews/2026-12/slide-${number}.webp"`),
    `No-JavaScript full-size link for slide ${slide}`,
  );
}
for (const slide of content.slides) {
  assert.ok(archiveText.includes(`Slide ${slide.number}: ${slide.title}`), `No-JavaScript text for slide ${slide.number}`);
  assert.ok(archiveText.includes(slide.qualification), `No-JavaScript research note for slide ${slide.number}`);
}

assert.ok(precache.files.includes("evidence/index.html"));
assert.ok(!precache.files.some((file) => file.includes("evidence/reviews/2026-12")));
assert.equal(buildManifest.eagerPrecache, false);
assert.equal(buildManifest.physicalDeviceMeasurements.energyJoules, null);
assert.equal(buildManifest.physicalDeviceMeasurements.thermal, "unknown");

const sourceBytes = await stat(path.join(workspaceRoot, content.sourcePdfPath));
assert.equal(sourceBytes.size, content.sourceBytes);
console.log("Research review build contract: exact PDF identity, eight 1344x756 slide images, lazy no-JavaScript reader, transcript, non-precache policy, and null physical energy checks passed.");

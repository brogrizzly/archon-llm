import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(scriptDir, "..");
const workspaceRoot = path.resolve(siteRoot, "../..");
const contentPath = path.join(siteRoot, "src/content/research-review-2026-12.json");
const sourcePdfPath = path.join(workspaceRoot, "docs/research/artifacts/2026-12-24-research-review/Archon LLM Research Review.pdf");
const sourceManifestPath = path.join(workspaceRoot, "docs/research/artifacts/2026-12-24-research-review/manifest.json");
const publicRoot = path.join(siteRoot, "dist/public");
const evidenceIndexPath = path.join(publicRoot, "evidence/index.html");
const outputDir = path.join(publicRoot, "evidence/reviews/2026-12");
const tempDir = await mkdtemp(path.join(os.tmpdir(), "archon-december-review-"));
const markerStart = "<!-- DECEMBER_RESEARCH_REVIEW_ARCHIVE -->";
const markerEnd = "<!-- /DECEMBER_RESEARCH_REVIEW_ARCHIVE -->";

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function run(command, args) {
  execFileSync(command, args, { stdio: "inherit" });
}

function readDimensions(filePath) {
  const result = execFileSync("magick", ["identify", "-format", "%w %h", filePath], {
    encoding: "utf8",
  }).trim();
  const [width, height] = result.split(/\s+/).map(Number);
  return { width, height };
}

function slideControls(slide, pageCount) {
  const previous = slide.number > 1
    ? `<a class="research-review-action" href="#research-review-slide-${slide.number - 1}">Previous slide</a>`
    : `<span class="research-review-disabled">First slide</span>`;
  const next = slide.number < pageCount
    ? `<a class="research-review-action" href="#research-review-slide-${slide.number + 1}">Next slide</a>`
    : `<span class="research-review-disabled">Last slide</span>`;
  return `<nav class="research-review-slide-controls" aria-label="Slide ${slide.number} navigation">${previous}<span>Slide ${slide.number} of ${pageCount}</span>${next}</nav>`;
}

function renderStaticArchive(edition) {
  const base = "./reviews/2026-12";
  const slideLinks = edition.slides.map((slide) =>
    `<li><a class="research-review-action" href="#research-review-slide-${slide.number}">Slide ${slide.number} of ${edition.pageCount}: ${escapeHtml(slide.title)}</a></li>`,
  ).join("\n");
  const slideDetails = edition.slides.map((slide) => {
    const number = String(slide.number).padStart(2, "0");
    return `<details class="research-review-slide" id="research-review-slide-${slide.number}">
      <summary>Slide ${slide.number} of ${edition.pageCount}: ${escapeHtml(slide.title)}</summary>
      <figure><a class="research-review-action" href="${base}/slide-${number}.webp">Open full-size image for slide ${slide.number}: ${escapeHtml(slide.title)}</a><figcaption><strong>Image description:</strong> ${escapeHtml(slide.alt)} <strong>Summary:</strong> ${escapeHtml(slide.summary)}</figcaption></figure>
      <p><strong>Research note:</strong> ${escapeHtml(slide.qualification)}</p>
      ${slideControls(slide, edition.pageCount)}
    </details>`;
  }).join("\n");
  const transcriptSlides = edition.slides.map((slide) =>
    `<section class="research-review-transcript-slide">
      <h3>Slide ${slide.number}: ${escapeHtml(slide.title)}</h3>
      <p>${escapeHtml(slide.summary)}</p>
      <p><strong>Research note:</strong> ${escapeHtml(slide.qualification)}</p>
      <a class="research-review-action" href="#research-review-slide-${slide.number}">Open slide ${slide.number}</a>
    </section>`,
  ).join("\n");
  const sourceLinks = edition.relatedSources.map((source) =>
    `<li><a class="research-review-action" href="${escapeHtml(source.href)}" target="_blank" rel="noreferrer">${escapeHtml(source.label)}</a></li>`,
  ).join("\n");

  return `<section id="december-2026-research-review" class="panel research-review-archive" aria-labelledby="december-2026-research-review-title" data-testid="december-2026-research-review">
    <div class="research-review-intro">
      <div>
        <p class="kicker">${escapeHtml(edition.date)} · Eight-slide research archive</p>
        <h2 id="december-2026-research-review-title">${escapeHtml(edition.title)}</h2>
        <p class="research-review-subtitle">${escapeHtml(edition.subtitle)}</p>
        <p>The original, image-only presentation is preserved byte for byte. Its cover reports historical build <code>${escapeHtml(edition.historicalBuild)}</code> at ${escapeHtml(edition.historicalBuildTime)} UTC; this is not the current website build identity.</p>
        <p class="research-review-source">Source PDF: ${edition.sourceBytes.toLocaleString("en-US")} bytes · SHA-256 <code>${escapeHtml(edition.sourceSha256)}</code>.</p>
        <p class="research-review-rights">${escapeHtml(edition.rightsNote)}</p>
        <a class="research-review-action" href="${base}/${escapeHtml(edition.pdfFileName)}" download="${escapeHtml(edition.pdfFileName)}">Download original PDF · 9.55 MB</a>
      </div>
      <figure class="research-review-cover"><img src="${base}/cover.webp" width="448" height="252" alt="${escapeHtml(edition.slides[0].alt)}" loading="lazy" decoding="async"><figcaption>Original cover · ${edition.pageCount} slides · 16:9</figcaption></figure>
    </div>
    <details id="research-review-viewer" class="research-review-disclosure">
      <summary>View presentation · ${edition.pageCount} slides</summary>
      <p>Choose a numbered slide below. Each slide opens separately and loads its image only when needed.</p>
      <nav aria-label="Choose a research review slide"><ol class="research-review-slide-index">${slideLinks}</ol></nav>
    </details>
    <div class="research-review-static-slides" aria-label="Static slide reader">${slideDetails}</div>
    <details id="research-review-transcript" class="research-review-disclosure">
      <summary>Read the accessible text version and research notes</summary>
      <p>This is an editorial text equivalent, not a verbatim OCR transcript. It describes each slide and places evidence qualifications next to the related claim.</p>
      ${transcriptSlides}
      <h3>Related source records</h3>
      <ul class="research-review-source-list">${sourceLinks}</ul>
    </details>
  </section>`;
}

try {
  const edition = JSON.parse(await readFile(contentPath, "utf8"));
  const originalManifest = JSON.parse(await readFile(sourceManifestPath, "utf8"));
  const sourceBytes = await readFile(sourcePdfPath);
  const actualSourceHash = sha256(sourceBytes);
  if (
    actualSourceHash !== edition.sourceSha256 ||
    actualSourceHash !== originalManifest.sha256 ||
    sourceBytes.byteLength !== edition.sourceBytes ||
    sourceBytes.byteLength !== originalManifest.bytes ||
    edition.pageCount !== originalManifest.pages
  ) {
    throw new Error("The archived PDF does not match its frozen source manifest; refusing to render.");
  }
  if (edition.slides.length !== edition.pageCount || edition.pageCount !== 8) {
    throw new Error("The December review content must describe all eight source pages.");
  }

  await mkdir(outputDir, { recursive: true });
  const outputPdf = path.join(outputDir, edition.pdfFileName);
  await copyFile(sourcePdfPath, outputPdf);
  const copiedPdf = await readFile(outputPdf);
  if (sha256(copiedPdf) !== edition.sourceSha256 || copiedPdf.byteLength !== edition.sourceBytes) {
    throw new Error("The served PDF copy failed byte-for-byte source verification.");
  }

  const renderPrefix = path.join(tempDir, "slide");
  run("pdftoppm", ["-f", "1", "-l", String(edition.pageCount), "-r", "72", "-png", sourcePdfPath, renderPrefix]);

  const generatedSlides = [];
  for (const slide of edition.slides) {
    const paddedNumber = String(slide.number).padStart(2, "0");
    const renderedPng = `${renderPrefix}-${slide.number}.png`;
    const pngDimensions = readDimensions(renderedPng);
    if (pngDimensions.width !== edition.pageWidth || pngDimensions.height !== edition.pageHeight) {
      throw new Error(`Slide ${slide.number} rendered at ${pngDimensions.width}x${pngDimensions.height}, expected ${edition.pageWidth}x${edition.pageHeight}.`);
    }
    const webpPath = path.join(outputDir, `slide-${paddedNumber}.webp`);
    run("magick", [renderedPng, "-strip", "-quality", "92", webpPath]);
    const renderedWebp = await readFile(webpPath);
    const webpDimensions = readDimensions(webpPath);
    if (webpDimensions.width !== edition.pageWidth || webpDimensions.height !== edition.pageHeight) {
      throw new Error(`Slide ${slide.number} WebP dimensions changed during conversion.`);
    }
    generatedSlides.push({
      number: slide.number,
      title: slide.title,
      path: `slide-${paddedNumber}.webp`,
      width: webpDimensions.width,
      height: webpDimensions.height,
      bytes: renderedWebp.byteLength,
      sha256: sha256(renderedWebp),
    });
  }

  const coverPath = path.join(outputDir, "cover.webp");
  run("magick", [`${renderPrefix}-1.png`, "-resize", "448x252!", "-strip", "-quality", "90", coverPath]);
  const coverBytes = await readFile(coverPath);
  const coverDimensions = readDimensions(coverPath);
  if (coverDimensions.width !== 448 || coverDimensions.height !== 252) {
    throw new Error("The cover thumbnail is not 448x252.");
  }

  const assetManifest = {
    schemaVersion: 1,
    edition: edition.edition,
    generatedBy: "render-december-review-archive.mjs",
    source: {
      path: edition.sourcePdfPath,
      fileName: edition.pdfFileName,
      bytes: sourceBytes.byteLength,
      sha256: actualSourceHash,
      pageCount: edition.pageCount,
      pageSizePixelsAt72Dpi: [edition.pageWidth, edition.pageHeight],
      historicalCoverBuild: edition.historicalBuild,
      historicalCoverTimeUtc: edition.historicalBuildTime,
    },
    servedPdf: {
      path: edition.pdfFileName,
      bytes: copiedPdf.byteLength,
      sha256: sha256(copiedPdf),
      mediaType: "application/pdf",
    },
    cover: {
      path: "cover.webp",
      width: coverDimensions.width,
      height: coverDimensions.height,
      bytes: coverBytes.byteLength,
      sha256: sha256(coverBytes),
    },
    slides: generatedSlides,
    eagerPrecache: false,
    redistributionRights: "owner-confirmed authorship and release approval; not independently audited",
    physicalDeviceMeasurements: {
      energyJoules: null,
      iPhoneSafari: "not measured in this archive build",
      thermal: "unknown",
    },
  };
  await writeFile(path.join(outputDir, "manifest.json"), `${JSON.stringify(assetManifest, null, 2)}\n`);

  const builtIndex = await readFile(evidenceIndexPath, "utf8");
  const start = builtIndex.indexOf(markerStart);
  const end = builtIndex.indexOf(markerEnd);
  if (start < 0 || end < 0 || end <= start || builtIndex.indexOf(markerStart, start + 1) !== -1) {
    throw new Error("Could not find exactly one static research archive placeholder in the built Evidence route.");
  }
  const startOfContent = start + markerStart.length;
  const rewrittenIndex = `${builtIndex.slice(0, startOfContent)}\n${renderStaticArchive(edition)}\n${builtIndex.slice(end)}`;
  await writeFile(evidenceIndexPath, rewrittenIndex);

  console.log(JSON.stringify({
    event: "december_research_review_archive_built",
    sourceSha256: actualSourceHash,
    sourceBytes: sourceBytes.byteLength,
    pageCount: generatedSlides.length,
    slideHashes: generatedSlides.map(({ number, sha256: hash, bytes }) => ({ number, sha256: hash, bytes })),
    coverSha256: sha256(coverBytes),
    coverBytes: coverBytes.byteLength,
    servedPdfSha256: sha256(copiedPdf),
    servedPdfBytes: copiedPdf.byteLength,
    distFiles: await Promise.all(
      [outputPdf, coverPath, ...generatedSlides.map((slide) => path.join(outputDir, slide.path))]
        .map(async (filePath) => ({ path: path.relative(publicRoot, filePath), bytes: (await stat(filePath)).size })),
    ),
  }, null, 2));
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

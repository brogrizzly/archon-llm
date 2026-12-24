import assert from "node:assert/strict";
import { createServer as createProbeServer } from "node:net";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(siteDir, "../..");
const publicDir = path.join(siteDir, "dist", "public");
const artifactConfig = await readFile(
  path.join(siteDir, ".replit-artifact", "artifact.toml"),
  "utf8",
);
assert.match(
  artifactConfig,
  /args\s*=\s*\[\s*"node",\s*"artifacts\/archon-site\/server\.mjs"\s*\]/,
  "Production must launch the site server from the workspace root using its artifact-relative path.",
);
const manifest = JSON.parse(
  await readFile(path.join(publicDir, "models/archon-bpe-manifest.json"), "utf8"),
);

async function findOpenPort() {
  const probe = createProbeServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  const address = probe.address();
  if (!address || typeof address === "string") throw new Error("Could not reserve test port.");
  await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
  return address.port;
}

const port = await findOpenPort();
const child = spawn(process.execPath, ["artifacts/archon-site/server.mjs"], {
  cwd: workspaceRoot,
  env: { ...process.env, PORT: String(port) },
  stdio: ["ignore", "ignore", "pipe"],
});
let stderr = "";
child.stderr.setEncoding("utf8");
child.stderr.on("data", (chunk) => { stderr += chunk; });
const base = `http://127.0.0.1:${port}`;

try {
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`${base}/build-info.json`);
      if (response.ok) { ready = true; break; }
    } catch {}
    if (child.exitCode !== null) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, `release server did not start: ${stderr}`);

  const [homeResponse, mathResponse, mathFileResponse, researchResponse, evidenceResponse, labsResponse, labsReloadResponse, legalResponse, learnResponse, supportResponse, faviconResponse, mascotResponse, currentSourceManifestResponse] =
    await Promise.all([
      fetch(`${base}/`),
      fetch(`${base}/math/`),
      fetch(`${base}/math/index.html`),
      fetch(`${base}/research/`),
      fetch(`${base}/evidence/`),
      fetch(`${base}/labs/`),
      fetch(`${base}/labs/`),
      fetch(`${base}/legal/`),
      fetch(`${base}/learn/`),
      fetch(`${base}/support/`),
      fetch(`${base}/favicon.svg`),
      fetch(`${base}/assets/runway-msc-bigfoot-decal-144.webp`),
      fetch(`${base}/evidence/data/2026-12-20-amc-current-source-manifest.v1.json`),
    ]);
  assert.equal(homeResponse.status, 200);
  assert.equal(mathResponse.status, 200);
  assert.equal(mathFileResponse.status, 200);
  assert.equal(researchResponse.status, 200);
  assert.equal(evidenceResponse.status, 200);
  assert.equal(labsResponse.status, 200);
  assert.equal(labsReloadResponse.status, 200, "A direct reload of the Device Lab route must return the static page.");
  assert.equal(legalResponse.status, 200, "The legal and privacy disclosure must have a static route.");
  assert.equal(learnResponse.status, 200, "The dedicated plain-language learning route must serve a static reader.");
  assert.equal(supportResponse.status, 200, "The sponsorship page must serve a static no-JavaScript reader.");
  const legalNoSlashResponse = await fetch(`${base}/legal`);
  assert.equal(legalNoSlashResponse.status, 200, "The disclosure must also resolve without a trailing slash.");
  assert.equal(faviconResponse.status, 200, "Math guide favicon must resolve on a direct request.");
  assert.equal(mascotResponse.status, 200, "Static brand artwork must be available to offline routes.");
  assert.equal(currentSourceManifestResponse.status, 200, "Versioned current-source provenance must resolve from Evidence.");
  assert.match(currentSourceManifestResponse.headers.get("content-type") ?? "", /application\/json/);
  assert.deepEqual(
    Buffer.from(await currentSourceManifestResponse.arrayBuffer()),
    await readFile(path.join(siteDir, "public/evidence/data/2026-12-20-amc-current-source-manifest.v1.json")),
  );
  const offlineManifestResponse = await fetch(`${base}/precache-manifest.json`);
  assert.equal(offlineManifestResponse.status, 200, "The offline manifest must be served.");
  const offlineManifest = await offlineManifestResponse.json();
  assert.ok(offlineManifest.files.includes("legal/index.html"), "The disclosure page must be precached for offline reading.");
  assert.ok(offlineManifest.files.includes("site-theme.css"), "The shared theme stylesheet must be precached.");
  assert.match(faviconResponse.headers.get("content-type") ?? "", /image\/svg\+xml/);
  assert.match(mascotResponse.headers.get("content-type") ?? "", /image\/webp/);
  const socialImageResponse = await fetch(`${base}/assets/runway-msc-bigfoot-social.webp`);
  assert.equal(socialImageResponse.status, 200, "The canonical Bigfoot social preview must be served as an image.");
  assert.match(socialImageResponse.headers.get("content-type") ?? "", /image\/webp/);
  assert.ok((await socialImageResponse.arrayBuffer()).byteLength > 100_000);
  assert.equal(await mathResponse.clone().text(), await mathFileResponse.clone().text());
  const homeHtml = await homeResponse.clone().text();
  assert.match(homeHtml, /property="og:image" content="https:\/\/archon-llm\.replit\.app\/assets\/runway-msc-bigfoot-social\.webp"/);
  assert.match(homeHtml, /property="og:image:width" content="1200"/);
  assert.match(homeHtml, /property="og:image:height" content="680"/);
  assert.match(homeHtml, /name="twitter:image" content="https:\/\/archon-llm\.replit\.app\/assets\/runway-msc-bigfoot-social\.webp"/);
  assert.notEqual(homeHtml, await mathResponse.clone().text());
  const [mathHtml, researchHtml, evidenceHtml, labsHtml, labsReloadHtml, legalHtml, learnHtml, supportHtml] = await Promise.all([
    mathResponse.text(),
    researchResponse.text(),
    evidenceResponse.text(),
    labsResponse.text(),
    labsReloadResponse.text(),
    legalResponse.text(),
    learnResponse.text(),
    supportResponse.text(),
  ]);
  assert.match(mathHtml, /Battery is Truth — Resource Budget/);
  assert.match(mathHtml, /rel="icon" type="image\/svg\+xml" href="\.\.\/favicon\.svg"/);
  assert.match(mathHtml, /<details class="static-accessibility-settings">[\s\S]*?<summary class="access-link" aria-label="Aa Access/);
  assert.match(mathHtml, /id="accessibility-controls"/, "The existing full accessibility-controls anchor must remain available.");
  assert.match(researchHtml, /Seven research rounds/);
  assert.match(evidenceHtml, /Seven research rounds/);
  assert.notEqual(researchHtml, evidenceHtml, "Research and Evidence must remain distinct static routes.");
  assert.match(evidenceHtml, /id="december-7-completeness"/);
  assert.match(researchHtml, /id="industry-applications"/);
  assert.match(researchHtml, /<h1[^>]*>Research &amp; testing<\/h1>/);
  assert.match(evidenceHtml, /<h1[^>]*>Research &amp; testing<\/h1>/);
  assert.equal((evidenceHtml.match(/id="round-0[1-7]"/g) ?? []).length, 7);
  const whyIndex = homeHtml.indexOf('id="why-be-excited-about-archon"');
  const journeyNavIndex = homeHtml.indexOf('class="portal-journey-nav"');
  const twoTestsIndex = homeHtml.indexOf('id="two-tests-two-jobs"');
  const localDemoIndex = homeHtml.indexOf('id="use-archon"');
  const journeyNavEnd = homeHtml.indexOf("</section>", journeyNavIndex);
  const journeyNavHtml = homeHtml.slice(journeyNavIndex, journeyNavEnd);
  assert.ok(
    whyIndex >= 0 && whyIndex < journeyNavIndex && journeyNavIndex < twoTestsIndex && twoTestsIndex < localDemoIndex,
    "The no-JavaScript journey, example, and two-test explanation follow Why Archon and precede the local demo.",
  );
  assert.equal(
    (journeyNavHtml.match(/<li>/g) ?? []).length,
    5,
    "The no-JavaScript journey keeps all five steps.",
  );
  assert.ok(journeyNavHtml.includes('href="learn/#journey-inspect"'), "The Inspect step must link to the Learn route.");
  assert.match(supportHtml, /id="support-the-project"/);
  assert.match(supportHtml, /<table>/);
  assert.match(supportHtml, /Research sponsorship supports research and validation, not an equity solicitation/);
  assert.match(learnHtml, /id="learn-glossary"/);
  assert.match(learnHtml, /Discover, Understand, One Triangle, Inspect, Experiment/);
  assert.match(labsHtml, /54,096-parameter/);
  assert.match(labsHtml, /Offline model bench/);
  assert.match(labsHtml, /Dynamic Patching · experimental V0\.1/);
  assert.match(labsHtml, /id="offline-phone-slice-01"/);
  assert.match(legalResponse.headers.get("content-type") ?? "", /text\/html/);
  assert.match(legalHtml, /Research scope, privacy, and license/);
  assert.match(legalHtml, /no zero-knowledge, zero-logging, no-tracking, or universal offline guarantee/);
  assert.match(labsHtml, /data-testid="offline-phone-slice-static"/);
  assert.match(labsHtml, /archon\.triangle\.v1/);
  assert.match(labsHtml, /HYPOTHESIZED/);
  assert.match(labsHtml, /Physical iPhone protocol remains pending/);
  assert.equal(labsReloadHtml, labsHtml, "Direct navigation and reload must serve the same readable Device Lab.");
  assert.match(evidenceHtml, /id="offline-phone-slice-evidence"/);
   assert.match(evidenceHtml, /href="\.\.\/labs\/#offline-phone-slice-01"/);
  assert.notEqual(evidenceHtml, labsHtml);

  const precacheResponse = await fetch(`${base}/precache-manifest.json`);
  assert.equal(precacheResponse.status, 200);
  const precache = await precacheResponse.json();
  assert.ok(["index.html", "research/index.html", "evidence/index.html", "labs/index.html", "math/index.html"]
    .every((route) => precache.files.includes(route)));
  assert.ok(!precache.files.some((file) => file.includes("evidence/reviews/2026-12")),
    "The full PDF and presentation images must not be added to the eager offline shell.");
  assert.ok(precache.files.includes("models/archon-bpe-manifest.json"));
  assert.ok(precache.files.includes("index.html"));
  assert.ok(precache.files.includes("evidence/index.html"));
  assert.ok(precache.files.some((file) => /^assets\/index-[^/]+\.js$/.test(file)));
  assert.ok(precache.files.some((file) => /^assets\/index-[^/]+\.css$/.test(file)));
  assert.ok(!precache.files.some((file) => /\.(safetensors|pt|pth|pkl)$/i.test(file)));
  assert.ok(!precache.files.some((file) =>
    /(?:g4lo-quantized-exercise|research-rounds|public-demo|industry-applications|offline-inference-worker|offline-pilot-experience|public-bpe-comparison-worker|textarea)/.test(file),
  ));

  const archiveManifestResponse = await fetch(`${base}/evidence/reviews/2026-12/manifest.json`);
  assert.equal(archiveManifestResponse.status, 200);
  const archiveManifest = await archiveManifestResponse.json();
  assert.equal(archiveManifest.source.sha256, "a34a90547e29a46488fe5d60ff1ef87523d28877b3a9f0e92adb70b24f5a8988");
  assert.equal(archiveManifest.slides.length, 8);
  const pdfResponse = await fetch(`${base}/evidence/reviews/2026-12/Archon-LLM-Research-Review.pdf`);
  assert.equal(pdfResponse.status, 200);
  assert.match(pdfResponse.headers.get("content-type") ?? "", /^application\/pdf(?:;|$)/);
  const servedPdfBytes = Buffer.from(await pdfResponse.arrayBuffer());
  const canonicalPdfBytes = await readFile(path.join(
    workspaceRoot,
    "docs/research/artifacts/2026-12-24-research-review/Archon LLM Research Review.pdf",
  ));
  assert.equal(servedPdfBytes.byteLength, 9_548_368);
  assert.deepEqual(servedPdfBytes, canonicalPdfBytes, "HTTP PDF bytes must match the immutable archival source.");
  assert.equal(createHash("sha256").update(servedPdfBytes).digest("hex"), archiveManifest.source.sha256);
  const slideResponse = await fetch(`${base}/evidence/reviews/2026-12/slide-01.webp`);
  assert.equal(slideResponse.status, 200);
  assert.match(slideResponse.headers.get("content-type") ?? "", /image\/webp/);
  assert.ok((await slideResponse.arrayBuffer()).byteLength > 0);
  assert.ok(evidenceHtml.indexOf("24 December · December 2026 Research Review") <
    evidenceHtml.indexOf("22 December · Evidence readability and responsive verification"),
  "The visible Evidence archive index must be newest-first.");

  const manifestResponse = await fetch(`${base}/manifest.webmanifest`);
  assert.equal(manifestResponse.headers.get("content-type"), "application/manifest+json; charset=utf-8");
  assert.equal(manifestResponse.status, 200);

  const buildResponse = await fetch(`${base}/build-info.json`);
  assert.match(buildResponse.headers.get("content-type") ?? "", /application\/json/);
  const buildInfo = await buildResponse.json();
  assert.equal(typeof buildInfo.commit, "string");
  assert.ok(buildInfo.commit.length >= 12);
  assert.match(buildInfo.identity, /^[0-9a-f]{12}-(clean|dirty|status-unavailable)$/);
  assert.equal(typeof buildInfo.builtAt, "string");
  assert.equal(typeof buildInfo.workingTreeDirty, "boolean");
  assert.equal(buildInfo.artifactManifest, "artifact-manifest.json");
  assert.equal(typeof buildInfo.inputHashes.referenceBundleSha256, "string");
  const artifactManifestResponse = await fetch(`${base}/artifact-manifest.json`);
  assert.equal(artifactManifestResponse.status, 200);
  const artifactManifest = await artifactManifestResponse.json();
  assert.equal(artifactManifest.schema, "archon-site-artifact-manifest.v1");
  assert.equal(artifactManifest.selfHashOmitted, true);
  assert.equal(artifactManifest.build.identity, buildInfo.identity);
  assert.ok(artifactManifest.files["index.html"]);
  assert.equal(Object.hasOwn(artifactManifest.files, "artifact-manifest.json"), false);

  const showWorkManifestResponse = await fetch(
    `${base}/evidence/data/2026-12-16-show-your-work-manifest.json`,
  );
  assert.equal(showWorkManifestResponse.status, 200);
  assert.match(showWorkManifestResponse.headers.get("content-type") ?? "", /application\/json/);
  const showWorkManifest = await showWorkManifestResponse.json();
  assert.equal(showWorkManifest.schema, "archon-show-your-work-manifest.v1");
  assert.equal(showWorkManifest.sourceCheckpointCommit, "ffedccf091ec92e7a18ca2a38eed36d740ee4201");
  assert.equal(showWorkManifest.selfHashOmitted, true);
  assert.equal(
    Object.hasOwn(showWorkManifest.files, "artifacts/archon-site/public/evidence/data/2026-12-16-show-your-work-manifest.json"),
    false,
  );
  const immutableEvidencePaths = Object.keys(showWorkManifest.files).filter((relativePath) =>
    relativePath.startsWith("artifacts/archon-site/public/evidence/data/"),
  );
  assert.ok(immutableEvidencePaths.length > 0, "The frozen manifest must retain dated evidence payload hashes.");
  for (const [relativePath, expected] of Object.entries(showWorkManifest.files)) {
    assert.ok(Number.isSafeInteger(expected.bytes) && expected.bytes > 0, `${relativePath} must retain its historical byte count.`);
    assert.match(expected.sha256, /^[0-9a-f]{64}$/, `${relativePath} must retain its historical SHA-256.`);
    if (!immutableEvidencePaths.includes(relativePath)) continue;
    const bytes = await readFile(path.resolve(workspaceRoot, relativePath));
    assert.equal(bytes.byteLength, expected.bytes, `${relativePath} immutable evidence byte count`);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expected.sha256, `${relativePath} immutable evidence SHA-256`);
  }

  for (const kind of ["reference", "quantized"]) {
    const expected = manifest.files[kind];
    const response = await fetch(`${base}/models/${expected.file}`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /application\/octet-stream/);
    const data = Buffer.from(await response.arrayBuffer());
    assert.equal(data.byteLength, expected.bytes, `${kind} exact byte count`);
    assert.equal(createHash("sha256").update(data).digest("hex"), expected.sha256, `${kind} SHA-256`);
  }

  const missingModel = await fetch(`${base}/models/not-a-real-model.safetensors`);
  assert.equal(missingModel.status, 404);
  assert.doesNotMatch(missingModel.headers.get("content-type") ?? "", /text\/html/);
  console.log("Built release server: route, reload, cache-manifest, build-info, manifest MIME, exact model-byte/hash, and missing-model checks passed.");
} finally {
  child.kill("SIGTERM");
}

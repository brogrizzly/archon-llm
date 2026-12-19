import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { renderLearnJourneyStatic } from "./render-learn-journey-static.mjs";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(siteDir, "../..");
const outputDir = path.join(siteDir, "dist", "public");
const serviceWorkerPath = path.join(outputDir, "service-worker.js");
const manifestPath = path.join(outputDir, "precache-manifest.json");
const buildInfoPath = path.join(outputDir, "build-info.json");
const landingTemplatePath = path.join(
  siteDir,
  "scripts",
  "landing-page-template.html",
);
const publicModelDownloads = new Set([
  "models/archon-bpe-reference-f32.safetensors",
  "models/archon-bpe-experimental-int8-rowwise.safetensors",
]);
const configuredBasePath = (process.env.BASE_PATH ?? "/").replace(/\/+$/, "");

const packageInfo = JSON.parse(
  await readFile(path.join(siteDir, "package.json"), "utf8"),
);
let commit = "unavailable";
let commitSha = "unavailable";
let workingTreeDirty = null;
try {
  commitSha = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: workspaceRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
  commit = commitSha.slice(0, 12);
  const dirty = execFileSync("git", ["status", "--porcelain"], {
    cwd: workspaceRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
  workingTreeDirty = Boolean(dirty);
} catch {
  // A source archive without Git metadata still gets an explicit unavailable marker.
}

const publicModelManifest = JSON.parse(
  await readFile(
    path.join(outputDir, "models/archon-bpe-manifest.json"),
    "utf8",
  ),
);
for (const record of [
  publicModelManifest.files?.reference,
  publicModelManifest.files?.quantized,
]) {
  if (
    !record ||
    typeof record.file !== "string" ||
    !publicModelDownloads.has(`models/${record.file}`) ||
    !Number.isSafeInteger(record.bytes) ||
    typeof record.sha256 !== "string"
  ) {
    throw new Error("Public model manifest contains an unsupported file record.");
  }
  const modelBytes = await readFile(path.join(outputDir, "models", record.file));
  const digest = createHash("sha256").update(modelBytes).digest("hex");
  if (modelBytes.byteLength !== record.bytes || digest !== record.sha256) {
    throw new Error(
      `Public model file failed its declared size or SHA-256 check: ${record.file}`,
    );
  }
}
const buildInfo = {
  version: packageInfo.version,
  commit,
  commitSha,
  workingTreeDirty,
  builtAt: new Date().toISOString(),
  identity: `${commit}-${workingTreeDirty === null ? "status-unavailable" : workingTreeDirty ? "dirty" : "clean"}`,
  artifactManifest: "artifact-manifest.json",
  inputHashes: {
    sourceCheckpointSha256: publicModelManifest.source_checkpoint_sha256 ?? null,
    tokenizerSha256: publicModelManifest.tokenizer_sha256 ?? null,
    referenceBundleSha256: publicModelManifest.files.reference.sha256,
    int8StoredBundleSha256: publicModelManifest.files.quantized.sha256,
    modelManifestSha256: createHash("sha256")
      .update(await readFile(path.join(outputDir, "models/archon-bpe-manifest.json")))
      .digest("hex"),
  },
};
await writeFile(
  buildInfoPath,
  `${JSON.stringify(buildInfo, null, 2)}\n`,
  "utf8",
);

async function listFiles(directory, prefix = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = path.posix.join(prefix, entry.name);
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(absolute, relative)));
    } else if (
      entry.isFile() &&
      relative !== "service-worker.js" &&
      relative !== "precache-manifest.json" &&
      relative !== "downloads/archon-offline-exercise.zip" &&
      !relative.endsWith(".map")
    ) {
      if (/\.(safetensors|pt|pth|pkl|pickle)$/i.test(relative)) {
        if (publicModelDownloads.has(relative)) continue;
        throw new Error(`Unapproved model or serialized weights in build output: ${relative}`);
      }
      files.push(relative);
    }
  }
  return files;
}

const allFiles = (await listFiles(outputDir)).sort();
if (
  !allFiles.includes("index.html") ||
  !allFiles.includes("research/index.html") ||
  !allFiles.includes("evidence/index.html") ||
  !allFiles.includes("labs/index.html") ||
  !allFiles.includes("math/index.html") ||
  !allFiles.includes("legal/index.html") ||
  !allFiles.includes("site-theme.css") ||
  !allFiles.includes("manifest.webmanifest") ||
  !allFiles.includes("apple-touch-icon.png")
) {
  throw new Error("The offline app shell is missing a reader page, manifest, or iPhone icon.");
}
if (!allFiles.some((file) => /^assets\/(?:offline-inference-worker|public-bpe-comparison-worker)-[^/]+\.js$/.test(file))) {
  throw new Error("The local inference worker is missing from the production build.");
}

const html = await readFile(path.join(outputDir, "index.html"), "utf8");
const moduleScriptStart = html.indexOf('<script type="module"');
const rootOpenStart = html.indexOf('<div id="root">');
const rootContentStart = rootOpenStart < 0 ? -1 : rootOpenStart + '<div id="root">'.length;
const bodyEnd = html.indexOf("</body>");
const rootCloseStart =
  bodyEnd < 0 ? -1 : html.lastIndexOf("</div>", bodyEnd);
if (
  rootContentStart < 0 ||
  rootCloseStart < rootContentStart ||
  moduleScriptStart < 0
) {
  throw new Error("The built homepage root and module entry point could not be located.");
}
let landingTemplate = await readFile(landingTemplatePath, "utf8");
if (configuredBasePath) {
  landingTemplate = landingTemplate.replace(
    /\b(href|src|action|poster)="\/(?!\/)([^"]*)"/g,
    (_, attribute, urlPath) => `${attribute}="${configuredBasePath}/${urlPath}"`,
  );
}
const journeyCopyByLocale = JSON.parse(
  await readFile(path.join(siteDir, "src/content/learn-journey-copy.json"), "utf8"),
);
const staticResearchCopy = journeyCopyByLocale["en-GB"].copy;
const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
for (const [marker, value] of [
  ["<!-- ARCHON_RESEARCH_QUESTION -->", staticResearchCopy.researchQuestion],
  ["<!-- ARCHON_RESEARCH_HYPOTHESIS_LABEL -->", staticResearchCopy.researchHypothesisLabel],
  ["<!-- ARCHON_RESEARCH_HYPOTHESIS -->", staticResearchCopy.researchHypothesis],
]) {
  if (landingTemplate.split(marker).length !== 2) {
    throw new Error(`Static homepage must contain exactly one ${marker} marker.`);
  }
  landingTemplate = landingTemplate.replace(marker, escapeHtml(value));
}
const explainerCopySource = await readFile(
  path.join(siteDir, "src/components/project-explainer-copy.ts"),
  "utf8",
);
const compiledExplainerCopy = ts.transpile(explainerCopySource, {
  module: ts.ModuleKind.CommonJS,
  target: ts.ScriptTarget.ES2022,
});
const loadedExplainerCopy = { exports: {} };
new Function("exports", "require", "module", compiledExplainerCopy)(
  loadedExplainerCopy.exports,
  () => {
    throw new Error("Static glossary copy must not load runtime dependencies.");
  },
  loadedExplainerCopy,
);
const baseGlossary = loadedExplainerCopy.exports
  .getProjectExplainerCopy("en-GB")
  .glossary;
const baseGlossaryIds = [
  "model",
  "training",
  "prompt",
  "inference",
  "checkpoint",
  "seed",
  "held-out-test-pair",
  "validation-set",
  "token",
  "utf-8-byte",
  "eos",
  "archon",
  "archon-llm",
  "anchor",
  "mathcore",
  "proofgate",
  "ledger",
  "g4lo",
  "morgan",
  "independent-quantized-model",
  "blt",
];
if (baseGlossary.length !== baseGlossaryIds.length) {
  throw new Error("Static homepage and interactive glossary term counts do not match.");
}
const staticGlossary = [
  ...baseGlossary.map((entry, index) => ({
    id: baseGlossaryIds[index],
    ...entry,
  })),
  ...journeyCopyByLocale["en-GB"].extraGlossary,
];
const journeyMarker = "<!-- ARCHON_LEARN_JOURNEY_STATIC -->";
if (landingTemplate.split(journeyMarker).length !== 2) {
  throw new Error("Static homepage must contain exactly one learning journey marker.");
}
landingTemplate = landingTemplate.replace(
  journeyMarker,
  renderLearnJourneyStatic(journeyCopyByLocale["en-GB"], staticGlossary),
);
const landingDocument = `${html.slice(0, rootContentStart)}\n${landingTemplate}\n${html.slice(rootCloseStart)}`;
if (!landingDocument.includes("</body>")) {
  throw new Error("The built homepage body could not be located for local search enhancement.");
}
const enhancedLandingDocument = landingDocument.replace(
  "</body>",
  '  <script src="site-search.js" defer></script>\n</body>',
);
await writeFile(path.join(outputDir, "index.html"), enhancedLandingDocument, "utf8");
const homepageHtml = await readFile(path.join(outputDir, "index.html"), "utf8");
const builtStyles = homepageHtml.match(/<link[^>]+rel="stylesheet"[^>]*>/g) ?? [];
const builtScripts = homepageHtml.match(/<script[^>]+type="module"[^>]*><\/script>/g) ?? [];
if (builtScripts.length === 0) {
  throw new Error("The built application entry point is missing.");
}
const builtAppAssets = [
  ...builtStyles.filter((tag) => !/href="[^"]*site-theme\.css"/.test(tag)),
  ...builtScripts,
].join("\n    ");
for (const route of ["research", "evidence", "labs"]) {
  const routePath = path.join(outputDir, route, "index.html");
  const routeHtml = await readFile(routePath, "utf8");
  if (!routeHtml.includes("<!-- ARCHON_BUILD_ASSETS -->")) {
    throw new Error(`The static ${route} page is missing its build asset marker.`);
  }
  const routeAssets = `${builtAppAssets}\n    <link rel="stylesheet" href="../site-search.css">\n    <script src="../site-shell.js" defer></script>\n    <script src="../site-search.js" defer></script>`;
  await writeFile(routePath, routeHtml.replace("<!-- ARCHON_BUILD_ASSETS -->", routeAssets), "utf8");
}
const mathRoutePath = path.join(outputDir, "math", "index.html");
let mathRouteHtml = await readFile(mathRoutePath, "utf8");
const sharedThemeCss = await readFile(path.join(siteDir, "public", "site-theme.css"), "utf8");
const searchScript = (await readFile(path.join(siteDir, "public", "site-search.js"), "utf8"))
  .replace(/<\/script/gi, "<\\/script");
const shellScript = (await readFile(path.join(siteDir, "public", "site-shell.js"), "utf8"))
  .replace(/<\/script/gi, "<\\/script");
if (!mathRouteHtml.includes("</head>") || mathRouteHtml.includes("data-shared-site-theme")) {
  throw new Error("The static Math guide cannot accept the shared theme stylesheet.");
}
mathRouteHtml = mathRouteHtml.replace(
  "</head>",
  `  <style data-shared-site-theme>\n${sharedThemeCss}\n  </style>\n</head>`,
);
const inlineEnhancements = `\n    <script>${shellScript}</script>\n    <script data-search-index="../site-search-index.json">${searchScript}</script>\n`;
if (!mathRouteHtml.includes("</body>") || mathRouteHtml.includes("data-search-index=")) {
  throw new Error("The static Math guide cannot accept its inline local enhancements.");
}
mathRouteHtml = mathRouteHtml.replace("</body>", `${inlineEnhancements}  </body>`);
await writeFile(mathRoutePath, mathRouteHtml, "utf8");
if (
  !/href="[^"]*manifest\.webmanifest"/.test(homepageHtml) ||
  !/href="[^"]*favicon\.svg"/.test(homepageHtml) ||
  !/href="[^"]*apple-touch-icon\.png"/.test(homepageHtml)
) {
  throw new Error("The manifest or icon URL is malformed for the configured base path.");
}
const referencedAppAssets = [
  ...homepageHtml.matchAll(/(?:src|href)="[^"]*\/assets\/([^"/]+)"/g),
].map((match) => `assets/${match[1]}`);
const coreReaderFiles = [
  "index.html",
  "research/index.html",
  "evidence/index.html",
  "labs/index.html",
  "math/index.html",
  "manifest.webmanifest",
  "apple-touch-icon.png",
  "favicon.svg",
  "build-info.json",
  "site-search.css",
  "site-search.js",
  "site-search-index.json",
  "site-shell.js",
  "site-theme.css",
  "legal/index.html",
  "models/archon-bpe-manifest.json",
  "assets/runway-msc-bigfoot-decal-144.webp",
  "assets/december-update-bigfoot.webp",
  "images/brand/Morgan-Moth-Still.webp",
  ...referencedAppAssets,
];
const files = [...new Set(coreReaderFiles)].sort();
for (const file of files) {
  if (!allFiles.includes(file)) {
    throw new Error(`The static reader shell references a missing file: ${file}`);
  }
}
const artifactManifestPath = path.join(outputDir, "artifact-manifest.json");
const artifactManifestFiles = [
  ...new Set([
    ...(await listFiles(outputDir)),
    "models/archon-bpe-reference-f32.safetensors",
    "models/archon-bpe-experimental-int8-rowwise.safetensors",
  ]),
]
  .filter((file) => file !== "artifact-manifest.json")
  .sort();
const artifactManifestEntries = {};
for (const file of artifactManifestFiles) {
  const content = await readFile(path.join(outputDir, file));
  artifactManifestEntries[file] = {
    bytes: content.byteLength,
    sha256: createHash("sha256").update(content).digest("hex"),
  };
}
await writeFile(
  artifactManifestPath,
  `${JSON.stringify(
    {
      schema: "archon-site-artifact-manifest.v1",
      build: buildInfo,
      selfHashOmitted: true,
      files: artifactManifestEntries,
    },
    null,
    2,
  )}\n`,
  "utf8",
);
const entries = await Promise.all(
  allFiles.map(async (file) => {
    const content = await readFile(path.join(outputDir, file));
    return `${file}:${createHash("sha256").update(content).digest("hex")}`;
  }),
);
const version = createHash("sha256").update(entries.join("\n")).digest("hex");
await writeFile(
  manifestPath,
  `${JSON.stringify({ version, files }, null, 2)}\n`,
  "utf8",
);

const serviceWorker = await readFile(serviceWorkerPath, "utf8");
if (!serviceWorker.includes("__ARCHON_CACHE_VERSION__")) {
  throw new Error("The service-worker cache-version placeholder is missing.");
}
await writeFile(
  serviceWorkerPath,
  serviceWorker.replaceAll("__ARCHON_CACHE_VERSION__", version),
  "utf8",
);

console.log(
  `Precached ${files.length} reader-shell files; optional lab chunks cache only when fetched, and model weights stay out of automatic caching.`,
);

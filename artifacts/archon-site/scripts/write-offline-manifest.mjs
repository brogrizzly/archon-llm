import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(siteDir, "../..");
const outputDir = path.join(siteDir, "dist", "public");
const serviceWorkerPath = path.join(outputDir, "service-worker.js");
const manifestPath = path.join(outputDir, "precache-manifest.json");
const buildInfoPath = path.join(outputDir, "build-info.json");
const publicModelDownloads = new Set([
  "models/archon-bpe-reference-f32.safetensors",
  "models/archon-bpe-experimental-int8-rowwise.safetensors",
]);

const packageInfo = JSON.parse(
  await readFile(path.join(siteDir, "package.json"), "utf8"),
);
let commit = "unavailable";
try {
  commit = execFileSync("git", ["rev-parse", "--short=12", "HEAD"], {
    cwd: workspaceRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
  const dirty = execFileSync("git", ["status", "--porcelain"], {
    cwd: workspaceRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
  if (dirty) commit = `${commit}-working-tree`;
} catch {
  // A source archive without Git metadata still gets an explicit unavailable marker.
}
await writeFile(
  buildInfoPath,
  `${JSON.stringify({ version: packageInfo.version, commit }, null, 2)}\n`,
  "utf8",
);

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

const files = (await listFiles(outputDir)).sort();
if (
  !files.includes("index.html") ||
  !files.includes("manifest.webmanifest") ||
  !files.includes("apple-touch-icon.png")
) {
  throw new Error("The offline app shell is missing its page, manifest, or iPhone icon.");
}
if (!files.some((file) => /^assets\/offline-inference-worker-[^/]+\.js$/.test(file))) {
  throw new Error("The local inference worker is missing from the offline app shell.");
}

const entries = await Promise.all(
  files.map(async (file) => {
    const content = await readFile(path.join(outputDir, file));
    return `${file}:${createHash("sha256").update(content).digest("hex")}`;
  }),
);
const version = createHash("sha256").update(entries.join("\n")).digest("hex");
const html = await readFile(path.join(outputDir, "index.html"), "utf8");
if (
  !/href="[^"]*manifest\.webmanifest"/.test(html) ||
  !/href="[^"]*favicon\.svg"/.test(html) ||
  !/href="[^"]*apple-touch-icon\.png"/.test(html)
) {
  throw new Error("The manifest or icon URL is malformed for the configured base path.");
}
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
  `Wrote offline app manifest for ${files.length} first-party files; model weights stay out of automatic caching.`,
);

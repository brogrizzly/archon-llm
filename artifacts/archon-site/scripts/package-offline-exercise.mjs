import { createHash } from "node:crypto";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.resolve(site, "../..");
const built = path.join(site, "dist/public");
const downloads = path.join(site, "public/downloads");
const output = path.join(downloads, "archon-offline-exercise.zip");
const pins = JSON.parse(
  await readFile(path.join(built, "models/archon-bpe-manifest.json"), "utf8"),
);
for (const record of Object.values(pins.files)) {
  const content = await readFile(path.join(built, "models", record.file));
  if (
    content.length !== record.bytes ||
    createHash("sha256").update(content).digest("hex") !== record.sha256
  ) {
    throw new Error(`Built model download failed verification: ${record.file}`);
  }
}
const precache = JSON.parse(await readFile(path.join(built, "precache-manifest.json"), "utf8"));
if (precache.files.some((file) => /\.(safetensors|zip)$/.test(file))) {
  throw new Error("Large manual downloads must not be automatically cached.");
}
if (!(await readFile(path.join(built, "index.html"), "utf8")).includes('src="/assets/')) {
  throw new Error("Build the package for root hosting with BASE_PATH=/.");
}
// Include only the static first-party app shell and the two approved public files.
const allowed = new Set([
  ...precache.files,
  "service-worker.js",
  "precache-manifest.json",
  ...Object.values(pins.files).map((record) => `models/${record.file}`),
]);
for (const name of await readdir(path.join(built, "models"))) {
  if (!allowed.has(`models/${name}`)) throw new Error(`Unapproved model file: ${name}`);
}
await mkdir(downloads, { recursive: true });
const instructions = `Archon experimental offline exercise

This archive contains the built static website, its fixed local JavaScript
runtime, and ONLY the public CC0 94,528-parameter BPE pilot's F32 and
experimental row-wise INT8 files. Private seed-11 weights are not included.

This is a web exercise, NOT an iOS app package. Opening index.html from the
iPhone Files preview is not a supported installation method.

Reproduce a desktop host check:
  unzip archon-offline-exercise.zip -d archon-offline-exercise
  cd archon-offline-exercise
  python3 -m http.server 8000 --bind 127.0.0.1
  Open http://localhost:8000/#g4lo-math

For a physical iPhone, an owner must first serve this folder at the root of a
trusted HTTPS origin. No publishing is performed by downloading this archive.
In Safari, save both model files to Files. Use Share > Add to Home Screen,
wait until the page reports its offline shell is ready, then launch it once
online. Switch to airplane mode, relaunch the installed shell, reselect both
local model files, load them, and tap Compare model outputs. If any step fails,
record the failure; do not claim offline installation passed.

The public model text is poor/repetitive. It is not a reliable maths answer.
The independent calculator defaults to x=3 metres,y=4 metres, denominator5.
All fixture scales are1; t,d,a,e are fixed at0. Zero movement is a no-op.
The full G4LO numerator, Pi, and execution semantics remain unresolved.

The other hosted demos require the separate API and may be unavailable.
The local G4LO comparison has no remote model fallback or telemetry.
Weights are excluded from the service-worker cache; select local files again
after a reload. Only deliberate user actions load or run these weights.
No physical-iPhone speed, heat, battery life or energy saving is proven.
`;
const result = spawnSync(
  path.join(root, ".pythonlibs/bin/python"),
  ["-c", `
import json, pathlib, sys, zipfile
config = json.load(sys.stdin)
base = pathlib.Path(config["built"])
with zipfile.ZipFile(config["output"], "w", zipfile.ZIP_DEFLATED) as archive:
    for name in sorted(config["files"]):
        archive.write(base / name, name)
    archive.writestr("START-HERE.txt", config["instructions"])
with zipfile.ZipFile(config["output"]) as archive:
    assert archive.testzip() is None, "ZIP integrity failed"
    assert set(archive.namelist()) == set(config["files"]) | {"START-HERE.txt"}
`],
  {
    input: JSON.stringify({ built, output, files: [...allowed], instructions }),
    encoding: "utf8",
  },
);
if (result.status !== 0) throw new Error(result.stderr || "Offline package failed.");
const content = await readFile(output);
const builtDownloads = path.join(built, "downloads");
await mkdir(builtDownloads, { recursive: true });
await writeFile(path.join(builtDownloads, path.basename(output)), content);
console.log(JSON.stringify({
  file: path.relative(root, output),
  bytes: content.length,
  sha256: createHash("sha256").update(content).digest("hex"),
  fileCount: allowed.size + 1,
  zipIntegrity: "passed",
  physicalIphoneInstallation: "not tested",
}, null, 2));

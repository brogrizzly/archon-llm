import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { getSiteBuildPlan } from "./site-build-plan.mjs";

const planText = (mode) => getSiteBuildPlan(mode)
  .map(({ command, args }) => `${command} ${args.join(" ")}`)
  .join("\n");

const portalPlan = planText("portal");
assert.match(portalPlan, /verify-public-model-assets\.mjs/);
assert.match(portalPlan, /vite build/);
assert.match(portalPlan, /render-december-review-archive\.mjs/);
assert.match(portalPlan, /write-offline-manifest\.mjs/);
assert.match(portalPlan, /package-offline-exercise\.mjs/);
assert.doesNotMatch(portalPlan, /prepare-public-models\.mjs|archon\.train|inference/i);

const releasePlan = planText("release");
assert.match(releasePlan, /verify-public-model-assets\.mjs/);
assert.doesNotMatch(releasePlan, /prepare-public-models\.mjs|package-offline-exercise\.mjs|archon\.train|inference/i);
assert.match(planText("full"), /prepare-public-models\.mjs/);
assert.deepEqual(
  getSiteBuildPlan("package").map(({ args }) => args.at(-1)),
  ["scripts/package-offline-exercise.mjs"],
);

const packageJson = JSON.parse(await readFile(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../package.json"),
  "utf8",
));
assert.match(packageJson.scripts["build:portal"], /run-site-pipeline\.mjs portal/);
assert.match(packageJson.scripts["build:portal:release"], /run-site-pipeline\.mjs release/);
assert.match(packageJson.scripts.build, /run-site-pipeline\.mjs full/);
assert.match(packageJson.scripts["package:offline"], /run-site-pipeline\.mjs package/);
const artifactToml = await readFile(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.replit-artifact/artifact.toml"),
  "utf8",
);
assert.match(artifactToml, /run build:portal && pnpm --filter @workspace\/archon-site run serve/);
assert.match(artifactToml, /run\", \"build:portal:release/);

const tempDir = await mkdtemp(path.join(os.tmpdir(), "archon-site-build-lock-test-"));
const lockPath = path.join(tempDir, "build.lock");
const eventsPath = path.join(tempDir, "events.txt");
const script = [
  "import { appendFile } from 'node:fs/promises';",
  "await appendFile(process.env.EVENTS_PATH, `start:${process.env.LOCK_TEST_ID}\\n`);",
  "await new Promise((resolve) => setTimeout(resolve, 120));",
  "await appendFile(process.env.EVENTS_PATH, `end:${process.env.LOCK_TEST_ID}\\n`);",
].join("\n");

function runLockProbe(id) {
  const child = spawn(process.env.ARCHON_FLOCK ?? "flock", [
    "--exclusive",
    lockPath,
    process.execPath,
    "--input-type=module",
    "-e",
    script,
  ], {
    env: { ...process.env, EVENTS_PATH: eventsPath, LOCK_TEST_ID: id },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  return new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code !== 0) reject(new Error(`Lock probe ${id} failed (${code ?? signal}): ${stderr}`));
      else resolve();
    });
  });
}

try {
  await Promise.all([runLockProbe("A"), runLockProbe("B")]);
  const events = (await readFile(eventsPath, "utf8")).trim().split("\n");
  assert.equal(events.length, 4);
  assert.ok(
    (events[0] === "start:A" && events[1] === "end:A" && events[2] === "start:B" && events[3] === "end:B") ||
    (events[0] === "start:B" && events[1] === "end:B" && events[2] === "start:A" && events[3] === "end:A"),
    `Concurrent builds must not overlap: ${events.join(", ")}`,
  );
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

console.log("Website build plan excludes model export from preview/release modes; concurrent build lock serialized both synthetic probes.");

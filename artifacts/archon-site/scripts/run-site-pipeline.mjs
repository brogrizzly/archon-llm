import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getSiteBuildPlan } from "./site-build-plan.mjs";

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runnerPath = fileURLToPath(import.meta.url);
const lockPath = process.env.ARCHON_SITE_BUILD_LOCK_PATH ??
  path.join(os.tmpdir(), "archon-llm-site-build.lock");
const flock = process.env.ARCHON_FLOCK ?? "flock";
const runLocked = process.argv.includes("--run-locked");
const mode = runLocked
  ? process.argv[process.argv.indexOf("--run-locked") + 1]
  : process.argv[2] ?? "portal";

function run(command, args) {
  console.log(`[site-build] ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    cwd: siteRoot,
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`${command} exited with status ${result.status ?? "unknown"}.`);
  }
}

if (!runLocked) {
  getSiteBuildPlan(mode);
  run(flock, ["--exclusive", lockPath, process.execPath, runnerPath, "--run-locked", mode]);
} else {
  const plan = getSiteBuildPlan(mode);
  console.log(`[site-build] acquired serialized site-build lock; mode=${mode}`);
  for (const step of plan) run(step.command, step.args);
  console.log(`[site-build] completed mode=${mode}`);
}

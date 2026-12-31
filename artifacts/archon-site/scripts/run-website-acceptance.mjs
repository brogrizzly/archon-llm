import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import {
  access,
  mkdir,
  readFile,
  readdir,
  writeFile,
} from "node:fs/promises";
import { constants as fsConstants, createWriteStream } from "node:fs";
import { finished } from "node:stream/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(scriptDir, "..");
const workspaceRoot = path.resolve(packageRoot, "../..");
const manifestPath = path.join(scriptDir, "website-acceptance-manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const packageJson = JSON.parse(
  await readFile(path.join(packageRoot, "package.json"), "utf8"),
);
const runId = `${new Date().toISOString().replaceAll(":", "").replaceAll(".", "")}-${process.pid}`;
const retryArgIndex = process.argv.indexOf("--retry-nonpassing-from");
const retrySourceArgument = retryArgIndex >= 0 ? process.argv[retryArgIndex + 1] : null;
if (retryArgIndex >= 0 && (!retrySourceArgument || retrySourceArgument.startsWith("--"))) {
  throw new Error("--retry-nonpassing-from requires a prior acceptance-results.json path.");
}
const retrySourcePath = retrySourceArgument
  ? path.resolve(workspaceRoot, retrySourceArgument)
  : null;
const retrySourceResults = retrySourcePath
  ? JSON.parse(await readFile(retrySourcePath, "utf8"))
  : null;
const evidenceRoot = path.join(
  workspaceRoot,
  "generated-artifacts",
  "website-acceptance",
  runId,
);
const resultPath = path.join(evidenceRoot, "acceptance-results.json");
const summaryPath = path.join(evidenceRoot, "summary.md");
const previewDir = path.join(evidenceRoot, "preview");
const evidenceReference = (filePath) => path.relative(workspaceRoot, filePath);

function git(args) {
  const result = spawnSync("git", args, {
    cwd: workspaceRoot,
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  return {
    exitCode: result.status,
    stdout: result.stdout.trim(),
    stderr: result.stderr.trim(),
  };
}

function snapshotGit() {
  const status = git(["status", "--porcelain=v1"]);
  return {
    branch: git(["branch", "--show-current"]).stdout,
    head: git(["rev-parse", "HEAD"]).stdout,
    dirty: status.stdout.length > 0,
    status: status.stdout,
  };
}

const retrySourceChecks = (() => {
  if (!retrySourceResults) return null;
  const previousHead = retrySourceResults.branchAndCommitAtStart?.head;
  const currentBranch = git(["branch", "--show-current"]).stdout;
  const currentHead = git(["rev-parse", "HEAD"]).stdout;
  if (!previousHead || retrySourceResults.branchAndCommitAtStart?.branch !== currentBranch) {
    throw new Error("Retry source must come from the same local branch.");
  }
  const isAncestor = git(["merge-base", "--is-ancestor", previousHead, currentHead]);
  const relevantDiff = git([
    "diff",
    "--name-only",
    previousHead,
    currentHead,
    "--",
    "artifacts/archon-site/src",
    "artifacts/archon-site/public",
    "artifacts/archon-site/package.json",
    "artifacts/archon-site/vite.config.ts",
    "artifacts/archon-site/scripts/test-*.mjs",
  ]);
  if (!Array.isArray(retrySourceResults.suiteResults) || !retrySourceResults.gates?.typecheck) {
    throw new Error("Retry source is not a complete acceptance result.");
  }
  const retryMap = new Map(retrySourceResults.suiteResults.map((suite) => [suite.file, suite]));
  const retryFiles = new Set(
    retrySourceResults.suiteResults
      .filter((suite) => ["FAIL", "BLOCKED", "NOT_RUN"].includes(suite.status))
      .map((suite) => suite.file),
  );
  if (retryFiles.size === 0) throw new Error("The prior acceptance run has no nonpassing scripts.");
  const scriptDiff = git([
    "diff",
    "--name-only",
    previousHead,
    currentHead,
    "--",
    "artifacts/archon-site/scripts/test-*.mjs",
  ]);
  const changedScripts = scriptDiff.stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .map((file) => path.basename(file));
  const changedNonRetryScript = changedScripts.find((file) => !retryFiles.has(file));
  if (
    isAncestor.exitCode !== 0 ||
    relevantDiff.exitCode !== 0 ||
    relevantDiff.stdout !== "" ||
    scriptDiff.exitCode !== 0 ||
    changedNonRetryScript
  ) {
    throw new Error("Retry source is not an ancestor with unchanged site inputs and only eligible failed-suite edits.");
  }
  return { retryMap, retryFiles, previousHead, currentHead };
})();

function initialAttemptFor(file) {
  const previous = retrySourceChecks?.retryMap.get(file);
  return previous
    ? {
        runId: retrySourceResults.runId,
        status: previous.status,
        exitCode: previous.exitCode,
        durationMs: previous.durationMs,
        reason: previous.reason ?? null,
        stdoutEvidence: previous.stdoutEvidence ?? null,
        stderrEvidence: previous.stderrEvidence ?? null,
      }
    : null;
}

function hash(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function summarizeCountLines(stdout) {
  const candidates = stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /\d/.test(line))
    .filter((line) =>
      /\b(assertions?|checks?|tests?|routes?|viewports?|locales?|states?|clicks?|deep.?links?|pairs?|tokens?|citations?|questions?|files?|answers?|accuracy|strict|EOS|score|agreement|completed|generation|inference|cache|bytes|MiB|seconds?|ms)\b/i.test(line),
    );

  return candidates.map((line) => {
    const categories = [];
    if (/\b(assertions?|checks?|tests?)\b/i.test(line)) categories.push("assertions-or-checks");
    if (/\b(routes?|viewports?|locales?|states?|clicks?|deep.?links?|menus?)\b/i.test(line)) {
      categories.push("browser-coverage");
    }
    if (/\b(pairs?|tokens?|generation|inference|completed|cache|model|weights?)\b/i.test(line)) {
      categories.push("demo-executions");
    }
    if (/\b(answers?|accuracy|strict|EOS|score|agreement|abstention)\b/i.test(line)) {
      categories.push("research-or-model-scores");
    }
    return { categories, emittedLine: line };
  });
}

function updateTail(previous, chunk, maxBytes = 512 * 1024) {
  const joined = Buffer.concat([previous, chunk]);
  return joined.length <= maxBytes ? joined : joined.subarray(joined.length - maxBytes);
}

function killProcessGroup(child, signal) {
  if (!child.pid) return;
  try {
    if (process.platform !== "win32") process.kill(-child.pid, signal);
    else child.kill(signal);
  } catch {
    try {
      child.kill(signal);
    } catch {
      // The process may already have exited.
    }
  }
}

async function runCommand({
  id,
  command,
  args,
  cwd = packageRoot,
  env = process.env,
  timeoutMs,
  outputDir = evidenceRoot,
}) {
  const stdoutPath = path.join(outputDir, `${id}.stdout.log`);
  const stderrPath = path.join(outputDir, `${id}.stderr.log`);
  const stdoutFile = createWriteStream(stdoutPath, { flags: "w" });
  const stderrFile = createWriteStream(stderrPath, { flags: "w" });
  const startedAt = new Date().toISOString();
  const started = Date.now();
  let stdoutTail = Buffer.alloc(0);
  let stderrTail = Buffer.alloc(0);
  let timedOut = false;
  let spawnError = null;

  const child = spawn(command, args, {
    cwd,
    env,
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => {
    stdoutFile.write(chunk);
    stdoutTail = updateTail(stdoutTail, chunk);
  });
  child.stderr.on("data", (chunk) => {
    stderrFile.write(chunk);
    stderrTail = updateTail(stderrTail, chunk);
  });

  let killTimer = null;
  const timeout = setTimeout(() => {
    timedOut = true;
    killProcessGroup(child, "SIGTERM");
    killTimer = setTimeout(() => killProcessGroup(child, "SIGKILL"), 3000);
  }, timeoutMs);

  const exit = await new Promise((resolve) => {
    child.once("error", (error) => {
      spawnError = error.message;
      resolve({ code: null, signal: null });
    });
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  clearTimeout(timeout);
  if (killTimer) clearTimeout(killTimer);
  stdoutFile.end();
  stderrFile.end();
  await Promise.all([finished(stdoutFile), finished(stderrFile)]);

  const stdoutText = stdoutTail.toString("utf8");
  const stderrText = stderrTail.toString("utf8");
  const completeStdout = await readFile(stdoutPath, "utf8");
  return {
    id,
    command: [command, ...args].join(" "),
    cwd: path.relative(workspaceRoot, cwd) || ".",
    startedAt,
    finishedAt: new Date().toISOString(),
    durationMs: Date.now() - started,
    timeoutMs,
    status: !timedOut && exit.code === 0 ? "PASS" : "FAIL",
    exitCode: exit.code,
    signal: exit.signal,
    timedOut,
    spawnError,
    stdoutEvidence: evidenceReference(stdoutPath),
    stderrEvidence: evidenceReference(stderrPath),
    stdoutTailTruncated: stdoutTail.length >= 512 * 1024,
    stderrTailTruncated: stderrTail.length >= 512 * 1024,
    emittedCountLines: summarizeCountLines(completeStdout),
    stdoutTail: stdoutText,
    stderrTail: stderrText,
  };
}

async function reservePort() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  const address = probe.address();
  if (!address || typeof address === "string") throw new Error("Could not reserve a local preview port.");
  const port = address.port;
  await new Promise((resolve, reject) =>
    probe.close((error) => error ? reject(error) : resolve()),
  );
  return port;
}

async function startPreviewServer(buildInfoExpected) {
  const port = await reservePort();
  const stdoutPath = path.join(previewDir, "server.stdout.log");
  const stderrPath = path.join(previewDir, "server.stderr.log");
  const stdoutFile = createWriteStream(stdoutPath, { flags: "w" });
  const stderrFile = createWriteStream(stderrPath, { flags: "w" });
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: packageRoot,
    env: { ...process.env, PORT: String(port) },
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.pipe(stdoutFile);
  child.stderr.pipe(stderrFile);
  const baseUrl = `http://127.0.0.1:${port}`;
  const started = Date.now();
  let readyResponse = null;
  let readyInfo = null;
  let lastError = null;

  while (Date.now() - started < manifest.timeoutsMs.previewReady) {
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(`${baseUrl}/build-info.json`, {
        signal: AbortSignal.timeout(2000),
      });
      if (response.ok) {
        const info = await response.json();
        if (info.identity === buildInfoExpected.identity) {
          readyResponse = response;
          readyInfo = info;
          break;
        }
        lastError = `Preview build identity mismatch: ${info.identity}`;
      } else {
        lastError = `Preview readiness returned HTTP ${response.status}`;
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  const ready = Boolean(readyResponse && readyInfo);
  return {
    child,
    baseUrl,
    ready,
    status: ready ? "PASS" : "FAIL",
    durationMs: Date.now() - started,
    httpStatus: readyResponse?.status ?? null,
    buildIdentity: readyInfo?.identity ?? null,
    buildCommit: readyInfo?.commitSha ?? null,
    lastError,
    stdoutEvidence: evidenceReference(stdoutPath),
    stderrEvidence: evidenceReference(stderrPath),
    async stop() {
      if (child.exitCode !== null || child.signalCode !== null) {
        stdoutFile.end();
        stderrFile.end();
        await Promise.allSettled([finished(stdoutFile), finished(stderrFile)]);
        return;
      }
      killProcessGroup(child, "SIGTERM");
      const stopped = await Promise.race([
        new Promise((resolve) => child.once("close", () => resolve(true))),
        new Promise((resolve) => setTimeout(() => resolve(false), 3000)),
      ]);
      if (!stopped) {
        killProcessGroup(child, "SIGKILL");
        await Promise.race([
          new Promise((resolve) => child.once("close", resolve)),
          new Promise((resolve) => setTimeout(resolve, 1000)),
        ]);
      }
      stdoutFile.end();
      stderrFile.end();
      await Promise.allSettled([finished(stdoutFile), finished(stderrFile)]);
    },
  };
}

function parseDefaultSuiteChain() {
  return [...(packageJson.scripts.test ?? "").matchAll(/scripts\/(test-[\w-]+\.mjs)/g)]
    .map((match) => match[1]);
}

function inventoryProblems(discovered, manifestSuiteFiles) {
  const problems = [];
  const chain = parseDefaultSuiteChain();
  if (JSON.stringify(chain) !== JSON.stringify(manifest.defaultTestScripts)) {
    problems.push("Manifest default suite order does not match package.json test.");
  }
  if (new Set(chain).size !== chain.length) {
    problems.push("The default test chain contains duplicate script paths.");
  }
  if (new Set(manifestSuiteFiles).size !== manifestSuiteFiles.length) {
    problems.push("The acceptance manifest contains duplicate suite paths.");
  }
  const missing = manifestSuiteFiles.filter((file) => !discovered.includes(file));
  const unexpected = discovered.filter((file) => !manifestSuiteFiles.includes(file));
  if (missing.length) problems.push(`Manifest entries missing from disk: ${missing.join(", ")}`);
  if (unexpected.length) problems.push(`Unregistered test scripts: ${unexpected.join(", ")}`);
  if (packageJson.scripts["test:research-questions-browser"] !==
      "node scripts/test-research-questions-browser.mjs") {
    problems.push("The Research questions browser suite is not registered as a direct package script.");
  }
  if (packageJson.scripts["test:acceptance"] !==
      "node scripts/run-website-acceptance.mjs") {
    problems.push("The website acceptance runner is not registered as a direct package script.");
  }
  const compositeAliases = Object.entries(packageJson.scripts)
    .filter(([name, command]) => /^test(?::|$)/.test(name) && command.includes("&&"))
    .map(([name]) => name);
  if (JSON.stringify(compositeAliases) !== JSON.stringify(manifest.compositeAliasesNotInvoked)) {
    problems.push("The manifest composite-alias list does not match package.json.");
  }
  return { problems, chain, missing, unexpected };
}

function prerequisiteBlock(entry, buildReady, previewReady, weightsReady) {
  if (entry.requires.includes("reused-build") && !buildReady) {
    return "The verified reused portal build is unavailable or no longer matches source.";
  }
  if (entry.requires.includes("preview") && !previewReady) {
    return "The isolated temporary preview server did not become ready.";
  }
  if (entry.requires.includes("verified-public-weights") && !weightsReady) {
    return "Pinned public browser model files failed a read-only hash/size check.";
  }
  return null;
}

const runStartedAt = new Date().toISOString();
const runGitStart = snapshotGit();
const discoveredScripts = (await readdir(scriptDir))
  .filter((file) => /^test-.*\.mjs$/.test(file))
  .sort();
const defaultFromPackage = parseDefaultSuiteChain();
const additional = manifest.additionalTestScripts;
const manifestSuiteFiles = [
  ...manifest.defaultTestScripts,
  ...additional.map((suite) => suite.file),
];
const inventory = inventoryProblems(discoveredScripts, manifestSuiteFiles);
if (process.argv.includes("--plan")) {
  console.log(JSON.stringify({
    mode: "plan-only",
    defaultSuiteCount: defaultFromPackage.length,
    discoveredUniqueScriptCount: discoveredScripts.length,
    additionalSuiteCount: additional.length,
    manifestSuiteCount: manifestSuiteFiles.length,
    inventoryProblems: inventory.problems,
    order: [...manifest.defaultTestScripts, ...additional.map(({ file }) => file)],
    gates: ["typecheck", "clean current/descendant build verification", "isolated preview start/readiness"],
    suiteExecution: "serial; each listed file invoked directly once; failures do not short-circuit later scripts",
  }, null, 2));
  process.exit(0);
}

await mkdir(previewDir, { recursive: true });
const result = {
  schemaVersion: 1,
  runId,
  mode: retrySourceResults ? "retry-nonpassing-suites-only" : "full-serial-acceptance",
  startedAt: runStartedAt,
  finishedAt: null,
  branchAndCommitAtStart: runGitStart,
  branchAndCommitAtEnd: null,
  initialRun: retrySourceResults
    ? {
        runId: retrySourceResults.runId,
        evidence: evidenceReference(retrySourcePath),
        counts: retrySourceResults.counts,
        retryableSuites: [...retrySourceChecks.retryFiles],
      }
    : null,
  source: {
    packageRoot: path.relative(workspaceRoot, packageRoot),
    manifest: path.relative(workspaceRoot, manifestPath),
    runner: path.relative(workspaceRoot, fileURLToPath(import.meta.url)),
    defaultPackageTestCount: defaultFromPackage.length,
    uniqueTestFileCount: discoveredScripts.length,
    manifestSuiteCount: manifestSuiteFiles.length,
    additionalSuiteCount: additional.length,
    compositeAliasesNotInvoked: manifest.compositeAliasesNotInvoked,
  },
  inventory,
  gates: {
    typecheck: null,
    portalBuild: null,
    previewServer: null,
    previewReadiness: null,
    publicWeights: null,
  },
  suiteResults: [],
  counts: null,
  status: "RUNNING",
  evidenceRoot: evidenceReference(evidenceRoot),
};

await mkdir(evidenceRoot, { recursive: true });
await writeFile(
  path.join(evidenceRoot, "inventory.json"),
  `${JSON.stringify({
    discoveredScripts,
    defaultFromPackage,
    manifestSuiteFiles,
    additionalSuiteFiles: additional.map(({ file }) => file),
    inventoryProblems: inventory.problems,
  }, null, 2)}\n`,
);

if (["PASS", "REUSED_PRIOR_PASS"].includes(retrySourceResults?.gates.typecheck.status)) {
  result.gates.typecheck = {
    status: "REUSED_PRIOR_PASS",
    command: retrySourceResults.gates.typecheck.command,
    sourceRunId: retrySourceResults.runId,
    sourceEvidence:
      retrySourceResults.gates.typecheck.stdoutEvidence ??
      retrySourceResults.gates.typecheck.sourceEvidence ??
      null,
    reason: "Site and test inputs are unchanged since the recorded passing typecheck.",
  };
} else {
  result.gates.typecheck = await runCommand({
    id: "00-typecheck",
    command: "pnpm",
    args: ["--filter", "@workspace/archon-site", "run", "typecheck"],
    cwd: workspaceRoot,
    timeoutMs: manifest.timeoutsMs.typecheck,
  });
}

let buildReady = false;
let buildInfo = null;
let buildReason = null;
let weightInfo = null;
let buildVerification = "NONE";
try {
  const buildInfoFile = path.join(packageRoot, "dist/public/build-info.json");
  buildInfo = JSON.parse(await readFile(buildInfoFile, "utf8"));
  const candidateBuildCommit = buildInfo.commitSha;
  const currentHead = git(["rev-parse", "HEAD"]).stdout;
  const pinnedBaselineAncestor = candidateBuildCommit
    ? git(["merge-base", "--is-ancestor", manifest.reusedBuild.commit, candidateBuildCommit])
    : { exitCode: 1 };
  const candidateAncestorOfHead = candidateBuildCommit
    ? git(["merge-base", "--is-ancestor", candidateBuildCommit, currentHead])
    : { exitCode: 1 };
  const buildSourceDiff = candidateBuildCommit
    ? git([
        "diff",
        "--quiet",
        candidateBuildCommit,
        currentHead,
        "--",
        ...manifest.reusedBuild.sourcePaths,
      ])
    : { exitCode: 1 };
  const currentAppPathStatus = git([
    "status",
    "--porcelain=v1",
    "--",
    ...manifest.reusedBuild.sourcePaths,
  ]);
  const weightsManifestBytes = await readFile(
    path.join(packageRoot, "public/models/archon-bpe-manifest.json"),
  );
  const weightsManifest = JSON.parse(weightsManifestBytes.toString("utf8"));
  const referencePath = path.join(packageRoot, "public/models/archon-bpe-reference-f32.safetensors");
  const quantizedPath = path.join(packageRoot, "public/models/archon-bpe-experimental-int8-rowwise.safetensors");
  const [referenceBytes, quantizedBytes] = await Promise.all([
    readFile(referencePath),
    readFile(quantizedPath),
  ]);
  const refExpected = weightsManifest.files.reference;
  const quantExpected = weightsManifest.files.quantized;
  const weightsMatch =
    referenceBytes.byteLength === refExpected.bytes &&
    hash(referenceBytes) === refExpected.sha256 &&
    quantizedBytes.byteLength === quantExpected.bytes &&
    hash(quantizedBytes) === quantExpected.sha256 &&
    buildInfo.inputHashes?.referenceBundleSha256 === refExpected.sha256 &&
    buildInfo.inputHashes?.int8StoredBundleSha256 === quantExpected.sha256 &&
    buildInfo.inputHashes?.sourceCheckpointSha256 === weightsManifest.source_checkpoint_sha256 &&
    buildInfo.inputHashes?.tokenizerSha256 === weightsManifest.tokenizer_sha256 &&
    buildInfo.inputHashes?.modelManifestSha256 === hash(weightsManifestBytes);
  weightInfo = {
    status: weightsMatch ? "PASS" : "FAIL",
    reference: { bytes: referenceBytes.byteLength, sha256: hash(referenceBytes) },
    int8Stored: { bytes: quantizedBytes.byteLength, sha256: hash(quantizedBytes) },
    manifestMatchesBuild: buildInfo.inputHashes?.modelManifestSha256 === hash(weightsManifestBytes),
  };
  result.gates.publicWeights = weightInfo;
  const baselineBuildMatches =
    buildInfo.identity === manifest.reusedBuild.identity &&
    candidateBuildCommit === manifest.reusedBuild.commit;
  const cleanDescendantBuildMatches =
    manifest.reusedBuild.allowCleanDescendantBuild === true &&
    pinnedBaselineAncestor.exitCode === 0 &&
    candidateAncestorOfHead.exitCode === 0 &&
    buildSourceDiff.exitCode === 0 &&
    buildInfo.identity === `${candidateBuildCommit.slice(0, 12)}-clean`;
  buildVerification = baselineBuildMatches
    ? "PINNED_BASELINE"
    : cleanDescendantBuildMatches
      ? "CLEAN_DESCENDANT"
      : "NONE";
  buildReady =
    (baselineBuildMatches || cleanDescendantBuildMatches) &&
    candidateAncestorOfHead.exitCode === 0 &&
    buildSourceDiff.exitCode === 0 &&
    currentAppPathStatus.stdout === "" &&
    buildInfo.workingTreeDirty === false &&
    weightsMatch;
  if (!buildReady) {
    buildReason = "The existing build is not the pinned baseline or a clean descendant with unchanged current app sources and verified public inputs.";
  }
} catch (error) {
  buildReason = error instanceof Error ? error.message : String(error);
}

result.gates.portalBuild = {
  status: buildReady ? "REUSED_VERIFIED" : "BLOCKED",
  invokedThisRun: false,
  command: manifest.reusedBuild.command,
  exitCode: null,
  durationMs: null,
  reusedBuildIdentity: buildInfo?.identity ?? null,
  reusedBuildCommit: buildInfo?.commitSha ?? null,
  verificationBasis: buildVerification,
  baselineBuildEvidence: manifest.reusedBuild.evidence,
  reason: buildReady
    ? "Reused the prior successful, clean portal build after confirming app source and public input hashes are unchanged. No rebuild was run against the active preview's shared dist directory."
    : buildReason,
};

let preview = null;
if (buildReady) {
  try {
    preview = await startPreviewServer(buildInfo);
    result.gates.previewServer = {
      status: preview.ready ? "PASS" : "FAIL",
      command: `node server.mjs (temporary PORT; isolated from the managed preview server)`,
      durationMs: preview.durationMs,
      port: new URL(preview.baseUrl).port,
      stdoutEvidence: preview.stdoutEvidence,
      stderrEvidence: preview.stderrEvidence,
      error: preview.ready ? null : preview.lastError,
    };
    result.gates.previewReadiness = {
      status: preview.ready ? "PASS" : "FAIL",
      command: `GET ${preview.baseUrl}/build-info.json`,
      httpStatus: preview.httpStatus,
      buildIdentity: preview.buildIdentity,
      buildCommit: preview.buildCommit,
      durationMs: preview.durationMs,
      error: preview.ready ? null : preview.lastError,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    result.gates.previewServer = { status: "FAIL", error: message };
    result.gates.previewReadiness = { status: "BLOCKED", error: message };
  }
} else {
  result.gates.previewServer = {
    status: "BLOCKED",
    reason: "The clean reused portal build did not pass its source and artifact pin checks.",
  };
  result.gates.previewReadiness = { status: "BLOCKED", reason: result.gates.previewServer.reason };
}

const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
let chromiumAvailable = false;
try {
  await access(chromiumPath, fsConstants.X_OK);
  chromiumAvailable = true;
} catch {
  chromiumAvailable = false;
}

const browserEnv = { ...process.env };
delete browserEnv.ARCHON_MATH_ONLY;
if (preview?.ready) {
  browserEnv.ARCHON_PREVIEW_URL = preview.baseUrl;
  browserEnv.ARCHON_WEBGPU_PREVIEW_URL = `${preview.baseUrl}/labs/#webgpu-forward-lab`;
}
browserEnv.CHROMIUM_PATH = chromiumPath;

for (const file of manifest.defaultTestScripts) {
  const id = `${String(result.suiteResults.length + 1).padStart(2, "0")}-${file.replace(/\.mjs$/, "")}`;
  const absolutePath = path.join(scriptDir, file);
  if (retrySourceResults && !retrySourceChecks.retryFiles.has(file)) {
    const prior = retrySourceChecks.retryMap.get(file);
    if (!prior) throw new Error(`The prior acceptance result is missing ${file}.`);
    result.suiteResults.push(prior);
    continue;
  }
  if (!discoveredScripts.includes(file)) {
    result.suiteResults.push({
      file,
      category: "default",
      status: "NOT_RUN",
      exitCode: null,
      durationMs: null,
      reason: "The manifest script is not present in the scripts directory.",
      stdoutEvidence: null,
      stderrEvidence: null,
      emittedCountLines: [],
      initialAttempt: initialAttemptFor(file),
    });
    continue;
  }
  const run = await runCommand({
    id,
    command: process.execPath,
    args: [absolutePath],
    cwd: packageRoot,
    env: process.env,
    timeoutMs: manifest.timeoutsMs.defaultSuite,
  });
  result.suiteResults.push({
    file,
    category: "default",
    ...run,
    initialAttempt: initialAttemptFor(file),
    stdoutTail: undefined,
    stderrTail: undefined,
  });
}

for (const entry of additional) {
  const file = entry.file;
  const id = `${String(result.suiteResults.length + 1).padStart(2, "0")}-${file.replace(/\.mjs$/, "")}`;
  if (retrySourceResults && !retrySourceChecks.retryFiles.has(file)) {
    const prior = retrySourceChecks.retryMap.get(file);
    if (!prior) throw new Error(`The prior acceptance result is missing ${file}.`);
    result.suiteResults.push(prior);
    continue;
  }
  if (!discoveredScripts.includes(file)) {
    result.suiteResults.push({
      file,
      category: entry.kind,
      status: "NOT_RUN",
      exitCode: null,
      durationMs: null,
      reason: "The manifest script is not present in the scripts directory.",
      stdoutEvidence: null,
      stderrEvidence: null,
      emittedCountLines: [],
      initialAttempt: initialAttemptFor(file),
    });
    continue;
  }

  const isBrowser = entry.requires.includes("preview");
  const missingPrerequisite = prerequisiteBlock(
    entry,
    buildReady,
    Boolean(preview?.ready),
    Boolean(weightInfo?.status === "PASS"),
  );
  if (missingPrerequisite) {
    result.suiteResults.push({
      file,
      category: entry.kind,
      status: "BLOCKED",
      exitCode: null,
      durationMs: null,
      reason: missingPrerequisite,
      stdoutEvidence: null,
      stderrEvidence: null,
      emittedCountLines: [],
      initialAttempt: initialAttemptFor(file),
    });
    continue;
  }
  if (isBrowser && !chromiumAvailable) {
    result.suiteResults.push({
      file,
      category: entry.kind,
      status: "BLOCKED",
      exitCode: null,
      durationMs: null,
      reason: `Chromium executable is unavailable at ${chromiumPath}.`,
      stdoutEvidence: null,
      stderrEvidence: null,
      emittedCountLines: [],
      initialAttempt: initialAttemptFor(file),
    });
    continue;
  }

  const run = await runCommand({
    id,
    command: process.execPath,
    args: [path.join(scriptDir, file)],
    cwd: packageRoot,
    env: isBrowser ? browserEnv : process.env,
    timeoutMs: entry.timeoutMs,
  });
  result.suiteResults.push({
    file,
    category: entry.kind,
    ...run,
    initialAttempt: initialAttemptFor(file),
    stdoutTail: undefined,
    stderrTail: undefined,
  });
}

for (const file of inventory.unexpected) {
  if (retrySourceResults && !retrySourceChecks.retryFiles.has(file)) {
    const prior = retrySourceChecks.retryMap.get(file);
    if (!prior) throw new Error(`The prior acceptance result is missing ${file}.`);
    result.suiteResults.push(prior);
    continue;
  }
  result.suiteResults.push({
    file,
    category: "unregistered",
    status: "NOT_RUN",
    exitCode: null,
    durationMs: null,
    reason: "A test script exists on disk but is not registered in the acceptance manifest.",
    stdoutEvidence: null,
    stderrEvidence: null,
    emittedCountLines: [],
    initialAttempt: initialAttemptFor(file),
  });
}

if (preview) await preview.stop();

const statuses = ["PASS", "FAIL", "BLOCKED", "SKIPPED", "NOT_RUN"];
result.counts = Object.fromEntries(
  statuses.map((status) => [
    status,
    result.suiteResults.filter((suite) => suite.status === status).length,
  ]),
);
result.counts.total = result.suiteResults.length;
result.counts.partitionValid =
  statuses.reduce((sum, status) => sum + result.counts[status], 0) === result.counts.total;
result.inventory.actualUniqueFiles = discoveredScripts.length;
result.inventory.actualDefaultScripts = defaultFromPackage.length;
result.inventory.actualAdditionalScripts = Math.max(0, discoveredScripts.length - defaultFromPackage.length);
result.inventory.problems = inventory.problems;
result.branchAndCommitAtEnd = snapshotGit();
result.finishedAt = new Date().toISOString();
result.durationMs = Date.parse(result.finishedAt) - Date.parse(result.startedAt);
result.status =
  result.counts.partitionValid &&
  result.inventory.problems.length === 0 &&
  result.counts.FAIL === 0 &&
  result.counts.BLOCKED === 0 &&
  result.counts.NOT_RUN === 0 &&
    ["PASS", "REUSED_PRIOR_PASS"].includes(result.gates.typecheck.status) &&
  result.gates.portalBuild.status === "REUSED_VERIFIED" &&
  result.gates.previewServer.status === "PASS" &&
  result.gates.previewReadiness.status === "PASS"
    ? "PASS"
    : "ATTENTION";

await writeFile(resultPath, `${JSON.stringify(result, null, 2)}\n`);
const summary = [
  "# Website-only acceptance run",
  "",
  `- Run: \`${runId}\``,
  `- Overall: **${result.status}**`,
  `- Branch / start HEAD: \`${runGitStart.branch}\` / \`${runGitStart.head}\``,
  `- Dirty at start: **${runGitStart.dirty}**`,
  ...(result.initialRun
    ? [`- Initial run: \`${result.initialRun.runId}\`; only previously failed, blocked, or unrun suites were retried.`]
    : []),
  `- Test inventory: ${discoveredScripts.length} unique files; ${defaultFromPackage.length} in package default chain; ${additional.length} additional.`,
  `- Suite partition: ${result.counts.PASS} PASS + ${result.counts.FAIL} FAIL + ${result.counts.BLOCKED} BLOCKED + ${result.counts.SKIPPED} SKIPPED + ${result.counts.NOT_RUN} NOT RUN = ${result.counts.total}; valid=${result.counts.partitionValid}.`,
  `- Typecheck: ${result.gates.typecheck.status} (separate gate).`,
  `- Portal build: ${result.gates.portalBuild.status} (separate gate; invocation not repeated against active shared dist).`,
  `- Temporary preview: ${result.gates.previewServer.status}; readiness: ${result.gates.previewReadiness.status}.`,
  `- Branch / end HEAD: \`${result.branchAndCommitAtEnd.branch}\` / \`${result.branchAndCommitAtEnd.head}\``,
  `- Dirty at end: **${result.branchAndCommitAtEnd.dirty}**`,
  "",
  "## Script results",
  "",
  "| # | Script | Category | Initial | Final | Exit | Duration (ms) | stdout | stderr |",
  "|---:|---|---|---|---|---:|---:|---|---|",
  ...result.suiteResults.map((suite, index) =>
    `| ${index + 1} | \`${suite.file}\` | ${suite.category} | ${suite.initialAttempt?.status ?? (result.initialRun ? suite.status : "—")} | **${suite.status}** | ${suite.exitCode ?? "—"} | ${suite.durationMs ?? "—"} | ${suite.stdoutEvidence ? `\`${suite.stdoutEvidence}\`` : "—"} | ${suite.stderrEvidence ? `\`${suite.stderrEvidence}\`` : "—"} |`,
  ),
  "",
  "Assertion/check counts, browser cases, local demo executions, and research/model scores are retained only as explicitly emitted stdout lines in `acceptance-results.json`; they are not combined with the script-level partition.",
  "",
  `Full results: \`${evidenceReference(resultPath)}\``,
].join("\n");
await writeFile(summaryPath, `${summary}\n`);

console.log(JSON.stringify({
  runId,
  status: result.status,
  inventory: {
    uniqueTestFiles: discoveredScripts.length,
    defaultChain: defaultFromPackage.length,
    additional: additional.length,
    issues: inventory.problems,
  },
  counts: result.counts,
  gates: {
    typecheck: result.gates.typecheck.status,
    portalBuild: result.gates.portalBuild.status,
    previewServer: result.gates.previewServer.status,
    previewReadiness: result.gates.previewReadiness.status,
  },
  evidence: evidenceReference(resultPath),
  summary: evidenceReference(summaryPath),
}, null, 2));

if (result.status !== "PASS") process.exitCode = 1;

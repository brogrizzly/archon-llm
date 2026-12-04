import { access } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const workspaceRoot = path.resolve(siteDirectory, "../..");
const bundledPython = path.join(workspaceRoot, ".pythonlibs/bin/python");
let python = process.env.ARCHON_PYTHON || "python3";

try {
  await access(bundledPython);
  if (!process.env.ARCHON_PYTHON) python = bundledPython;
} catch {
  // Use the explicit ARCHON_PYTHON override or a Python installed by the build environment.
}

const result = spawnSync(
  python,
  ["-m", "archon.export_public_bpe_bundles", "--output-dir", "artifacts/archon-site/public/models"],
  {
    cwd: workspaceRoot,
    stdio: "inherit",
    env: process.env,
  },
);

if (result.error) throw result.error;
if (result.status !== 0) {
  throw new Error(
    `Public BPE model preparation failed with exit status ${result.status ?? "unknown"}.`,
  );
}

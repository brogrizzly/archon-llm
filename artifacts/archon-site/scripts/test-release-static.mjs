import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [landing, research, evidence, math, server, worker, manifestWriter] =
  await Promise.all([
    readFile(path.join(siteDir, "scripts/landing-page-template.html"), "utf8"),
    readFile(path.join(siteDir, "public/research/index.html"), "utf8"),
    readFile(path.join(siteDir, "public/evidence/index.html"), "utf8"),
    readFile(path.join(siteDir, "public/math/index.html"), "utf8"),
    readFile(path.join(siteDir, "server.mjs"), "utf8"),
    readFile(path.join(siteDir, "public/service-worker.js"), "utf8"),
    readFile(path.join(siteDir, "scripts/write-offline-manifest.mjs"), "utf8"),
  ]);

assert.doesNotMatch(landing, /<script\b/i, "the static homepage reader must not need JavaScript");
assert.match(landing, /href="\/research\/"/);
assert.match(landing, /href="\/evidence\//);
assert.match(landing, /Intelligence under constraint/);
assert.match(landing, /54,096-parameter count pilot/);
assert.match(landing, /19\/20\* host output agreement/);
assert.match(research, /id="round-01"/);
assert.match(research, /<div id="root">/);
assert.match(research, /rel="icon"[^>]+favicon\.svg/);
assert.match(research, /id="round-07"/);
assert.match(research, /direct-byte baselines, BLT dynamic byte patches/);
assert.match(research, /id="industry-applications"/);
assert.match(research, /Distributed AI networks/);
assert.match(evidence, /id="historical-baseline"/);
assert.match(evidence, /<div id="root">/);
assert.match(evidence, /rel="icon"[^>]+favicon\.svg/);
assert.match(evidence, /id="benchmark-lab"/);
assert.match(math, /Battery is Truth — Resource Budget/);
assert.match(math, /class="brand-square" aria-hidden="true">A/);
assert.match(math, /id="state-vector"/);
assert.match(server, /urlPathname === "\/math" \|\| urlPathname === "\/math\/"/);
assert.match(server, /\["\.webmanifest", "application\/manifest\+json; charset=utf-8"\]/);
assert.match(server, /if \(acceptsHtml && !path\.extname\(requestUrl\.pathname\)\)/);
assert.match(worker, /directoryPage/);
assert.match(manifestWriter, /research\/index\.html/);
assert.match(manifestWriter, /evidence\/index\.html/);
assert.match(manifestWriter, /optional lab chunks cache only when fetched/);

console.log("Static release contract: 27 checks passed (no-JS homepage, research/evidence routes, math guide, BLT correction, strategy hypotheses, production route/MIME rules, minimal offline reader shell).");

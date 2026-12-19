import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [component, app, evidence, sourceDoc, legalPage, image] = await Promise.all([
  readFile(path.join(siteDir, "src/components/quantum-needle-checkpoint.tsx"), "utf8"),
  readFile(path.join(siteDir, "src/App.tsx"), "utf8"),
  readFile(path.join(siteDir, "public/evidence/index.html"), "utf8"),
  readFile(path.resolve(siteDir, "../../docs/research/2026-12-19-research-and-testing.md"), "utf8"),
  readFile(path.join(siteDir, "public/legal/index.html"), "utf8"),
  readFile(path.join(siteDir, "public/assets/archon-quantum-needle-dec19.webp")),
]);

const staticSection = evidence.match(
  /<section id="december-19-research-and-testing"[\s\S]*?<\/section>/,
)?.[0];
assert.ok(staticSection, "Static Evidence must contain the December 19 checkpoint.");
assert.match(app, /<QuantumNeedleCheckpoint \/>/);
assert.match(app, /import \{ QuantumNeedleCheckpoint \} from '@\/components\/quantum-needle-checkpoint'/);
assert.match(component, /id="december-19-research-and-testing"/);
assert.match(staticSection, /Quantum Needle of Edge AI/);
assert.match(component, /Quantum Needle of Edge AI/);
assert.match(staticSection, /does not refer to quantum hardware, quantum algorithms, or quantum advantage/i);
assert.match(component, /does not refer to quantum hardware,\s+quantum algorithms,\s+or quantum advantage/i);
assert.match(staticSection, /94,528 parameters/);
assert.match(staticSection, /0\/100 exact numeric answers/);
assert.match(staticSection, /77\/100 raw completions agreed/);
assert.match(staticSection, /395\/528 direct UTF-8 validation score is a different task and split/i);
assert.match(staticSection, /focused suite passed 63\/63 checks/);
assert.match(staticSection, /10\/10/);
assert.match(staticSection, /24 candidate runs/);
assert.match(staticSection, /500 proposed optimizer steps/);
assert.match(staticSection, /44, 55, 66/);
assert.match(staticSection, /77, 88, 99, 101, 111/);
assert.match(staticSection, /10 model candidates and 10 review-only conditions/);
assert.match(staticSection, /final holdout out of training and tuning/i);
assert.match(staticSection, /Battery, energy, thermal behavior, and physical iPhone D001 readings remain unknown/i);
assert.match(staticSection, /Time, file size, and battery percentage are not joules/i);
assert.match(staticSection, /No AMC-001 optimizer steps or inference, queue unlock, final-holdout access, weight changes, or deployment occurred/i);
assert.match(staticSection, /14 existing optimizer steps in temporary pilot fixtures/);
assert.match(staticSection, /browser suite exercised existing smoke-test inference/);
assert.match(staticSection, /href="#december-16-correctness-audit"/);
assert.match(staticSection, /href="https:\/\/github.com\/brogrizzly\/archon-llm\/pull\/8"/);
assert.match(staticSection, /research-and-testing-implementation\.md/);
assert.match(staticSection, /replit-validation\.json/);
assert.match(staticSection, /href="\.\.\/legal\/"/);

const captions = staticSection.match(/<caption>/g) ?? [];
assert.equal(captions.length, 2);
assert.equal((staticSection.match(/<th scope="col">/g) ?? []).length, 4);
assert.equal((staticSection.match(/<th scope="row">/g) ?? []).length, 12);
assert.equal((staticSection.match(/<div class="micro-proposal-table-region" tabindex="0" role="region" aria-label=/g) ?? []).length, 2);

const imagePath = "../assets/archon-quantum-needle-dec19.webp";
assert.match(staticSection, new RegExp(`src="${imagePath.replaceAll(".", "\\.")}"`));
assert.match(component, /assets\/archon-quantum-needle-dec19\.webp/);
assert.match(staticSection, /alt="Archon’s December 19 Quantum Needle research infographic/);
assert.match(component, /alt="Archon’s December 19 Quantum Needle research infographic/);
assert.match(staticSection, /width="2560" height="1712"/);
assert.match(component, /width="2560"[\s\S]*height="1712"/);
assert.equal(
  createHash("sha256").update(image).digest("hex"),
  "a6d29db71693cc7ae2dc905ab6e3d16ea31914d23218554e908352903c8cc6e1",
);
assert.match(evidence, /<li><a href="#december-19-research-and-testing">19 December · Quantum Needle research checkpoint<\/a><\/li>/);
assert.match(component, /className="overflow-x-auto rounded-sm border border-morgan-line"/);
assert.match(component, /No\s+AMC-001 optimizer steps or inference,\s+queue unlock,\s+final-holdout\s+access,\s+weight changes,\s+or deployment occurred/i);
assert.match(component, /14 existing optimizer\s+steps in temporary pilot/);
assert.match(sourceDoc, /20 conditions, up to 10 distinct\s+trained models, not 20 retrainings/);
assert.match(sourceDoc, /no final holdout or adaptive replication tuning/);
assert.match(evidence, /<html lang="en">/);
assert.match(evidence, /id="december-16-correctness-audit"/);
assert.match(legalPage, /Research, privacy, and license/);

const ids = [...evidence.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length, "Static Evidence IDs must remain unique.");
for (const fragment of [...staticSection.matchAll(/href="#([^"]+)"/g)].map((match) => match[1])) {
  assert.ok(ids.includes(fragment), `Static checkpoint fragment #${fragment} must resolve.`);
}

console.log("Quantum Needle checkpoint checks passed: static text, proposed status, controls, responsive tables, verified image hash, stable links, and no-JS source.");

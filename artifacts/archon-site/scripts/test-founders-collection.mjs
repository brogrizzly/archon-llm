import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.resolve(siteDir, "../..");
const app = await readFile(path.join(siteDir, "src/App.tsx"), "utf8");
const staticSupport = await readFile(path.join(siteDir, "public/support/index.html"), "utf8");
const staticLegal = await readFile(path.join(siteDir, "public/legal/index.html"), "utf8");
const legalSource = await readFile(path.join(root, "LEGAL.md"), "utf8");
const brandAssets = await readFile(path.join(root, "docs/brand-assets.md"), "utf8");
const supportStart = app.indexOf("function SupportPage()");
const supportEnd = app.indexOf("\nfunction HomeG4loCalculatorGate()", supportStart);
const reactSupport = app.slice(supportStart, supportEnd);
assert.ok(supportStart >= 0 && supportEnd > supportStart, "Support page source must be present.");

for (const [name, page] of [
  ["React Support page", reactSupport],
  ["static Support page", staticSupport],
]) {
  const sectionStart = page.indexOf('id="founders-collection"');
  const sectionEnd = page.indexOf("</section>", sectionStart);
  assert.ok(sectionStart >= 0 && sectionEnd > sectionStart, `${name}: collection section must be present.`);
  const collection = page.slice(sectionStart, sectionEnd);
  assert.match(collection, /Founder’s Edition Hoodie/);
  assert.match(collection, /Morgan Company Stickers/);
  assert.match(collection, /Proposed price:<\/strong>\s*\$500/);
  assert.match(collection, /Proposed price:<\/strong>\s*\$5/);
  assert.equal((collection.match(/Coming Soon/g) ?? []).length, 2, `${name}: each product must remain marked Coming Soon.`);
  assert.match(collection, /Printify Pop-Up Store is planned but is not configured or linked/);
  assert.match(collection, /no merchandise checkout, cart, account, or payment processing/i);
  assert.match(collection, /No product links are active/);
  assert.match(collection, /separate from research sponsorship and the open-source project/);
  assert.doesNotMatch(collection, /href=["'][^"']*(?:printify|founders-collection|merchandise)/i);
  assert.doesNotMatch(collection, /<form\b|type=["'](?:payment|credit-card)["']/i);
}

assert.ok(
  reactSupport.indexOf('id="founders-collection"') > reactSupport.indexOf('id="support-project-wedge-title"') &&
    reactSupport.indexOf('id="founders-collection"') < reactSupport.indexOf('id="support-portfolio-audit-card"'),
  "The collection must stay separate from sponsorship and follow-up evidence.",
);
assert.match(reactSupport, /assets\/runway-msc-bigfoot-decal-144\.webp/);
assert.match(staticSupport, /\.\.\/assets\/runway-msc-bigfoot-decal-144\.webp/);
assert.match(reactSupport, /Owner-approved Morgan Company Bigfoot and surfboard decal/);
assert.match(brandAssets, /Approved MSC Bigfoot decal/);
assert.match(staticLegal, /Proposed merchandise and external fulfillment/);
assert.match(staticLegal, /A Printify Pop-Up Store is not configured or linked/);
assert.match(legalSource, /## Proposed merchandise/);
assert.match(legalSource, /project name does not assert legal formation/);

console.log("Founder’s Collection contract passed: two proposed products, Coming Soon gates, approved brand asset, no commerce links/forms, and matching legal disclosures.");

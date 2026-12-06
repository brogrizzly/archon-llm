import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(packageRoot, "src/content/anchor-math-cards.json");
const htmlPath = path.join(packageRoot, "public/math/index.html");
const content = JSON.parse(await readFile(sourcePath, "utf8"));
let html = await readFile(htmlPath, "utf8");

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderBlock(block, heading, cardId) {
  const paragraphs = (block.paragraphs ?? [])
    .map((paragraph) => `            <p>${escapeHtml(paragraph)}</p>`)
    .join("\n");
  const bullets = block.bullets?.length
    ? `            <ul>\n${block.bullets.map((item) => `              <li>${escapeHtml(item)}</li>`).join("\n")}\n            </ul>`
    : "";
  const equation = block.equation
    ? `            <div class="equation-region" tabindex="0" role="region" aria-label="Scrollable ${escapeHtml(heading.toLowerCase())} equation">
              <math display="block" aria-label="${escapeHtml(block.equation.label)}">${block.equation.mathml}</math>
              <pre>${escapeHtml(block.equation.text)}</pre>
              <p class="scroll-hint">Focus this equation and use the left/right arrow keys if it does not fit.</p>
            </div>`
    : "";
  const links = block.links?.length
    ? `            <ul class="source-links">\n${block.links.map((link) => `              <li><a href="${escapeHtml(link.href)}" target="_blank" rel="noreferrer">${escapeHtml(link.label)}</a></li>`).join("\n")}\n            </ul>`
    : "";
  return `          <section class="part" data-card="${escapeHtml(cardId)}">
            <h3>${escapeHtml(heading)}</h3>
${[paragraphs, bullets, equation, links].filter(Boolean).join("\n")}
          </section>`;
}

function renderCard(card) {
  const parts = card.parts.map((part) => renderBlock(part, part.heading, card.id)).join("\n");
  return `      <section id="${escapeHtml(card.id)}" class="math-card" aria-labelledby="${escapeHtml(card.id)}-title">
        <header>
          <p class="eyebrow">${escapeHtml(card.eyebrow)}</p>
          <h2 id="${escapeHtml(card.id)}-title">${escapeHtml(card.title)}</h2>
          <span class="status-tag">${escapeHtml(card.status)}</span>
        </header>
        <div class="five-parts">
${parts}
        </div>
      </section>`;
}

for (const card of content.cards) {
  const start = `<!-- BEGIN GENERATED MATH CARD: ${card.id} -->`;
  const end = `<!-- END GENERATED MATH CARD: ${card.id} -->`;
  const startIndex = html.indexOf(start);
  const endIndex = html.indexOf(end);
  if (startIndex < 0 || endIndex < startIndex) {
    throw new Error(`Missing or invalid generated-card markers for ${card.id}.`);
  }
  const replacementStart = startIndex + start.length;
  html = `${html.slice(0, replacementStart)}\n${renderCard(card)}\n${html.slice(endIndex)}`;
}

await writeFile(htmlPath, html);
console.log(`Rendered ${content.cards.length} static math cards from ${path.relative(packageRoot, sourcePath)}.`);

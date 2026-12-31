// Every internal link and #fragment in the built (no-JavaScript) pages must resolve.
import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/public");
const origin = "https://site.invalid";

async function htmlFiles(folder) {
  const found = [];
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) found.push(...(await htmlFiles(full)));
    else if (entry.name.endsWith(".html")) found.push(full);
  }
  return found.sort();
}

const markup = (html) => html.replace(/<(script|style)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, "");
const decode = (value) => value.replaceAll("&amp;", "&");
const pages = new Map();
for (const file of await htmlFiles(root)) pages.set(file, markup(await readFile(file, "utf8")));
const ids = new Map(
  [...pages].map(([file, html]) => [
    file,
    new Set([...html.matchAll(/\s(?:id|name)=["']([^"']+)["']/g)].map((match) => match[1])),
  ]),
);

async function resolveFile(pathname) {
  const target = path.join(root, decodeURIComponent(pathname));
  for (const candidate of [target, path.join(target, "index.html")]) {
    if ((await stat(candidate).catch(() => null))?.isFile()) return candidate;
  }
  return null;
}

const broken = [];
let links = 0;
let fragments = 0;
for (const [file, html] of pages) {
  const route = `/${path.relative(root, file).replace(/index\.html$/, "")}`;
  for (const match of html.matchAll(/<(?:a|link|img|script|source)\b[^>]*?\s(?:href|src)=["']([^"']*)["']/gi)) {
    const url = new URL(decode(match[1]), origin + route);
    if (url.origin !== origin) continue;
    links += 1;
    const target = await resolveFile(url.pathname);
    if (!target) {
      broken.push(`${route} -> ${match[1]} (missing file)`);
    } else if (url.hash && ids.has(target)) {
      fragments += 1;
      if (!ids.get(target).has(decodeURIComponent(url.hash.slice(1)))) {
        broken.push(`${route} -> ${match[1]} (missing anchor)`);
      }
    }
  }
}

assert.ok(pages.size >= 8, `Expected the built public routes, found ${pages.size} pages.`);
assert.deepEqual([...new Set(broken)], []);
console.log(`Link integrity passed: ${pages.size} pages, ${links} internal links, ${fragments} fragments.`);

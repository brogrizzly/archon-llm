import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const packageDir = process.cwd();
const outputDir = path.join(packageDir, "dist/public");
const rootHtml = await readFile(path.join(outputDir, "index.html"), "utf8");
const cssTag = [...rootHtml.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/gi)]
  .map((match) => match[0])
  .find((tag) => /\/assets\/[^"]+\.css/.test(tag)) ?? "";
const scriptTag = rootHtml.match(/<script\b[^>]*type="module"[^>]*><\/script>/i)?.[0] ?? "";
if (!scriptTag) throw new Error("Built root application bundle was not found.");

for (const route of ["learn", "math", "support"]) {
  const file = path.join(outputDir, route, "index.html");
  let html = await readFile(file, "utf8");
  if (!html.includes('id="root"')) {
    throw new Error(`Static ${route} route has no React mount point.`);
  }
  html = html.replace(/<!--portal-app-assets-->[\s\S]*?<!--\/portal-app-assets-->/, "");
  const tags = `<!--portal-app-assets-->${cssTag}${scriptTag}<!--/portal-app-assets-->`;
  html = html.replace("</body>", `${tags}</body>`);
  await writeFile(file, html);
}

console.log("Injected the built browser application into Learn and Math static readers.");

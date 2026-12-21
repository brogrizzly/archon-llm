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
const portalCss = (await readFile(path.join(packageDir, "public", "site-portal.css"), "utf8"))
  .replace(/<\/style/gi, "<\\/style");

for (const route of ["learn", "math", "support"]) {
  const file = path.join(outputDir, route, "index.html");
  let html = await readFile(file, "utf8");
  if (!html.includes('id="root"')) {
    throw new Error(`Static ${route} route has no React mount point.`);
  }
  html = html.replace(/<!--portal-app-assets-->[\s\S]*?<!--\/portal-app-assets-->/, "");
  html = html.replace(/<link\b[^>]*href="(?:\.\.\/)?site-portal\.css"[^>]*>\s*/g, "");
  const tags = `<!--portal-app-assets-->${cssTag}<style data-shared-site-portal>${portalCss}</style>${scriptTag}<!--/portal-app-assets-->`;
  html = html.replace("</body>", `${tags}</body>`);
  await writeFile(file, html);
}

console.log("Injected the built browser application and shared portal styles into Learn, Math, and Support.");

import { createReadStream } from "node:fs";
import { access, stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = path.dirname(fileURLToPath(import.meta.url));
const publicRoot = path.join(siteRoot, "dist", "public");
const port = Number(process.env.PORT ?? 22435);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`Invalid PORT: ${process.env.PORT ?? ""}`);
}
await access(path.join(publicRoot, "index.html"));

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".gif", "image/gif"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".manifest", "application/manifest+json; charset=utf-8"],
  [".png", "image/png"],
  [".pdf", "application/pdf"],
  [".safetensors", "application/octet-stream"],
  [".svg", "image/svg+xml"],
  [".wasm", "application/wasm"],
  [".webmanifest", "application/manifest+json; charset=utf-8"],
  [".webp", "image/webp"],
  [".woff2", "font/woff2"],
  [".zip", "application/zip"],
]);

function safeFilePath(urlPathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPathname);
  } catch {
    return null;
  }
  if (decoded.includes("\0") || decoded.includes("\\")) return null;
  const resolved = path.resolve(publicRoot, `.${decoded}`);
  return resolved === publicRoot || resolved.startsWith(`${publicRoot}${path.sep}`)
    ? resolved
    : null;
}

function routeFile(urlPathname) {
  if (urlPathname === "/math" || urlPathname === "/math/") {
    return path.join(publicRoot, "math", "index.html");
  }
  if (urlPathname === "/research" || urlPathname === "/research/") {
    return path.join(publicRoot, "research", "index.html");
  }
  if (urlPathname === "/evidence" || urlPathname === "/evidence/") {
    return path.join(publicRoot, "evidence", "index.html");
  }
  if (urlPathname === "/labs" || urlPathname === "/labs/") {
    return path.join(publicRoot, "labs", "index.html");
  }
  if (urlPathname === "/legal" || urlPathname === "/legal/") {
    return path.join(publicRoot, "legal", "index.html");
  }
  return safeFilePath(urlPathname);
}

function cacheControl(filePath) {
  const relative = path.relative(publicRoot, filePath).split(path.sep).join("/");
  if (relative === "build-info.json" || relative === "manifest.webmanifest") {
    return "no-cache";
  }
  if (relative.endsWith(".safetensors")) return "public, max-age=3600, immutable";
  if (/^assets\/[^/]+-[a-f0-9]{8,}\./.test(relative)) {
    return "public, max-age=31536000, immutable";
  }
  if (relative.endsWith(".html")) return "no-cache";
  return "public, max-age=3600";
}

const server = createServer(async (request, response) => {
  const requestUrl = new URL(request.url ?? "/", "http://localhost");
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  let filePath = routeFile(requestUrl.pathname);
  if (!filePath) {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" }).end("Bad request");
    return;
  }
  try {
    const fileInfo = await stat(filePath);
    if (fileInfo.isDirectory()) filePath = path.join(filePath, "index.html");
    const finalInfo = await stat(filePath);
    if (!finalInfo.isFile()) throw new Error("Not a file");
    const extension = path.extname(filePath).toLowerCase();
    response.writeHead(200, {
      "Content-Type": contentTypes.get(extension) ?? "application/octet-stream",
      "Content-Length": String(finalInfo.size),
      "Cache-Control": cacheControl(filePath),
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    createReadStream(filePath).pipe(response);
  } catch {
    const acceptsHtml = request.headers.accept?.includes("text/html");
    if (acceptsHtml && !path.extname(requestUrl.pathname)) {
      try {
        const shell = path.join(publicRoot, "index.html");
        const shellInfo = await stat(shell);
        response.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Length": String(shellInfo.size),
          "Cache-Control": "no-cache",
          "X-Content-Type-Options": "nosniff",
        });
        if (request.method === "HEAD") response.end();
        else createReadStream(shell).pipe(response);
        return;
      } catch {
        // Return the ordinary not-found response below.
      }
    }
    response.writeHead(404, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    }).end("Not found");
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Archon static release server listening on ${port}`);
});

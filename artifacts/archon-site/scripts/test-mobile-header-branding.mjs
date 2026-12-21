import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const previewUrl = (process.env.ARCHON_PREVIEW_URL || "http://127.0.0.1:80").replace(/\/+$/, "");
const profile = await mkdtemp(path.join(os.tmpdir(), "archon-header-branding-"));
const chrome = spawn(
  chromiumPath,
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-allow-origins=*",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let chromeStderr = "";
chrome.stderr.setEncoding("utf8");
chrome.stderr.on("data", (chunk) => {
  chromeStderr += chunk;
});

let socket;
let sequence = 0;
const pending = new Map();

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function waitForPortFile() {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    try {
      return (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0];
    } catch {
      await sleep(50);
    }
  }
  throw new Error(`Chromium did not publish its debug port. ${chromeStderr}`);
}

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.error) throw new Error(result.error.message);
  return result.result.result.value;
}

async function waitForSelector(selector) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    try {
      if (await evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`)) return;
    } catch {
      // The navigation may still be loading.
    }
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${selector} at ${previewUrl}`);
}

async function inspect({ width, height, javascript }) {
  await send("Emulation.setScriptExecutionDisabled", { value: !javascript });
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 768,
  });
  await send("Page.navigate", { url: previewUrl });
  const selectors = javascript
    ? {
        mark: ".brand-mark .brand-monogram",
        markLink: ".brand-mark > a:first-child",
        wordmark: ".brand-home-link .brand-wordmark",
        logo: ".brand-mark .brand-mascot",
      }
    : {
        mark: ".static-site-header .static-mark",
        markLink: ".static-brand-group > a:first-child",
        wordmark: ".static-site-header .static-wordmark",
        logo: ".static-site-header .brand-mascot",
      };
  await waitForSelector(selectors.mark);
  await waitForSelector(selectors.wordmark);
  await waitForSelector(selectors.logo);
  await sleep(250);
  const metrics = JSON.parse(
    await evaluate(`JSON.stringify((() => {
      const mark = document.querySelector(${JSON.stringify(selectors.mark)});
      const markLink = document.querySelector(${JSON.stringify(selectors.markLink)});
      const wordmark = document.querySelector(${JSON.stringify(selectors.wordmark)});
      const logo = document.querySelector(${JSON.stringify(selectors.logo)});
      const markRect = mark.getBoundingClientRect();
      const linkRect = markLink.getBoundingClientRect();
      const wordmarkRect = wordmark.getBoundingClientRect();
      const logoRect = logo.getBoundingClientRect();
      return {
        markText: mark.textContent.trim(),
        mark: { width: markRect.width, height: markRect.height },
        markLink: { width: linkRect.width, height: linkRect.height },
        wordmark: {
          width: wordmarkRect.width,
          height: wordmarkRect.height,
          whiteSpace: getComputedStyle(wordmark).whiteSpace,
        },
        logo: {
          width: logoRect.width,
          height: logoRect.height,
          visible: getComputedStyle(logo).display !== "none" &&
            getComputedStyle(logo).visibility !== "hidden" &&
            logo.complete && logo.naturalWidth > 0,
        },
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
      };
    })())`),
  );
  const context = `${javascript ? "JavaScript" : "no-JavaScript"} ${width}×${height}`;
  assert.equal(metrics.markText, "A", `${context}: A mark must remain visible.`);
  assert.ok(metrics.mark.width >= 44 && metrics.mark.height >= 44, `${context}: A mark must be at least 44×44 CSS px.`);
  assert.ok(metrics.markLink.width >= 44 && metrics.markLink.height >= 44, `${context}: A mark link must meet the 44px target.`);
  assert.equal(metrics.wordmark.whiteSpace, "nowrap", `${context}: wordmark must stay on one line.`);
  if (javascript) assert.ok(metrics.wordmark.height <= 30, `${context}: React wordmark must not wrap into stacked letters.`);
  assert.ok(metrics.logo.visible && metrics.logo.width >= 32, `${context}: MSC Bigfoot decal must load and remain visible.`);
  assert.ok(metrics.documentWidth <= metrics.viewportWidth, `${context}: page must not overflow horizontally.`);
  return metrics;
}

async function inspectRoute(pathname, javascript) {
  await send("Emulation.setScriptExecutionDisabled", { value: !javascript });
  await send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await send("Page.navigate", { url: new URL(pathname, `${previewUrl}/`).href });
  if (javascript && ["/learn/", "/support/"].includes(pathname)) {
    await waitForSelector(".brand-mark .brand-monogram");
  } else {
    const deadline = Date.now() + 10_000;
    let found = false;
    while (Date.now() < deadline && !found) {
      found = await evaluate(
        `Boolean([...document.querySelectorAll("header")].some((header) => header.querySelector('a[aria-label*="Open Archon"]')))` ,
      );
      if (!found) await sleep(100);
    }
    assert.ok(found, `${pathname}: header must retain its Archon chat mark.`);
  }
  await sleep(200);
  const metrics = JSON.parse(
    await evaluate(`JSON.stringify((() => {
      const header = [...document.querySelectorAll("header")].find((candidate) =>
        candidate.querySelector('a[aria-label*="Open Archon"]')
      );
      const markLink = header?.querySelector('a[aria-label*="Open Archon"]');
      const mark = markLink?.querySelector(".brand-monogram, .static-mark, strong, span");
      const logo = header?.querySelector("img.brand-mascot");
      if (!header || !markLink || !mark || !logo) return null;
      const markRect = mark.getBoundingClientRect();
      const linkRect = markLink.getBoundingClientRect();
      const logoRect = logo.getBoundingClientRect();
      return {
        markText: mark.textContent.trim(),
        mark: { width: markRect.width, height: markRect.height },
        markLink: { width: linkRect.width, height: linkRect.height },
        logo: {
          width: logoRect.width,
          visible: getComputedStyle(logo).display !== "none" &&
            getComputedStyle(logo).visibility !== "hidden" &&
            logo.complete && logo.naturalWidth > 0,
        },
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
      };
    })())`),
  );
  assert.ok(metrics, `${pathname}: both brand marks must exist in the header.`);
  assert.equal(metrics.markText, "A", `${pathname}: square mark must contain A.`);
  assert.ok(metrics.mark.width >= 44 && metrics.mark.height >= 44, `${pathname}: A mark must meet the 44×44 CSS-pixel touch target.`);
  assert.ok(metrics.markLink.width >= 44 && metrics.markLink.height >= 44, `${pathname}: square mark link must meet the 44px touch target.`);
  assert.ok(metrics.logo.visible && metrics.logo.width >= 32, `${pathname}: MSC Bigfoot decal must load and remain visible.`);
  assert.ok(metrics.logo.width <= 48, `${pathname}: mobile MSC decal must remain compact.`);
  assert.ok(metrics.documentWidth <= metrics.viewportWidth, `${pathname}: page must not overflow horizontally.`);
  checks += 6;
  console.log(
    `PASS ${javascript ? "JS" : "no-JS"} 390×844 ${pathname}: ` +
      `A ${metrics.mark.width}×${metrics.mark.height}, ` +
      `MSC decal ${Math.round(metrics.logo.width)}px, ` +
      `overflow ${metrics.documentWidth - metrics.viewportWidth}px`,
  );
}

let checks = 0;
try {
  const port = await waitForPortFile();
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const target = targets.find((item) => item.type === "page");
  assert.ok(target?.webSocketDebuggerUrl, "Chromium page target must be available.");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const pendingRequest = pending.get(message.id);
    if (!pendingRequest) return;
    pending.delete(message.id);
    if (message.error) pendingRequest.reject(new Error(message.error.message));
    else pendingRequest.resolve(message);
  });

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setScriptExecutionDisabled", { value: false });
  for (const state of [
    { width: 320, height: 740, javascript: true },
    { width: 390, height: 844, javascript: true },
    { width: 844, height: 390, javascript: true },
    { width: 1280, height: 900, javascript: true },
    { width: 320, height: 740, javascript: false },
    { width: 390, height: 844, javascript: false },
  ]) {
    const metrics = await inspect(state);
    checks += state.javascript ? 7 : 6;
    console.log(
      `PASS ${state.javascript ? "JS" : "no-JS"} ${state.width}×${state.height}: ` +
        `A ${metrics.mark.width}×${metrics.mark.height}, ` +
        `MSC decal ${Math.round(metrics.logo.width)}×${Math.round(metrics.logo.height)} CSS px, ` +
        `overflow ${metrics.documentWidth - metrics.viewportWidth}px`,
    );
  }
  for (const pathname of [
    "/learn/",
    "/evidence/",
    "/labs/",
    "/math/",
    "/support/",
    "/research/",
    "/legal/",
  ]) {
    await inspectRoute(pathname, true);
    await inspectRoute(pathname, false);
  }
  console.log(`Header branding browser checks passed: ${checks} assertions across 20 viewport states.`);
} finally {
  socket?.close();
  chrome.kill("SIGTERM");
  await Promise.race([
    new Promise((resolve) => chrome.once("exit", resolve)),
    sleep(2_000),
  ]);
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

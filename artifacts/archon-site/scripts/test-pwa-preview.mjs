import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const baseUrl = (
  process.env.ARCHON_PREVIEW_URL || "http://127.0.0.1:22435"
).replace(/\/+$/, "");
const referenceFile = path.resolve(
  "artifacts/archon-site/public/models/archon-bpe-reference-f32.safetensors",
);
const quantizedFile = path.resolve(
  "artifacts/archon-site/public/models/archon-bpe-experimental-int8-rowwise.safetensors",
);
const profile = await mkdtemp(path.join(os.tmpdir(), "archon-pwa-browser-"));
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

let chromeStderr = "";
chrome.stderr.setEncoding("utf8");
chrome.stderr.on("data", (chunk) => {
  chromeStderr += chunk;
});

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(fn, description, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      last = await fn();
      if (last) return last;
    } catch {
      // The page or debugging endpoint may not be ready yet.
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${description}; last=${JSON.stringify(last)}`);
}

async function getJson(url, init) {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

const debugPort = await waitFor(() => {
  const match = chromeStderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
  return match?.[1] ? Number(match[1]) : null;
}, "Chromium DevTools endpoint");
const debugBase = `http://127.0.0.1:${debugPort}`;
const browserInfo = await waitFor(
  () => getJson(`${debugBase}/json/version`),
  "Chromium debugger",
);

class Cdp {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("CDP connection timed out")), 10_000);
      this.socket.addEventListener("open", () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
      this.socket.addEventListener("error", () => {
        clearTimeout(timer);
        reject(new Error("CDP WebSocket failed"));
      }, { once: true });
    });
    this.socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id === undefined) return;
      const entry = this.pending.get(message.id);
      if (!entry) return;
      this.pending.delete(message.id);
      if (message.error) {
        entry.reject(new Error(message.error.message));
      } else {
        entry.resolve(message.result ?? {});
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const response = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (response.exceptionDetails) {
      throw new Error(
        response.exceptionDetails.exception?.description ??
          response.exceptionDetails.text,
      );
    }
    return response.result?.value;
  }

  close() {
    this.socket.close();
  }
}

const browser = new Cdp(browserInfo.webSocketDebuggerUrl);

async function newPage({ url = "about:blank", offline = false } = {}) {
  const { targetId } = await browser.send("Target.createTarget", {
    url: "about:blank",
  });
  const targetInfo = await waitFor(async () => {
    const targets = await getJson(`${debugBase}/json/list`);
    return targets.find((target) => target.id === targetId);
  }, "new browser page");
  const page = new Cdp(targetInfo.webSocketDebuggerUrl);
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("DOM.enable");
  await page.send("Accessibility.enable");
  await page.send("Network.enable");
  if (offline) {
    await page.send("Network.emulateNetworkConditions", {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0,
      connectionType: "none",
    });
  }
  if (url !== "about:blank") await page.send("Page.navigate", { url });
  return { page, targetId };
}

async function press(page, key, code = key) {
  await page.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key,
    code,
    windowsVirtualKeyCode: key === "Enter" ? 13 : key === "Escape" ? 27 : undefined,
  });
  await page.send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key,
    code,
    windowsVirtualKeyCode: key === "Enter" ? 13 : key === "Escape" ? 27 : undefined,
  });
}

async function selectFile(page, selector, filePath) {
  const { root } = await page.send("DOM.getDocument", { depth: -1 });
  const { nodeId } = await page.send("DOM.querySelector", {
    nodeId: root.nodeId,
    selector,
  });
  assert.ok(nodeId, `File input not found: ${selector}`);
  await page.send("DOM.setFileInputFiles", {
    files: [filePath],
    nodeId,
  });
}

async function loadAndCompare(page) {
  await selectFile(
    page,
    '[data-testid="input-g4lo-reference-file"]',
    referenceFile,
  );
  await selectFile(
    page,
    '[data-testid="input-g4lo-quantized-file"]',
    quantizedFile,
  );
  await waitFor(
    () =>
      page.evaluate(
        `!document.querySelector('[data-testid="button-g4lo-load-models"]').disabled`,
      ),
    "both local model files selected",
  );
  await page.evaluate(
    `document.querySelector('[data-testid="button-g4lo-load-models"]').click()`,
  );
  await waitFor(
    () =>
      page.evaluate(
        `document.body.innerText.includes('passed their digest checks')`,
      ),
    "both local model files verified",
  );
  await page.evaluate(
    `document.querySelector('[data-testid="button-g4lo-compare"]').click()`,
  );
  await waitFor(
    () =>
      page.evaluate(
        `document.querySelector('[data-testid="output-f32-reference"]') &&
         document.querySelector('[data-testid="output-int8-experimental"]') &&
         document.querySelector('[data-testid="geometry-reference-result"]')`,
      ),
    "both model outputs and independent geometry result",
  );
  return page.evaluate(`({
    geometry: document.querySelector('[data-testid="geometry-reference-result"]').innerText,
    reference: document.querySelector('[data-testid="output-f32-reference"]').innerText,
    experimental8bit: document.querySelector('[data-testid="output-int8-experimental"]').innerText,
    completionNotice: document.querySelector('[data-testid="geometry-reference-result"]').parentElement.innerText
  })`);
}

try {
  const { page: onlinePage, targetId: onlineTarget } = await newPage({
    url: baseUrl,
  });
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.readyState === 'complete' &&
         document.querySelector('#g4lo-math')`,
      ),
    "production preview page",
  );
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('[data-testid="offline-app-status"]')?.innerText
          .toLowerCase().includes('ready for offline launch') &&
         Boolean(navigator.serviceWorker.controller)`,
      ),
    "offline app shell ready and controlling the page",
  );

  const pwaMetadata = await onlinePage.evaluate(`(async () => {
    const manifestUrl = document.querySelector('link[rel="manifest"]').href;
    const manifest = await (await fetch(manifestUrl)).json();
    const iconUrl = document.querySelector('link[rel="apple-touch-icon"]').href;
    const iconResponse = await fetch(iconUrl);
    const labels = [...document.querySelectorAll('input[type="number"], input[type="file"]')]
      .map((input) => input.labels?.[0]?.innerText.trim() || input.getAttribute('aria-label') || '');
    return {
      name: manifest.name,
      shortName: manifest.short_name,
      display: manifest.display,
      startUrl: manifest.start_url,
      iconStatus: iconResponse.status,
      iconType: iconResponse.headers.get('content-type'),
      labels,
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      initialModelStatus: document.querySelector('[data-testid="model-files-status"]').innerText
    };
  })()`);
  assert.equal(pwaMetadata.name, "Archon");
  assert.equal(pwaMetadata.display, "standalone");
  assert.equal(pwaMetadata.iconStatus, 200);
  assert.match(pwaMetadata.iconType, /image\/png/);
  assert.equal(pwaMetadata.documentWidth, pwaMetadata.viewportWidth);
  assert.ok(pwaMetadata.labels.some((label) => label.includes("Horizontal displacement")));
  assert.ok(pwaMetadata.labels.some((label) => label.includes("Vertical displacement")));
  assert.ok(pwaMetadata.labels.some((label) => label.includes("F32 reference")));
  assert.ok(pwaMetadata.labels.some((label) => label.includes("experimental 8-bit")));
  assert.match(pwaMetadata.initialModelStatus, /Not verified/);

  const axTree = await onlinePage.send("Accessibility.getFullAXTree");
  const launchButton = axTree.nodes.find(
    (node) =>
      node.role?.value === "button" &&
      node.name?.value?.toLowerCase().includes("launch menu"),
  );
  assert.ok(launchButton, "Launch menu must have a readable button name.");

  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-launch-menu"]').focus()`,
  );
  await press(onlinePage, "Enter");
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('[data-testid="button-launch-menu"]').getAttribute('aria-expanded') === 'true'`,
      ),
    "Launch menu opened by keyboard",
  );
  await press(onlinePage, "Tab");
  const focusedLaunchLink = await onlinePage.evaluate(
    `document.activeElement?.getAttribute('data-testid')`,
  );
  assert.equal(focusedLaunchLink, "link-launch-exercise");
  await press(onlinePage, "Enter");
  await waitFor(
    () =>
      onlinePage.evaluate(
        `location.hash === '#g4lo-math' &&
         document.activeElement?.id === 'g4lo-math'`,
      ),
    "Launch menu navigated and focused the G4LO exercise",
  );

  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-launch-menu"]').click()`,
  );
  await press(onlinePage, "Escape");
  const escapeRestoredFocus = await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-launch-menu"]').getAttribute('aria-expanded') === 'false' &&
     document.activeElement === document.querySelector('[data-testid="button-launch-menu"]')`,
  );
  assert.equal(escapeRestoredFocus, true);

  const onlineComparison = await loadAndCompare(onlinePage);
  assert.match(onlineComparison.geometry, /Denominator: 5/);
  assert.match(onlineComparison.reference, /Raw model continuation/);
  assert.match(onlineComparison.experimental8bit, /Raw model continuation/);

  const cacheSummary = await onlinePage.evaluate(`(async () => {
    const names = await caches.keys();
    const cachedUrls = [];
    for (const name of names) {
      const cache = await caches.open(name);
      cachedUrls.push(...(await cache.keys()).map((request) => request.url));
    }
    return {
      cacheNames: names,
      cachedAssetCount: cachedUrls.length,
      weightFilesCached: cachedUrls.some((url) => url.endsWith('.safetensors')),
      shellStatus: document.querySelector('[data-testid="offline-app-status"]').innerText,
      modelStatus: document.querySelector('[data-testid="model-files-status"]').innerText
    };
  })()`);
  assert.ok(cacheSummary.cacheNames.some((name) => name.startsWith("archon-offline-shell-")));
  assert.equal(cacheSummary.weightFilesCached, false);
  assert.match(cacheSummary.modelStatus, /loaded for this session/i);

  await browser.send("Target.closeTarget", { targetId: onlineTarget });
  onlinePage.close();

  const { page: offlinePage, targetId: offlineTarget } = await newPage({
    url: `${baseUrl}/#g4lo-math`,
    offline: true,
  });
  await waitFor(
    () =>
      offlinePage.evaluate(
        `document.readyState === 'complete' &&
         Boolean(document.querySelector('#g4lo-math')) &&
         Boolean(navigator.serviceWorker.controller)`,
      ),
    "fresh offline tab relaunch from the cached app shell",
  );
  const offlineInitialState = await offlinePage.evaluate(`({
    online: navigator.onLine,
    title: document.title,
    appStatus: document.querySelector('[data-testid="offline-app-status"]').innerText,
    modelStatus: document.querySelector('[data-testid="model-files-status"]').innerText,
    hash: location.hash,
    activeId: document.activeElement?.id
  })`);
  assert.match(offlineInitialState.appStatus.toLowerCase(), /ready for offline launch/);
  assert.match(offlineInitialState.modelStatus, /Not verified/);

  await offlinePage.evaluate(
    `document.querySelector('[data-testid="button-launch-menu"]').click()`,
  );
  await offlinePage.evaluate(
    `document.querySelector('[data-testid="link-launch-exercise"]').click()`,
  );
  await waitFor(
    () =>
      offlinePage.evaluate(
        `location.hash === '#g4lo-math' &&
         document.activeElement?.id === 'g4lo-math'`,
      ),
    "offline Launch menu navigation and focus",
  );
  const offlineComparison = await loadAndCompare(offlinePage);
  assert.match(offlineComparison.geometry, /Denominator: 5/);
  assert.match(offlineComparison.reference, /Raw model continuation/);
  assert.match(offlineComparison.experimental8bit, /Raw model continuation/);

  console.log(
    JSON.stringify(
      {
        status: "passed",
        browser: browserInfo.Browser,
        baseUrl,
        onlinePwaMetadata: pwaMetadata,
        launchMenu: {
          accessibleName: launchButton.name.value,
          keyboardOpened: true,
          tabReachedExerciseLink: focusedLaunchLink === "link-launch-exercise",
          navigationHash: "#g4lo-math",
          sectionReceivedFocus: true,
          escapeRestoredFocus,
        },
        onlineComparison,
        cacheSummary,
        freshOfflineTab: offlineInitialState,
        offlineComparison,
        physicalIphone: "not tested",
      },
      null,
      2,
    ),
  );
  await browser.send("Target.closeTarget", { targetId: offlineTarget });
  offlinePage.close();
} catch (error) {
  console.error(chromeStderr.slice(-4000));
  throw error;
} finally {
  browser.close();
  chrome.kill("SIGTERM");
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      chrome.kill("SIGKILL");
      resolve();
    }, 5_000);
    chrome.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
  await rm(profile, { recursive: true, force: true });
}

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const previewUrl = new URL(process.env.ARCHON_PREVIEW_URL || "http://127.0.0.1:22435/");
const profile = await mkdtemp(path.join(os.tmpdir(), "archon-offline-shell-"));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const routes = ["/", "/learn/", "/evidence/", "/research/", "/labs/", "/math/", "/support/", "/legal/"];
const observed = { onlineModelRequests: [], offlineModelRequests: [], offlineResponses: [], offlineFailures: [] };
let activeChrome;
let activeBrowser;
let sequence = 0;
let chromeStderr = "";

function pageUrl(route) {
  return new URL(route.replace(/^\//, ""), previewUrl).href;
}

async function waitFor(check, description, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const value = await check();
      if (value) return value;
    } catch {
      // Chromium may still be starting or navigating.
    }
    await pause(50);
  }
  throw new Error(`Timed out waiting for ${description}. ${chromeStderr}`);
}

async function startBrowser(onlineModelRequests = null) {
  chromeStderr = "";
  const chrome = spawn(chromiumPath, [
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
  ], { stdio: ["ignore", "ignore", "pipe"], detached: process.platform !== "win32" });
  chrome.stderr.setEncoding("utf8");
  chrome.stderr.on("data", (chunk) => { chromeStderr += chunk; });
  const debugPort = await waitFor(async () => {
    try {
      const activePort = await readFile(path.join(profile, "DevToolsActivePort"), "utf8");
      return Number(activePort.split("\n")[0]) || null;
    } catch {
      return null;
    }
  }, "Chromium DevTools port");
  const version = await waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
    if (!response.ok) return null;
    return response.json();
  }, "Chromium browser target");
  const browser = await connect(version.webSocketDebuggerUrl, {
    onlineModelRequests,
  });
  activeChrome = chrome;
  activeBrowser = browser;
  return browser;
}

async function connect(webSocketUrl, { onlineModelRequests = null, offline = false } = {}) {
  const socket = new WebSocket(webSocketUrl);
  let offlineTracking = offline;
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  const localPending = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data));
    if (
      message.method === "Network.requestWillBeSent" &&
      /(?:\.safetensors|\/api\/archon\/demo)/i.test(message.params.request?.url ?? "")
    ) {
      (offlineTracking ? observed.offlineModelRequests : onlineModelRequests ?? observed.onlineModelRequests)
        .push(message.params.request.url);
    }
    if (offlineTracking && message.method === "Network.responseReceived") {
      observed.offlineResponses.push({
        url: message.params.response.url,
        fromServiceWorker: message.params.response.fromServiceWorker === true,
        resourceType: message.params.type,
      });
    }
    if (offlineTracking && message.method === "Network.loadingFailed") {
      observed.offlineFailures.push({
        url: message.params.request?.url ?? "",
        error: message.params.errorText ?? "unknown",
      });
    }
    const resolver = localPending.get(message.id);
    if (!resolver) return;
    localPending.delete(message.id);
    if (message.error) resolver.reject(new Error(message.error.message));
    else resolver.resolve(message.result ?? {});
  });

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++sequence;
      localPending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  const evaluate = async (sessionId, expression) => {
    const response = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    }, sessionId);
    if (response.exceptionDetails) {
      throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    }
    return response.result?.value;
  };
  const openPage = async ({ offline: pageOffline = false } = {}) => {
    offlineTracking = pageOffline;
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Page.enable", {}, sessionId);
    await send("Runtime.enable", {}, sessionId);
    await send("Network.enable", {}, sessionId);
    return {
      send: (method, params = {}) => send(method, params, sessionId),
      evaluate: (expression) => evaluate(sessionId, expression),
    };
  };
  const close = () => {
    try { socket.close(); } catch {}
  };
  return { send, openPage, close };
}

async function navigate(page, route) {
  const destination = pageUrl(route);
  const expectedPath = new URL(destination).pathname;
  await page.send("Page.navigate", { url: destination });
  await waitFor(
    () => page.evaluate(`document.readyState === "complete" && location.pathname === ${JSON.stringify(expectedPath)}`),
    `${route} document load`,
  );
}

async function stopBrowser() {
  try { activeBrowser?.close(); } catch {}
  activeBrowser = null;
  if (!activeChrome) return;
  const chrome = activeChrome;
  activeChrome = null;
  const signalGroup = (signal) => {
    try {
      if (chrome.pid && process.platform !== "win32") process.kill(-chrome.pid, signal);
      else chrome.kill(signal);
    } catch {}
  };
  await new Promise((resolve) => {
    const timeout = setTimeout(() => {
      signalGroup("SIGKILL");
      resolve();
    }, 8_000);
    chrome.once("exit", () => {
      clearTimeout(timeout);
      resolve();
    });
    signalGroup("SIGTERM");
  });
}

try {
  const firstBrowser = await startBrowser(observed.onlineModelRequests);
  const firstPage = await firstBrowser.openPage();
  await navigate(firstPage, "/");
  await waitFor(
    () => firstPage.evaluate(`(async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        return Boolean(registration.active && registration.active.state === "activated");
      } catch {
        return false;
      }
    })()`),
    "reader-shell service worker installation",
  );
  await waitFor(
    () => firstPage.evaluate("Boolean(navigator.serviceWorker.controller)"),
    "initial page controlled by service worker",
  );
  const installed = await firstPage.evaluate(`(async () => {
    const cacheNames = await caches.keys();
    const entries = [];
    for (const name of cacheNames) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) entries.push(new URL(request.url).pathname);
    }
    const databases = typeof indexedDB.databases === "function"
      ? (await indexedDB.databases()).map((database) => database.name).filter(Boolean)
      : [];
    return { cacheNames, entries, databases };
  })()`);
  const cachedWeightAssets = installed.entries.filter((entry) =>
    /\.safetensors$|archon-offline-exercise\.zip$/i.test(entry),
  );
  const shellManifestResponse = await fetch(
    new URL("precache-manifest.json", previewUrl),
    { cache: "no-store" },
  );
  assert.equal(shellManifestResponse.status, 200, "The built offline precache manifest must be served.");
  const shellManifest = await shellManifestResponse.json();
  const optionalNewYearImages = new Set([
    "images/archon-2027-01-01-boundaries-governance.png",
    "images/archon-new-years-validation-2026.webp",
  ]);
  const precachedOptionalInfographics = shellManifest.files.filter((file) =>
    optionalNewYearImages.has(file),
  );
  assert.ok(installed.entries.length > 0, "A first online visit must install and populate the app-shell cache.");
  assert.deepEqual(cachedWeightAssets, [], "The service worker must not cache model weights or the offline exercise archive.");
  assert.deepEqual(
    precachedOptionalInfographics,
    [],
    "Optional January 1 and New Year infographics must not become mandatory offline-shell downloads.",
  );
  for (const route of routes) {
    const expectedPath = new URL(route, previewUrl).pathname;
    const routeCached = installed.entries.some((entry) =>
      entry === expectedPath || entry === `${expectedPath}index.html`,
    );
    assert.ok(routeCached, `The installed shell must include the reader route ${route}.`);
  }
  assert.deepEqual(
    installed.databases.filter((name) => /model|weight|bundle/i.test(name)),
    [],
    "A clean first visit must not create a model/weight IndexedDB database.",
  );
  await stopBrowser();

  await rm(path.join(profile, "DevToolsActivePort"), { force: true });
  const secondBrowser = await startBrowser();
  const secondPage = await secondBrowser.openPage({ offline: true });
  await secondPage.send("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
    connectionType: "none",
  });
  for (const route of routes) {
    await navigate(secondPage, route);
    const pageState = await secondPage.evaluate(`(() => ({
      title: document.title,
      heading: document.querySelector("main h1, h1")?.textContent?.trim() ?? "",
      controlled: Boolean(navigator.serviceWorker.controller),
      onlineFlag: navigator.onLine
    }))()`);
    assert.ok(pageState.title && pageState.heading, `${route} must render meaningful cached reader content.`);
    assert.equal(pageState.controlled, true, `${route} must be served in a service-worker-controlled relaunch.`);
    assert.equal(pageState.onlineFlag, false, `${route} must be loaded while Chromium networking is disabled.`);
    const expectedPath = new URL(route, previewUrl).pathname;
    await waitFor(
      () => observed.offlineResponses.some((response) =>
        response.fromServiceWorker &&
        new URL(response.url).pathname === expectedPath &&
        response.resourceType === "Document",
      ),
      `${route} response from the offline service worker`,
    );
  }
  assert.deepEqual(observed.offlineModelRequests, [], "No model download or inference request may occur during offline shell checks.");
  assert.deepEqual(observed.onlineModelRequests, [], "The clean first visit must not automatically request model weights or inference.");
  assert.deepEqual(observed.offlineFailures, [], `Cached reader routes must not fail while offline: ${JSON.stringify(observed.offlineFailures)}`);

  console.log(JSON.stringify({
    result: "passed",
    routesCheckedOnlineForInstall: routes.length,
    routesRenderedAfterBrowserRelaunchOffline: routes.length,
    cachedShellAssetCount: installed.entries.length,
    cacheNames: installed.cacheNames,
    modelOrWeightDatabasesOnCleanVisit: installed.databases.filter((name) => /model|weight|bundle/i.test(name)),
    automaticModelRequests: observed.onlineModelRequests.length + observed.offlineModelRequests.length,
    offlineNetworkFailures: observed.offlineFailures.length,
    offlinePageSamples: observed.offlineResponses.filter((response) =>
      response.fromServiceWorker && response.resourceType === "Document",
    ).map(({ url, fromServiceWorker }) => ({ url, fromServiceWorker })),
    limitations: [
      "Headless Chromium network emulation is not physical iPhone/Safari testing.",
      "No model bundle was downloaded, saved, loaded, or used for inference.",
    ],
  }, null, 2));
} finally {
  await stopBrowser();
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 20,
    retryDelay: 100,
  });
}

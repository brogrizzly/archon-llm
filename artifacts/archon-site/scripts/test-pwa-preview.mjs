import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const baseUrl = (
  process.env.ARCHON_PREVIEW_URL || "http://127.0.0.1:80"
).replace(/\/+$/, "");
const referenceFile = path.join(
  packageRoot,
  "public/models/archon-bpe-reference-f32.safetensors",
);
const quantizedFile = path.join(
  packageRoot,
  "public/models/archon-bpe-experimental-int8-rowwise.safetensors",
);
const modelManifest = JSON.parse(
  await readFile(
    path.join(packageRoot, "public/models/archon-bpe-manifest.json"),
    "utf8",
  ),
);
const expectedReferenceDigest = modelManifest.files.reference.sha256.slice(0, 12);
const expectedQuantizedDigest = modelManifest.files.quantized.sha256.slice(0, 12);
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

async function waitFor(fn, description, timeoutMs = 60_000, pollMs = 250) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      last = await fn();
      if (last) return last;
    } catch {
      // The page or debugging endpoint may not be ready yet.
    }
    await sleep(pollMs);
  }
  throw new Error(`Timed out waiting for ${description}; last=${JSON.stringify(last)}`);
}

async function navigateAndWaitForLoad(page, url, description) {
  const eventStart = page.events.length;
  await page.send("Page.navigate", { url });
  await waitFor(
    () => page.events.slice(eventStart).some((event) => event.method === "Page.loadEventFired"),
    description,
  );
}

async function reloadAndWaitForLoad(page, description) {
  const eventStart = page.events.length;
  await page.send("Page.reload", { ignoreCache: true });
  await waitFor(
    () => page.events.slice(eventStart).some((event) => event.method === "Page.loadEventFired"),
    description,
  );
}

function collectConsoleErrors(page) {
  return page.events
    .filter((event) =>
      event.method === "Runtime.exceptionThrown" ||
      (event.method === "Runtime.consoleAPICalled" && event.params?.type === "error") ||
      (event.method === "Log.entryAdded" && event.params?.entry?.level === "error"),
    )
    .map((event) =>
      event.params?.exceptionDetails?.text ??
      event.params?.entry?.text ??
      event.params?.args?.[0]?.value ??
      "browser error",
    );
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
    this.events = [];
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
      if (message.id === undefined) {
        this.events.push(message);
        return;
      }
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

async function newPage({
  url = "about:blank",
  offline = false,
  disableJavaScript = false,
  width = 390,
  height = 844,
  browserContextId,
} = {}) {
  const { targetId } = await browser.send("Target.createTarget", {
    url: "about:blank",
    ...(browserContextId ? { browserContextId } : {}),
  });
  const targetInfo = await waitFor(async () => {
    const targets = await getJson(`${debugBase}/json/list`);
    return targets.find((target) => target.id === targetId);
  }, "new browser page");
  const page = new Cdp(targetInfo.webSocketDebuggerUrl);
  page.targetId = targetId;
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("DOM.enable");
  await page.send("Accessibility.enable");
  await page.send("Network.enable");
  if (!disableJavaScript) {
    await page.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `(() => {
        class TestSpeechRecognition {
          start() {
            window.__archonFakeSpeech = this;
            this.onstart?.();
          }
          stop() { this.onend?.(); }
          abort() { this.onend?.(); }
          emit(text) {
            this.onresult?.({ results: [{ isFinal: true, 0: { transcript: text } }] });
            this.onend?.();
          }
        }
        window.SpeechRecognition = TestSpeechRecognition;
      })();`,
    });
  }
  await page.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width <= 767,
  });
  if (offline) {
    await page.send("Network.emulateNetworkConditions", {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0,
      connectionType: "none",
    });
  }
  if (disableJavaScript) {
    await page.send("Emulation.setScriptExecutionDisabled", { value: true });
  }
  if (url !== "about:blank") await page.send("Page.navigate", { url });
  return { page, targetId };
}

async function press(page, key, code = key) {
  if (page.targetId) {
    await browser.send("Target.activateTarget", { targetId: page.targetId });
    await page.send("Page.bringToFront");
    await waitFor(
      () => page.evaluate(`document.visibilityState === 'visible' && document.hasFocus()`),
      `browser target focus before pressing ${key}`,
    );
  }
  const keyCode = {
    Enter: 13,
    Escape: 27,
    Tab: 9,
    " ": 32,
    ArrowRight: 39,
    ArrowLeft: 37,
  }[key];
  const common = {
    key,
    code,
    windowsVirtualKeyCode: keyCode,
    nativeVirtualKeyCode: keyCode,
    ...(key === "Enter" ? { text: "\r", unmodifiedText: "\r" } : {}),
    ...(key === " " ? { text: " ", unmodifiedText: " " } : {}),
  };
  await page.send("Input.dispatchKeyEvent", { type: "keyDown", ...common });
  await page.send("Input.dispatchKeyEvent", { type: "keyUp", ...common });
}

async function pressControlEnter(page) {
  await page.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Control",
    code: "ControlLeft",
    windowsVirtualKeyCode: 17,
    nativeVirtualKeyCode: 17,
  });
  await page.send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Enter",
    code: "Enter",
    windowsVirtualKeyCode: 13,
    nativeVirtualKeyCode: 13,
    modifiers: 2,
  });
  await page.send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Enter",
    code: "Enter",
    windowsVirtualKeyCode: 13,
    nativeVirtualKeyCode: 13,
    modifiers: 2,
  });
  await page.send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Control",
    code: "ControlLeft",
    windowsVirtualKeyCode: 17,
    nativeVirtualKeyCode: 17,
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

async function clickElement(page, selector) {
  if (page.targetId) {
    await browser.send("Target.activateTarget", { targetId: page.targetId });
    await page.send("Page.bringToFront");
    await waitFor(
      () => page.evaluate(`document.visibilityState === 'visible' && document.hasFocus()`),
      `browser target focus before clicking ${selector}`,
    );
  }
  const box = await page.evaluate(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return null;
    element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const rect = element.getBoundingClientRect();
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    const top = document.elementFromPoint(x, y);
    return {
      x,
      y,
      hit: Boolean(top && (top === element || element.contains(top))),
      topElement: top?.tagName ?? null,
      topTestId: top?.getAttribute('data-testid') ?? null,
    };
  })()`);
  assert.ok(box, `Clickable element not found: ${selector}`);
  assert.equal(
    box.hit,
    true,
    `Clickable element must be hit-testable after target activation: ${selector} ${JSON.stringify(box)}`,
  );
  await page.send("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: box.x,
    y: box.y,
    buttons: 0,
    pointerType: "mouse",
  });
  await page.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: box.x,
    y: box.y,
    button: "left",
    buttons: 1,
    pointerType: "mouse",
    clickCount: 1,
  });
  await page.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: box.x,
    y: box.y,
    button: "left",
    buttons: 0,
    pointerType: "mouse",
    clickCount: 1,
  });
}

async function setSelectValue(page, selector, value) {
  await page.evaluate(`(() => {
    const select = document.querySelector(${JSON.stringify(selector)});
    if (!select) throw new Error('Select not found: ' + ${JSON.stringify(selector)});
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
    if (!setter) throw new Error('Native select value setter is unavailable.');
    setter.call(select, ${JSON.stringify(value)});
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
}

async function loadComparisonFromModels(page) {
  await waitFor(
    () =>
      page.evaluate(
        `(() => {
          const button = document.querySelector('[data-testid="button-g4lo-compare"]');
          return Boolean(button && !button.disabled);
        })()`,
      ),
    "model comparison control enabled before a new run",
    60_000,
    10,
  );
  await page.evaluate(
    `document.querySelector('[data-testid="button-g4lo-compare"]').click()`,
  );
  try {
    await waitFor(
      () =>
        page.evaluate(
          `(() => {
            const button = document.querySelector('[data-testid="button-g4lo-compare"]');
            const status = document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText || '';
            const running = button?.disabled === true && status.includes('Running one short');
            const alreadyFinished = button?.disabled === false &&
              status.includes('Both local model runs finished') &&
              Boolean(
                document.querySelector('[data-testid="output-f32-reference"]') &&
                document.querySelector('[data-testid="output-int8-experimental"]') &&
                document.querySelector('[data-testid="geometry-reference-result"]'),
              );
            return running || alreadyFinished;
          })()`,
        ),
      "new model comparison started or completed",
      15_000,
      10,
    );
  } catch (error) {
    const state = await page.evaluate(`(() => ({
      buttonDisabled: document.querySelector('[data-testid="button-g4lo-compare"]')?.disabled ?? null,
      status: document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText || '',
      modelStatus: document.querySelector('[data-testid="model-files-status"]')?.innerText || '',
      error: document.querySelector('[role="alert"]')?.innerText || ''
    }))()`);
    throw new Error(`${error instanceof Error ? error.message : String(error)}; start state=${JSON.stringify(state)}`);
  }
  try {
    await waitFor(
      () =>
        page.evaluate(
          `(() => {
            const button = document.querySelector('[data-testid="button-g4lo-compare"]');
            const status = document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText || '';
            return button?.disabled === false &&
              status.includes('Both local model runs finished') &&
            Boolean(
              document.querySelector('[data-testid="output-f32-reference"]') &&
              document.querySelector('[data-testid="output-int8-experimental"]') &&
              document.querySelector('[data-testid="geometry-reference-result"]'),
            );
          })()`,
        ),
      "fresh model outputs and independent geometry result completed",
      60_000,
      10,
    );
  } catch (error) {
    const state = await page.evaluate(`(() => ({
      buttonDisabled: document.querySelector('[data-testid="button-g4lo-compare"]')?.disabled ?? null,
      status: document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText || '',
      error: document.querySelector('[role="alert"]')?.innerText || '',
      referencePresent: Boolean(document.querySelector('[data-testid="output-f32-reference"]')),
      experimental8bitPresent: Boolean(document.querySelector('[data-testid="output-int8-experimental"]')),
      geometryPresent: Boolean(document.querySelector('[data-testid="geometry-reference-result"]'))
    }))()`);
    throw new Error(`${error instanceof Error ? error.message : String(error)}; final comparison state=${JSON.stringify(state)}`);
  }
  return page.evaluate(`({
    geometry: document.querySelector('[data-testid="geometry-reference-result"]').innerText,
    reference: document.querySelector('[data-testid="output-f32-reference"]').innerText,
    experimental8bit: document.querySelector('[data-testid="output-int8-experimental"]').innerText,
    completionNotice: document.querySelector('[data-testid="geometry-reference-result"]').parentElement.innerText
  })`);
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
  await page.evaluate(`(() => {
    const checkbox = document.querySelector('[data-testid="checkbox-keep-public-models"]');
    if (checkbox && !checkbox.checked) checkbox.click();
  })()`);
  await page.evaluate(
    `document.querySelector('[data-testid="button-g4lo-load-models"]').click()`,
  );
  await sleep(500);
  const started = await page.evaluate(`({
    status: document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText || '',
    error: document.querySelector('[role="alert"]')?.innerText || '',
    loadDisabled: document.querySelector('[data-testid="button-g4lo-load-models"]')?.disabled,
    selectedFiles: [...document.querySelectorAll('input[type="file"]')].map((input) => ({
      name: input.files?.[0]?.name || '',
      size: input.files?.[0]?.size || 0
    }))
  })`);
  assert.ok(
    /reading|passed their digest checks/i.test(started.status),
    `Model verification did not start or finish: ${JSON.stringify(started)}`,
  );
  const verification = await waitFor(
    () =>
      page.evaluate(`(() => {
        const button = document.querySelector('[data-testid="button-g4lo-load-models"]');
        const status = document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText || '';
        if (button?.disabled || status.toLowerCase().includes('reading')) return null;
        return {
          status,
          error: document.querySelector('[role="alert"]')?.innerText || ''
        };
      })()`),
    "both local model files verification result",
  );
  assert.match(
    verification.status,
    /passed their digest checks/i,
    `Model verification did not succeed: ${JSON.stringify(verification)}`,
  );
  const savedStatus = await waitFor(
    () =>
      page.evaluate(
        `document.querySelector('[data-testid="public-model-storage-status"]')?.innerText
          .includes('Both files were re-verified and saved locally')`,
      ),
    "verified public models saved to IndexedDB",
  );
  assert.equal(savedStatus, true);
  const savedBundleAudit = await page.evaluate(`(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('archon-public-bpe-models', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const records = await new Promise((resolve, reject) => {
      const request = database.transaction('verified-bundles', 'readonly')
        .objectStore('verified-bundles').getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return Promise.all(records.map(async (record) => {
      const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', record.data))]
        .map((byte) => byte.toString(16).padStart(2, '0')).join('');
      return {
        kind: record.kind,
        bytes: record.data.byteLength,
        declaredBytes: record.bytes,
        digest,
        declaredDigest: record.sha256,
      };
    }));
  })()`);
  assert.equal(savedBundleAudit.length, 2);
  for (const bundle of savedBundleAudit) {
    assert.equal(bundle.bytes, bundle.declaredBytes);
    assert.equal(bundle.digest, bundle.declaredDigest);
  }
  await assertEfficiencyModelDigests(page);
  return loadComparisonFromModels(page);
}

async function assertEfficiencyModelDigests(page) {
  await page.evaluate(`(() => {
    const panel = document.querySelector('[data-testid="efficiency-lab-panel"]');
    if (panel) panel.open = true;
  })()`);
  const current = await waitFor(
    () => page.evaluate(`(() => {
      const readiness = document.querySelector('[data-testid="efficiency-lab-readiness"]')?.innerText || '';
      if (!readiness) return null;
      return {
        readiness,
        reference: document.querySelector('[data-testid="efficiency-lab-reference-digest"]')?.innerText.trim() || '',
        quantized: document.querySelector('[data-testid="efficiency-lab-quantized-digest"]')?.innerText.trim() || ''
      };
    })()`),
    "Efficiency Lab readiness and current bundle hashes",
  );
  assert.match(
    current.readiness,
    /Both public model bundles are verified and loaded for this session/i,
  );
  assert.equal(current.reference, expectedReferenceDigest);
  assert.equal(current.quantized, expectedQuantizedDigest);
}

async function loadSavedAndCompare(page) {
  const selectedFileCount = await page.evaluate(
    `[...document.querySelectorAll('input[type="file"]')]
      .reduce((count, input) => count + (input.files?.length || 0), 0)`,
  );
  assert.equal(selectedFileCount, 0, "Offline relaunch should not require file reselection.");
  await waitFor(
    () =>
      page.evaluate(
        `!document.querySelector('[data-testid="button-g4lo-load-saved"]').disabled`,
      ),
    "saved public model files available after relaunch",
  );
  await page.evaluate(
    `document.querySelector('[data-testid="button-g4lo-load-saved"]').click()`,
  );
  await waitFor(
    () =>
      page.evaluate(
        `document.querySelector('[data-testid="model-files-status"]')?.innerText
          .toLowerCase().includes('loaded for this session')`,
      ),
    "saved files loaded and digest-verified after offline relaunch",
  );
  await assertEfficiencyModelDigests(page);
  return loadComparisonFromModels(page);
}

async function runOfflineEfficiencyLab(page) {
  await page.evaluate(`(() => {
    const panel = document.querySelector('[data-testid="efficiency-lab-panel"]');
    if (!panel) throw new Error('Efficiency Lab panel is missing from the Device Lab.');
    panel.open = true;
  })()`);
  await waitFor(
    () =>
      page.evaluate(
        `!document.querySelector('[data-testid="button-efficiency-lab-run"]').disabled`,
      ),
    "Efficiency Lab ready after re-verifying saved F32 and INT8-stored weights",
  );
  const eventStart = page.events.length;
  await page.evaluate(
    `document.querySelector('[data-testid="button-efficiency-lab-run"]').focus()`,
  );
  await press(page, "Enter");
  const result = await waitFor(
    () =>
      page.evaluate(`(() => {
        const output = document.querySelector('[data-testid="efficiency-lab-results"]');
        if (!output) return null;
        return {
          status: document.querySelector('[data-testid="efficiency-lab-status"]')?.innerText ?? '',
          metrics: document.querySelector('[data-testid="efficiency-lab-metrics"]')?.innerText ?? '',
          categories: document.querySelector('[data-testid="efficiency-lab-categories"]')?.innerText ?? '',
          text: document.querySelector('[data-testid="efficiency-lab-panel"]')?.innerText ?? '',
          online: navigator.onLine,
          exportAvailable: !document.querySelector('[data-testid="button-efficiency-lab-export"]')?.disabled,
          energyUnknown: document.querySelector('[data-testid="efficiency-lab-panel"]')?.innerText.includes('Energy (J), battery change, thermal measurements, and correctness per joule are unknown'),
          promptOmitted: !document.querySelector('[data-testid="efficiency-lab-panel"]')?.innerText.includes('G4LO x=3,y=4,t=0,d=0,a=0,e=0'),
          rawOutputOmitted: !document.querySelector('[data-testid="efficiency-lab-panel"]')?.innerText.includes('ed ed ed ed')
        };
      })()`),
    "the fixed offline Efficiency Lab run completed or recorded all interrupted cases",
    150_000,
    500,
  );
  assert.equal(result.online, false);
  assert.match(result.status, /Run (complete|cancelled|failed)/);
  assert.match(result.metrics, /Exact complete answers \/ planned/);
  assert.match(result.categories, /G4LO displacement/);
  assert.equal(result.exportAvailable, true);
  assert.equal(result.energyUnknown, true);
  assert.equal(result.promptOmitted, true);
  assert.equal(result.rawOutputOmitted, true);
  const inferenceNetworkRequests = page.events
    .slice(eventStart)
    .filter(
      (event) =>
        event.method === "Network.requestWillBeSent" ||
        event.method === "Network.loadingFailed",
    )
    .map((event) => ({
      method: event.method,
      url: event.params?.request?.url ?? event.params?.requestId ?? "unknown",
    }));
  assert.deepEqual(
    inferenceNetworkRequests,
    [],
    "Efficiency Lab inference must not issue network requests while offline.",
  );
  return {
    status: result.status,
    metrics: result.metrics,
    categories: result.categories,
    online: result.online,
    inferenceNetworkRequests,
  };
}

async function stopEfficiencyWithMockedWorker(page, mode) {
  await page.evaluate(`(() => {
    const panel = document.querySelector('[data-testid="efficiency-lab-panel"]');
    if (!panel) throw new Error('Efficiency Lab panel is missing.');
    panel.open = true;
    window.__efficiencyOriginalPostMessage = Worker.prototype.postMessage;
    window.__efficiencyRunHeld = false;
    Worker.prototype.postMessage = function(message, ...transfer) {
      if (message?.type === 'efficiency-run') {
        window.__efficiencyRunHeld = true;
        return;
      }
      return window.__efficiencyOriginalPostMessage.call(this, message, ...transfer);
    };
  })()`);
  await waitFor(
    () =>
      page.evaluate(
        `!document.querySelector('[data-testid="button-efficiency-lab-run"]').disabled`,
      ),
    "Efficiency Lab mock cancellation precondition",
  );
  await page.evaluate(
    `document.querySelector('[data-testid="button-efficiency-lab-run"]').focus()`,
  );
  await press(page, "Enter");
  await waitFor(
    () =>
      page.evaluate(
        `window.__efficiencyRunHeld &&
         Boolean(document.querySelector('[data-testid="button-efficiency-lab-cancel"]'))`,
      ),
    "Efficiency Lab user-triggered request held before the mock stop",
  );
  if (mode === "user") {
    await page.evaluate(
      `document.querySelector('[data-testid="button-efficiency-lab-cancel"]').focus()`,
    );
    await press(page, "Enter");
  } else {
    await page.evaluate(`(() => {
      window.__efficiencyVisibilityDescriptor =
        Object.getOwnPropertyDescriptor(document, 'visibilityState');
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'hidden',
      });
      document.dispatchEvent(new Event('visibilitychange'));
    })()`);
  }
  let stopped;
  try {
    stopped = await waitFor(
      () =>
        page.evaluate(`(() => {
          const results = document.querySelector('[data-testid="efficiency-lab-results"]');
          const status = document.querySelector('[data-testid="efficiency-lab-status"]')?.innerText ?? '';
          const metrics = document.querySelector('[data-testid="efficiency-lab-metrics"]')?.innerText ?? '';
          return results && /(?:Run cancelled|Efficiency Lab stopped)/i.test(status)
            ? {
                status,
                metrics,
                workerReady: document.querySelector('[data-testid="shared-model-loader-status"]')?.innerText ?? '',
                referenceDigest: document.querySelector('[data-testid="efficiency-lab-reference-digest"]')?.innerText.trim() ?? '',
                quantizedDigest: document.querySelector('[data-testid="efficiency-lab-quantized-digest"]')?.innerText.trim() ?? ''
              }
            : null;
        })()`),
      `Efficiency Lab ${mode} stop retained the full cancelled denominator`,
      10_000,
      100,
    );
  } catch (error) {
    const diagnostic = await page.evaluate(`(() => ({
      mode: ${JSON.stringify(mode)},
      visibility: document.visibilityState,
      status: document.querySelector('[data-testid="efficiency-lab-status"]')?.innerText ?? '',
      resultsPresent: Boolean(document.querySelector('[data-testid="efficiency-lab-results"]')),
      metrics: document.querySelector('[data-testid="efficiency-lab-metrics"]')?.innerText ?? '',
      runDisabled: document.querySelector('[data-testid="button-efficiency-lab-run"]')?.disabled ?? null,
      cancelPresent: Boolean(document.querySelector('[data-testid="button-efficiency-lab-cancel"]')),
      runHeld: window.__efficiencyRunHeld,
      modelStatus: document.querySelector('[data-testid="shared-model-loader-status"]')?.innerText ?? ''
    }))()`);
    throw new Error(`${error instanceof Error ? error.message : String(error)}; diagnostic=${JSON.stringify(diagnostic)}`);
  }
  assert.match(stopped.metrics, /0\s+·\s+0\s+·\s+15\s+·\s+0/);
  const allScheduledCancelled = stopped.metrics.includes("0 · 0 · 15 · 0");
  assert.equal(allScheduledCancelled, true);
  assert.equal(stopped.referenceDigest, "not loaded");
  assert.equal(stopped.quantizedDigest, "not loaded");
  if (mode === "hidden") {
    await page.evaluate(`(() => {
      if (window.__efficiencyVisibilityDescriptor) {
        Object.defineProperty(document, 'visibilityState', window.__efficiencyVisibilityDescriptor);
      } else {
        delete document.visibilityState;
      }
      document.dispatchEvent(new Event('visibilitychange'));
    })()`);
  }
  await page.evaluate(`Worker.prototype.postMessage = window.__efficiencyOriginalPostMessage`);
  const noResume = await page.evaluate(
    `document.querySelector('[data-testid="button-efficiency-lab-run"]')?.disabled === true`,
  );
  assert.equal(noResume, true, "Stopped work must not resume automatically.");
  return {
    mode,
    status: stopped.status,
    allScheduledCancelled,
    noAutomaticResume: noResume,
  };
}

async function openChat(page) {
  const launcher = await page.evaluate(`(() => {
    const button = document.querySelector('[data-testid="button-chat-open"]');
    return {
      accessibleName: button.getAttribute('aria-label'),
      visibleLabel: button.querySelector('.archon-chat-launch-label-short')?.innerText,
      width: Math.round(button.getBoundingClientRect().width),
      height: Math.round(button.getBoundingClientRect().height),
    };
  })()`);
  await page.evaluate(
    `document.querySelector('[data-testid="button-chat-open"]').click()`,
  );
  await waitFor(
    () =>
      page.evaluate(
        `Boolean(document.querySelector('[data-testid="panel-archon-chat"]'))`,
      ),
    "Archon chat panel opened",
  );
  await waitFor(
    () => page.evaluate(`(() => {
      const button = document.querySelector('[data-testid="button-chat-submit"]');
      if (!button) return false;
      const rect = button.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= window.innerHeight;
    })()`),
    "the chat composer and send button are visible after opening",
  );
  const panel = await page.evaluate(`({
    title: document.querySelector('[data-testid="panel-archon-chat"] h2')?.innerText,
    focusTag: document.activeElement?.tagName,
    focusText: document.activeElement?.innerText,
    inputFontSize: getComputedStyle(document.querySelector('[data-testid="input-chat-prompt"]')).fontSize,
    sendHeight: Math.round(document.querySelector('[data-testid="button-chat-submit"]').getBoundingClientRect().height),
    sendVisible: (() => {
      const rect = document.querySelector('[data-testid="button-chat-submit"]').getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= window.innerHeight;
    })(),
    localOnly: /does not send your prompt to a remote model/i.test(document.querySelector('[data-testid="panel-archon-chat"]').innerText),
    pilotLabel: /94,528-parameter BPE pilot.*not the unbuilt 2B model/i.test(document.querySelector('[data-testid="panel-archon-chat"]').innerText),
    modelReady: document.querySelector('[data-testid="status-model-ready"]')?.innerText
  })`);
  return { ...panel, launcher };
}

async function waitForChatReply(page) {
  try {
    return await waitFor(
      () =>
        page.evaluate(`(() => {
          const assistant = [...document.querySelectorAll('.archon-chat-message.is-assistant')].at(-1);
          const detail = assistant?.querySelector('[data-testid^="detail-chat-message-"]');
          return assistant && detail ? {
            text: assistant.querySelector('.archon-chat-message-text')?.textContent || '',
            detail: detail.textContent || '',
            role: assistant.querySelector('.archon-chat-role')?.textContent || '',
            copyButton: Boolean(assistant.querySelector('[data-testid^="button-copy-message-"]')),
          } : null;
        })()`),
      "actual local chat response and finish details",
      120_000,
    );
  } catch (error) {
    console.error("Chat response diagnostic:", await page.evaluate(`({
      status: document.querySelector('[data-testid="status-chat-live"]')?.innerText || '',
      error: document.querySelector('[data-testid="status-chat-error"]')?.innerText || '',
      model: document.querySelector('[data-testid="status-model-ready"]')?.innerText || '',
      modelLoad: document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText || '',
      prompt: document.querySelector('[data-testid="input-chat-prompt"]')?.value || '',
      busy: [...document.querySelectorAll('button')].some((button) => button.textContent.includes('RUN') && button.disabled),
      messages: [...document.querySelectorAll('.archon-chat-message')].map((message) => message.innerText),
    })`));
    throw error;
  }
}

let staticMathPage;
let staticMathTarget;
let staticMathAudit;
let directMathReloadAudit;
let directRoadmapReloadAudit;

try {
  await browser.send("Browser.grantPermissions", {
    origin: baseUrl,
    permissions: ["clipboardReadWrite"],
  });
  const { page: onlinePage, targetId: onlineTarget } = await newPage({
    url: baseUrl,
  });
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.readyState === 'complete' &&
         Boolean(document.querySelector('#hero-title')) &&
         Boolean(document.querySelector('.portal-home-actions a[href="#use-archon"]'))`,
      ),
    "initial homepage and local-demo action",
  );
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('.portal-journey-example'))`),
    "home-page 3–4–5 math-guide link",
  );
  const initialLoadMetrics = await waitFor(
    () => onlinePage.evaluate(`(() => {
      const navigation = performance.getEntriesByType('navigation')[0];
      const appReady = performance.getEntriesByName('archon-app-ready').at(-1);
      const paints = performance.getEntriesByType('paint');
      return {
        firstContentfulPaintMs: paints.find((entry) => entry.name === 'first-contentful-paint')?.startTime ?? null,
        domContentLoadedMs: navigation?.domContentLoadedEventEnd ?? null,
        loadEventMs: navigation?.loadEventEnd ?? null,
        appReadyMs: appReady?.startTime ?? null,
        title: document.querySelector('#hero-title')?.textContent?.trim(),
        navReady: Boolean(document.querySelector('.portal-journey-nav[aria-label="Five-step learning journey"]')),
        statusAndActionsPresent: (() => {
          const status = document.querySelector('.portal-home-status');
          const actions = document.querySelector('.portal-home-actions');
          return Boolean(status && actions);
        })(),
         researchAims: (() => {
           const section = document.querySelector('#why-be-excited-about-archon');
           const detailed = document.querySelector('#two-tests-two-jobs');
           const cards = [...(section?.querySelectorAll('.why-archon-card') ?? [])];
           const grid = section?.querySelector('.why-archon-cards');
           return {
             present: Boolean(section),
             beforeDetailedEvidence: Boolean(section && detailed && section.compareDocumentPosition(detailed) & Node.DOCUMENT_POSITION_FOLLOWING),
             cardCount: cards.length,
             linkHrefs: [...(section?.querySelectorAll('.why-archon-links a') ?? [])].map((link) => new URL(link.href).pathname + new URL(link.href).hash),
             disclaimer: section?.querySelector('.why-archon-disclaimer strong')?.textContent?.trim() ?? null,
             columns: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : null,
             pageWidth: document.documentElement.scrollWidth,
             viewportWidth: window.innerWidth,
           };
         })(),
        lazyHostedLoaded: Boolean(document.querySelector('#public-demo')),
         homeGeometryLoaded: Boolean(document.querySelector('[data-testid="home-g4lo-calculator"]')),
         homeGeometryPlaceholder: Boolean(document.querySelector('.portal-journey-example')),
         homeGeometryLink: (() => {
           const link = document.querySelector('.portal-journey-example');
           return link ? new URL(link.href).pathname + new URL(link.href).hash : null;
         })(),
        benchmarkLoaded: Boolean(document.querySelector('#benchmark-lab')),
      };
    })()`),
    "initial paint and on-demand app readiness metrics",
  );
  const responseEvents = onlinePage.events.filter(
    (event) => event.method === "Network.responseReceived",
  );
  const finishedEvents = new Map(
    onlinePage.events
      .filter((event) => event.method === "Network.loadingFinished")
      .map((event) => [event.params.requestId, event.params]),
  );
  const initialResources = responseEvents
    .map((event) => {
      const finished = finishedEvents.get(event.params.requestId);
      if (!finished) return null;
      return {
        type: event.params.type,
        url: event.params.response.url,
        transferBytes: finished.encodedDataLength,
      };
    })
    .filter(Boolean);
  const initialTransfer = initialResources.reduce((total, item) => total + item.transferBytes, 0);
  const initialJsResources = initialResources.filter((item) => item.type === "Script");
  const initialJsTransfer = initialJsResources.reduce((total, item) => total + item.transferBytes, 0);
  assert.equal(initialLoadMetrics.lazyHostedLoaded, false, "Hosted demo must not load on first view.");
  assert.equal(initialLoadMetrics.navReady, true, "The five-step learning journey should be available on first view.");
  assert.equal(initialLoadMetrics.statusAndActionsPresent, true, "The latest research status and primary homepage action should both be available.");
  assert.equal(initialLoadMetrics.researchAims.present, true, "The homepage research aims section should render.");
  assert.equal(initialLoadMetrics.researchAims.beforeDetailedEvidence, true, "The research aims section should precede detailed evidence.");
  assert.equal(initialLoadMetrics.researchAims.cardCount, 3);
  assert.deepEqual(initialLoadMetrics.researchAims.linkHrefs, [
    "/learn/",
    "/evidence/#december-20-runtime-overhead",
    "/labs/#benchmark-lab",
    "/math/",
  ]);
  assert.equal(initialLoadMetrics.researchAims.disclaimer, "These are research objectives under active investigation, not established production capabilities.");
  assert.equal(initialLoadMetrics.researchAims.columns, 1, "The phone layout should stack all three research cards.");
  assert.ok(initialLoadMetrics.researchAims.pageWidth <= initialLoadMetrics.researchAims.viewportWidth);
  assert.equal(initialLoadMetrics.homeGeometryLoaded, false, "The interactive calculator should wait until the reader reaches it.");
  assert.equal(initialLoadMetrics.homeGeometryPlaceholder, true, "The 3–4–5 example should remain available through its math-guide link.");
  assert.equal(initialLoadMetrics.homeGeometryLink, "/math/#g4lo-math", "The 3–4–5 link should open the existing Math example.");
  assert.equal(initialLoadMetrics.benchmarkLoaded, false, "Heavy local benchmark code must stay out of the home page.");

  const { page: researchAimsDesktopPage, targetId: researchAimsDesktopTarget } = await newPage({
    width: 1440,
    height: 1000,
  });
  await navigateAndWaitForLoad(
    researchAimsDesktopPage,
    new URL("/#why-be-excited-about-archon", baseUrl).href,
    "direct homepage research aims anchor",
  );
  await sleep(100);
  const researchAimsDesktop = await researchAimsDesktopPage.evaluate(`(() => {
    const section = document.querySelector('#why-be-excited-about-archon');
    const grid = section?.querySelector('.why-archon-cards');
    const styleSheets = [...document.styleSheets].map((sheet) => {
      try {
        return { href: sheet.href, rules: sheet.cssRules.length };
      } catch {
        return { href: sheet.href, rules: "inaccessible" };
      }
    });
    return {
      hash: location.hash,
      columns: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : null,
      cards: section?.querySelectorAll('.why-archon-card').length ?? 0,
      pageWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      gridTemplateColumns: grid ? getComputedStyle(grid).gridTemplateColumns : null,
      gridDisplay: grid ? getComputedStyle(grid).display : null,
      wideMediaQuery: matchMedia('(min-width: 960px)').matches,
      stylesheetLinks: [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.href),
      styleSheets,
      cssResources: performance.getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter((name) => name.endsWith('.css')),
    };
  })()`);
  assert.equal(researchAimsDesktop.hash, "#why-be-excited-about-archon");
  assert.equal(
    researchAimsDesktop.columns,
    3,
    `The desktop layout should show three equally prominent cards: ${JSON.stringify(researchAimsDesktop)}`,
  );
  assert.equal(researchAimsDesktop.cards, 3);
  assert.ok(researchAimsDesktop.pageWidth <= researchAimsDesktop.viewportWidth);
  await browser.send("Target.closeTarget", { targetId: researchAimsDesktopTarget });
  researchAimsDesktopPage.close();

  const socialPreviewAudit = await onlinePage.evaluate(`(async () => {
    const getMeta = (selector) => document.querySelector(selector)?.getAttribute('content') ?? '';
    const image = new Image();
    image.src = new URL('assets/runway-msc-bigfoot-social.webp', location.href).href;
    await image.decode();
    return {
      ogImage: getMeta('meta[property="og:image"]'),
      ogType: getMeta('meta[property="og:image:type"]'),
      ogWidth: getMeta('meta[property="og:image:width"]'),
      ogHeight: getMeta('meta[property="og:image:height"]'),
      twitterImage: getMeta('meta[name="twitter:image"]'),
      twitterCard: getMeta('meta[name="twitter:card"]'),
      assetPath: new URL(image.src).pathname,
      loadedWidth: image.naturalWidth,
      loadedHeight: image.naturalHeight,
      currentHeaderPage: document.querySelector('header nav a[aria-current="page"]')?.textContent?.trim()
    };
  })()`);
  assert.match(socialPreviewAudit.ogImage, /^https:\/\/archon-llm\.replit\.app\/assets\/runway-msc-bigfoot-social\.webp$/);
  assert.equal(socialPreviewAudit.ogType, "image/webp");
  assert.equal(socialPreviewAudit.ogWidth, "1200");
  assert.equal(socialPreviewAudit.ogHeight, "680");
  assert.equal(socialPreviewAudit.twitterImage, socialPreviewAudit.ogImage);
  assert.equal(socialPreviewAudit.twitterCard, "summary_large_image");
  assert.equal(socialPreviewAudit.assetPath, "/assets/runway-msc-bigfoot-social.webp");
  assert.deepEqual([socialPreviewAudit.loadedWidth, socialPreviewAudit.loadedHeight], [1200, 680]);
  assert.equal(socialPreviewAudit.currentHeaderPage, "Home");

  const { page: efficiencyAnchorPage, targetId: efficiencyAnchorTarget } = await newPage({
    width: 1440,
    height: 1000,
  });
  await navigateAndWaitForLoad(
    efficiencyAnchorPage,
    new URL("/#efficiency-of-intelligence", baseUrl).href,
    "direct homepage efficiency section anchor",
  );
  await waitFor(
    () => efficiencyAnchorPage.evaluate(`location.pathname === '/math/' && location.hash === '#efficiency-of-intelligence' && Boolean(document.querySelector('.portal-math-tools #efficiency-of-intelligence [data-testid="efficiency-calculator"]'))`),
    "legacy homepage efficiency link opens its Math route",
  );
  const desktopEfficiencyLayout = await efficiencyAnchorPage.evaluate(`(() => {
    const grid = document.querySelector('.portal-math-tools #efficiency-of-intelligence');
    const cards = [
      grid?.querySelector('[data-testid="efficiency-calculator"]'),
      grid?.querySelector('[data-testid="amdahl-explorer"]'),
    ].filter(Boolean);
    return {
      path: location.pathname,
      columns: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : null,
      cardWidths: cards.map((card) => card.getBoundingClientRect().width),
      pageWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    };
  })()`);
  assert.equal(desktopEfficiencyLayout.path, "/math/");
  assert.equal(desktopEfficiencyLayout.columns, 1);
  assert.equal(desktopEfficiencyLayout.cardWidths.length, 2);
  assert.ok(Math.abs(desktopEfficiencyLayout.cardWidths[0] - desktopEfficiencyLayout.cardWidths[1]) < 1);
  assert.ok(desktopEfficiencyLayout.pageWidth <= desktopEfficiencyLayout.viewportWidth);
  const efficiencyCalculatorAudit = await efficiencyAnchorPage.evaluate(`(async () => {
    const section = document.querySelector('[data-testid="efficiency-calculator"]');
    const mathTools = document.querySelector('.portal-math-tools');
    const input = (id) => section?.querySelector('[data-testid="' + id + '"]');
    const output = (id) => section?.querySelector('[data-testid="' + id + '"]')?.textContent?.trim();
    const setValue = (element, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(element, value);
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const waitForRender = () => new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    const luminance = (value) => {
      const [r, g, b] = value.match(/[\\d.]+/g).slice(0, 3).map((part) => Number(part) / 255);
      const linear = (channel) => channel <= .04045
        ? channel / 12.92
        : ((channel + .055) / 1.055) ** 2.4;
      return .2126 * linear(r) + .7152 * linear(g) + .0722 * linear(b);
    };
    const contrast = (foreground, background) => {
      const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      return (values[0] + .05) / (values[1] + .05);
    };
    const timeInput = input('input-efficiency-elapsed-seconds');
    const memoryInput = input('input-efficiency-peak-memory');
    const energyInput = input('input-efficiency-measured-joules');
    const answerInput = input('input-efficiency-correct-answers');
    const requiredInputs = [answerInput, timeInput, memoryInput, energyInput];
    const inputTypes = requiredInputs.map((element) =>
      element instanceof HTMLInputElement ? element.type : null
    );
    if (inputTypes.some((type) => type === null)) {
      return { section: Boolean(section), inputTypes };
    }
    const initial = {
      time: output('metric-time-efficiency'),
      memory: output('metric-memory-efficiency'),
      energy: output('metric-energy-efficiency'),
    };
    setValue(answerInput, '6');
    setValue(timeInput, '2');
    setValue(memoryInput, '3');
    await waitForRender();
    const measuredRates = {
      time: output('metric-time-efficiency'),
      memory: output('metric-memory-efficiency'),
    };
    setValue(memoryInput, '0');
    await waitForRender();
    const zeroMemory = output('metric-memory-efficiency');
    const missingEnergy = output('metric-energy-efficiency');
    setValue(energyInput, '0');
    await waitForRender();
    const zeroEnergy = output('metric-energy-efficiency');
    setValue(energyInput, '12');
    await waitForRender();
    const measuredEnergy = output('metric-energy-efficiency');
    setValue(timeInput, '0');
    await waitForRender();
    const zeroTime = output('metric-time-efficiency');
    const bodyText = section?.querySelector('p');
    const bodyStyle = bodyText ? getComputedStyle(bodyText) : null;
    const cardStyle = section ? getComputedStyle(section) : null;
    return {
      section: Boolean(section),
      language: document.documentElement.lang,
      trackCards: mathTools?.querySelectorAll('[data-testid="efficiency-calculator"], [data-testid="amdahl-explorer"]').length ?? 0,
      inputTypes,
      calculatorLabels: [answerInput, timeInput, memoryInput, energyInput].map((element) =>
        element?.labels?.length ?? 0
      ),
      initial,
      measuredRates,
      zeroMemory,
      missingEnergy,
      zeroEnergy,
      measuredEnergy,
      zeroTime,
      cardTextContrast: bodyStyle && cardStyle
        ? contrast(bodyStyle.color, cardStyle.backgroundColor)
        : null,
      viewportWidth: window.innerWidth,
      pageWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    };
  })()`);
  assert.equal(efficiencyCalculatorAudit.section, true);
  assert.equal(efficiencyCalculatorAudit.language, "en-US");
  assert.equal(efficiencyCalculatorAudit.trackCards, 2);
  assert.deepEqual(efficiencyCalculatorAudit.inputTypes, ["number", "number", "number", "number"]);
  assert.deepEqual(efficiencyCalculatorAudit.calculatorLabels, [1, 1, 1, 1]);
  assert.deepEqual(efficiencyCalculatorAudit.initial, {
    time: "N/A",
    memory: "N/A",
    energy: "N/A",
  });
  assert.deepEqual(efficiencyCalculatorAudit.measuredRates, {
    time: "3.000 answers/s",
    memory: "2.000 answers/MiB",
  });
  assert.equal(efficiencyCalculatorAudit.zeroMemory, "N/A");
  assert.equal(efficiencyCalculatorAudit.missingEnergy, "N/A");
  assert.equal(efficiencyCalculatorAudit.zeroEnergy, "N/A");
  assert.equal(efficiencyCalculatorAudit.measuredEnergy, "0.500 answers/J");
  assert.equal(efficiencyCalculatorAudit.zeroTime, "N/A");
  assert.ok(efficiencyCalculatorAudit.cardTextContrast >= 4.5);
  assert.ok(efficiencyCalculatorAudit.pageWidth <= efficiencyCalculatorAudit.viewportWidth);
  assert.ok(efficiencyCalculatorAudit.bodyWidth <= efficiencyCalculatorAudit.viewportWidth);

  const amdahlExplorerAudit = await efficiencyAnchorPage.evaluate(`(async () => {
    const section = document.querySelector('[data-testid="amdahl-explorer"]');
    const input = (id) => section?.querySelector('[data-testid="' + id + '"]');
    const output = (id) => section?.querySelector('[data-testid="' + id + '"]')?.textContent?.trim();
    const setValue = (element, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(element, value);
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const waitForRender = () => new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    const fraction = input('input-amdahl-runtime-fraction');
    const kernel = input('input-amdahl-kernel-speedup');
    const initial = {
      total: output('amdahl-total-speedup'),
      limit: output('amdahl-maximum-speedup'),
    };
    setValue(fraction, '70');
    setValue(kernel, '5');
    await waitForRender();
    const selected = {
      total: output('amdahl-total-speedup'),
      limit: output('amdahl-maximum-speedup'),
      fraction: output('amdahl-runtime-fraction-value'),
      kernel: output('amdahl-kernel-speedup-value'),
    };
    setValue(fraction, '0');
    await waitForRender();
    const noOptimizedWork = output('amdahl-total-speedup');
    setValue(fraction, '100');
    await waitForRender();
    const allWorkOptimized = {
      total: output('amdahl-total-speedup'),
      limit: output('amdahl-maximum-speedup'),
    };
    return {
      section: Boolean(section),
      labels: [fraction, kernel].map((element) => Boolean(element?.closest('label'))),
      types: [fraction?.type, kernel?.type],
      minMax: [[fraction?.min, fraction?.max], [kernel?.min, kernel?.max]],
      initial,
      selected,
      noOptimizedWork,
      allWorkOptimized,
      disclaimer: section?.textContent?.includes('do not use measured Archon runtime shares or kernel speedups'),
      viewportWidth: window.innerWidth,
      pageWidth: document.documentElement.scrollWidth,
    };
  })()`);
  assert.equal(amdahlExplorerAudit.section, true);
  assert.deepEqual(amdahlExplorerAudit.labels, [true, true]);
  assert.deepEqual(amdahlExplorerAudit.types, ["range", "range"]);
  assert.deepEqual(amdahlExplorerAudit.minMax, [["0", "100"], ["1", "20"]]);
  assert.deepEqual(amdahlExplorerAudit.initial, { total: "1.60×", limit: "2.00×" });
  assert.deepEqual(amdahlExplorerAudit.selected, {
    total: "2.27×",
    limit: "3.33×",
    fraction: "70%",
    kernel: "5.0×",
  });
  assert.equal(amdahlExplorerAudit.noOptimizedWork, "1.00×");
  assert.deepEqual(amdahlExplorerAudit.allWorkOptimized, {
    total: "5.00×",
    limit: "No finite cap",
  });
  assert.equal(amdahlExplorerAudit.disclaimer, true);
  assert.ok(amdahlExplorerAudit.pageWidth <= amdahlExplorerAudit.viewportWidth);
  await browser.send("Target.closeTarget", { targetId: efficiencyAnchorTarget });
  efficiencyAnchorPage.close();

  const { browserContextId: journeyBrowserContext } = await browser.send("Target.createBrowserContext", {
    disposeOnDetach: true,
  });
  const { page: learnJourneyPage, targetId: learnJourneyTarget } = await newPage({
    url: new URL("/learn/", baseUrl).href,
    browserContextId: journeyBrowserContext,
  });
  await waitFor(
    () => learnJourneyPage.evaluate(`location.pathname === '/learn/' && Boolean(document.querySelector('[data-testid="button-journey-glossary"]'))`),
    "interactive learning journey route",
  );
  await clickElement(learnJourneyPage, '[data-testid="button-journey-glossary"]');
  const glossaryOpenAudit = await learnJourneyPage.evaluate(`({
    expanded: document.querySelector('[data-testid="button-journey-glossary"]')?.getAttribute('aria-expanded'),
    terms: document.querySelectorAll('#lj-glossary dt').length,
    visible: !document.querySelector('#lj-glossary')?.hidden,
  })`);
  assert.equal(glossaryOpenAudit.expanded, "true");
  assert.equal(glossaryOpenAudit.terms, 36);
  assert.equal(glossaryOpenAudit.visible, true);
  await clickElement(learnJourneyPage, '.lj-glossary-links a[href="#lj-term-model"]');
  await waitFor(
    () => learnJourneyPage.evaluate(`document.activeElement?.id === 'lj-term-model'`),
    "lesson glossary links open and focus the requested term",
  );
  await setSelectValue(learnJourneyPage, '[data-testid="select-journey-reading-level"]', "technical");
  await clickElement(learnJourneyPage, '[data-testid="journey-stage-understand"]');
  await waitFor(
    () => learnJourneyPage.evaluate(`document.querySelector('[data-testid="journey-stage-understand"]')?.getAttribute('aria-current') === 'step'`),
    "Understand stage selection",
  );
  const understandStageAudit = await learnJourneyPage.evaluate(`({
    current: document.querySelector('[data-testid="journey-stage-understand"]')?.getAttribute('aria-current'),
    hash: location.hash,
    level: document.querySelector('[data-testid="select-journey-reading-level"]')?.value,
    explanation: document.querySelector('.lj-body')?.textContent,
  })`);
  assert.equal(understandStageAudit.current, "step");
  assert.equal(understandStageAudit.hash, "#journey-understand");
  assert.equal(understandStageAudit.level, "technical");
  assert.match(understandStageAudit.explanation, /UTF-8 is a byte encoding/);
  await learnJourneyPage.evaluate("history.back()");
  await waitFor(
    () => learnJourneyPage.evaluate(`location.hash === '' && document.querySelector('[data-testid="journey-stage-discover"]')?.getAttribute('aria-current') === 'step'`),
    "journey back navigation restores the previous stage",
  );
  await learnJourneyPage.evaluate("history.forward()");
  await waitFor(
    () => learnJourneyPage.evaluate(`location.hash === '#journey-understand' && document.querySelector('[data-testid="journey-stage-understand"]')?.getAttribute('aria-current') === 'step'`),
    "journey forward navigation restores the selected stage",
  );
  await learnJourneyPage.evaluate(`document.querySelector('[data-testid="journey-stage-experiment"]')?.focus()`);
  await press(learnJourneyPage, "Enter");
  await waitFor(
    () => learnJourneyPage.evaluate(`Boolean(document.querySelector('[data-testid="journey-stage-experiment"]')?.getAttribute('aria-current') === 'step' && document.querySelector('#lj-triangle-fixture-heading'))`),
    "keyboard activation opens One Triangle worked fixture",
  );
  const triangleStageAudit = await learnJourneyPage.evaluate(`(() => ({
    heading: document.querySelector('#lj-triangle-fixture-heading')?.textContent,
    points: document.querySelector('.lj-triangle-fixture, .lj-experiment-stack code')?.textContent,
    labLink: document.querySelector('.lj-lesson-links a[href*="offline-phone-slice-01"]')?.getAttribute('href'),
     evidenceLink: document.querySelector('.lj-lesson-links a[href*="offline-phone-slice-evidence"]')?.getAttribute('href'),
     technicalSummary: document.querySelector('[data-testid="journey-technical-activity"] summary')?.textContent,
     duplicateFormula: (document.querySelector('.lj-experiment-stack')?.innerText.match(/determinant|area formula/gi) ?? []).length > 1,
    probabilityExampleHidden: !document.querySelector('.lj-word-demo'),
  }))()`);
  assert.match(triangleStageAudit.heading, /One Triangle fixture/i);
  assert.match(triangleStageAudit.points, /A=\(0,0\).*B=\(4,0\).*C=\(0,3\)/);
  assert.match(triangleStageAudit.labLink, /offline-phone-slice-01/);
  assert.match(triangleStageAudit.evidenceLink, /offline-phone-slice-evidence/);
  assert.match(triangleStageAudit.technicalSummary, /fixed input and parser limits/);
  assert.equal(triangleStageAudit.duplicateFormula, false);
  assert.equal(triangleStageAudit.probabilityExampleHidden, true);
  assert.ok(
    await learnJourneyPage.evaluate(`Boolean(document.querySelector('[data-testid="journey-technical-activity"]'))`),
    "Technical reading mode must expose the strict JSON contract.",
  );
  await setSelectValue(learnJourneyPage, '[data-testid="select-journey-reading-level"]', "intermediate");
  await waitFor(
    () => learnJourneyPage.evaluate(`Boolean(document.querySelector('[data-testid="journey-intermediate-activity"]'))`),
    "intermediate reading mode calculation trace",
  );
  assert.equal(
    await learnJourneyPage.evaluate(`Boolean(document.querySelector('[data-testid="journey-technical-activity"]'))`),
    false,
  );
  await setSelectValue(learnJourneyPage, '[data-testid="select-journey-reading-level"]', "beginner");
  await waitFor(
    () => learnJourneyPage.evaluate(`Boolean(document.querySelector('[data-testid="journey-beginner-activity"]'))`),
    "beginner reading mode guided glossary action",
  );
  if (await learnJourneyPage.evaluate(`!document.querySelector('#lj-glossary')?.hidden`)) {
    await clickElement(learnJourneyPage, '[data-testid="button-journey-glossary"]');
  }
  await waitFor(
    () => learnJourneyPage.evaluate(`document.querySelector('[data-testid="button-journey-glossary"]')?.getAttribute('aria-expanded') === 'false' && document.querySelector('#lj-glossary')?.hidden === true`),
    "close the glossary before testing the beginner glossary action",
  );
  await clickElement(learnJourneyPage, '[data-testid="journey-beginner-activity"] button');
  try {
    await waitFor(
      () => learnJourneyPage.evaluate(`Boolean(
        document.querySelector('[data-testid^="journey-stage-"][aria-current="step"]')?.getAttribute('data-testid') === 'journey-stage-experiment' &&
        !document.querySelector('#lj-glossary')?.hidden &&
        document.activeElement?.id.startsWith('lj-term-')
      )`),
      "opening the beginner glossary preserves the selected lesson and focuses its first term",
    );
  } catch (error) {
    const state = await learnJourneyPage.evaluate(`JSON.stringify({
      level: document.querySelector('[data-testid="select-journey-reading-level"]')?.value,
      activeStage: document.querySelector('[data-testid^="journey-stage-"][aria-current="step"]')?.getAttribute('data-testid'),
      hash: location.hash,
      glossaryExpanded: document.querySelector('[data-testid="button-journey-glossary"]')?.getAttribute('aria-expanded'),
      glossaryHidden: document.querySelector('#lj-glossary')?.hidden,
      activeElement: document.activeElement?.id ?? document.activeElement?.getAttribute('data-testid') ?? document.activeElement?.tagName,
      beginnerButton: document.querySelector('[data-testid="journey-beginner-activity"] button')?.textContent,
    })`);
    throw new Error(`${error instanceof Error ? error.message : String(error)}; state=${state}`);
  }
  assert.equal(
    await learnJourneyPage.evaluate(`document.querySelector('[data-testid^="journey-stage-"][aria-current="step"]')?.getAttribute('data-testid')`),
    "journey-stage-experiment",
    "Opening the glossary from the beginner activity must preserve the selected lesson.",
  );
  assert.equal(await learnJourneyPage.evaluate(`!document.querySelector('#lj-glossary')?.hidden`), true);
  await setSelectValue(learnJourneyPage, '[data-testid="select-journey-reading-level"]', "technical");
  assert.equal(
    await learnJourneyPage.evaluate(`document.querySelector('[data-testid^="journey-stage-"][aria-current="step"]')?.getAttribute('data-testid')`),
    "journey-stage-experiment",
    "Changing the reading level must preserve the selected lesson.",
  );
  try {
    await waitFor(
      () => learnJourneyPage.evaluate(`Boolean(document.querySelector('[data-testid="journey-technical-activity"]'))`),
      "technical reading mode activity after restoration",
    );
  } catch (error) {
    const state = await learnJourneyPage.evaluate(`JSON.stringify({
      level: document.querySelector('[data-testid="select-journey-reading-level"]')?.value,
      activeStage: document.querySelector('[data-testid^="journey-stage-"][aria-current="step"]')?.getAttribute('data-testid'),
      hash: location.hash,
      historyStage: history.state?.journeyStage,
      savedJourney: localStorage.getItem('archon-learn-journey-v1'),
      glossaryOpen: !document.querySelector('#lj-glossary')?.hidden,
      visibleActivities: [...document.querySelectorAll('[data-testid^="journey-"][data-testid$="-activity"]')].map((node) => node.getAttribute('data-testid')),
    })`);
    throw new Error(`${error instanceof Error ? error.message : String(error)}; state=${state}`);
  }
  const technicalRestoreAudit = await learnJourneyPage.evaluate(`(() => ({
    level: document.querySelector('.learn-journey')?.getAttribute('data-reading-level'),
    stage: document.querySelector('[data-testid^="journey-stage-"][aria-current="step"]')?.getAttribute('data-testid'),
    activityVisible: Boolean(document.querySelector('[data-testid="journey-technical-activity"]')),
  }))()`);
  assert.equal(technicalRestoreAudit.level, "technical");
  assert.equal(technicalRestoreAudit.stage, "journey-stage-experiment");
  assert.equal(technicalRestoreAudit.activityVisible, true);
  const launchFocusAudit = await learnJourneyPage.evaluate(`(() => {
    const launch = document.querySelector('[data-testid="journey-stage-launch"]');
    launch?.focus();
    return {
      exists: Boolean(launch),
      tagName: launch?.tagName ?? null,
      disabled: launch?.disabled ?? null,
      connected: launch?.isConnected ?? false,
      activeTestId: document.activeElement?.getAttribute('data-testid') ?? null,
      activeTagName: document.activeElement?.tagName ?? null,
    };
  })()`);
  assert.equal(
    launchFocusAudit.activeTestId,
    "journey-stage-launch",
    `The Launch stage must be keyboard focusable: ${JSON.stringify(launchFocusAudit)}`,
  );
  await press(learnJourneyPage, "Enter");
  try {
    await waitFor(
      () => learnJourneyPage.evaluate(`document.querySelector('[data-testid="journey-stage-launch"]')?.getAttribute('aria-current') === 'step'`),
      "Launch stage keyboard activation after reading-level restoration",
    );
  } catch (error) {
    const state = await learnJourneyPage.evaluate(`JSON.stringify({
      activeElement: document.activeElement?.getAttribute('data-testid') ?? document.activeElement?.tagName,
      stage: document.querySelector('[data-testid="journey-stage-launch"]')?.getAttribute('aria-current'),
      hash: location.hash,
      historyStage: history.state?.journeyStage,
      level: document.querySelector('[data-testid="select-journey-reading-level"]')?.value,
      activeStage: document.querySelector('[data-testid^="journey-stage-"][aria-current="step"]')?.getAttribute('data-testid'),
    })`);
    throw new Error(`${error instanceof Error ? error.message : String(error)}; keyboard state=${state}`);
  }
  await waitFor(
    () => learnJourneyPage.evaluate(`Boolean(document.querySelector('.lj-word-demo') && document.querySelector('.lj-weight-demo'))`),
    "Experiment controls",
  );
  const launchStageAudit = await learnJourneyPage.evaluate(`(() => {
    const field = document.querySelector('.lj-number-field input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(field, '2000000000');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return {
      visible: Boolean(document.querySelector('.lj-word-demo') && document.querySelector('.lj-weight-demo')),
      choices: [...document.querySelectorAll('.lj-choice')].map((button) => button.innerText.trim().replace(/\\s+/g, ' ')),
      storage: [...document.querySelectorAll('.lj-weight-result strong')].map((item) => item.textContent.trim()),
    };
  })()`);
  assert.equal(launchStageAudit.visible, true);
  assert.deepEqual(launchStageAudit.choices, ["mat 55%", "floor 25%", "chair 15%", "moon 5%"]);
  assert.deepEqual(launchStageAudit.storage, ["8 GB", "4 GB", "2 GB", "1 GB"]);
  await clickElement(learnJourneyPage, '.lj-choice');
  await waitFor(
    () => learnJourneyPage.evaluate(`document.querySelector('.lj-choice')?.getAttribute('aria-pressed') === 'true'`),
    "next-word choice state update",
  );
  assert.equal(
    await learnJourneyPage.evaluate(`document.querySelector('.lj-choice')?.getAttribute('aria-pressed')`),
    "true",
  );
  await clickElement(learnJourneyPage, '[data-testid="journey-stage-inspect"]');
  await waitFor(
    () => learnJourneyPage.evaluate(`Boolean(document.querySelector('.lj-doctrine-demo'))`),
    "Inspect simulation",
  );
  const doctrineAudit = await learnJourneyPage.evaluate(`({
    roles: document.querySelectorAll('.lj-doctrine-node').length,
    disclaimer: document.querySelector('.lj-doctrine-demo .lj-disclaimer')?.textContent,
  })`);
  assert.equal(doctrineAudit.roles, 4);
  assert.match(doctrineAudit.disclaimer, /not an authori[sz]ation system/);
  await clickElement(learnJourneyPage, '[data-testid="journey-stage-experiment"]');
  await waitFor(
    () => learnJourneyPage.evaluate(`document.querySelector('[data-testid="journey-stage-experiment"]')?.getAttribute('aria-current') === 'step'`),
    "Experiment stage before persistence reload",
  );
  await reloadAndWaitForLoad(learnJourneyPage, "persisted learning stage and reading level");
  const restoredJourneyAudit = await learnJourneyPage.evaluate(`({
    current: document.querySelector('[data-testid="journey-stage-experiment"]')?.getAttribute('aria-current'),
    level: document.querySelector('[data-testid="select-journey-reading-level"]')?.value,
    glossaryOpen: !document.querySelector('#lj-glossary')?.hidden,
  })`);
  assert.equal(restoredJourneyAudit.current, "step");
  assert.equal(restoredJourneyAudit.level, "technical");
  assert.equal(restoredJourneyAudit.glossaryOpen, true);
  await learnJourneyPage.evaluate(`localStorage.setItem('archon-learn-journey-v1', JSON.stringify({
    stage: 'discover', readingLevel: 'beginner', glossaryOpen: false
  })); history.replaceState({}, '', location.pathname + location.search)`);
  await reloadAndWaitForLoad(learnJourneyPage, "reset learning journey for remaining checks");
  const resetJourneyAudit = await learnJourneyPage.evaluate(`({
    current: document.querySelector('[data-testid="journey-stage-discover"]')?.getAttribute('aria-current'),
    level: document.querySelector('[data-testid="select-journey-reading-level"]')?.value,
    glossaryOpen: !document.querySelector('#lj-glossary')?.hidden,
  })`);
  assert.equal(resetJourneyAudit.current, "step");
  assert.equal(resetJourneyAudit.level, "beginner");
  assert.equal(resetJourneyAudit.glossaryOpen, false);
  await browser.send("Target.closeTarget", { targetId: learnJourneyTarget });
  learnJourneyPage.close();
  await browser.send("Target.disposeBrowserContext", { browserContextId: journeyBrowserContext });

  const { page: mathPage, targetId: mathTarget } = await newPage({
    url: new URL("/math/#g4lo-math", baseUrl).href,
  });
  await waitFor(
    () => mathPage.evaluate(`location.pathname === '/math/' && Boolean(document.querySelector('[data-testid="home-g4lo-placeholder"], [data-testid="home-g4lo-calculator"]'))`),
    "G4LO math-route lazy-load gate",
  );
  await browser.send("Target.activateTarget", { targetId: mathTarget });
  await mathPage.send("Page.bringToFront");
  await waitFor(
    () => mathPage.evaluate(`document.visibilityState === 'visible' && document.hasFocus()`),
    "Math route visibility before scrolling to the calculator",
  );
  await waitFor(
    () => mathPage.evaluate(`(() => {
      const target = document.querySelector('[data-testid="home-g4lo-placeholder"], [data-testid="home-g4lo-calculator"]');
      if (!target) return false;
      target.scrollIntoView({ block: 'center' });
      return true;
    })()`),
    "scroll the currently mounted G4LO math target into view",
  );
  await waitFor(
    () => mathPage.evaluate(`Boolean(document.querySelector('[data-testid="home-g4lo-calculator"]'))`),
    "user-scrolled G4LO math calculator",
  );
  const homeFixtureDefault = await mathPage.evaluate(`({
    denominator: document.querySelector('[data-testid="home-g4lo-denominator"]')?.textContent?.trim(),
    x: document.querySelector('[data-testid="home-g4lo-x"]')?.value,
    y: document.querySelector('[data-testid="home-g4lo-y"]')?.value,
  })`);
  assert.equal(homeFixtureDefault.denominator, "5");
  assert.equal(homeFixtureDefault.x, "3");
  assert.equal(homeFixtureDefault.y, "4");
  await mathPage.evaluate(`(() => {
    const setValue = (selector, value) => {
      const input = document.querySelector(selector);
      const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      nativeSetter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setValue('[data-testid="home-g4lo-x"]', '0');
    setValue('[data-testid="home-g4lo-y"]', '0');
  })()`);
  await waitFor(
    () => mathPage.evaluate(`document.querySelector('[data-testid="home-g4lo-denominator"]')?.textContent?.trim() === '0'`),
    "zero-displacement no-op result on the Math route",
  );
  assert.match(
    await mathPage.evaluate(`document.querySelector('[data-testid="home-g4lo-result"]')?.innerText || ''`),
    /no-op/i,
  );
  await mathPage.evaluate(`(() => {
    const setValue = (selector, value) => {
      const input = document.querySelector(selector);
      const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      nativeSetter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setValue('[data-testid="home-g4lo-x"]', '3');
    setValue('[data-testid="home-g4lo-y"]', '4');
  })()`);
  await browser.send("Target.closeTarget", { targetId: mathTarget });
  mathPage.close();

  const researchNavigation = await onlinePage.evaluate(`(() => {
    const link = document.querySelector('header nav a[href="/evidence/"]');
    return {
      label: link?.textContent?.trim(),
      href: link?.getAttribute('href'),
      sectionBeforeActivation: Boolean(document.querySelector('[data-testid="research-testing-section"]')),
      roundCount: document.querySelectorAll('[data-testid^="research-round-"]').length,
    };
  })()`);
  assert.equal(researchNavigation.href, "/evidence/");
  assert.equal(researchNavigation.sectionBeforeActivation, false);
  assert.equal(researchNavigation.roundCount, 0);
  const evidenceNavigationEventStart = onlinePage.events.length;
  await onlinePage.evaluate(`document.querySelector('header nav a[href="/evidence/"]').click()`);
  await waitFor(
    () => onlinePage.evaluate(`location.pathname === '/evidence/' && Boolean(document.querySelector('[data-testid="research-testing-section"]'))`),
    "research/testing route navigation",
  );
  const archiveInitialNetwork = onlinePage.events
    .slice(evidenceNavigationEventStart)
    .filter((event) => event.method === "Network.requestWillBeSent")
    .map((event) => event.params?.request?.url ?? "")
    .filter((url) => url.includes("/evidence/reviews/2026-12/"));
  const archiveInitialState = await onlinePage.evaluate(`(() => {
    const archive = document.querySelector('[data-testid="december-2026-research-review"]');
    const viewer = archive?.querySelector('[data-testid="research-review-viewer"]');
    const transcript = archive?.querySelector('[data-testid="research-review-transcript"]');
    return {
      archive: Boolean(archive),
      viewerOpen: viewer?.open ?? null,
      slideImageMounted: Boolean(archive?.querySelector('[data-testid="research-review-current-slide"]')),
      transcriptOpen: transcript?.open ?? null,
      download: archive?.querySelector('[data-testid="research-review-pdf-download"]')?.getAttribute('href') ?? null,
    };
  })()`);
  assert.equal(archiveInitialState.archive, true);
  assert.equal(archiveInitialState.viewerOpen, false, "The image viewer must be opt-in.");
  assert.equal(archiveInitialState.slideImageMounted, false, "No slide image should load before a visitor opens the viewer.");
  assert.equal(archiveInitialState.transcriptOpen, false);
  assert.equal(archiveInitialState.download, "/evidence/reviews/2026-12/Archon-LLM-Research-Review.pdf");
  assert.equal(archiveInitialNetwork.some((url) => url.endsWith(".pdf")), false, "The PDF must never download automatically.");
  assert.equal(archiveInitialNetwork.some((url) => /\/slide-\d+\.webp(?:$|\?)/.test(url)), false, "Slide images must wait for a visitor action.");
  await clickElement(onlinePage, '[data-testid="research-review-viewer"] > summary');
  await waitFor(
    () => onlinePage.evaluate(`(() => {
      const details = document.querySelector('[data-testid="research-review-viewer"]');
      const image = document.querySelector('[data-testid="research-review-current-slide"]');
      return details?.open && image?.naturalWidth === 1344 && image?.src.endsWith('/slide-01.webp');
    })()`),
    "opt-in presentation viewer opening its first verified slide",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="research-review-next"]')?.focus()`);
  await press(onlinePage, "Enter");
  const nextSlideState = await onlinePage.evaluate(`(() => {
      const image = document.querySelector('[data-testid="research-review-current-slide"]');
      const viewer = document.querySelector('[data-testid="research-review-viewer"]');
      return {
        src: image?.src ?? null,
        width: image?.naturalWidth ?? null,
        text: viewer?.innerText?.replace(/\\s+/g, ' ') ?? '',
        selected: document.querySelector('[data-testid="research-review-slide-select"]')?.value ?? null,
        viewerOpen: viewer?.open ?? false,
      };
    })()`);
  assert.ok(
    nextSlideState.src?.endsWith("/slide-02.webp") && nextSlideState.viewerOpen &&
      nextSlideState.selected === "1" && nextSlideState.text.includes("Slide 2 of 8"),
    `Next slide state did not update: ${JSON.stringify(nextSlideState)}`,
  );
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="research-review-current-slide"]')?.naturalWidth === 1344`),
    "next presentation slide image load",
  );
  await setSelectValue(onlinePage, '[data-testid="research-review-slide-select"]', "7");
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="research-review-current-slide"]')?.src.endsWith('/slide-08.webp') === true`),
    "numbered slide selector",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="research-review-previous"]')?.focus()`);
  await press(onlinePage, "Enter");
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="research-review-current-slide"]')?.src.endsWith('/slide-07.webp') === true`),
    "previous slide control",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="research-review-transcript"] > summary')?.focus()`);
  await press(onlinePage, "Enter");
  const archiveTranscriptAudit = await onlinePage.evaluate(`(() => {
    const archive = document.querySelector('[data-testid="december-2026-research-review"]');
    const transcript = archive?.querySelector('[data-testid="research-review-transcript"]');
    const entries = [...(transcript?.querySelectorAll('ol > li') ?? [])];
    return {
      open: transcript?.open ?? false,
      entries: entries.length,
      text: transcript?.innerText?.replace(/\\s+/g, ' ') ?? '',
      sourceLinks: transcript?.querySelectorAll('nav[aria-label="Research review source records"] a').length ?? 0,
    };
  })()`);
  assert.equal(archiveTranscriptAudit.open, true);
  assert.equal(archiveTranscriptAudit.entries, 8);
  assert.equal(archiveTranscriptAudit.sourceLinks, 4);
  assert.match(archiveTranscriptAudit.text, /0\/100 exact complete answers/);
  assert.match(archiveTranscriptAudit.text, /Physical iPhone energy, memory, and thermal measurements remain unknown/);
  const { page: directReviewSlidePage, targetId: directReviewSlideTarget } = await newPage({
    url: new URL("/evidence/#research-review-slide-3", baseUrl).href,
  });
  const directReviewSlide = await waitFor(
    () => directReviewSlidePage.evaluate(`(() => {
      const viewer = document.querySelector('[data-testid="research-review-viewer"]');
      const image = document.querySelector('[data-testid="research-review-current-slide"]');
      return location.hash === '#research-review-slide-3' && viewer?.open &&
        image?.naturalWidth === 1344 && image?.src.endsWith('/slide-03.webp')
        ? { hash: location.hash, src: image.src, open: viewer.open } : null;
    })()`),
    "direct link to a research review slide",
  );
  assert.equal(directReviewSlide.open, true);
  assert.match(directReviewSlide.src, /slide-03\.webp$/);
  await browser.send("Target.closeTarget", { targetId: directReviewSlideTarget });
  directReviewSlidePage.close();
  await onlinePage.evaluate(`(() => {
    const section = document.querySelector('[data-testid="direct-utf8-postmortem"]');
    const disclosures = [];
    for (let ancestor = section?.parentElement; ancestor; ancestor = ancestor.parentElement) {
      if (ancestor instanceof HTMLDetailsElement) disclosures.push(ancestor);
    }
    for (const disclosure of disclosures.reverse()) {
      if (!disclosure.open) disclosure.querySelector(':scope > summary')?.click();
    }
  })()`);
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="direct-utf8-postmortem"]')?.innerText.includes('No causal explanation has been established')`),
    "expanded UTF-8 evidence disclosure",
  );
  const utf8Postmortem = await onlinePage.evaluate(`(() => {
    const section = document.querySelector('[data-testid="direct-utf8-postmortem"]');
    return {
      visible: Boolean(section),
      text: section?.innerText?.replace(/\\s+/g, ' ') || '',
      sourceLinks: section?.querySelectorAll('a[href^="https://github.com/"]').length || 0,
    };
  })()`);
  assert.equal(utf8Postmortem.visible, true);
  assert.match(utf8Postmortem.text, /No causal explanation has been established/);
  assert.match(utf8Postmortem.text, /Seed 11 15\/20 exact answers 5\/10 complete pairs/);
  assert.match(utf8Postmortem.text, /Hypotheses only—not findings/);
  assert.match(utf8Postmortem.text, /p²/);
  assert.match(utf8Postmortem.text, /Don't spend electricity predicting what you can calculate/);
  assert.ok(utf8Postmortem.sourceLinks >= 6);
  const int4Explainer = await onlinePage.evaluate(`(() => {
    const section = document.querySelector('[data-testid="int4-research-explainer"]');
    const packed = document.querySelector('[data-testid="int4-packed-byte"]');
    return {
      visible: Boolean(section),
      text: section?.textContent?.replace(/\\s+/g, ' ') || '',
      tableRows: section?.querySelectorAll('tbody tr').length || 0,
      packedText: packed?.textContent?.trim() || '',
      politeOutput: packed?.getAttribute('aria-live') === 'polite',
    };
  })()`);
  assert.equal(int4Explainer.visible, true);
  assert.equal(int4Explainer.tableRows, 5);
  assert.equal(int4Explainer.packedText, 'Packed byte: 0xA5 · binary 10100101');
  assert.equal(int4Explainer.politeOutput, true);
  assert.match(int4Explainer.text, /Track 1 · existing models as controls/);
  assert.match(int4Explainer.text, /Track 2 · independent Archon experiments/);
  assert.match(int4Explainer.text, /cause is unknown/i);
  assert.match(int4Explainer.text, /KV-cache type and memory/);
  await onlinePage.evaluate(`(() => {
    const low = document.querySelector('[data-testid="int4-low-nibble"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(low, '15');
    low.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="int4-packed-byte"]')?.textContent?.trim() === 'Packed byte: 0xAF · binary 10101111'`),
    "accessible INT4 nibble packing update",
  );
  const { page: directInt4Page, targetId: directInt4Target } = await newPage({
    url: new URL("/evidence/#int4-packing", baseUrl).href,
  });
  const directInt4Landing = await waitFor(
    () => directInt4Page.evaluate(`(() => {
      const target = document.getElementById('int4-packing');
      const top = target?.getBoundingClientRect().top;
      if (
        location.hash !== '#int4-packing' ||
        document.activeElement !== target ||
        typeof top !== 'number' ||
        top > 180
      ) return null;
      return { focused: true, top };
    })()`),
    "direct deep link to lazily loaded INT4 packing explainer",
  );
  assert.equal(directInt4Landing.focused, true);
  await browser.send("Target.closeTarget", { targetId: directInt4Target });
  directInt4Page.close();
  const { page: directInt4CheckpointPage, targetId: directInt4CheckpointTarget } =
    await newPage({
      url: new URL("/evidence/#int4-research-checkpoint", baseUrl).href,
    });
  const directInt4CheckpointLanding = await waitFor(
    () => directInt4CheckpointPage.evaluate(`(() => {
      const target = document.getElementById('int4-research-checkpoint');
      const openDisclosure = target?.closest('details')?.open ?? false;
      const top = target?.getBoundingClientRect().top;
      if (
        location.hash !== '#int4-research-checkpoint' ||
        document.activeElement !== target ||
        !openDisclosure ||
        typeof top !== 'number' ||
        top > 180
      ) return null;
      return { focused: true, disclosureOpen: openDisclosure, top };
    })()`),
    "direct deep link to the hydrated INT4 research checkpoint",
  );
  assert.equal(directInt4CheckpointLanding.focused, true);
  assert.equal(directInt4CheckpointLanding.disclosureOpen, true);
  await browser.send("Target.closeTarget", {
    targetId: directInt4CheckpointTarget,
  });
  directInt4CheckpointPage.close();
  const languageRound = await onlinePage.evaluate(`document.querySelector('[data-testid="research-round-5"]')?.textContent || ''`);
  assert.match(languageRound, /Language representation and architecture/);
  assert.match(languageRound, /strict UTF-8 as the input\/output interface constraint/);
  assert.match(languageRound, /BPE baseline/);
  assert.match(languageRound, /direct-byte baseline/);
  assert.match(languageRound, /Byte Latent Transformer \(BLT\) dynamic byte patches as a research candidate/);
  assert.match(languageRound, /G4LO-informed hybrid approaches/);
  assert.match(languageRound, /memory, timing, training cost, held-out multilingual accuracy, and quantization compatibility/);
  assert.match(languageRound, /neither is implemented or proven/);
  const routeRoadmap = await onlinePage.evaluate(`({
    roundCount: document.querySelectorAll('[data-testid^="research-round-"]').length,
    hasIndustryResearch: Boolean(document.querySelector('#industry-applications')),
    englishLanguageScopeSuppressed: !document.body.innerText.includes('The site navigation, page introductions, and selected research summaries are translated.') &&
      !document.body.innerText.includes('Detailed research records and interactive lab controls are still being translated; their original English remains available.'),
    microProposal: (() => {
      const section = document.querySelector('#archon-micro-correctness-tuning-2026-12-19');
      const tables = [...(section?.querySelectorAll('table') ?? [])];
      return Boolean(section) &&
        tables.length === 4 &&
        tables.map((table) => table.querySelectorAll('tbody tr').length).join(',') === '7,5,5,5' &&
        Boolean(section.querySelector('a[href="#december-16-correctness-audit"]'));
    })(),
    hasThreeSeedFailures: ['5/10', '2/10', '3/10'].every((score) => document.body.innerText.includes(score)),
    hasExpandedBpeAgreement: document.body.innerText.includes('77/100'),
    hasReleaseChecklist: document.body.textContent.includes('saved-weight retention and corruption recovery') &&
      document.body.textContent.includes('VoiceOver'),
    testSourceLinks: [...document.querySelectorAll('[data-testid="research-evidence-summary"] a')]
      .filter((link) => link.href.includes('github.com/brogrizzly/archon-llm')).length,
  })`);
  assert.equal(routeRoadmap.roundCount, 7);
  assert.equal(routeRoadmap.hasIndustryResearch, true);
  assert.equal(routeRoadmap.englishLanguageScopeSuppressed, true);
  assert.equal(routeRoadmap.microProposal, true);
  assert.equal(routeRoadmap.hasThreeSeedFailures, true);
  assert.equal(routeRoadmap.hasExpandedBpeAgreement, true);
  assert.equal(routeRoadmap.hasReleaseChecklist, true);
  assert.ok(routeRoadmap.testSourceLinks >= 4);
  const directRoadmapUrl = new URL("/#research-testing", baseUrl).href;
  const { page: directRoadmapPage, targetId: directRoadmapTarget } = await newPage({
    url: "about:blank",
  });
  await directRoadmapPage.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await browser.send("Target.activateTarget", { targetId: directRoadmapTarget });
  await directRoadmapPage.send("Page.bringToFront");
  await navigateAndWaitForLoad(
    directRoadmapPage,
    directRoadmapUrl,
    "direct /#research-testing navigation with reduced motion",
  );
  const readDirectRoadmapLanding = () =>
    directRoadmapPage.evaluate(`(() => {
      const section = document.querySelector('#research-testing');
      const heading = document.querySelector('#research-rounds-title');
      if (
        location.hash !== '#research-testing' ||
        document.activeElement !== section ||
        !heading ||
        section.getBoundingClientRect().top > 180
      ) return null;
      return {
        hash: location.hash,
        sectionFocused: document.activeElement === section,
        heading: heading.textContent.trim(),
        sectionTop: Math.round(section.getBoundingClientRect().top),
      };
    })()`);
  let directRoadmapLoad;
  try {
    directRoadmapLoad = await waitFor(
      readDirectRoadmapLanding,
      "direct /#research-testing navigation and focus",
    );
  } catch (error) {
    const finalState = await directRoadmapPage.evaluate(`(() => {
      const section = document.querySelector('#research-testing');
      const heading = document.querySelector('#research-rounds-title');
      return {
        href: location.href,
        ready: document.readyState,
        sectionPresent: Boolean(section),
        activeElementId: document.activeElement?.id ?? null,
        activeElementTag: document.activeElement?.tagName ?? null,
        tabIndex: section?.tabIndex ?? null,
        sectionTop: section?.getBoundingClientRect().top ?? null,
        sectionHeight: section?.getBoundingClientRect().height ?? null,
        offsetTop: section?.offsetTop ?? null,
        offsetParent: section?.offsetParent?.tagName ?? null,
        transform: section ? getComputedStyle(section).transform : null,
        scrollMarginTop: section ? getComputedStyle(section).scrollMarginTop : null,
        rootScrollPaddingTop: getComputedStyle(document.documentElement).scrollPaddingTop,
        bodyScrollTop: document.body.scrollTop,
        scrollingElement: document.scrollingElement?.tagName ?? null,
        heading: heading?.textContent?.trim() ?? null,
        scrollY,
        scrollHeight: document.documentElement.scrollHeight,
      };
    })()`);
    throw new Error(`${error instanceof Error ? error.message : String(error)}; final route state=${JSON.stringify(finalState)}`);
  }
  await reloadAndWaitForLoad(directRoadmapPage, "direct /#research-testing reload");
  const directRoadmapReload = await waitFor(
    readDirectRoadmapLanding,
    "research/testing section restored after direct reload",
  );
  assert.equal(directRoadmapLoad.sectionFocused, true);
  assert.equal(directRoadmapReload.sectionFocused, true);
  assert.equal(
    await directRoadmapPage.evaluate(`Boolean(document.querySelector('#public-demo'))`),
    false,
    "A deep link past the local demo must not load the demo only because the browser scrolled past its lazy sentinel.",
  );
  directRoadmapReloadAudit = {
    url: directRoadmapUrl,
    directNavigation: directRoadmapLoad,
    reload: directRoadmapReload,
  };
  await browser.send("Target.closeTarget", { targetId: directRoadmapTarget });
  directRoadmapPage.close();
  await navigateAndWaitForLoad(onlinePage, baseUrl, "return from research to homepage");

  await navigateAndWaitForLoad(
    onlinePage,
    new URL("/learn/", baseUrl).href,
    "open Learn for the launch-stage demo action",
  );
  await waitFor(
    () => onlinePage.evaluate(`location.pathname === '/learn/' && Boolean(document.querySelector('[data-testid="journey-stage-launch"]'))`),
    "learning journey launch stage",
  );
  await clickElement(onlinePage, '[data-testid="journey-stage-launch"]');
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="button-journey-launch-demo"]'))`),
    "Launch stage action appears",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="button-journey-launch-demo"]')?.focus()`);
  await press(onlinePage, "Enter");
  try {
    await waitFor(
      () => onlinePage.evaluate(`Boolean(document.querySelector('#public-demo'))`),
      "browser-local demo chunk loaded after direct user navigation",
    );
  } catch (error) {
    console.error("Journey launch diagnostic:", await onlinePage.evaluate(`({
      hash: location.hash,
      launchLink: document.querySelector('[data-testid="button-journey-launch-demo"]')?.getAttribute('href') || null,
      useArchon: Boolean(document.querySelector('#use-archon')),
      publicDemo: Boolean(document.querySelector('#public-demo')),
      lazyPlaceholder: document.querySelector('[data-testid="lazy-local-demo"]')?.innerText || null,
      publicDemoLoadError: document.querySelector('[data-testid="status-public-demo-error"]')?.innerText || null,
    })`));
    throw error;
  }
  await navigateAndWaitForLoad(
    onlinePage,
    new URL("/labs/#g4lo-math", baseUrl).href,
    "direct Device Lab exercise navigation",
  );
  await waitFor(
    () =>
      onlinePage.evaluate(
        `Boolean(document.querySelector('#g4lo-math') &&
          document.querySelector('[data-testid="offline-app-status"]'))`,
      ),
    "evidence lab and offline setup sections",
  );
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('[data-testid="offline-app-status"]')?.innerText
          .toLowerCase().includes('can open offline') &&
         Boolean(navigator.serviceWorker.controller)`,
      ),
    "offline app shell ready and controlling the page",
  );
  const lazyModulesAfterScroll = await onlinePage.evaluate(`({
    localDemo: Boolean(document.querySelector('#public-demo')),
    offlineSetup: Boolean(document.querySelector('#offline-model-lab')),
    deviceLab: Boolean(document.querySelector('#g4lo-math')),
    benchmarkLab: Boolean(document.querySelector('#benchmark-lab')),
  })`);
  assert.equal(lazyModulesAfterScroll.localDemo, false);
  assert.equal(lazyModulesAfterScroll.offlineSetup, true, "The public offline model bench is part of the unified Device Lab route.");
  assert.equal(lazyModulesAfterScroll.deviceLab, true);
  assert.equal(lazyModulesAfterScroll.benchmarkLab, true);
  const publicSharedLoader = await onlinePage.evaluate(`({
    pickerCount: document.querySelectorAll('[data-testid="shared-local-bundle-picker"] input[type="file"]').length,
    comparisonPickerCount: document.querySelectorAll('[data-testid="input-g4lo-reference-file"], [data-testid="input-g4lo-quantized-file"]').length,
    directRunnerMounted: Boolean(document.querySelector('[data-testid="offline-pilot-panel"]')),
  })`);
  assert.equal(publicSharedLoader.pickerCount, 2);
  assert.equal(publicSharedLoader.comparisonPickerCount, 2);
  assert.equal(publicSharedLoader.directRunnerMounted, false);
  const publicRunnerOnly = await onlinePage.evaluate(`({
    privateRunner: Boolean(document.querySelector('[data-testid="offline-pilot-panel"]')),
    publicBenchmark: Boolean(document.querySelector('#benchmark-lab')),
    modelChooser: Boolean(document.querySelector('[data-testid="local-experiment-choice"]')),
    historicalFailures: ['5/10', '2/10', '3/10'].every((score) => document.body.innerText.includes(score)),
  })`);
  assert.equal(publicRunnerOnly.privateRunner, false);
  assert.equal(publicRunnerOnly.publicBenchmark, true);
  assert.equal(publicRunnerOnly.modelChooser, false);
  assert.equal(publicRunnerOnly.historicalFailures, true);
  assert.equal(
    await onlinePage.evaluate(`document.querySelectorAll('[data-testid="shared-local-bundle-picker"] input[type="file"]').length`),
    2,
  );
  const { page: directLabsPage, targetId: directLabsTarget } = await newPage({
    url: new URL("/labs/#offline-phone-slice-01", baseUrl).href,
  });
  await waitFor(
    () => directLabsPage.evaluate(`Boolean(document.querySelector('[data-testid="shared-local-experiment-loader"]') && document.querySelector('#benchmark-lab') && document.querySelector('[data-testid="offline-phone-slice-01"]'))`),
    "direct /labs/#offline-phone-slice-01 navigation",
  );
  const directLabsPath = await directLabsPage.evaluate(`location.pathname`);
  assert.equal(directLabsPath, "/labs/");
  await reloadAndWaitForLoad(directLabsPage, "direct /labs/ reload");
  await waitFor(
    () => directLabsPage.evaluate(`Boolean(document.querySelector('[data-testid="shared-local-experiment-loader"]') && document.querySelector('#benchmark-lab') && document.querySelector('[data-testid="offline-phone-slice-01"]'))`),
    "direct /labs/ app hydration after reload",
  );
  await waitFor(
    () => directLabsPage.evaluate(`Boolean(document.querySelector('[data-testid="iphone-install-guide-section"]'))`),
    "full-width iPhone setup portal rendered",
  );
  await waitFor(
    () => directLabsPage.evaluate(`parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--archon-header-height')) > 0`),
    "measured wrapped Device Lab header height",
  );
  const labNavigationAudit = await directLabsPage.evaluate(`(() => {
    const ids = ['device-study', 'training-history', 'offline-model-lab', 'ragged-bench', 'webgpu-forward-lab', 'benchmark-lab', 'dynamic-patching', 'backpropagation-lab', 'offline-phone-slice-01'];
    const links = [...document.querySelectorAll('[data-testid="labs-section-navigation"] a')];
    const ordered = links.slice(0, 9).map((link) => link.getAttribute('href'));
    const positions = ids.map((id) => document.getElementById(id)?.getBoundingClientRect().top ?? null);
    const header = document.querySelector('.labs-site-header');
    const nav = document.querySelector('[data-testid="labs-section-navigation"]');
    return {
      ordered,
      expected: ids.map((id) => '#' + id),
      headerPosition: getComputedStyle(header).position,
      navPosition: getComputedStyle(nav).position,
      measuredHeader: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--archon-header-height')) || 0,
      actualHeader: header.getBoundingClientRect().height,
      phoneGuideWidth: document.querySelector('[data-testid="iphone-install-guide-section"]')?.getBoundingClientRect().width ?? 0,
      mainWidth: document.querySelector('main')?.getBoundingClientRect().width ?? 0,
      phoneGuideInsideGrid: Boolean(document.querySelector('[data-testid="iphone-install-guide-section"]')?.closest('.grid')),
      deviceStudyRecorder: Boolean(document.querySelector('[data-testid="device-study-export"]')),
      trainingHistory: Boolean(document.querySelector('[data-testid="device-training-history"]')),
      deviceStudyMobileWidth: document.querySelector('#device-study')?.getBoundingClientRect().width ?? 0,
      domOrder: ids.slice(0, -1).every((id, index) => {
        const first = document.getElementById(id);
        const second = document.getElementById(ids[index + 1]);
        return Boolean(first && second && (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING));
      }),
      positions
    };
  })()`);
  assert.deepEqual(labNavigationAudit.ordered, labNavigationAudit.expected);
  assert.equal(labNavigationAudit.headerPosition, "sticky");
  assert.equal(labNavigationAudit.navPosition, "sticky");
  assert.ok(Math.abs(labNavigationAudit.measuredHeader - labNavigationAudit.actualHeader) <= 1);
  assert.ok(
    labNavigationAudit.phoneGuideWidth >= labNavigationAudit.mainWidth - 2,
    `The iPhone setup portal should fill the main width: ${JSON.stringify({
      phoneGuideWidth: labNavigationAudit.phoneGuideWidth,
      mainWidth: labNavigationAudit.mainWidth,
    })}`,
  );
  assert.equal(labNavigationAudit.phoneGuideInsideGrid, false);
  assert.equal(labNavigationAudit.deviceStudyRecorder, true);
  assert.equal(labNavigationAudit.trainingHistory, true);
  assert.ok(labNavigationAudit.deviceStudyMobileWidth > 0);
  assert.equal(labNavigationAudit.domOrder, true);

  const emptyDeviceRecord = await directLabsPage.evaluate(`(async () => {
    const createObjectUrl = URL.createObjectURL.bind(URL);
    let exportedBlob = null;
    URL.createObjectURL = (blob) => {
      exportedBlob = blob;
      return createObjectUrl(blob);
    };
    document.querySelector('[data-testid="device-study-export"]').click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    URL.createObjectURL = createObjectUrl;
    return exportedBlob ? JSON.parse(await exportedBlob.text()) : null;
  })()`);
  assert.ok(emptyDeviceRecord, "D001 notebook should export an explicit JSON evidence file.");
  assert.equal(emptyDeviceRecord.device.id, "D001");
  assert.equal(emptyDeviceRecord.quality.completeAnswers.correctPerSecond, null);
  assert.equal(emptyDeviceRecord.quality.completeAnswers.correctPerMiB, null);
  assert.equal(emptyDeviceRecord.quality.completeAnswers.correctPerMeasuredJoule, null);
  assert.equal(emptyDeviceRecord.run.bytesPerSecond, null);
  await waitFor(
    () => directLabsPage.evaluate(`document.querySelector('[data-testid="device-study-status"]')?.innerText.includes('JSON evidence exported')`),
    "accessible status confirms manual JSON export",
  );

  await directLabsPage.send("Page.navigate", {
    url: new URL("/labs/#iphone-install-guide", baseUrl).href,
  });
  await waitFor(
    () => directLabsPage.evaluate(`location.hash === '#iphone-install-guide' && document.querySelector('#iphone-install-guide')?.closest('details')?.open === true`),
    "iPhone setup hash opens the install disclosure",
  );
  await directLabsPage.evaluate(`document.querySelector('#iphone-install-guide').closest('details').open = false`);
  await directLabsPage.evaluate(`document.querySelector('[data-testid="link-labs-section-iphone-install-guide"]').click()`);
  await waitFor(
    () => directLabsPage.evaluate(`location.hash === '#iphone-install-guide' && document.querySelector('#iphone-install-guide')?.closest('details')?.open === true && document.activeElement?.id === 'iphone-install-guide'`),
    "same-hash iPhone setup click reopens and focuses the disclosure",
  );
  const sameHashGuideAudit = await directLabsPage.evaluate(`({
    open: document.querySelector('#iphone-install-guide')?.closest('details')?.open,
    hash: location.hash,
    focused: document.activeElement?.id === 'iphone-install-guide'
  })`);
  assert.deepEqual(sameHashGuideAudit, { open: true, hash: "#iphone-install-guide", focused: true });

  const { page: directIphoneGuidePage, targetId: directIphoneGuideTarget } = await newPage({
    url: new URL("/labs/#iphone-install-guide", baseUrl).href,
    width: 390,
    height: 844,
  });
  const directIphoneGuideAudit = await waitFor(
    () => directIphoneGuidePage.evaluate(`(() => {
      const summary = document.querySelector('#iphone-install-guide');
      const details = summary?.closest('details');
      if (location.hash !== '#iphone-install-guide' || !details?.open) return null;
      return {
        open: details.open,
        focused: document.activeElement === summary,
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth,
      };
    })()`),
    "fresh direct iPhone setup hash opens before scrolling",
  );
  assert.equal(directIphoneGuideAudit.open, true);
  assert.equal(directIphoneGuideAudit.focused, true);
  assert.ok(directIphoneGuideAudit.pageWidth <= directIphoneGuideAudit.viewportWidth);
  assert.deepEqual(collectConsoleErrors(directIphoneGuidePage), []);
  await browser.send("Target.closeTarget", { targetId: directIphoneGuideTarget });
  directIphoneGuidePage.close();

  await directLabsPage.send("Page.navigate", {
    url: new URL("/labs/#offline-phone-slice-01", baseUrl).href,
  });
  await waitFor(
    () => directLabsPage.evaluate(`location.hash === '#offline-phone-slice-01' && Boolean(document.querySelector('[data-testid="button-triangle-run"]'))`),
    "return to One Triangle controls after the iPhone guide audit",
  );
  const controlContrastAudit = await directLabsPage.evaluate(`(() => {
    const rgb = (value) => {
      const match = value.match(/[\\d.]+/g)?.map(Number) ?? [];
      return match.slice(0, 3);
    };
    const luminance = (value) => {
      const [r, g, b] = rgb(value).map((component) => component / 255).map((channel) =>
        channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
      );
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const ratio = (foreground, background) => {
      const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      return (values[0] + .05) / (values[1] + .05);
    };
    const style = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const computed = getComputedStyle(element);
      return {
        color: computed.color,
        background: computed.backgroundColor,
        ratio: ratio(computed.color, computed.backgroundColor),
        disabled: Boolean(element.disabled)
      };
    };
    const selectedMode = document.querySelector('input[name="benchmark-mode"]:checked');
    const selectedLabel = selectedMode?.closest('label');
    const labelText = selectedLabel?.querySelector('span span');
    const labelStyle = labelText ? getComputedStyle(labelText) : null;
    const labelBackground = selectedLabel ? getComputedStyle(selectedLabel).backgroundColor : '';
    const countFieldset = document.querySelector('fieldset[aria-describedby="benchmark-run-count-help"]');
    const disabledCountLabels = [...(countFieldset?.querySelectorAll('label') ?? [])].map((label) => {
      const computed = getComputedStyle(label);
      return {
        color: computed.color,
        background: computed.backgroundColor,
        ratio: ratio(computed.color, computed.backgroundColor),
        inputDisabled: Boolean(label.querySelector('input')?.matches(':disabled')),
      };
    });
    return {
      modelStatus: document.querySelector('[data-testid="benchmark-model-status"]')?.textContent?.trim(),
      modelLink: document.querySelector('[data-testid="link-benchmark-load-weights"]')?.getAttribute('href'),
      quickCountDisabled: document.querySelector('[aria-describedby="benchmark-run-count-help"]')?.disabled,
      deterministicMockDisabled: document.querySelector('[data-testid="select-triangle-scenario"]')?.disabled,
      selectedMode: selectedMode?.value,
      selectedLabelContrast: labelStyle && ratio(labelStyle.color, labelBackground),
      disabledCountLabels,
      triangleRun: style('[data-testid="button-triangle-run"]'),
      scalarApply: style('[data-testid="button-backprop-apply-step"]'),
      countFieldsetDisabled: document.querySelector('[aria-describedby="benchmark-run-count-help"]')?.disabled
    };
  })()`);
  assert.equal(controlContrastAudit.modelStatus, "MODEL NOT READY");
  assert.equal(controlContrastAudit.modelLink, "#offline-model-lab");
  assert.equal(controlContrastAudit.quickCountDisabled, true);
  assert.equal(controlContrastAudit.deterministicMockDisabled, true);
  assert.equal(controlContrastAudit.selectedMode, "quick");
  assert.ok(controlContrastAudit.selectedLabelContrast >= 4.5);
  assert.equal(controlContrastAudit.countFieldsetDisabled, true);
  assert.equal(controlContrastAudit.disabledCountLabels.length, 3);
  assert.ok(controlContrastAudit.disabledCountLabels.every((item) => item.inputDisabled && item.ratio >= 4.5));
  assert.ok(controlContrastAudit.triangleRun.ratio >= 4.5);
  assert.ok(controlContrastAudit.scalarApply.ratio >= 4.5);

  const sliceRouteAudit = await directLabsPage.evaluate(`({
    title: document.querySelector('#offline-phone-slice-title')?.textContent?.trim(),
    execution: document.querySelector('[data-testid="text-model-execution"]')?.innerText,
    runButton: document.querySelector('[data-testid="button-triangle-run"]')?.textContent?.trim(),
    sectionFocused: document.activeElement?.id === 'offline-phone-slice-01',
  })`);
  assert.match(sliceRouteAudit.title, /One Triangle/);
  assert.match(sliceRouteAudit.execution, /optional/i);
  assert.equal(sliceRouteAudit.runButton, "Run software fixture");
  await directLabsPage.evaluate(`document.querySelector('[data-testid="button-triangle-run"]').click()`);
  const triangleRunState = await waitFor(
    () => directLabsPage.evaluate(`(() => {
      const receipt = document.querySelector('[data-testid="result-triangle-receipt"]');
      const status = document.querySelector('[data-testid="status-triangle-run"]')?.textContent?.trim();
      const error = document.querySelector('[data-testid="error-triangle-run"]')?.textContent?.trim();
      if (receipt) return { receipt: true, status, error };
      if (status?.startsWith('Run failed') || error) return { receipt: false, status, error };
      return null;
    })()`),
    "One Triangle deterministic receipt or reported failure",
  );
  assert.equal(triangleRunState.receipt, true, `One Triangle run failed: ${JSON.stringify(triangleRunState)}`);
  const triangleReceiptAudit = await directLabsPage.evaluate(`({
    area: document.querySelector('[data-testid="result-triangle-receipt"]')?.innerText.includes('6'),
    perimeter: document.querySelector('[data-testid="result-triangle-receipt"]')?.innerText.includes('12'),
    gate: document.querySelector('[data-testid="result-triangle-gate"]')?.textContent,
    commit: document.querySelector('[data-testid="result-triangle-commit"]')?.textContent,
    activation: document.querySelector('[data-testid="result-triangle-session-activation"]')?.textContent,
    execution: document.querySelector('[data-testid="text-model-execution"]')?.innerText,
  })`);
  assert.equal(triangleReceiptAudit.area, true);
  assert.equal(triangleReceiptAudit.perimeter, true);
  assert.match(triangleReceiptAudit.gate, /PASS/);
  assert.match(triangleReceiptAudit.commit, /not-committed/);
  assert.match(triangleReceiptAudit.activation, /not active/);
  assert.match(triangleReceiptAudit.execution, /optional/i);
  const triangleApprovalDisabled = await directLabsPage.evaluate(
    `document.querySelector('[data-testid="button-triangle-approve"]')?.disabled ?? true`,
  );
  assert.equal(triangleApprovalDisabled, false);
  await directLabsPage.evaluate(
    `document.querySelector('[data-testid="button-triangle-approve"]').click()`,
  );
  await waitFor(
    () => directLabsPage.evaluate(`document.querySelector('[data-testid="status-triangle-run"]')?.textContent?.includes('activated in the temporary')`),
    "explicit human authorization and temporary activation",
  );
  assert.match(
    await directLabsPage.evaluate(`document.querySelector('[data-testid="result-triangle-session-activation"]')?.textContent`),
    /active in this session/,
  );
  assert.ok(
    await directLabsPage.evaluate(`document.querySelectorAll('[data-testid^="event-row-"]').length >= 3`),
    "The in-memory ledger must show proposal, approval, and activation events.",
  );
  await directLabsPage.evaluate(
    `document.querySelector('[data-testid="button-triangle-replay"]').click()`,
  );
  await waitFor(
    () => directLabsPage.evaluate(`Boolean(document.querySelector('[data-testid="status-triangle-replay"]'))`),
    "deterministic session replay",
  );
  assert.match(
    await directLabsPage.evaluate(`document.querySelector('[data-testid="status-triangle-replay"]')?.textContent`),
    /verified/i,
  );
  await directLabsPage.evaluate(
    `document.querySelector('[data-testid="button-triangle-rollback"]').click()`,
  );
  await waitFor(
    () => directLabsPage.evaluate(`document.querySelector('[data-testid="status-triangle-run"]')?.textContent?.includes('rolled back to the empty baseline')`),
    "session-memory rollback",
  );
  assert.match(
    await directLabsPage.evaluate(`document.querySelector('[data-testid="result-triangle-session-activation"]')?.textContent`),
    /rolled back in this session/,
  );

  await directLabsPage.send("Page.navigate", {
    url: new URL("/labs/#ragged-bench", baseUrl).href,
  });
  await waitFor(
    () => directLabsPage.evaluate(`Boolean(document.querySelector('#ragged-bench [data-testid="ragged-bench-run"]') && location.hash === '#ragged-bench')`),
    "direct ragged CPU benchmark section",
  );
  const raggedActionContrast = await directLabsPage.evaluate(`(() => {
    const button = document.querySelector('[data-testid="ragged-bench-run"]');
    if (!button) return null;
    const style = getComputedStyle(button);
    const rgb = (value) => value.match(/[\\d.]+/g)?.map(Number).slice(0, 3) ?? [];
    const luminance = (value) => {
      const [r, g, b] = rgb(value).map((component) => component / 255).map((channel) =>
        channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
      );
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const pair = [luminance(style.color), luminance(style.backgroundColor)].sort((a, b) => b - a);
    return {
      color: style.color,
      background: style.backgroundColor,
      contrast: (pair[0] + .05) / (pair[1] + .05),
      disclaimer: document.querySelector('[data-testid="ragged-bench-disclaimer"]')?.innerText,
      scrollMarginTop: getComputedStyle(document.querySelector('#ragged-bench')).scrollMarginTop,
    };
  })()`);
  assert.deepEqual(raggedActionContrast && {
    color: raggedActionContrast.color,
    background: raggedActionContrast.background,
  }, { color: "rgb(11, 14, 17)", background: "rgb(184, 199, 111)" });
  assert.ok(raggedActionContrast.contrast >= 4.5);
  assert.equal(raggedActionContrast.disclaimer, "JS CPU reference only · not WASM SIMD, not WebGPU, not physical iPhone telemetry.");
  assert.ok(Number.parseFloat(raggedActionContrast.scrollMarginTop) > 0);

  await sleep(300);
  const requestCountBeforeRaggedRun = directLabsPage.events.filter((event) => event.method === "Network.requestWillBeSent").length;
  await clickElement(directLabsPage, '[data-testid="ragged-bench-run"]');
  await waitFor(
    () => directLabsPage.evaluate(`Boolean(document.querySelector('[data-testid="ragged-bench-results"]'))`),
    "canonical ragged CPU benchmark result",
  );
  const canonicalRaggedResult = await directLabsPage.evaluate(`document.querySelector('[data-testid="ragged-bench-results"]')?.innerText`);
  assert.match(canonicalRaggedResult, /37 bytes packed vs 28 bytes dense/);
  assert.match(canonicalRaggedResult, /49 bytes packed incl\. patch\/sequence offsets vs 56 bytes dense incl\. validity mask/);
  assert.match(canonicalRaggedResult, /Exact scalar parity\s+Yes/);

  await directLabsPage.evaluate(`(() => {
    const preset = document.querySelector('#ragged-bench-preset');
    preset.value = 'december-13';
    preset.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => directLabsPage.evaluate(`document.querySelector('[data-testid="ragged-bench-preview"]')?.innerText.includes('64 patches · 1,000 rows · d=64 · FP32')`),
    "December 13 dimensions and seed shown for the fresh deterministic run",
  );
  const decemberFixtureDisclosure = await directLabsPage.evaluate(`document.querySelector('#ragged-bench')?.innerText.includes('not an exact reproduction of the December 13 sample')`);
  assert.equal(decemberFixtureDisclosure, true);
  await clickElement(directLabsPage, '[data-testid="ragged-bench-run"]');
  await waitFor(
    () => directLabsPage.evaluate(`Boolean(document.querySelector('[data-testid="ragged-bench-results"]'))`),
    "December 13 same-shape ragged CPU benchmark result",
  );
  const decemberRaggedResult = await directLabsPage.evaluate(`document.querySelector('[data-testid="ragged-bench-results"]')?.innerText`);
  assert.match(decemberRaggedResult, /256,296 bytes/);
  assert.match(decemberRaggedResult, /526,336 bytes/);
  assert.match(decemberRaggedResult, /51\.3%/);
  assert.match(decemberRaggedResult, /Exact scalar parity\s+Yes/);
  const requestCountAfterRaggedRuns = directLabsPage.events.filter((event) => event.method === "Network.requestWillBeSent").length;
  assert.equal(requestCountAfterRaggedRuns, requestCountBeforeRaggedRun, "The browser-local CPU benchmark must not make network calls.");

  await directLabsPage.evaluate(`(() => {
    const preset = document.querySelector('#ragged-bench-preset');
    preset.value = 'custom';
    preset.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => directLabsPage.evaluate(`Boolean(document.querySelector('#ragged-custom-sequences'))`),
    "bounded custom ragged controls",
  );
  await directLabsPage.evaluate(`(() => {
    const input = document.querySelector('#ragged-custom-sequences');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '9');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => directLabsPage.evaluate(`document.querySelector('[data-testid="ragged-bench-preview"]')?.innerText.includes('Input rejected before buffers are allocated')`),
    "invalid custom cap rejected before benchmark buffers",
  );
  assert.equal(
    await directLabsPage.evaluate(`document.querySelector('[data-testid="ragged-bench-run"]')?.disabled`),
    true,
  );
  assert.deepEqual(collectConsoleErrors(directLabsPage), []);
  await browser.send("Target.closeTarget", { targetId: directLabsTarget });
  directLabsPage.close();
  await navigateAndWaitForLoad(onlinePage, baseUrl, "return from evidence to homepage");

  const { page: staticHomePage, targetId: staticHomeTarget } = await newPage({
    disableJavaScript: true,
    width: 375,
  });
  await staticHomePage.send("Page.navigate", { url: baseUrl });
  await waitFor(
    () => staticHomePage.events.some((event) => event.method === "Page.loadEventFired"),
    "no-JavaScript homepage document load",
  );
  const staticHomeAudit = await staticHomePage.evaluate(`(() => {
    const main = document.querySelector('main#main');
    const header = document.querySelector('header.static-site-header');
    const text = main?.textContent || '';
    const rgb = (value) => value.match(/[\\d.]+/g)?.map(Number).slice(0, 3) ?? [];
    const luminance = (value) => {
      const [r, g, b] = rgb(value).map((component) => component / 255).map((channel) =>
        channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
      );
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const contrast = (foreground, background) => {
      const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
      return (values[0] + .05) / (values[1] + .05);
    };
    const currentPageLink = header?.querySelector('nav.site-nav a[aria-current="page"]');
    const currentPageStyle = currentPageLink ? getComputedStyle(currentPageLink) : null;
    const journey = main?.querySelector('.portal-journey-nav');
    const twoTests = main?.querySelector('#two-tests-two-jobs');
    const routePath = (selector) => {
      const link = document.querySelector(selector);
      return link ? new URL(link.href, location.href).pathname : null;
    };
    return {
      title: document.title,
      scriptExecutionDisabled: true,
      mainLandmark: Boolean(main),
      skipLink: Boolean(document.querySelector('a.static-skip-link[href="#main"]')),
      brandImageLoaded: (header?.querySelector('img.brand-mascot')?.naturalWidth ?? 0) > 0,
      brandMonogram: header?.querySelector('.static-mark')?.textContent?.trim(),
      journeyBeforeTwoTests: Boolean(journey && twoTests && journey.compareDocumentPosition(twoTests) & Node.DOCUMENT_POSITION_FOLLOWING),
      headerNavigationCount: header?.querySelectorAll('nav.site-nav > a').length ?? 0,
      currentPageCount: header?.querySelectorAll('nav.site-nav a[aria-current="page"]').length ?? 0,
      currentPageLabel: currentPageLink?.textContent?.trim(),
      currentPageContrast: currentPageStyle && contrast(currentPageStyle.color, currentPageStyle.backgroundColor),
      headline: main?.querySelector('h1')?.textContent?.trim(),
      journeySection: journey?.innerText?.trim(),
      stageLabels: [...(journey?.querySelectorAll('ol a') ?? [])].map((link) => link.textContent?.trim()),
      stageCount: journey?.querySelectorAll('ol a').length ?? 0,
      latestStatusVisible: Boolean(
        main?.querySelector('#december-30-home')?.textContent?.includes('AMC-001 R3') &&
        main?.querySelector('#december-30-home')?.textContent?.includes('Seed 55 scored 0/16 at every strict check.') &&
        main?.querySelector('#december-30-home')?.textContent?.includes('Generalization and abstention were not tested.')
      ),
      primaryActions: [...(main?.querySelectorAll('.portal-home-hero .portal-home-actions a') ?? [])]
        .map((link) => link.textContent?.trim()),
      positioningVisible: text.includes('An open-source edge AI prototype exploring quantized local inference.') &&
         text.includes('Small enough to run. Open enough to verify. Rigorous enough to test.'),
      twoTestsVisible: Boolean(twoTests?.textContent?.includes('Two tests, two different jobs.')) &&
        twoTests.textContent.includes('Neither establishes general model capability.'),
      noJsDemoLimitVisible: Boolean(main?.querySelector('#use-archon noscript')?.textContent?.includes('requires JavaScript')),
      learnRoute: routePath('a[href="learn/"]'),
      evidenceRoute: routePath('a[aria-label="Research and testing roadmap"]'),
      labsRoute: routePath('a[href="labs/"]'),
      mathRoute: routePath('a[href="math/"]'),
      supportRoute: routePath('a[href="support/"]'),
      legalNav: header?.querySelector('nav a[href="legal/"]')?.textContent?.trim(),
      legalRoute: routePath('footer a[href="legal/"]'),
      searchNoJsNotice: document.body.textContent.includes('Search needs JavaScript'),
      evidenceLinkLabel: header?.querySelector('nav.site-nav a[aria-label="Research and testing roadmap"]')?.textContent?.trim(),
      viewportWidth: window.innerWidth,
      pageWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    };
  })()`);
  assert.match(staticHomeAudit.title, /Archon/);
  assert.equal(staticHomeAudit.mainLandmark, true);
  assert.equal(staticHomeAudit.skipLink, true);
  assert.equal(staticHomeAudit.brandImageLoaded, true);
  assert.equal(staticHomeAudit.brandMonogram, "A");
  assert.equal(staticHomeAudit.journeyBeforeTwoTests, true, "The guided journey should precede the two-test explanation.");
  assert.equal(staticHomeAudit.headerNavigationCount, 7);
  assert.equal(staticHomeAudit.legalNav, "Legal");
  assert.equal(staticHomeAudit.currentPageCount, 1);
  assert.equal(staticHomeAudit.currentPageLabel, "Home");
  assert.ok(staticHomeAudit.currentPageContrast >= 4.5);
  assert.equal(staticHomeAudit.headline, "A language model you can inspect.");
  for (const label of ["Discover", "Understand", "One Triangle", "Inspect", "Experiment"]) {
    assert.ok(staticHomeAudit.stageLabels.includes(label), `The homepage journey must link to ${label}.`);
  }
  assert.equal(staticHomeAudit.stageCount, 5);
  assert.deepEqual(staticHomeAudit.primaryActions, ["Try the text generator"]);
  assert.equal(staticHomeAudit.latestStatusVisible, true);
  assert.equal(staticHomeAudit.positioningVisible, true);
  assert.equal(staticHomeAudit.twoTestsVisible, true);
  assert.equal(staticHomeAudit.noJsDemoLimitVisible, true);
  assert.equal(staticHomeAudit.learnRoute, "/learn/");
  assert.equal(staticHomeAudit.evidenceRoute, "/evidence/");
  assert.equal(staticHomeAudit.labsRoute, "/labs/");
  assert.equal(staticHomeAudit.mathRoute, "/math/");
  assert.equal(staticHomeAudit.supportRoute, "/support/");
  assert.equal(staticHomeAudit.legalRoute, "/legal/");
  assert.equal(staticHomeAudit.searchNoJsNotice, true);
  assert.equal(staticHomeAudit.evidenceLinkLabel, "Research & testing");
  await staticHomePage.evaluate(`document.querySelector('a[aria-label="Research and testing roadmap"]')?.focus()`);
  const researchLinkFocused = await staticHomePage.evaluate(
    `document.activeElement?.matches('a[aria-label="Research and testing roadmap"]') &&
     new URL(document.activeElement.href, location.href).pathname === '/evidence/'`,
  );
  staticHomeAudit.researchLinkKeyboardAccessible = researchLinkFocused;
  assert.equal(staticHomeAudit.researchLinkKeyboardAccessible, true);
  assert.ok(staticHomeAudit.pageWidth <= 375);
  assert.ok(staticHomeAudit.bodyWidth <= 375);
  await browser.send("Target.closeTarget", { targetId: staticHomeTarget });
  staticHomePage.close();

  const { page: staticLearnPage, targetId: staticLearnTarget } = await newPage({
    disableJavaScript: true,
    width: 375,
  });
  await navigateAndWaitForLoad(
    staticLearnPage,
    new URL("/learn/", baseUrl).href,
    "no-JavaScript Learn route",
  );
  const staticLearnAudit = await staticLearnPage.evaluate(`(() => {
    const main = document.querySelector('main#main');
    const text = main?.textContent || '';
    const terms = ['Model', 'Training', 'Prompt', 'Inference', 'Checkpoint', 'Seed', 'Held-out test pair', 'Token', 'UTF-8 byte', 'EOS', 'Archon', 'Anchor'];
    const journey = main?.querySelector('.static-journey-nav');
    return {
      main: Boolean(main),
      title: document.title,
      heading: main?.querySelector('h1')?.textContent?.trim(),
      journeyHeading: main?.querySelector('#static-learn-title')?.textContent?.trim(),
      researchQuestionVisible: text.includes('Can a bunch of little AIs working together do the job of one big AI without burning as much electricity?'),
      researchHypothesisVisible: text.includes('Small models running on personal devices may share intelligence to finish a task using less electricity overall.') &&
        text.includes('coordinating models could use more energy'),
      glossaryTerms: terms.filter((term) => text.includes(term)),
      glossaryCount: main?.querySelectorAll('.static-glossary dt').length ?? 0,
      stageCount: journey?.querySelectorAll('a').length ?? 0,
      keyboardGlossaryLink: Boolean(main?.querySelector('a[href="#static-term-model"]')),
      noJavaScriptNotice: text.includes('interactive reading-level controls are unavailable'),
      pageWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
    };
  })()`);
  assert.equal(staticLearnAudit.main, true);
  assert.equal(staticLearnAudit.heading, "Learn Archon");
  assert.match(staticLearnAudit.journeyHeading, /Discover, Understand, One Triangle, Inspect, Experiment/);
  assert.equal(staticLearnAudit.researchQuestionVisible, true);
  assert.equal(staticLearnAudit.researchHypothesisVisible, true);
  assert.equal(staticLearnAudit.glossaryTerms.length, 12);
  assert.equal(staticLearnAudit.glossaryCount, 36);
  assert.equal(staticLearnAudit.stageCount, 5);
  assert.equal(staticLearnAudit.keyboardGlossaryLink, true);
  assert.equal(staticLearnAudit.noJavaScriptNotice, true);
  assert.ok(staticLearnAudit.pageWidth <= 375);
  assert.ok(staticLearnAudit.bodyWidth <= 375);
  await navigateAndWaitForLoad(
    staticLearnPage,
    new URL("/learn/?pwa-check=1#journey-experiment", baseUrl).href,
    "no-JavaScript direct One Triangle lesson",
  );
  assert.equal(await staticLearnPage.evaluate(`location.hash === '#journey-experiment' && Boolean(document.querySelector('#journey-experiment'))`), true);
  await browser.send("Target.closeTarget", { targetId: staticLearnTarget });
  staticLearnPage.close();

  const { page: staticSliceLabPage, targetId: staticSliceLabTarget } = await newPage({
    disableJavaScript: true,
    width: 390,
  });
  await navigateAndWaitForLoad(
    staticSliceLabPage,
    new URL("/labs/#offline-phone-slice-01", baseUrl).href,
    "direct no-JavaScript One Triangle Device Lab",
  );
  const staticTriangleAudit = await staticSliceLabPage.evaluate(`(() => {
    const section = document.querySelector('#offline-phone-slice-01');
    const text = (section?.innerText || '').replace(/\\s+/g, ' ').trim();
    return {
      section: Boolean(section),
      title: section?.querySelector('h2')?.textContent?.trim(),
      fixture: text.includes('A=(0,0); B=(4,0); C=(0,3)') &&
        text.includes('area = |det(B − A, C − A)| / 2 = 6') &&
        text.includes('perimeter = AB + BC + CA = 12'),
      implementedModelMode: text.includes('Public BPE F32/INT8-stored comparison') &&
        text.includes('Implemented · actual browser worker'),
      proposedG4lo: text.includes('Local model plus canonical G4LO') &&
        text.includes('Proposed · unavailable'),
      physicalPending: text.includes('Physical iPhone protocol remains pending') && text.includes('no physical readings are claimed'),
      viewportWidth: window.innerWidth,
      pageWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      landmarks: Boolean(document.querySelector('main#route-reading') && document.querySelector('nav[aria-label="Main navigation"]')),
    };
  })()`);
  assert.equal(staticTriangleAudit.section, true);
  assert.match(staticTriangleAudit.title, /One Triangle/);
  assert.equal(staticTriangleAudit.fixture, true);
  assert.equal(staticTriangleAudit.implementedModelMode, true);
  assert.equal(staticTriangleAudit.proposedG4lo, true);
  assert.equal(staticTriangleAudit.physicalPending, true);
  assert.equal(staticTriangleAudit.landmarks, true);
  assert.ok(staticTriangleAudit.pageWidth <= 390);
  assert.ok(staticTriangleAudit.bodyWidth <= 390);
  await browser.send("Target.closeTarget", { targetId: staticSliceLabTarget });
  staticSliceLabPage.close();

  const { page: staticResearchPage, targetId: staticResearchTarget } = await newPage({
    disableJavaScript: true,
    width: 375,
  });
  await navigateAndWaitForLoad(
    staticResearchPage,
    new URL("/research/", baseUrl).href,
    "direct no-JavaScript research page",
  );
  const staticResearchAudit = await staticResearchPage.evaluate(`(() => {
    const main = document.querySelector('main#route-reading');
    const text = (main?.innerText || '').replace(/\\s+/g, ' ').trim();
    const rounds = [...document.querySelectorAll('section[id^="round-"]')];
    return {
      inertModuleReferences: document.querySelectorAll('script[type="module"]').length,
      headline: main?.querySelector('h1')?.textContent?.trim(),
      roundCount: rounds.length,
      allRoundsNamed: ['Runtime', 'Quantization', 'Device constraints', 'MathCore', 'Language representation and architecture', 'Safety', 'Human experience'].every((name) => text.includes(name)),
      byteArchitectureCorrection: text.toLowerCase().includes('strict utf-8 is an input/output constraint') &&
        text.includes('BLT dynamic byte patches') &&
        text.includes('not implemented or proven'),
      computeBackends: document.querySelector('#compute-backends') &&
        text.includes('Can a bunch of little AIs working together do the job of one big AI without burning as much electricity?') &&
        text.includes('JavaScript CPU · FP32 reference') &&
        text.includes('JavaScript Number with accumulation rounded by Math.fround') &&
        text.includes('JavaScript CPU · INT8 stored weights') &&
        text.includes('Optional WebAssembly CPU') &&
        text.includes('Optional WebGPU · FP32 and packed row-wise INT8 storage') &&
        text.includes('WebGPU · packed INT8 DP4a') &&
        text.includes('WebGPU · packed INT4 storage') &&
        text.includes('Every projection is checked against the CPU implementation'),
      computeMeasurementLimits: text.includes('Battery percentage, elapsed time, and operation counts are proxies, not joules') &&
        text.includes('total measured energy per correctly completed task') &&
        text.includes('Optional · not native INT4') &&
        text.includes('Do not describe either route as native INT4 arithmetic'),
      utf8PilotPostmortem: (() => {
        const section = document.querySelector('#direct-utf8-postmortem');
        const body = section?.textContent?.replace(/\\s+/g, ' ') || '';
        return Boolean(section) &&
          body.includes('No causal explanation has been established') &&
          body.includes('15/20 exact answers') &&
          body.includes('5/10 complete pairs') &&
          body.includes('Hypotheses only—not findings') &&
          body.includes('p²') &&
          body.includes("Don't spend electricity predicting what you can calculate") &&
          body.includes('BLT dynamic patching remains an unimplemented research candidate');
      })(),
      industryResearch: Boolean(document.querySelector('#industry-applications')) &&
        document.querySelector('#industry-applications ol')?.querySelectorAll('li').length === 10,
      humanBoundaries: text.includes('The human remains the 12th Gate'),
      iPhonePending: text.includes('No physical iPhone result is available') &&
        text.includes('Still requires an iPhone'),
      viewportWidth: window.innerWidth,
      pageWidth: document.documentElement.scrollWidth,
    };
  })()`);
  assert.ok(staticResearchAudit.inertModuleReferences > 0);
  assert.equal(staticResearchAudit.roundCount, 7);
  assert.equal(staticResearchAudit.allRoundsNamed, true);
  assert.equal(staticResearchAudit.byteArchitectureCorrection, true);
  assert.equal(staticResearchAudit.computeBackends, true);
  assert.equal(staticResearchAudit.computeMeasurementLimits, true);
  assert.equal(staticResearchAudit.utf8PilotPostmortem, true);
  assert.equal(staticResearchAudit.industryResearch, true);
  assert.equal(staticResearchAudit.humanBoundaries, true);
  assert.equal(staticResearchAudit.iPhonePending, true);
  assert.ok(staticResearchAudit.pageWidth <= 375);
  await staticResearchPage.evaluate(`document.querySelector('#direct-utf8-postmortem details summary')?.focus()`);
  await press(staticResearchPage, "Enter");
  assert.equal(
    await staticResearchPage.evaluate(`document.querySelector('#direct-utf8-postmortem details')?.open === true`),
    true,
  );
  await staticResearchPage.evaluate(`document.querySelector('#industry-applications summary')?.focus()`);
  await press(staticResearchPage, "Enter");
  assert.equal(
    await staticResearchPage.evaluate(`document.querySelector('#industry-applications details')?.open === true`),
    true,
  );
  await browser.send("Target.closeTarget", { targetId: staticResearchTarget });
  staticResearchPage.close();

  const { page: staticEvidencePage, targetId: staticEvidenceTarget } = await newPage({
    disableJavaScript: true,
    width: 375,
  });
  await navigateAndWaitForLoad(
    staticEvidencePage,
    new URL("/evidence/", baseUrl).href,
    "direct no-JavaScript evidence page",
  );
  const staticEvidenceAudit = await staticEvidencePage.evaluate(`(() => {
    const main = document.querySelector('main#route-reading');
    const checkpointArchive = main?.querySelector('.checkpoint-archive');
    if (checkpointArchive && !checkpointArchive.open) {
      checkpointArchive.querySelector(':scope > summary')?.click();
    }
    const proposal = document.querySelector('#archon-micro-correctness-tuning-2026-12-19');
    const proposalDetails = proposal?.querySelector('details');
    if (proposalDetails) proposalDetails.open = true;
    const text = (main?.innerText || '').replace(/\\s+/g, ' ').trim();
    const proposalTables = [...(proposal?.querySelectorAll('.micro-proposal-table-region table') ?? [])];
    const tableRows = proposalTables.map((table) => table.querySelectorAll('tbody tr').length);
    const tableRegionsFit = [...(proposal?.querySelectorAll('.micro-proposal-table-region') ?? [])]
      .every((region) => region.scrollWidth <= region.clientWidth + 1);
    const review = document.querySelector('#december-2026-research-review');
    const reviewRequests = performance.getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter((name) => name.includes('/evidence/reviews/2026-12/'));
    return {
      inertModuleReferences: document.querySelectorAll('script[type="module"]').length,
      sevenRounds: document.querySelectorAll('section[id^="round-"]').length === 7,
      history: text.includes('19/20') && text.includes('One output changed'),
      architectureCorrection: text.includes('BLT dynamic byte patches') && text.includes('not implemented or proven'),
      computeBackends: document.querySelector('#compute-backends') &&
        text.includes('Can a bunch of little AIs working together do the job of one big AI without burning as much electricity?') &&
        text.includes('JavaScript CPU · FP32 reference') &&
        text.includes('JavaScript Number with accumulation rounded by Math.fround') &&
        text.includes('JavaScript CPU · INT8 stored weights') &&
        text.includes('Optional WebAssembly CPU') &&
        text.includes('WebGPU · packed INT8 DP4a') &&
        text.includes('WebGPU · packed INT4 storage'),
      computeMeasurementLimits: text.includes('Battery percentage, elapsed time, and operation counts are proxies, not joules') &&
        text.includes('No lower-energy, full-GPU, native INT8, physical iPhone, battery, thermal, or energy result is established') &&
        text.includes('WASM, DP4a, and INT4 kernels remain unimplemented'),
      utf8PilotPostmortem: (() => {
        const section = document.querySelector('#direct-utf8-postmortem');
        const body = section?.textContent?.replace(/\\s+/g, ' ') || '';
        return Boolean(section) &&
          body.includes('No causal explanation has been established') &&
          body.includes('15/20 exact answers') &&
          body.includes('5/10 complete pairs') &&
          body.includes('Hypotheses only—not findings') &&
          body.includes("Don't spend electricity predicting what you can calculate") &&
          body.includes('BLT dynamic patching remains an unimplemented research candidate');
      })(),
      phoneNotClaimed: text.includes('No physical iPhone result is available') &&
        text.includes('Physical iPhone acceptance is a separate pending gate'),
      microProposal: Boolean(proposal) &&
        text.includes('Archon Micro — Correctness Tuning v0.1') &&
        text.includes('0/100 exact numeric answers') &&
        text.includes('77/100 raw output agreement') &&
        Boolean(proposal.querySelector('a[href="#december-16-correctness-audit"]')),
      microTableCaptions: proposalTables.map((table) => table.caption?.textContent?.trim() || ''),
      microTableRows: tableRows,
      microTablesVisible: proposalTables.length === 4 &&
        proposalTables.every((table) => table.getBoundingClientRect().height > 0),
      microTableRegionsFit: tableRegionsFit,
      researchReview: {
        present: Boolean(review),
        slideSections: review?.querySelectorAll('.research-review-slide').length ?? 0,
        transcript: Boolean(review?.querySelector('#research-review-transcript')),
        rightsNote: review?.innerText?.includes('The owner confirms they created the embedded presentation artwork and approves its release') ?? false,
        pdfFetched: reviewRequests.some((name) => name.endsWith('.pdf')),
        slideImagesFetched: reviewRequests.filter((name) => /slide-\\d+\\.webp(?:$|\\?)/.test(name)).length,
      },
      viewportWidth: window.innerWidth,
      pageWidth: document.documentElement.scrollWidth,
    };
  })()`);
  assert.ok(staticEvidenceAudit.inertModuleReferences > 0);
  assert.equal(staticEvidenceAudit.sevenRounds, true);
  assert.equal(staticEvidenceAudit.history, true);
  assert.equal(staticEvidenceAudit.architectureCorrection, true);
  assert.equal(staticEvidenceAudit.computeBackends, true);
  assert.equal(staticEvidenceAudit.computeMeasurementLimits, true);
  assert.equal(staticEvidenceAudit.utf8PilotPostmortem, true);
  assert.equal(staticEvidenceAudit.phoneNotClaimed, true);
  assert.equal(staticEvidenceAudit.microProposal, true);
  assert.equal(staticEvidenceAudit.microTableCaptions.length, 4);
  assert.deepEqual(staticEvidenceAudit.microTableRows, [7, 5, 5, 5]);
  assert.equal(staticEvidenceAudit.microTablesVisible, true);
  assert.equal(staticEvidenceAudit.microTableRegionsFit, true);
  assert.equal(staticEvidenceAudit.researchReview.present, true);
  assert.equal(staticEvidenceAudit.researchReview.slideSections, 8);
  assert.equal(staticEvidenceAudit.researchReview.transcript, true);
  assert.equal(staticEvidenceAudit.researchReview.rightsNote, true);
  assert.equal(staticEvidenceAudit.researchReview.pdfFetched, false, "A static reading visit must not fetch the original PDF automatically.");
  assert.ok(staticEvidenceAudit.researchReview.slideImagesFetched < 8, "The no-JavaScript reader must lazy-load presentation pages.");
  assert.ok(staticEvidenceAudit.pageWidth <= 375);
  await staticEvidencePage.evaluate(`document.querySelector('#research-review-viewer > summary')?.focus()`);
  await press(staticEvidencePage, "Enter");
  await staticEvidencePage.evaluate(`document.querySelector('#research-review-transcript > summary')?.focus()`);
  await press(staticEvidencePage, "Enter");
  const staticReviewOpened = await staticEvidencePage.evaluate(`(() => {
    const archive = document.querySelector('#december-2026-research-review');
    const transcript = archive?.querySelector('#research-review-transcript');
    return {
      viewerOpen: archive?.querySelector('#research-review-viewer')?.open ?? false,
      transcriptOpen: transcript?.open ?? false,
      transcriptSlides: transcript?.querySelectorAll('.research-review-transcript-slide').length ?? 0,
      sourceLinks: transcript?.querySelectorAll('.research-review-source-list a').length ?? 0,
      width: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
    };
  })()`);
  assert.equal(staticReviewOpened.viewerOpen, true);
  assert.equal(staticReviewOpened.transcriptOpen, true);
  assert.equal(staticReviewOpened.transcriptSlides, 8);
  assert.equal(staticReviewOpened.sourceLinks, 4);
  assert.ok(staticReviewOpened.width <= staticReviewOpened.viewport + 1);
  const staticSlideImage = await staticEvidencePage.evaluate(
    `document.querySelector('#research-review-slide-1 a[href$="slide-01.webp"]')?.href ?? null`,
  );
  assert.ok(staticSlideImage, "No-JavaScript slide reader must expose an explicit full-size image link.");
  await navigateAndWaitForLoad(staticEvidencePage, staticSlideImage, "explicit no-JavaScript slide image link");
  await waitFor(
    () => staticEvidencePage.evaluate(`document.querySelector('img')?.naturalWidth === 1344`),
    "explicitly opened no-JavaScript slide image",
  );
  await browser.send("Target.closeTarget", { targetId: staticEvidenceTarget });
  staticEvidencePage.close();

  const { page: staticLabsPage, targetId: staticLabsTarget } = await newPage({
    disableJavaScript: true,
    width: 375,
  });
  await navigateAndWaitForLoad(
    staticLabsPage,
    new URL("/labs/", baseUrl).href,
    "direct no-JavaScript Device Lab page",
  );
  const staticLabsAudit = await staticLabsPage.evaluate(`(() => {
    const main = document.querySelector('main#route-reading');
    const checkpointArchive = main?.querySelector('.checkpoint-archive');
    if (checkpointArchive && !checkpointArchive.open) {
      checkpointArchive.querySelector(':scope > summary')?.click();
    }
    const text = main?.innerText || '';
    return {
      caveat: text.includes('Runtime: Dequantized F32 compute · Not native INT8'),
      modelBench: text.includes('Offline model bench'),
      modelFiles: text.includes('Files are not bundled with the page'),
      expandedHostAgreement: text.includes('77/100') && text.includes('23 changed'),
      zipLink: Boolean(main?.querySelector('a[href="../downloads/archon-offline-exercise.zip"]')),
      phoneSteps: Boolean(document.querySelector('#iphone-install-guide')),
      storageEviction: text.includes('Safari may evict website storage'),
      pilot: text.includes('54,096-parameter count pilot') && text.includes('5/10') && text.includes('2/10') && text.includes('3/10'),
      dynamicPatching: text.includes('Dynamic Patching · experimental V0.1') &&
        text.includes('does not train the model') &&
        text.includes('not an owner identity system'),
      chatDestination: document.querySelector('.brand-link a[href="./#archon-chat"]')?.getAttribute('aria-label'),
      chatFallback: Boolean(main?.querySelector('#archon-chat')) &&
        text.includes('the chat does not run') &&
        text.includes('94,528-parameter experimental BPE pilot') &&
        text.includes('files are never downloaded automatically'),
      noPhoneClaim: text.includes('not evidence of physical iPhone installation'),
      pageWidth: document.documentElement.scrollWidth,
    };
  })()`);
  assert.equal(staticLabsAudit.caveat, true);
  assert.equal(staticLabsAudit.modelBench, true);
  assert.equal(staticLabsAudit.modelFiles, true);
  assert.equal(staticLabsAudit.expandedHostAgreement, true);
  assert.equal(staticLabsAudit.zipLink, true);
  assert.equal(staticLabsAudit.phoneSteps, true);
  assert.equal(staticLabsAudit.storageEviction, true);
  assert.equal(staticLabsAudit.pilot, true);
  assert.equal(staticLabsAudit.dynamicPatching, true);
  assert.match(staticLabsAudit.chatDestination, /Open Archon chat/i);
  assert.equal(staticLabsAudit.chatFallback, true);
  assert.equal(staticLabsAudit.noPhoneClaim, true);
  assert.ok(staticLabsAudit.pageWidth <= 375);
  await browser.send("Target.closeTarget", { targetId: staticLabsTarget });
  staticLabsPage.close();

  const { page: noJsLegalPage, targetId: noJsLegalTarget } = await newPage({
    disableJavaScript: true,
    width: 390,
    height: 844,
  });
  await noJsLegalPage.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value: "light" }],
  });
  await navigateAndWaitForLoad(
    noJsLegalPage,
    new URL("/legal/", baseUrl).href,
    "no-JavaScript legal disclosure on a light-preference phone viewport",
  );
  const noJsLegalAudit = await noJsLegalPage.evaluate(`(() => ({
    title: document.title,
    heading: document.querySelector('main h1')?.innerText,
    landmark: Boolean(document.querySelector('main#main')),
    text: document.querySelector('main')?.innerText || '',
    hiddenThemeControl: document.querySelector('[data-static-theme-toggle]')?.hidden ?? false,
    background: getComputedStyle(document.body).backgroundColor,
    width: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth
  }))()`);
  assert.equal(noJsLegalAudit.heading, "Research scope, privacy, and license");
  assert.equal(noJsLegalAudit.landmark, true);
  assert.match(noJsLegalAudit.text, /makes no zero-knowledge, zero-logging, no-tracking, or universal offline guarantee/i);
  assert.equal(noJsLegalAudit.hiddenThemeControl, true);
  assert.equal(noJsLegalAudit.background, "rgb(242, 240, 232)");
  assert.ok(noJsLegalAudit.width <= noJsLegalAudit.viewportWidth + 1);
  await browser.send("Target.closeTarget", { targetId: noJsLegalTarget });
  noJsLegalPage.close();

  const { page: jsLegalPage, targetId: jsLegalTarget } = await newPage({
    width: 390,
    height: 844,
  });
  await navigateAndWaitForLoad(
    jsLegalPage,
    new URL("/legal/", baseUrl).href,
    "interactive legal disclosure and static theme control",
  );
  await waitFor(
    () => jsLegalPage.evaluate(`document.querySelector('[data-static-theme-toggle]')?.hidden === false`),
    "static route theme toggle enabled",
  );
  await jsLegalPage.evaluate(`document.querySelector('.static-accessibility-settings > summary').click()`);
  await waitFor(
    () => jsLegalPage.evaluate(`document.querySelector('.static-accessibility-settings')?.open === true`),
    "theme choices opened from Aa Access settings",
  );
  await jsLegalPage.evaluate(`document.querySelector('[data-static-theme-toggle] input[value="day"]').click()`);
  await waitFor(
    () => jsLegalPage.evaluate(`document.documentElement.dataset.theme === 'day'`),
    "static route Day theme applied",
  );
  const jsLegalAudit = await jsLegalPage.evaluate(`({
    preference: JSON.parse(localStorage.getItem('archon-accessibility-preferences-v1') || '{}').theme,
    background: getComputedStyle(document.body).backgroundColor,
    width: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth
  })`);
  assert.equal(jsLegalAudit.preference, "day");
  assert.equal(jsLegalAudit.background, "rgb(242, 240, 232)");
  assert.ok(jsLegalAudit.width <= jsLegalAudit.viewportWidth + 1);
  await browser.send("Target.closeTarget", { targetId: jsLegalTarget });
  jsLegalPage.close();

  const routeVisualSpecs = [
    {
      path: "/",
      key: "home",
      heading: "A language model you can inspect.",
      required: ["Why Be Excited About Archon?", "December 30, 2026 · AMC-001 R3", "One space changed the score", "Seed 55 scored 0/16 at every strict check.", "Generalization and abstention were not tested.", "Research questions", "Try the local text generator", "Two tests, two different jobs.", "Neither establishes general model capability.", "Discover", "Understand", "One Triangle", "Inspect", "Experiment", "Battery percentage is not joules"],
      noJavaScriptRequired: ["Why Be Excited About Archon?", "RESEARCH AIMS · NOT PRODUCTION CLAIMS", "December 30, 2026 · AMC-001 R3", "One space changed the score", "Seed 55 scored 0/16 at every strict check.", "Generalization and abstention were not tested.", "Research questions", "Try the text generator", "Two tests, two different jobs.", "Neither establishes general model capability.", "Discover", "Understand", "One Triangle", "Inspect", "Experiment", "Battery percentage is not joules"],
    },
    {
      path: "/learn/",
      key: "learn",
      heading: "Learn Archon",
      required: ["Can a bunch of little AIs working together do the job of one big AI without burning as much electricity?", "coordinating models could use more energy", "Discover, Understand, One Triangle, Inspect, Experiment", "A language model predicts likely text; likely does not mean true.", "Glossary"],
      noJavaScriptRequired: ["Can a bunch of little AIs working together do the job of one big AI without burning as much electricity?", "coordinating models could use more energy", "Discover, Understand, One Triangle, Inspect, Experiment", "A language model predicts likely text; likely does not mean true.", "Glossary"],
    },
    {
      path: "/evidence/",
      key: "evidence",
      heading: "Research & testing",
       required: ["17 December 2026 UTC · selected isolated test runs", "1,923 / 1,925 executed cases passed", "99.90% executed pass rate", "1,929 discovered", "2 failed", "3 skipped", "1 todo", "G4LO", "Morgan Wizard Life", "Archon", "Private repository links and source files are omitted", "Show your work", "77/100 raw agreement is not 0/100 answer accuracy", "Offline rollback: the test driver missed an inactive tab", "Synthetic gate canaries test decisions, not science", "WebGPU source exists; this browser did not dispatch", "How this Evidence section was implemented and checked", "Open the raw ten-case trace", "Verify source and artifact hashes", "16 December 2026 · host comparison and synthetic canaries", "The 0/100 result is a model failure", "Download ten-case input-to-logit trace", "0/100 for F32", "0/100 for INT8-stored", "H001–H005 remain untested", "does not call a ragged segment reducer", "Historical evidence and earlier release audits", "395/528 exact", "Archon Micro — Correctness Tuning v0.1", "94,528-parameter BPE Seed 7331", "0/100 exact numeric answers", "77/100 raw output agreement", "Quantum Needle of Edge AI", "How much verified intelligence can fit in a tiny edge model?", "No AMC-001 optimizer steps or inference ran", "14 existing optimizer steps in temporary pilot fixtures", "10 model candidates and 10 review-only conditions", "Time, file size, and battery percentage are not joules", "Archon × G4LO Offline Phone Slice 01 — One Triangle", "Compare compute paths, not backend labels", "WebGPU · packed INT8 DP4a", "Master December 7 traceability checklist", "Stage 01–07 equations"],
       noJavaScriptRequired: ["17 December 2026 UTC · selected isolated test runs", "1,923 / 1,925 executed cases passed", "99.90% executed pass rate", "1,929 discovered", "2 failed", "3 skipped", "1 todo", "G4LO", "Morgan Wizard Life", "Archon", "Private repository links and source files are omitted", "Show your work", "77/100 raw agreement is not 0/100 answer accuracy", "Offline rollback: the test driver missed an inactive tab", "Synthetic gate canaries test decisions, not science", "WebGPU source exists; this browser did not dispatch", "How this Evidence section was implemented and checked", "Open the raw ten-case trace", "Verify source and artifact hashes", "The 0/100 result is a model failure", "Download ten-case input-to-logit trace", "0/100 for F32", "0/100 for INT8-stored", "H001–H005 remain untested", "395/528 exact", "Archon Micro — Correctness Tuning v0.1", "94,528-parameter BPE Seed 7331", "0/100 exact numeric answers", "77/100 raw output agreement", "Quantum Needle of Edge AI", "How much verified intelligence can fit in a tiny edge model?", "No AMC-001 optimizer steps or inference ran", "14 existing optimizer steps in temporary pilot fixtures", "Time, file size, and battery percentage are not joules"],
    },
    {
      path: "/labs/",
      key: "labs",
      heading: "Offline model bench.",
      required: ["D001 iPhone evidence notebook", "Training history", "Dequantized F32 compute", "Ragged vs. Dense CPU Reference Bench", "JS CPU reference only", "Archon Efficiency Lab"],
      noJavaScriptRequired: ["D001 iPhone evidence notebook", "Training history", "Dequantized F32 compute", "Ragged vs. Dense CPU Reference Bench", "not WASM SIMD", "54,096-parameter count pilot", "Backpropagation Lab", "One Triangle", "Independent reproduction is mandatory", "Archon Efficiency Lab", "120-second run limit", "Energy remains unknown"],
    },
    {
      path: "/math/",
      key: "math",
      heading: "Archon math and evidence",
      required: ["Battery is Truth", "B=(E,M,T,S,H)", "Anchor", "Dynamic-length ragged tensors (proposed reference)", "256,296 bytes", "526,336 bytes", "Correct answers per measured joule", "missing or zero denominator is N/A", "Works Cited", "Project README"],
      noJavaScriptRequired: ["Battery is Truth", "B=(E,M,T,S,H)", "Anchor", "Dynamic-length ragged tensors (proposed reference)", "256,296 bytes", "526,336 bytes", "Correct answers per measured joule", "missing or zero denominator is N/A", "Works Cited", "Project README"],
    },
    {
      path: "/support/",
      key: "support",
      heading: "Support the Project",
      required: ["Complementing Intelligence, Not Competing With It", "Proposed Model-Agnostic Architecture", "Proposed research architecture", "Where the Wedge Exists", "equity solicitation", "No checkout, payment flow", "Founder’s Edition Hoodie", "Morgan Company Stickers", "Proposed price: $500", "Proposed price: $5", "Coming Soon", "Printify Pop-Up Store", "no merchandise checkout, cart, account, or payment processing", "17 December 2026 portfolio test-count audit", "unique coverage", "model accuracy"],
      noJavaScriptRequired: ["Complementing Intelligence, Not Competing With It", "Proposed Model-Agnostic Architecture", "Proposed research architecture", "Where the Wedge Exists", "equity solicitation", "No checkout, payment flow", "Founder’s Edition Hoodie", "Morgan Company Stickers", "Proposed price: $500", "Proposed price: $5", "Coming Soon", "Printify Pop-Up Store", "no merchandise checkout, cart, account, or payment processing", "17 December 2026 portfolio test-count audit", "unique coverage", "model accuracy"],
    },
    {
      path: "/legal/",
      key: "legal",
      heading: "Research scope, privacy, and license",
      required: ["experimental, curiosity-driven research", "not certified safety systems", "Browser and server data boundaries", "Research and device limits", "Proposed merchandise and external fulfillment", "Printify Pop-Up Store is not configured or linked", "no merchandise checkout, cart, account, or payment processing", "License and legal scope", "not legal advice"],
      noJavaScriptRequired: ["experimental, curiosity-driven research", "not certified safety systems", "Browser and server data boundaries", "Research and device limits", "Proposed merchandise and external fulfillment", "Printify Pop-Up Store is not configured or linked", "no merchandise checkout, cart, account, or payment processing", "License and legal scope", "not legal advice"],
    },
  ];
  const routeVisualAudits = [];
  for (const width of [390, 1440]) {
    for (const javascriptEnabled of [true, false]) {
      const height = width === 390 ? 844 : 1000;
      const { page, targetId } = await newPage({
        disableJavaScript: !javascriptEnabled,
        width,
        height,
      });
      if (javascriptEnabled) {
        await navigateAndWaitForLoad(page, baseUrl, "initialize route audit language");
        await page.evaluate(`(() => {
          const key = 'archon-accessibility-preferences-v1';
          let preferences = {};
          try {
            preferences = JSON.parse(localStorage.getItem(key) || '{}');
          } catch {}
          localStorage.setItem(key, JSON.stringify({ ...preferences, language: 'en-US' }));
        })()`);
      }
      for (const spec of routeVisualSpecs) {
        console.log(`Checking ${spec.path} at ${width}px with ${javascriptEnabled ? "JavaScript" : "JavaScript disabled"}.`);
        const routeUrl = new URL(spec.path, baseUrl);
        if (javascriptEnabled && spec.path === "/learn/") {
          routeUrl.hash = "journey-discover";
        }
        await navigateAndWaitForLoad(
          page,
          routeUrl.href,
          `${spec.path} ${width}px ${javascriptEnabled ? "JavaScript" : "no-JavaScript"} visual audit`,
        );
        const requiredContent = javascriptEnabled
          ? spec.required
          : (spec.noJavaScriptRequired ?? spec.required);
        const requiredContentLower = requiredContent.map((item) => item.toLocaleLowerCase());
        const missingRequiredContent = async () =>
          page.evaluate(`(() => {
            // Include content in native <details> panels: closed panels are intentionally
            // collapsed to reduce scroll, but their no-JS text remains in the document.
            const text = document.querySelector('main')?.textContent?.toLocaleLowerCase() ?? '';
            return ${JSON.stringify(requiredContentLower)}.filter((item) => !text.includes(item));
          })()`);
        try {
          await waitFor(
            async () => (await missingRequiredContent()).length === 0,
            `${spec.path} key content (${javascriptEnabled ? "JS" : "no JS"})`,
            10_000,
          );
        } catch (error) {
          const missing = await missingRequiredContent();
          throw new Error(
            `${error instanceof Error ? error.message : String(error)}; missing content: ${missing.join(" | ")}`,
          );
        }
        if (spec.path === "/evidence/") {
          const portfolioAncestorCount = await page.evaluate(`(() => {
            const target = document.querySelector('#portfolio-test-count-details');
            const ancestors = [];
            for (let node = target?.parentElement; node; node = node.parentElement) {
              if (node instanceof HTMLDetailsElement) ancestors.unshift(node);
            }
            return ancestors.length;
          })()`);
          for (let index = 0; index < portfolioAncestorCount; index += 1) {
            const parentSummaryFocus = await page.evaluate(`(() => {
              const target = document.querySelector('#portfolio-test-count-details');
              const ancestors = [];
              for (let node = target?.parentElement; node; node = node.parentElement) {
                if (node instanceof HTMLDetailsElement) ancestors.unshift(node);
              }
              const ancestor = ancestors[${index}];
              const summary = ancestor?.querySelector(':scope > summary');
              summary?.focus();
              return { focused: document.activeElement === summary, open: ancestor?.open ?? false };
            })()`);
            assert.equal(
              parentSummaryFocus.focused,
              true,
              `${spec.path} disclosure ancestor ${index + 1} must be keyboard focusable.`,
            );
            await press(page, "Enter");
            assert.equal(
              await page.evaluate(`(() => {
                const target = document.querySelector('#portfolio-test-count-details');
                const ancestors = [];
                for (let node = target?.parentElement; node; node = node.parentElement) {
                  if (node instanceof HTMLDetailsElement) ancestors.unshift(node);
                }
                return ancestors[${index}]?.open ?? false;
              })()`),
              true,
              `${spec.path} disclosure ancestor ${index + 1} must open with keyboard input.`,
            );
          }
          const portfolioDisclosure = await page.evaluate(`(() => {
            const section = document.querySelector('#portfolio-test-count-audit');
            const details = document.querySelector('#portfolio-test-count-details');
            const summary = details?.querySelector('summary');
            const sectionRect = section?.getBoundingClientRect();
            const jsonLink = section?.querySelector('a[href*="2026-12-17-portfolio-test-audit-summary.json"]');
            return {
              sectionVisible: Boolean(sectionRect && sectionRect.width > 0 && sectionRect.height > 0),
              sectionWidth: sectionRect?.width ?? null,
              detailsTag: details?.tagName ?? null,
              summaryTag: summary?.tagName ?? null,
              jsonPath: jsonLink ? new URL(jsonLink.href, location.href).pathname : null,
              privateLinks: [...(section?.querySelectorAll('a[href]') ?? [])]
                .filter((link) => /github\\.com\\/brogrizzly\\/(?:4lo|morgan-wizard-life)/i.test(link.href)).length,
              viewportWidth: window.innerWidth,
              documentWidth: document.documentElement.scrollWidth,
            };
          })()`);
          assert.equal(portfolioDisclosure.sectionVisible, true);
          assert.equal(portfolioDisclosure.detailsTag, "DETAILS");
          assert.equal(portfolioDisclosure.summaryTag, "SUMMARY");
          assert.equal(portfolioDisclosure.jsonPath, "/evidence/data/2026-12-17-portfolio-test-audit-summary.json");
          assert.equal(portfolioDisclosure.privateLinks, 0);
          assert.ok(portfolioDisclosure.sectionWidth <= portfolioDisclosure.viewportWidth + 1);
          assert.ok(portfolioDisclosure.documentWidth <= portfolioDisclosure.viewportWidth + 1);
          const portfolioSummaryFocusAudit = await page.evaluate(`(() => {
            const summary = document.querySelector('#portfolio-test-count-details summary');
            summary?.focus();
            const rect = summary?.getBoundingClientRect();
            const hiddenDetails = [...(summary?.parentElement?.parentElement?.closest('details') ? [summary.parentElement.parentElement.closest('details')] : [])]
              .map((details) => ({ open: details.open, rect: details.getBoundingClientRect().toJSON() }));
            return {
              focused: document.activeElement === summary,
              connected: Boolean(summary?.isConnected),
              display: summary ? getComputedStyle(summary).display : null,
              visibility: summary ? getComputedStyle(summary).visibility : null,
              rect: rect?.toJSON() ?? null,
              hiddenDetails,
            };
          })()`);
          assert.equal(
            portfolioSummaryFocusAudit.focused,
            true,
            `${spec.path} portfolio disclosure summary must be keyboard focusable: ${JSON.stringify(portfolioSummaryFocusAudit)}`,
          );
          await press(page, "Enter");
          assert.equal(
            await page.evaluate(`document.querySelector('#portfolio-test-count-details')?.open ?? false`),
            true,
            "The portfolio audit details must open with keyboard input, including with JavaScript disabled.",
          );
          const expandedPortfolioText = await page.evaluate(
            `document.querySelector('#portfolio-test-count-details')?.innerText ?? ''`,
          );
          assert.match(expandedPortfolioText, /npx vitest run -c vitest\.web\.config\.ts/);
          assert.match(expandedPortfolioText, /pnpm run verify/);
          await press(page, "Enter");
          assert.equal(
            await page.evaluate(`document.querySelector('#portfolio-test-count-details')?.open ?? false`),
            false,
          );
          const focused = await page.evaluate(`(() => {
            const summary = document.querySelector('#show-work-correctness summary');
            summary?.focus();
            return {
              tag: summary?.parentElement?.tagName ?? null,
              focused: document.activeElement === summary,
            };
          })()`);
          assert.deepEqual(
            focused,
            { tag: "DETAILS", focused: true },
            "Show-your-work details must use a native, keyboard-focusable disclosure.",
          );
          await press(page, "Enter");
          assert.equal(
            await page.evaluate(`document.querySelector('#show-work-correctness')?.open ?? false`),
            true,
            "Keyboard Enter must open the Evidence detail with or without site JavaScript.",
          );
          await press(page, "Enter");
          assert.equal(
            await page.evaluate(`document.querySelector('#show-work-correctness')?.open ?? false`),
            false,
            "Keyboard Enter must close the Evidence detail.",
          );
        }
        const audit = await waitFor(
          () => page.evaluate(`(() => {
            const main = document.querySelector('main');
            const header = document.querySelector('header');
            const headerNav = header?.querySelector('nav.site-header-research-nav, nav.site-nav, nav[aria-label="Main navigation"]');
            const headerLinks = [...(headerNav?.querySelectorAll('a') ?? [])];
            const access = header?.querySelector('[data-testid="button-accessibility-settings"], .static-accessibility-settings summary');
            const activeLink = headerNav?.querySelector('a[aria-current="page"]');
            const brandGroup = header?.querySelector('.brand-mark, .brand-group, .static-brand-group');
            const wordmark = header?.querySelector('.brand-wordmark, .static-wordmark');
            const mascot = [...(header?.querySelectorAll('img') ?? [])]
              .find((image) => image.src.includes('bigfoot'));
            const headings = main ? [...main.querySelectorAll('h1,h2,h3')] : [];
            const firstHeading = headings[0];
            const journey = document.querySelector('nav.lj-steps[aria-label], .static-journey-nav, .portal-journey-nav');
            const homeEvidence = document.querySelector('[data-testid="home-evidence-status"], #static-evidence, .portal-home-status');
            const routeNavigations = [...(header?.querySelectorAll('nav') ?? [])];
            const currentByNavigation = routeNavigations.map((nav) => nav.querySelectorAll('a[aria-current="page"]').length);
            return {
              title: firstHeading?.textContent?.trim() ?? '',
              headingLevel: firstHeading?.tagName ?? '',
              h1Count: main?.querySelectorAll('h1').length ?? 0,
              pageWidth: document.documentElement.scrollWidth,
              bodyWidth: document.body.scrollWidth,
              viewportWidth: window.innerWidth,
               hasSkipLink: Boolean(document.querySelector('a[href="#main"], a[href="#route-reading"], a[href="#static-reading"], a[href="#static-title"]')),
               currentPageCount: currentByNavigation.reduce((total, count) => total + count, 0),
               currentPageNavigationValid: currentByNavigation.length > 0 && currentByNavigation.every((count) => count === 1),
              headerNavigationCount: headerLinks.length,
              headerNavigationLabels: headerLinks.map((link) => link.textContent.trim()),
               accessLabel: [...(access?.querySelectorAll('span') ?? [])]
                 .map((span) => span.textContent?.trim())
                 .filter(Boolean)
                 .join(' ') || access?.textContent?.replace(/\\s+/g, ' ').trim() || '',
              accessOutsideNavigation: Boolean(access && !headerNav?.contains(access)),
               headerBrand: Boolean(brandGroup && wordmark?.textContent?.trim().toLocaleLowerCase() === 'archon.'),
              headerMascotLoaded: Boolean(mascot && mascot.naturalWidth > 0),
              activeBorderColor: activeLink ? getComputedStyle(activeLink).borderTopColor : '',
              headerGeometry: (() => {
                const headerRect = (document.querySelector('.portal-header') ?? header)?.getBoundingClientRect();
                const brandRect = brandGroup?.getBoundingClientRect();
                const navRect = headerNav?.getBoundingClientRect();
                const accessRect = access?.getBoundingClientRect();
                const menu = header?.querySelector('[data-testid="portal-menu-toggle"], .portal-menu-toggle');
                const menuRect = menu?.getBoundingClientRect();
                return {
                  headerRight: headerRect?.right ?? null,
                  headerHeight: headerRect?.height ?? null,
                  brandBottom: brandRect?.bottom ?? null,
                  navTop: navRect?.top ?? null,
                  navRight: navRect?.right ?? null,
                  navDisplay: headerNav ? getComputedStyle(headerNav).display : '',
                  accessLeft: accessRect?.left ?? null,
                  accessRight: accessRect?.right ?? null,
                  menuLeft: menuRect?.left ?? null,
                  menuRight: menuRect?.right ?? null,
                  menuWidth: menuRect?.width ?? null,
                };
              })(),
               journeyAfterLatestStatus: homeEvidence && journey
                 ? Boolean(homeEvidence.compareDocumentPosition(journey) & Node.DOCUMENT_POSITION_FOLLOWING)
                : true,
              navigation: [...document.querySelectorAll('header nav a')].map((link) => ({
                href: new URL(link.getAttribute('href'), location.href).pathname,
                label: link.textContent.trim()
              })),
              logoHome: Boolean([...document.querySelectorAll('header a[href]')].some((link) =>
                new URL(link.getAttribute('href'), location.href).pathname === '/'
              )),
              mascotLoaded: [...document.querySelectorAll('header img')].some((image) =>
                image.src.includes('bigfoot') && image.naturalWidth > 0
              ),
              text: main?.textContent ?? ''
            };
          })()`),
          `${spec.path} ${width}px visible content`,
        );
        audit.consoleErrors = collectConsoleErrors(page);
        assert.equal(
          audit.title,
          javascriptEnabled ? spec.heading : (spec.noJavaScriptHeading ?? spec.heading),
          `${spec.path} must preserve its canonical first heading.`,
        );
        assert.equal(audit.headingLevel, "H1", `${spec.path} must begin with an H1.`);
        assert.equal(audit.h1Count, 1, `${spec.path} must have one page-level H1.`);
        assert.equal(audit.hasSkipLink, true, `${spec.path} must provide a skip link.`);
        assert.equal(audit.currentPageNavigationValid, true, `${spec.path} must mark exactly one current route in each navigation list.`);
        if (javascriptEnabled) {
          const expectedNavigationLabels = [
            "Home",
            "Learn",
            "Research & testing",
            "Device lab",
            "Math guide",
            "Support",
            "Legal",
          ];
          assert.equal(audit.headerNavigationCount, expectedNavigationLabels.length, `${spec.path} must show the shared route links.`);
          assert.deepEqual(audit.headerNavigationLabels, expectedNavigationLabels);
          assert.equal(audit.accessLabel, "Aa Access", `${spec.path} must keep Aa Access visible.`);
          assert.equal(audit.accessOutsideNavigation, true, `${spec.path} must keep Aa Access separate from the route links.`);
          assert.equal(audit.headerBrand, true, `${spec.path} must show the A mark and Archon. wordmark.`);
          assert.equal(audit.headerMascotLoaded, true, `${spec.path} must load the Morgan Bigfoot/MSC artwork.`);
          assert.match(audit.activeBorderColor, /^rgb\(/, `${spec.path} active route must use a visible theme-aware border.`);
          assert.deepEqual(audit.consoleErrors, [], `${spec.path} must not emit browser console errors.`);
          if (width > 767) {
            assert.ok(audit.headerGeometry.accessLeft >= audit.headerGeometry.navRight - 1, `${spec.path} Aa Access should sit to the right of the route links.`);
          }
          if (spec.path === "/math/" && width <= 767) {
            assert.ok(audit.headerGeometry.accessRight < audit.headerGeometry.menuLeft, "Math Aa Access should precede the far-right menu control.");
            assert.ok(audit.headerGeometry.menuRight >= audit.headerGeometry.headerRight - 28, "Math menu should stay at the far right on mobile.");
            assert.equal(audit.headerGeometry.menuWidth, 44, "Math menu should remain a 44px touch target.");
            assert.ok(audit.headerGeometry.headerHeight <= 64, "Math header should remain a compact mobile bar.");
            assert.equal(audit.headerGeometry.navDisplay, "none", "Math route links should stay in the accessible mobile drawer.");
          }
        }
        assert.equal(audit.logoHome, true, `${spec.path} branding must link home.`);
        assert.equal(audit.mascotLoaded, true, `${spec.path} must render the Bigfoot artwork with the A wordmark.`);
        assert.ok(audit.navigation.some((link) => link.href === "/evidence/"), `${spec.path} needs a research link.`);
        assert.ok(audit.navigation.some((link) => link.href === "/labs/"), `${spec.path} needs a Device Lab link.`);
        assert.ok(audit.navigation.some((link) => link.href === "/math/"), `${spec.path} needs a math guide link.`);
        assert.ok(audit.pageWidth <= width + 1, `${spec.path} document overflow at ${width}px: ${JSON.stringify(audit)}`);
        assert.ok(audit.bodyWidth <= width + 1, `${spec.path} body overflow at ${width}px: ${JSON.stringify(audit)}`);
        if (spec.path === "/") assert.equal(audit.journeyAfterLatestStatus, true);
        const searchableText = audit.text.toLocaleLowerCase();
        for (const requiredText of requiredContent) {
          assert.ok(searchableText.includes(requiredText.toLocaleLowerCase()), `${spec.path} is missing ${requiredText} (${javascriptEnabled ? "JS" : "no JS"}).`);
        }
        if (spec.path === "/support/" && width === 390) {
          const supportAuditMobile = await page.evaluate(`(() => {
            const card = document.querySelector('#support-portfolio-audit-card');
            card?.scrollIntoView({ block: 'center', behavior: 'instant' });
            const rect = card?.getBoundingClientRect();
            const link = card?.querySelector('a[href]');
            return {
              present: Boolean(card),
              width: rect?.width ?? null,
              viewportWidth: window.innerWidth,
              documentWidth: document.documentElement.scrollWidth,
              linkHref: link ? new URL(link.href, location.href).pathname + new URL(link.href, location.href).hash : null,
              hasSummary: ["unique coverage", "model accuracy", "commercial readiness"].every((term) =>
                card?.innerText?.toLocaleLowerCase().includes(term)
              ),
            };
          })()`);
          assert.equal(supportAuditMobile.present, true);
          assert.equal(supportAuditMobile.linkHref, "/evidence/#portfolio-test-count-audit");
          assert.equal(supportAuditMobile.hasSummary, true);
          assert.ok(supportAuditMobile.width <= supportAuditMobile.viewportWidth + 1);
          assert.ok(supportAuditMobile.documentWidth <= supportAuditMobile.viewportWidth + 1);
        }
        if (spec.path === "/labs/" && javascriptEnabled) {
          assert.ok(audit.text.includes("Ragged vs. Dense CPU Reference Bench"));
        }
        routeVisualAudits.push({
          path: spec.path,
          width,
          height,
          javascriptEnabled,
          title: audit.title,
          pageWidth: audit.pageWidth,
          bodyWidth: audit.bodyWidth,
          hasSkipLink: audit.hasSkipLink,
          currentPageCount: audit.currentPageCount,
          journeyAfterLatestStatus: audit.journeyAfterLatestStatus,
        });
      }
      await browser.send("Target.closeTarget", { targetId });
      page.close();
      console.log(`Passed all ${routeVisualSpecs.length} routes at ${width}px with ${javascriptEnabled ? "JavaScript" : "JavaScript disabled"}.`);
    }
  }
  const { page: landscapePage, targetId: landscapeTarget } = await newPage({
    url: "about:blank",
    width: 844,
    height: 390,
  });
  await landscapePage.send("Emulation.setDeviceMetricsOverride", {
    width: 844,
    height: 390,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await navigateAndWaitForLoad(
    landscapePage,
    new URL("/labs/#iphone-install-guide", baseUrl).href,
    "Device Lab phone-landscape viewport",
  );
  await waitFor(
    () => landscapePage.evaluate(`Boolean(document.querySelector('[data-testid="iphone-install-guide-section"]'))`),
    "iPhone guide in phone-landscape viewport",
  );
  const landscapeAudit = await landscapePage.evaluate(`({
    viewportWidth: innerWidth,
    viewportHeight: innerHeight,
    pageWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
    guideWidth: document.querySelector('[data-testid="iphone-install-guide-section"]')?.getBoundingClientRect().width ?? 0,
    guideInGrid: Boolean(document.querySelector('[data-testid="iphone-install-guide-section"]')?.closest('.grid')),
    hash: location.hash,
    disclosureOpen: document.querySelector('#iphone-install-guide')?.closest('details')?.open
  })`);
  assert.ok(landscapeAudit.pageWidth <= landscapeAudit.viewportWidth);
  assert.ok(landscapeAudit.bodyWidth <= landscapeAudit.viewportWidth);
  assert.equal(landscapeAudit.guideInGrid, false);
  assert.equal(landscapeAudit.hash, "#iphone-install-guide");
  assert.equal(landscapeAudit.disclosureOpen, true);
  await browser.send("Target.closeTarget", { targetId: landscapeTarget });
  landscapePage.close();
  const { page: journeyDeepLinkPage, targetId: journeyDeepLinkTarget } = await newPage({
    url: new URL("/#journey-launch", baseUrl).href,
    width: 390,
    height: 844,
  });
  await waitFor(
    () => journeyDeepLinkPage.evaluate(`document.querySelector('[data-testid="journey-stage-launch"]')?.getAttribute('aria-current') === 'step'`),
    "direct journey stage deep link",
  );
  const journeyDeepLinkAudit = await journeyDeepLinkPage.evaluate(`({
    hash: location.hash,
    current: document.querySelector('[data-testid="journey-stage-launch"]')?.getAttribute('aria-current'),
    stageId: document.querySelector('#journey-launch')?.id,
    pageWidth: document.documentElement.scrollWidth,
    viewportWidth: innerWidth,
    contrast: (() => {
      const rgb = (value) => value.match(/[\\d.]+/g)?.map(Number).slice(0, 3) ?? [];
      const lum = (value) => {
        const [r, g, b] = rgb(value).map((component) => component / 255).map((channel) =>
          channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
        );
        return .2126 * r + .7152 * g + .0722 * b;
      };
      const ratio = (fg, bg) => {
        const values = [lum(fg), lum(bg)].sort((a, b) => b - a);
        return (values[0] + .05) / (values[1] + .05);
      };
      const read = (element) => {
        if (!element) return null;
        const style = getComputedStyle(element);
        return { color: style.color, background: style.backgroundColor, ratio: ratio(style.color, style.backgroundColor), disabled: Boolean(element.disabled) };
      };
      return {
        step05: read(document.querySelector('[data-testid="journey-stage-launch"] .lj-step-number')),
        launchAction: read(document.querySelector('[data-testid="button-journey-launch-demo"]')),
        disabledNext: read(document.querySelector('[data-testid="button-journey-next"]'))
      };
    })()
  })`);
  assert.equal(journeyDeepLinkAudit.hash, "#journey-launch");
  assert.equal(journeyDeepLinkAudit.current, "step");
  assert.equal(journeyDeepLinkAudit.stageId, "journey-launch");
  assert.ok(journeyDeepLinkAudit.pageWidth <= journeyDeepLinkAudit.viewportWidth);
  assert.ok(journeyDeepLinkAudit.contrast.step05.ratio >= 4.5);
  assert.ok(
    journeyDeepLinkAudit.contrast.launchAction?.ratio >= 4.5,
    `Launch CTA contrast must meet WCAG AA: ${JSON.stringify(journeyDeepLinkAudit.contrast)}`,
  );
  assert.equal(journeyDeepLinkAudit.contrast.disabledNext.disabled, true);
  assert.ok(journeyDeepLinkAudit.contrast.disabledNext.ratio >= 4.5);
  await reloadAndWaitForLoad(journeyDeepLinkPage, "journey stage direct hash reload");
  assert.equal(
    await journeyDeepLinkPage.evaluate(`document.querySelector('[data-testid="journey-stage-launch"]')?.getAttribute('aria-current')`),
    "step",
  );
  await browser.send("Target.closeTarget", { targetId: journeyDeepLinkTarget });
  journeyDeepLinkPage.close();
  const accessibilityHashUrl = new URL("/#accessibility-settings", baseUrl).href;
  const { page: accessibilityHashPage, targetId: accessibilityHashTarget } = await newPage({
    url: accessibilityHashUrl,
    width: 390,
    height: 844,
  });
  await browser.send("Target.activateTarget", { targetId: accessibilityHashTarget });
  await navigateAndWaitForLoad(
    accessibilityHashPage,
    accessibilityHashUrl,
    "Math guide accessibility-settings deep link",
  );
  const accessibilityHashState = await waitFor(
    () => accessibilityHashPage.evaluate(`(() => {
      const details = document.querySelector('#accessibility-settings');
      const state = {
        open: details?.open === true,
        summaryFocused: details?.querySelector('summary') === document.activeElement,
        languageControl: Boolean(document.querySelector('#accessibility-settings-panel #site-language')),
        visibility: document.visibilityState,
      };
      return state.open && state.languageControl && state.summaryFocused ? state : null;
    })()`),
    "accessibility settings opened from the static Math guide link",
  );
  assert.equal(accessibilityHashState.open, true);
  if (accessibilityHashState.visibility === "visible") {
    assert.equal(accessibilityHashState.summaryFocused, true);
  }
  await browser.send("Target.closeTarget", { targetId: accessibilityHashTarget });
  accessibilityHashPage.close();

  const { page: staticPage, targetId: staticTarget } = await newPage({
    disableJavaScript: true,
    width: 375,
  });
  staticMathPage = staticPage;
  staticMathTarget = staticTarget;

  const directMathUrl = new URL("/math/", baseUrl).href;
  await navigateAndWaitForLoad(
    staticMathPage,
    directMathUrl,
    "direct /math/ navigation with JavaScript disabled",
  );
  const readDirectMathDocument = () =>
    staticMathPage.evaluate(`(() => {
      const firstPartyScripts = [...document.scripts]
        .filter((script) => script.src && new URL(script.src).origin === location.origin);
      const firstPartyStylesheets = [...document.querySelectorAll('link[rel="stylesheet"]')]
        .filter((link) => new URL(link.href).origin === location.origin);
      return {
        path: location.pathname,
        title: document.title,
        scriptCount: document.scripts.length,
        firstPartyScriptCount: firstPartyScripts.length,
        firstPartyModuleCount: firstPartyScripts.filter((script) => script.type === "module").length,
        stylesheetCount: document.querySelectorAll('link[rel="stylesheet"]').length,
        firstPartyStylesheetCount: firstPartyStylesheets.length,
        mainLandmark: Boolean(document.querySelector('main#main')),
        checkpointArchiveInitiallyCollapsed: document.querySelector('.checkpoint-archive')?.open === false,
        heading: document.querySelector('h1')?.textContent?.trim(),
        cardIds: [...document.querySelectorAll('section.math-card')].map((card) => card.id),
        mathLabels: [...document.querySelectorAll('math')].map((math) => math.getAttribute('aria-label')?.trim() ?? ""),
        efficiencyText: document.querySelector('#efficiency-standard')?.textContent ?? '',
      };
    })()`);
  const directMathLoad = await waitFor(
    readDirectMathDocument,
    "standalone math guide after direct navigation",
  );
  assert.equal(directMathLoad.path, "/math/");
  assert.equal(directMathLoad.title, "Archon math and evidence guide");
  assert.equal(directMathLoad.firstPartyScriptCount, 1);
  assert.equal(directMathLoad.firstPartyModuleCount, 1);
  assert.equal(directMathLoad.stylesheetCount, 1);
  assert.equal(directMathLoad.firstPartyStylesheetCount, 1);
  assert.equal(directMathLoad.mainLandmark, true);
  assert.equal(directMathLoad.checkpointArchiveInitiallyCollapsed, true);
  assert.deepEqual(directMathLoad.cardIds, [
    "january-01-masked-supervision",
    "amu-001-euclidean-unlearning",
    "december-30-math",
    "stage05-pareto-math",
    "stage05-cumulative-uncertainty",
    "energy",
    "thermal",
    "state-vector",
    "anchor",
    "authority",
    "model-evidence",
    "backprop-research",
    "dynamic-ragged-tensors",
    "state-example",
    "correlation-model",
    "resource-budget",
    "efficiency-standard",
    "efficiency-of-intelligence",
    "project-documents",
  ]);
  assert.ok(directMathLoad.cardIds.includes("project-documents"), "Project documents and source notes must remain reachable from the main Math guide.");
  assert.ok(directMathLoad.efficiencyText.includes("Joules per correct answer"));
  assert.ok(directMathLoad.efficiencyText.includes("Energy gain (%)"));
  assert.ok(directMathLoad.efficiencyText.includes("Electricity cost per correct answer"));
  assert.ok(directMathLoad.efficiencyText.includes("Synthetic example—not a device measurement."));
  assert.ok(directMathLoad.efficiencyText.includes("US$1.50"));
  assert.equal(directMathLoad.mathLabels.length, 14);
  assert.equal(directMathLoad.mathLabels.every(Boolean), true);
  assert.equal(await staticMathPage.evaluate("Boolean(document.querySelector('#backprop-research'))"), true);
  await reloadAndWaitForLoad(staticMathPage, "direct /math/ reload with JavaScript disabled");
  const directMathReload = await waitFor(
    readDirectMathDocument,
    "standalone math guide after direct reload",
  );
  assert.equal(directMathReload.path, "/math/");
  assert.equal(directMathReload.heading, "Archon math and evidence");
  assert.equal(directMathReload.firstPartyScriptCount, 1);
  assert.equal(directMathReload.firstPartyModuleCount, 1);
  assert.equal(directMathReload.stylesheetCount, 1);
  assert.equal(directMathReload.firstPartyStylesheetCount, 1);
  assert.deepEqual(directMathReload.cardIds, directMathLoad.cardIds);
  assert.deepEqual(directMathReload.mathLabels, directMathLoad.mathLabels);
  assert.equal(directMathReload.efficiencyText, directMathLoad.efficiencyText);
  assert.equal(await staticMathPage.evaluate("Boolean(document.querySelector('#backprop-research'))"), true);
  await staticMathPage.send("Page.navigate", {
    url: new URL("/math/#efficiency-standard", baseUrl).href,
  });
  await waitFor(
    () => staticMathPage.evaluate(`location.hash === "#efficiency-standard"`),
    "no-JavaScript Math hash navigation to the efficiency standard",
  );
  const efficiencyAnchorAudit = await staticMathPage.evaluate(`(() => {
    const card = document.querySelector('#efficiency-standard');
    return {
      hash: location.hash,
      visible: Boolean(card && card.getBoundingClientRect().height > 0),
      title: card?.querySelector('h2')?.textContent?.trim() ?? '',
      text: card?.textContent ?? '',
    };
  })()`);
  assert.equal(efficiencyAnchorAudit.hash, "#efficiency-standard");
  assert.equal(efficiencyAnchorAudit.visible, true);
  assert.equal(efficiencyAnchorAudit.title, "How much energy buys a correct answer?");
  assert.equal(
    await staticMathPage.evaluate(`document.querySelector('#efficiency-standard')?.closest('details')?.open ?? false`),
    true,
    "A no-JavaScript direct link must open the collapsed Math archive.",
  );
  assert.ok(efficiencyAnchorAudit.text.includes("Synthetic example—not a device measurement."));
  directMathReloadAudit = {
    url: directMathUrl,
    directNavigation: directMathLoad,
    reload: directMathReload,
    scriptExecutionDisabled: true,
  };

  const homepageMathLink = await onlinePage.evaluate(`(() => {
    const link = [...document.querySelectorAll('header a[href]')].find((candidate) =>
      new URL(candidate.href, location.href).pathname.endsWith('/math/')
    );
    return link ? { label: link.innerText.trim(), href: link.href } : null;
  })()`);
  assert.ok(homepageMathLink, "Homepage must link to the math and evidence reference.");
  assert.match(new URL(homepageMathLink.href).pathname, /\/math\/$/);

  const navigationEventStart = staticMathPage.events.length;
  await staticMathPage.send("Page.navigate", { url: homepageMathLink.href });
  await waitFor(
    () => staticMathPage.events.slice(navigationEventStart).some(
      (event) => event.method === "Page.loadEventFired",
    ),
    "static math page loaded with page script execution disabled",
  );
  await staticMathPage.send("Emulation.setScriptExecutionDisabled", { value: false });
  staticMathAudit = await waitFor(
    () =>
      staticMathPage.evaluate(`(() => {
        if (document.readyState !== 'complete') return null;
        const checkpointArchive = document.querySelector('.checkpoint-archive');
        if (checkpointArchive && !checkpointArchive.open) checkpointArchive.open = true;
        return {
          title: document.title,
          path: location.pathname,
          scriptCount: document.scripts.length,
          firstPartyScriptCount: [...document.scripts]
            .filter((script) => script.src && new URL(script.src).origin === location.origin).length,
          stylesheetCount: document.querySelectorAll('link[rel="stylesheet"]').length,
          mainLandmark: Boolean(document.querySelector('main#main')),
          heading: document.querySelector('h1')?.innerText,
          cardCount: document.querySelectorAll('section.math-card').length,
          hasJanuary01MaskedSupervision: Boolean(document.querySelector('#january-01-masked-supervision')),
          hasAmu001ResearchProposal: Boolean(document.querySelector('#amu-001-euclidean-unlearning')),
          mathCount: document.querySelectorAll('math').length,
          equationRegions: document.querySelectorAll('.equation-region[tabindex="0"][role="region"][aria-label]').length,
          hasStateExample: Boolean(document.querySelector('#state-example')),
          hasCorrelationProposal: Boolean(document.querySelector('#correlation-model')),
          hasResourceBudget: Boolean(document.querySelector('#resource-budget')),
          hasEfficiencyStandard: Boolean(document.querySelector('#efficiency-standard')),
          hasBackpropResearch: Boolean(document.querySelector('#backprop-research')),
          hasProjectDocuments: Boolean(document.querySelector('main#main #project-documents')),
          hasResourceBudgetEquation: document.querySelector('#resource-budget')?.innerText.includes('B = (E, M, T, S, H)') ?? false,
          hasResourceBudgetUnknownHandling: document.querySelector('#resource-budget')?.innerText.includes('unknown, not zero or an estimate') ?? false,
          hasResourceBudgetThermalProxy: document.querySelector('#resource-budget')?.innerText.includes('Temperature rise is a separately labeled thermal proxy') ?? false,
          hasResourceBudgetResearchQuestion: document.querySelector('#resource-budget')?.innerText.includes('How much useful intelligence can we deliver within the computational resources people already possess?') ?? false,
          hasDFieldConflict: document.querySelector('#state-example')?.innerText.includes('d ≤ d_max') ?? false,
          hasAuxiliaryUnits: document.querySelector('#state-example')?.innerText.includes('500 ms') &&
            document.querySelector('#state-example')?.innerText.includes('0.002 Wh'),
          hasEqualCorrelationEquation: document.querySelector('#correlation-model')?.innerText.includes('N_eff = N / (1 + (N - 1)ρ)') ?? false,
          hasValidityGateExample: document.querySelector('#correlation-model')?.innerText.includes('V = 0') ?? false,
          hasTrainingMath: Boolean(document.querySelector('#training-math')),
          hasEvidenceLedger: Boolean(document.querySelector('#ledger table')),
          has2Point5Wh: document.body.innerText.includes('2.5 Wh'),
          hasUnknownFormulaTerms: /Π/.test(document.body.innerText) &&
            /numerator(?:'s)? meaning/.test(document.body.innerText),
          efficiencyJoulesFormula: document.querySelector('#efficiency-standard')?.innerText.includes(
            'Joules per correct answer = (total joules − baseline joules) ÷ correctly solved tasks.'
          ) ?? false,
          efficiencyGainFormula: document.querySelector('#efficiency-standard')?.innerText.includes(
            'Energy gain (%) = 100 × (1 − Archon joules per correct answer ÷ reference joules per correct answer).'
          ) ?? false,
          efficiencyCostFormula: document.querySelector('#efficiency-standard')?.textContent.includes(
            'Electricity cost per correct answer = wall joules per correct answer ÷ 3,600,000 × price per kWh.'
          ) ?? false,
          efficiencyHypotheticalExample: document.querySelector('#efficiency-standard')?.textContent.includes(
            'if one million correct answers each use 36 J at the wall, that is 10 kWh. At an assumed US$0.15 per kWh, the electricity costs US$1.50.'
          ) ?? false,
          equationContrast: (() => {
            const rgb = (value) => value.match(/[\\d.]+/g)?.map(Number).slice(0, 3) ?? [];
            const luminance = (value) => {
              const [r, g, b] = rgb(value).map((component) => component / 255).map((channel) =>
                channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
              );
              return .2126 * r + .7152 * g + .0722 * b;
            };
            const ratio = (foreground, background) => {
              const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
              return (values[0] + .05) / (values[1] + .05);
            };
            const read = (selector) => {
              const element = document.querySelector(selector);
              const region = element?.closest('.equation-region');
              if (!element || !region) return null;
              return ratio(getComputedStyle(element).color, getComputedStyle(region).backgroundColor);
            };
            return {
              energyVariable: read('#energy .equation-region math mi'),
              resourceBudgetVariable: read('#resource-budget .equation-region math mi'),
              resourceBudgetPlainText: read('#resource-budget .equation-region pre')
            };
          })(),
          background: getComputedStyle(document.documentElement).backgroundColor,
          viewportWidth: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth
        };
      })()`),
    "static math content rendered without page JavaScript",
  );
  assert.equal(staticMathAudit.firstPartyScriptCount, 1);
  assert.equal(staticMathAudit.stylesheetCount, 1);
  assert.equal(staticMathAudit.mainLandmark, true);
  assert.equal(staticMathAudit.cardCount, 19);
  assert.equal(staticMathAudit.hasJanuary01MaskedSupervision, true);
  assert.equal(staticMathAudit.hasAmu001ResearchProposal, true);
  assert.equal(staticMathAudit.mathCount, 14);
  assert.equal(staticMathAudit.equationRegions, 14);
  assert.equal(staticMathAudit.hasBackpropResearch, true);
  assert.equal(staticMathAudit.hasProjectDocuments, true);
  assert.equal(staticMathAudit.hasStateExample, true);
  assert.equal(staticMathAudit.hasCorrelationProposal, true);
  assert.equal(staticMathAudit.hasResourceBudget, true);
  assert.equal(staticMathAudit.hasEfficiencyStandard, true);
  assert.equal(staticMathAudit.hasResourceBudgetEquation, true);
  assert.equal(staticMathAudit.hasResourceBudgetUnknownHandling, true);
  assert.equal(staticMathAudit.hasResourceBudgetThermalProxy, true);
  assert.equal(staticMathAudit.hasResourceBudgetResearchQuestion, true);
  assert.equal(staticMathAudit.hasDFieldConflict, true);
  assert.equal(staticMathAudit.hasAuxiliaryUnits, true);
  assert.equal(staticMathAudit.hasEqualCorrelationEquation, true);
  assert.equal(staticMathAudit.hasValidityGateExample, true);
  assert.equal(staticMathAudit.hasTrainingMath, true);
  assert.equal(staticMathAudit.hasEvidenceLedger, true);
  assert.equal(staticMathAudit.has2Point5Wh, true);
  assert.equal(staticMathAudit.hasUnknownFormulaTerms, true);
  assert.equal(staticMathAudit.efficiencyJoulesFormula, true);
  assert.equal(staticMathAudit.efficiencyGainFormula, true);
  assert.equal(staticMathAudit.efficiencyCostFormula, true);
  assert.equal(staticMathAudit.efficiencyHypotheticalExample, true);
  const electricityExampleDisclosure = await staticMathPage.evaluate(`(() => {
    const details = [...(document.querySelector('#efficiency-standard')?.querySelectorAll('details') ?? [])];
    const target = details[2];
    const summary = target?.querySelector('summary');
    summary?.focus();
    return {
      found: Boolean(target),
      focused: document.activeElement === summary,
      openBefore: target?.open ?? false,
    };
  })()`);
  assert.equal(electricityExampleDisclosure.found, true);
  assert.equal(electricityExampleDisclosure.focused, true);
  assert.equal(electricityExampleDisclosure.openBefore, false);
  await press(staticMathPage, "Enter");
  const openedElectricityExample = await staticMathPage.evaluate(`(() => {
    const details = [...(document.querySelector('#efficiency-standard')?.querySelectorAll('details') ?? [])];
    return {
      open: details[2]?.open ?? false,
      text: details[2]?.innerText ?? '',
    };
  })()`);
  assert.equal(openedElectricityExample.open, true);
  assert.ok(openedElectricityExample.text.includes("Electricity cost per correct answer"));
  assert.ok(openedElectricityExample.text.includes("US$1.50"));
  assert.ok(
    Object.values(staticMathAudit.equationContrast).every((ratio) => ratio >= 4.5),
    `Math variable/text contrast must meet WCAG AA; measured ${JSON.stringify(staticMathAudit.equationContrast)}`,
  );

  const glossaryKeyboard = await staticMathPage.evaluate(`(() => {
    const summary = document.querySelector('#glossary details summary');
    summary?.focus();
    return {
      focused: document.activeElement === summary,
      openBefore: summary?.parentElement.open ?? false
    };
  })()`);
  assert.equal(glossaryKeyboard.focused, true);
  assert.equal(glossaryKeyboard.openBefore, false);
  await press(staticMathPage, "Enter");
  const glossaryOpenedByKeyboard = await staticMathPage.evaluate(
    `document.querySelector('#glossary details')?.open === true`,
  );
  assert.equal(glossaryOpenedByKeyboard, true);
  const trainingDetailsFocus = await staticMathPage.evaluate(`(() => {
    const details = document.querySelector('#training-math');
    const summary = details?.querySelector('summary');
    summary?.focus();
    return {
      focused: document.activeElement === summary,
      openBefore: details?.open ?? false
    };
  })()`);
  assert.equal(trainingDetailsFocus.focused, true);
  assert.equal(trainingDetailsFocus.openBefore, false);
  await press(staticMathPage, "Enter");
  const trainingDetailsOpenedByKeyboard = await staticMathPage.evaluate(
    `document.querySelector('#training-math')?.open === true`,
  );
  assert.equal(trainingDetailsOpenedByKeyboard, true);

  const staticMathAx = await staticMathPage.send("Accessibility.getFullAXTree");
  assert.ok(
    staticMathAx.nodes.some(
      (node) =>
        node.role?.value === "region" &&
        node.name?.value?.includes("Scrollable sampled-energy equation"),
    ),
    "The scrollable equation must expose a named region to assistive technology.",
  );
  assert.ok(
    staticMathAx.nodes.some(
      (node) =>
        node.role?.value === "region" &&
        node.name?.value?.includes("sigmoid weight-gradient equation"),
    ),
    "The backpropagation equation must expose its own named region.",
  );
  const researchEquationFocus = await staticMathPage.evaluate(`(() => {
    const region = document.querySelector('#backprop-research .equation-region');
    if (!region) return null;
    region.scrollLeft = 0;
    region.focus();
    return {
      focused: document.activeElement === region,
      tabIndex: region.tabIndex,
      role: region.getAttribute('role'),
      label: region.getAttribute('aria-label'),
      scrollWidth: region.scrollWidth,
      clientWidth: region.clientWidth
    };
  })()`);
  assert.ok(researchEquationFocus, "The static Backpropagation equation region must exist.");
  assert.equal(researchEquationFocus.focused, true);
  assert.equal(researchEquationFocus.tabIndex, 0);
  assert.equal(researchEquationFocus.role, "region");
  assert.ok(researchEquationFocus.label?.includes("scalar and coupled"));
  assert.ok(researchEquationFocus.scrollWidth >= researchEquationFocus.clientWidth);
  const equationScrollStart = await staticMathPage.evaluate(`(() => {
    const regions = [...document.querySelectorAll('.equation-region')];
    const region = regions.find((element) => element.scrollWidth > element.clientWidth + 2);
    if (!region) {
      return {
        noneScrollable: true,
        measurements: regions.map((element) => ({
          label: element.getAttribute('aria-label'),
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
          preWidth: element.querySelector('pre')?.getBoundingClientRect().width,
          textWidth: element.querySelector('pre')?.scrollWidth
        }))
      };
    }
    region.scrollLeft = 0;
    region.focus();
    return {
      noneScrollable: false,
      label: region.getAttribute('aria-label'),
      active: document.activeElement === region,
      clientWidth: region.clientWidth,
      scrollWidth: region.scrollWidth,
      scrollLeft: region.scrollLeft
    };
  })()`);
  assert.equal(
    equationScrollStart.noneScrollable,
    false,
    `An equation should scroll inside its own focusable region: ${JSON.stringify(equationScrollStart.measurements)}`,
  );
  assert.equal(equationScrollStart.active, true);
  await press(staticMathPage, "ArrowRight");
  await sleep(50);
  const equationScrollAfterArrow = await staticMathPage.evaluate(`(() => {
    const region = document.activeElement;
    return region?.classList.contains('equation-region') ? region.scrollLeft : null;
  })()`);
  assert.ok(equationScrollAfterArrow > 0, "ArrowRight should scroll the focused equation region.");
  const backpropScrollStart = await staticMathPage.evaluate(`(() => {
    const region = document.querySelector('[data-testid="backprop-equation-scroll"]');
    if (!region) return null;
    region.focus();
    return {
      active: document.activeElement === region,
      clientWidth: region.clientWidth,
      scrollWidth: region.scrollWidth,
      tabIndex: region.tabIndex,
      label: region.getAttribute('aria-label')
    };
  })()`);
  assert.ok(backpropScrollStart, "The backpropagation equation region must exist.");
  assert.equal(backpropScrollStart.active, true);
  assert.equal(backpropScrollStart.tabIndex, 0);
  assert.ok(backpropScrollStart.scrollWidth >= backpropScrollStart.clientWidth);
  const correlationScrollStart = await staticMathPage.evaluate(`(() => {
    const region = document.querySelector('#correlation-model .equation-region');
    if (!region) return null;
    region.focus();
    return {
      active: document.activeElement === region,
      clientWidth: region.clientWidth,
      scrollWidth: region.scrollWidth,
      tabIndex: region.tabIndex,
      label: region.getAttribute('aria-label')
    };
  })()`);
  assert.ok(correlationScrollStart, "The proposed-correlation equation region must exist.");
  assert.equal(correlationScrollStart.active, true);
  assert.equal(correlationScrollStart.tabIndex, 0);
  assert.ok(correlationScrollStart.scrollWidth > correlationScrollStart.clientWidth);
  await press(staticMathPage, "ArrowRight");
  await sleep(50);
  const correlationScrollAfterArrow = await staticMathPage.evaluate(`(() => {
    const region = document.activeElement;
    return region?.id === 'correlation-model' || region?.closest('#correlation-model')
      ? region.scrollLeft
      : null;
  })()`);
  assert.ok(correlationScrollAfterArrow > 0, "ArrowRight should scroll the focused proposed-correlation equation.");
  const stateEquationFocus = await staticMathPage.evaluate(`(() => {
    const region = document.querySelector('#state-example .equation-region');
    region?.focus();
    return {
      exists: Boolean(region),
      focused: document.activeElement === region,
      tabIndex: region?.tabIndex ?? null,
      role: region?.getAttribute('role') ?? null,
      label: region?.getAttribute('aria-label') ?? null
    };
  })()`);
  assert.equal(stateEquationFocus.exists, true);
  assert.equal(stateEquationFocus.focused, true);
  assert.equal(stateEquationFocus.tabIndex, 0);
  assert.equal(stateEquationFocus.role, "region");
  assert.ok(stateEquationFocus.label);

  const widthAudits = [];
  for (const width of [375, 390, 430]) {
    await staticMathPage.send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    const audit = await staticMathPage.evaluate(`(() => ({
      viewport: window.innerWidth,
      pageWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      hasUsableTextSize: parseFloat(getComputedStyle(document.body).fontSize) >= 16
    }))()`);
    assert.ok(audit.pageWidth <= width + 1, `Page overflowed at ${width}px: ${JSON.stringify(audit)}`);
    assert.ok(audit.bodyWidth <= width + 1, `Body overflowed at ${width}px: ${JSON.stringify(audit)}`);
    assert.equal(audit.hasUsableTextSize, true);
    widthAudits.push({
      requestedWidth: width,
      ...audit,
      label: "phone viewport",
    });
  }
  const largeTextAudit = await staticMathPage.evaluate(`(() => {
    document.documentElement.style.fontSize = '200%';
    const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const bodyFontSize = parseFloat(getComputedStyle(document.body).fontSize);
    return {
      rootFontSize,
      bodyFontSize,
      viewport: window.innerWidth,
      pageWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth
    };
  })()`);
  assert.ok(largeTextAudit.rootFontSize >= 30, `200% text scale was not applied: ${JSON.stringify(largeTextAudit)}`);
  assert.ok(largeTextAudit.bodyFontSize >= 30);
  assert.ok(largeTextAudit.pageWidth <= largeTextAudit.viewport + 1);
  assert.ok(largeTextAudit.bodyWidth <= largeTextAudit.viewport + 1);
  staticMathAudit = {
    ...staticMathAudit,
    homepageMathLink,
    scriptExecutionDisabledDuringLoad: true,
    glossaryOpenedByKeyboard,
    trainingDetailsOpenedByKeyboard,
    equationKeyboardScroll: {
      region: equationScrollStart.label,
      start: equationScrollStart.scrollLeft,
      end: equationScrollAfterArrow,
      accessibilityTreeNamedRegion: true,
    },
    backpropEquationKeyboardScroll: {
      region: backpropScrollStart.label,
      tabIndex: backpropScrollStart.tabIndex,
      namedAccessibilityRegion: true,
    },
    correlationEquationKeyboardScroll: {
      region: correlationScrollStart.label,
      start: 0,
      end: correlationScrollAfterArrow,
      tabIndex: correlationScrollStart.tabIndex,
      namedAccessibilityRegion: true,
    },
    stateExampleEquationFocus: stateEquationFocus,
    widthAudits,
    largeTextAudit: { ...largeTextAudit, label: "200% root-font scaling, Chromium test override" },
  };

  await navigateAndWaitForLoad(
    onlinePage,
    new URL("/labs/?pwa-check=1#g4lo-math", baseUrl).href,
    "load the Device Lab model controls for PWA and model metadata checks",
  );
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="model-files-status"]'))`),
    "mount the Device Lab model status for PWA and model metadata checks",
  );
  const pwaMetadata = await onlinePage.evaluate(`(async () => {
    const manifestUrl = document.querySelector('link[rel="manifest"]').href;
    const manifest = await (await fetch(manifestUrl)).json();
    const iconUrl = document.querySelector('link[rel="apple-touch-icon"]').href;
    const iconResponse = await fetch(iconUrl);
    const modelManifestUrl = new URL(
      'models/archon-bpe-manifest.json',
      new URL('.', document.querySelector('link[rel="manifest"]').href),
    );
    const modelManifestResponse = await fetch(modelManifestUrl);
    const modelManifest = await modelManifestResponse.json();
    const buildInfoUrl = new URL('build-info.json', manifestUrl);
    const buildInfoResponse = await fetch(buildInfoUrl, { cache: 'no-store' });
    const buildInfoText = await buildInfoResponse.text();
    let buildInfo;
    try {
      buildInfo = JSON.parse(buildInfoText);
    } catch {
      throw new Error('build-info.json was not valid JSON: ' + buildInfoText.slice(0, 160));
    }
    const modelBundleChecks = await Promise.all(
      Object.entries(modelManifest.files).map(async ([kind, record]) => {
        const response = await fetch(new URL(record.file, modelManifestUrl));
        const data = await response.arrayBuffer();
        const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))]
          .map((byte) => byte.toString(16).padStart(2, '0')).join('');
        return {
          kind,
          status: response.status,
          type: response.headers.get('content-type'),
          bytes: data.byteLength,
          expectedBytes: record.bytes,
          sha256: digest,
          expectedSha256: record.sha256,
        };
      }),
    );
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
      initialModelStatus: document.querySelector('[data-testid="model-files-status"]').innerText,
      buildInfo: {
        status: buildInfoResponse.status,
        type: buildInfoResponse.headers.get('content-type'),
        version: buildInfo.version,
        commit: buildInfo.commit,
      },
      modelBundleChecks,
    };
  })()`);
  assert.equal(pwaMetadata.name, "Archon");
  assert.equal(pwaMetadata.display, "standalone");
  assert.equal(pwaMetadata.iconStatus, 200);
  assert.match(pwaMetadata.iconType, /image\/png/);
  assert.equal(pwaMetadata.buildInfo.status, 200);
  assert.match(pwaMetadata.buildInfo.type ?? "", /application\/json/i);
  assert.equal(typeof pwaMetadata.buildInfo.version, "string");
  assert.match(
    pwaMetadata.buildInfo.commit,
    /^[a-f0-9]{12}(?:-working-tree)?$/,
  );
  assert.ok(
    pwaMetadata.documentWidth <= pwaMetadata.viewportWidth,
    `Mobile layout overflows horizontally (${pwaMetadata.documentWidth}px > ${pwaMetadata.viewportWidth}px).`,
  );
  assert.ok(pwaMetadata.labels.some((label) => label.includes("Horizontal displacement")));
  assert.ok(pwaMetadata.labels.some((label) => label.includes("Vertical displacement")));
  assert.ok(pwaMetadata.labels.some((label) => label.includes("F32 reference")));
    assert.ok(pwaMetadata.labels.some((label) => label.includes("INT8 weight file")));
  assert.match(pwaMetadata.initialModelStatus, /Not verified/);
  assert.equal(pwaMetadata.modelBundleChecks.length, 2);
  for (const model of pwaMetadata.modelBundleChecks) {
    assert.equal(model.status, 200);
    assert.doesNotMatch(
      model.type ?? "",
      /text\/html/i,
      `Model endpoint returned HTML instead of a binary: ${JSON.stringify(model)}`,
    );
    assert.ok(
      model.type === "" ||
        /application\/octet-stream|application\/x-safetensors/.test(model.type),
      `Unexpected Safetensors response type: ${JSON.stringify(model.type)}`,
    );
    assert.equal(model.bytes, model.expectedBytes);
    assert.equal(model.sha256, model.expectedSha256);
  }

  await waitFor(
    () =>
      onlinePage.evaluate(
        `Boolean(document.querySelector('header .brand-mascot')?.complete &&
                 document.querySelector('header .brand-mascot')?.naturalWidth > 0)`,
      ),
    "MSC Bigfoot decal loaded from the local project asset",
  );
  await navigateAndWaitForLoad(
    onlinePage,
    baseUrl,
    "return to homepage for the launch-navigation audit",
  );

  const readingPath = await onlinePage.evaluate(`(() => {
    const access = document.querySelector('[data-testid="button-accessibility-settings"]').getBoundingClientRect();
    const headerMascot = document.querySelector('header .brand-mascot');
    const links = [...document.querySelectorAll('.site-header-research-nav a')].map((link) => ({
      label: link.textContent?.trim(),
      href: new URL(link.href, location.href).pathname,
    }));
    const journeyStages = [...document.querySelectorAll('.portal-journey-nav ol a')]
      .map((link) => link.innerText.trim());
    const sourceLinks = [...document.querySelectorAll('header a, footer a')].map((link) => link.href);
    const menu = document.querySelector('[data-testid="portal-menu-toggle"]');
    const menuRect = menu?.getBoundingClientRect();
    return {
      headline: document.querySelector("#hero-title")?.textContent?.trim(),
      positioning: document.querySelector("[data-testid='home-positioning']")?.textContent?.trim(),
      subtitle: document.querySelector("[data-testid='home-subtitle']")?.textContent?.trim(),
      researchQuestion: document.querySelector("[data-testid='home-question']")?.textContent?.trim(),
      researchHypothesis: document.querySelector("[data-testid='home-research-hypothesis']")?.textContent?.trim(),
      links,
      researchRoute: links.some((link) => link.href === "/evidence/"),
      labsRoute: links.some((link) => link.href === "/labs/"),
      mathRoute: links.some((link) => link.href === "/math/"),
      learnRoute: links.some((link) => link.href === "/learn/"),
      supportRoute: links.some((link) => link.href === "/support/"),
      journeyStages,
      researchSeparated: !document.querySelector("#research-testing") &&
        !document.querySelector("#industry-applications"),
      benchmarkSeparated: !document.querySelector("#benchmark-lab") &&
        !document.querySelector('[data-testid="home-g4lo-calculator"]'),
      documentationOnHome: Boolean(document.querySelector("#research")),
      workCitedLink: sourceLinks.some((href) => href.endsWith("/docs/works-cited.md")),
      noPrivateRepositoryLink: !sourceLinks.some((href) => href.includes("github.com/brogrizzly/4lo/")),
      headerMascot: {
        loaded: Boolean(headerMascot?.complete && headerMascot.naturalWidth > 0),
        source: headerMascot?.getAttribute("src") || "",
      },
      brandMark: {
        monogram: document.querySelector(".brand-monogram")?.textContent?.trim(),
        wordmark: document.querySelector(".brand-wordmark")?.textContent?.trim(),
        chatHref: document.querySelector('[data-testid="link-archon-chat"]')?.getAttribute("href"),
        homeHref: document.querySelector('[data-testid="link-archon-home"]')?.getAttribute("href"),
      },
      accessTarget: access.width >= 44 && access.height >= 44,
      duplicateDestinationCards: Boolean(document.querySelector("#home-destinations")),
      noLaunchMenu: !document.querySelector('[data-testid="button-launch-menu"]'),
      menuButtonPresent: Boolean(menu),
      menuButtonTouchTarget: Boolean(menuRect && menuRect.width >= 44 && menuRect.height >= 44),
      bigfootBeforeFooter: (() => {
        const footer = document.querySelector("footer");
        return Boolean(headerMascot && footer && headerMascot.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING);
      })(),
    };
  })()`);
  assert.equal(readingPath.headline, "A language model you can inspect.");
  assert.equal(readingPath.positioning, "An open-source edge AI prototype exploring quantized local inference.");
  assert.equal(readingPath.subtitle, "Small enough to run. Open enough to verify. Rigorous enough to test.");
  assert.equal(readingPath.researchQuestion, undefined);
  assert.equal(readingPath.researchHypothesis, undefined);
  assert.deepEqual(readingPath.links.map((link) => link.label), [
    "Home",
    "Learn",
    "Research & testing",
    "Device lab",
    "Math guide",
    "Support",
    "Legal",
  ]);
  assert.equal(readingPath.journeyStages.length, 5);
  assert.equal(readingPath.researchRoute, true);
  assert.equal(readingPath.labsRoute, true);
  assert.equal(readingPath.mathRoute, true);
  assert.equal(readingPath.learnRoute, true);
  assert.equal(readingPath.supportRoute, true);
  assert.equal(readingPath.researchSeparated, true);
  assert.equal(readingPath.benchmarkSeparated, true);
  assert.equal(readingPath.documentationOnHome, false);
  assert.equal(readingPath.workCitedLink, false);
  assert.equal(readingPath.noPrivateRepositoryLink, true);
  assert.equal(readingPath.headerMascot.loaded, true);
  assert.match(readingPath.headerMascot.source, /runway-msc-bigfoot-decal-144/);
  assert.equal(readingPath.brandMark.monogram, "A");
  assert.equal(readingPath.brandMark.wordmark?.toLowerCase(), "archon.");
  assert.equal(readingPath.brandMark.chatHref, "/labs/#archon-chat");
  assert.equal(readingPath.brandMark.homeHref, "/");
  assert.equal(readingPath.noLaunchMenu, true);
  assert.equal(readingPath.menuButtonPresent, true);
  assert.equal(readingPath.menuButtonTouchTarget, true);
  assert.equal(readingPath.accessTarget, true);
  assert.equal(readingPath.duplicateDestinationCards, false);
  assert.equal(readingPath.bigfootBeforeFooter, true);

  const homepageWidthAudits = [];
  for (const width of [375, 390, 430]) {
    await onlinePage.send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    const audit = await onlinePage.evaluate(`(() => ({
      viewport: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      headerTop: document.querySelector('.site-header')?.getBoundingClientRect().top,
      headerSafeTopPadding: getComputedStyle(document.querySelector('.site-header')).paddingTop,
      navigationLabels: [...document.querySelectorAll('.site-header-research-nav a')]
        .map((link) => link.textContent?.trim() ?? ''),
      journeyLinks: [...document.querySelectorAll('.portal-journey-nav ol a')].map((link) => ({
        label: link.textContent?.trim() ?? '',
        href: new URL(link.href, location.href).pathname + new URL(link.href, location.href).hash,
      })),
      menuWidth: document.querySelector('[data-testid="portal-menu-toggle"]')?.getBoundingClientRect().width ?? 0,
      menuHeight: document.querySelector('[data-testid="portal-menu-toggle"]')?.getBoundingClientRect().height ?? 0,
      viewportMeta: document.querySelector('meta[name="viewport"]')?.content || '',
    }))()`);
    assert.ok(audit.documentWidth <= width, `Homepage overflows at ${width}px: ${JSON.stringify(audit)}`);
    assert.ok(audit.bodyWidth <= width, `Homepage body overflows at ${width}px: ${JSON.stringify(audit)}`);
    assert.deepEqual(audit.navigationLabels, [
      "Home",
      "Learn",
      "Research & testing",
      "Device lab",
      "Math guide",
      "Support",
      "Legal",
    ]);
    assert.deepEqual(audit.journeyLinks, [
      { label: "Discover", href: "/learn/#journey-discover" },
      { label: "Understand", href: "/learn/#journey-understand" },
      { label: "One Triangle", href: "/learn/#journey-experiment" },
      { label: "Inspect", href: "/learn/#journey-inspect" },
      { label: "Experiment", href: "/learn/#journey-launch" },
    ]);
    assert.ok(audit.menuWidth >= 44 && audit.menuHeight >= 44);
    assert.match(audit.viewportMeta, /viewport-fit=cover/);
    assert.ok(
      Number.parseFloat(audit.headerSafeTopPadding) >= 7,
      `Header lost its safe-area fallback at ${width}px: ${JSON.stringify(audit)}`,
    );
    homepageWidthAudits.push(audit);
  }
  await onlinePage.send("Emulation.setDeviceMetricsOverride", {
    width: 375,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await onlinePage.evaluate(`(() => {
    const size = document.querySelector('#site-text-size');
    size.value = 'large';
    size.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => onlinePage.evaluate(`document.documentElement.dataset.textSize === 'large'`),
    "large text option on the main homepage",
  );
  const homepageLargeTextAudit = await onlinePage.evaluate(`(() => ({
    rootFontSize: getComputedStyle(document.documentElement).fontSize,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
    viewport: window.innerWidth,
  }))()`);
  assert.ok(Number.parseFloat(homepageLargeTextAudit.rootFontSize) >= 18);
  assert.ok(homepageLargeTextAudit.documentWidth <= homepageLargeTextAudit.viewport);
  assert.ok(homepageLargeTextAudit.bodyWidth <= homepageLargeTextAudit.viewport);
  await onlinePage.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
  const browserZoomAudit = await onlinePage.evaluate(`(() => ({
    visualScale: window.visualViewport?.scale ?? null,
    viewport: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }))()`);
  assert.equal(browserZoomAudit.visualScale, 2);
  assert.ok(browserZoomAudit.documentWidth <= browserZoomAudit.viewport);
  assert.ok(browserZoomAudit.bodyWidth <= browserZoomAudit.viewport);
  await onlinePage.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
  await onlinePage.evaluate(`(() => {
    const contrast = document.querySelector('#site-high-contrast');
    if (!contrast.checked) contrast.click();
  })()`);
  const highContrastRed = await onlinePage.evaluate(
    `getComputedStyle(document.documentElement).getPropertyValue('--c64-red').trim()`,
  );
  assert.equal(highContrastRed, "#ff8a80");
  await onlinePage.evaluate(`(() => {
    const size = document.querySelector('#site-text-size');
    size.value = 'standard';
    size.dispatchEvent(new Event('change', { bubbles: true }));
    const contrast = document.querySelector('#site-high-contrast');
    if (contrast.checked) contrast.click();
  })()`);
  await onlinePage.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });

  await browser.send("Target.activateTarget", { targetId: onlineTarget });
  await navigateAndWaitForLoad(
    onlinePage,
    new URL("/learn/", baseUrl).href,
    "open Learn before browser-local demo navigation",
  );
  await waitFor(
    () => onlinePage.evaluate(`location.pathname === '/learn/' && Boolean(document.querySelector('[data-testid="journey-stage-launch"]'))`),
    "Launch stage in Learn",
  );
  await clickElement(onlinePage, '[data-testid="journey-stage-launch"]');
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="button-journey-launch-demo"]'))`),
    "Launch stage action before opening browser-local demo",
  );
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-journey-launch-demo"]').click()`,
  );
  await waitFor(
    () =>
      onlinePage.evaluate(
        `location.hash === '#use-archon' &&
         document.activeElement?.id === 'use-archon'`,
      ),
    "hero link reached and focused the real text-generation form",
  );
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="button-run-public-demo"]') && !document.querySelector('[data-testid="button-run-public-demo"]').disabled)`),
    "public model manifest loaded before enabling Generate",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="button-run-public-demo"]').focus()`);
  await press(onlinePage, "Enter");
  await sleep(2_000);
  const publicDemoProgress = await onlinePage.evaluate(`({
    busy: document.querySelector('[data-testid="button-run-public-demo"]')?.disabled,
    buttonLabel: document.querySelector('[data-testid="button-run-public-demo"]')?.textContent?.trim(),
    status: document.querySelector('[data-testid="status-public-demo-loading"]')?.textContent?.trim(),
    error: document.querySelector('[data-testid="status-public-demo-error"]')?.textContent?.trim() ?? '',
    result: Boolean(document.querySelector('[data-testid="result-public-demo"]')),
    visibility: document.visibilityState
  })`);
  console.log(`Public demo progress after Generate: ${JSON.stringify(publicDemoProgress)}`);
  await waitFor(
    () =>
      onlinePage.evaluate(
        `Boolean(document.querySelector('[data-testid="result-public-demo"]') ||
                 document.querySelector('[data-testid="status-public-demo-error"]'))`,
      ),
    "bounded public text-model result",
  );
  const publicDemoRun = await onlinePage.evaluate(`(() => ({
    prompt: document.querySelector('[data-testid="input-public-demo-prompt"]')?.value || "",
    resultVisible: Boolean(document.querySelector('[data-testid="result-public-demo"]')),
    generatedText: document.querySelector('[data-testid="text-public-demo-response"]')?.textContent || "",
    finishReason: document.querySelector('[data-testid="result-public-demo"] p:last-child')?.textContent || "",
    error: document.querySelector('[data-testid="status-public-demo-error"]')?.textContent || ""
  }))()`);
  assert.equal(publicDemoRun.error, "", `The text-generation demo failed: ${publicDemoRun.error}`);
  assert.equal(publicDemoRun.resultVisible, true);
  assert.ok(publicDemoRun.prompt.length > 0);
  assert.ok(publicDemoRun.finishReason.length > 0);
  console.log("Verified actual public model demo:", JSON.stringify({
    completed: publicDemoRun.resultVisible,
    outputCharacters: publicDemoRun.generatedText.length,
    finishReason: publicDemoRun.finishReason,
  }));

  const mascotLayout = await onlinePage.evaluate(`(() => {
    const header = document.querySelector('.site-header');
    const brandLink = document.querySelector('.site-header .brand-home-link');
    const image = document.querySelector('.site-header .brand-mascot');
    const headerRect = header?.getBoundingClientRect();
    const linkRect = brandLink?.getBoundingClientRect();
    const imageRect = image?.getBoundingClientRect();
    const style = image ? getComputedStyle(image) : null;
    return {
      present: Boolean(image && image.complete && image.naturalWidth > 0),
      source: image?.currentSrc ?? "",
      width: imageRect?.width ?? 0,
      height: imageRect?.height ?? 0,
      insideHeader: Boolean(
        headerRect && imageRect &&
        imageRect.left >= headerRect.left &&
        imageRect.right <= headerRect.right &&
        imageRect.top >= headerRect.top &&
        imageRect.bottom <= headerRect.bottom
      ),
      insideBrandLink: Boolean(
        linkRect && imageRect &&
        imageRect.left >= linkRect.left &&
        imageRect.right <= linkRect.right &&
        imageRect.top >= linkRect.top &&
        imageRect.bottom <= linkRect.bottom
      ),
      animationName: style?.animationName ?? "",
      opacity: style?.opacity ?? "",
    };
  })()`);
  assert.equal(mascotLayout.present, true);
  assert.match(mascotLayout.source, /runway-msc-bigfoot-decal-144/);
  assert.ok(mascotLayout.width > 0 && mascotLayout.width <= 64);
  assert.ok(mascotLayout.height > 0 && mascotLayout.height <= 44);
  assert.equal(mascotLayout.insideHeader, true);
  assert.equal(mascotLayout.insideBrandLink, true);
  assert.equal(mascotLayout.animationName, "none");
  assert.equal(mascotLayout.opacity, "1");
  await onlinePage.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  const reducedMotionMascot = await onlinePage.evaluate(`(() => {
    const image = document.querySelector('.site-header .brand-mascot');
    const style = image ? getComputedStyle(image) : null;
    return {
      imageVisible: Boolean(image && image.complete && image.naturalWidth > 0 && style?.opacity === '1'),
      animationDisabled: style?.animationName === 'none',
    };
  })()`);
  assert.equal(reducedMotionMascot.imageVisible, true);
  assert.equal(reducedMotionMascot.animationDisabled, true);
  await onlinePage.send("Emulation.setEmulatedMedia", { features: [] });

  const accessibilityName = await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-accessibility-settings"]')?.getAttribute('aria-label')`,
  );
  assert.match(accessibilityName, /Aa Access.*text, contrast, and math/i);
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-accessibility-settings"]').focus()`,
  );
  await press(onlinePage, "Enter");
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('.accessibility-settings')?.open === true`,
      ),
    "keyboard-opened language and accessibility settings",
  );
  await waitFor(
    () => onlinePage.evaluate(`(() => {
      const panel = document.querySelector('#accessibility-settings-panel');
      return Boolean(panel && !panel.hidden && panel.getBoundingClientRect().height > 0);
    })()`),
    "portaled accessibility settings panel becomes visible",
  );
  const accessibilityControls = await onlinePage.evaluate(`({
    languageLabel: document.querySelector('label[for="site-language"]')?.innerText,
    languageCount: document.querySelectorAll('#site-language option').length,
    mathLabel: document.querySelector('label[for="site-math-display"]')?.innerText,
    mathOptions: [...document.querySelectorAll('#site-math-display option')].map((option) => option.value),
    themeNames: [...document.querySelectorAll('[data-testid="site-theme-toggle"] label span')].map((label) => label.textContent.trim()),
    themeTargetHeights: [...document.querySelectorAll('[data-testid="site-theme-toggle"] label')].map((label) => Math.round(label.getBoundingClientRect().height)),
    themeInsideSettings: document.querySelector('[data-testid="button-accessibility-settings"]')?.getAttribute('aria-controls') ===
      document.querySelector('#accessibility-settings-panel')?.id &&
      document.querySelector('#accessibility-settings-panel')?.contains(document.querySelector('[data-testid="site-theme-toggle"]')),
    savedPreferences: localStorage.getItem('archon-accessibility-preferences-v1')
  })`);
  assert.equal(accessibilityControls.languageCount, 7);
  assert.ok(accessibilityControls.mathOptions.includes("equation"));
  assert.ok(accessibilityControls.mathOptions.includes("words"));
  assert.deepEqual(accessibilityControls.themeNames, ["Light / Day", "Dark / Low-glare", "Red relief"]);
  assert.ok(
    accessibilityControls.themeTargetHeights.every((height) => height >= 44),
    `Theme controls must remain at least 44px tall: ${JSON.stringify(accessibilityControls.themeTargetHeights)}`,
  );
  assert.equal(accessibilityControls.themeInsideSettings, true, "The Aa Access control must identify its theme settings panel.");
  const originalPreferences = accessibilityControls.savedPreferences;
  const systemPreferenceRecord = (() => {
    try {
      const value = JSON.parse(originalPreferences || "{}");
      delete value.theme;
      return JSON.stringify(value);
    } catch {
      return "{}";
    }
  })();
  await onlinePage.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value: "light" }],
  });
  await onlinePage.evaluate(`localStorage.setItem(
    'archon-accessibility-preferences-v1',
    ${JSON.stringify(systemPreferenceRecord)}
  )`);
  await reloadAndWaitForLoad(onlinePage, "first-visit system color preference");
  assert.equal(
    await onlinePage.evaluate(`document.documentElement.dataset.theme`),
    "day",
    "A saved system preference must resolve to Light / Day when the operating system prefers light.",
  );
  assert.equal(
    await onlinePage.evaluate(`JSON.parse(localStorage.getItem('archon-accessibility-preferences-v1') || '{}').theme`),
    "system",
  );
  await onlinePage.send("Emulation.setEmulatedMedia", { features: [] });
  await onlinePage.evaluate(`document.querySelector('[data-testid="theme-day"]').click()`);
  await waitFor(
    () => onlinePage.evaluate(`document.documentElement.dataset.theme === 'day'`),
    "Light / Day theme applied",
  );
  const dayThemeState = await onlinePage.evaluate(`({
    colorScheme: document.documentElement.style.colorScheme,
    preference: JSON.parse(localStorage.getItem('archon-accessibility-preferences-v1') || '{}').theme,
    pageBackground: getComputedStyle(document.querySelector('.archon-site')).backgroundColor,
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth
  })`);
  assert.equal(dayThemeState.colorScheme, "light");
  assert.equal(dayThemeState.preference, "day");
  assert.equal(dayThemeState.pageBackground, "rgb(242, 240, 232)");
  assert.equal(dayThemeState.overflow, false, "Day theme header must fit the 390-pixel mobile viewport.");
  const assertThemeLayouts = async (theme, expectedBackground) => {
    for (const viewport of [
      { name: "iPhone portrait", width: 390, height: 844, deviceScaleFactor: 3, mobile: true },
      { name: "iPhone landscape", width: 844, height: 390, deviceScaleFactor: 3, mobile: true },
      { name: "desktop", width: 1440, height: 900, deviceScaleFactor: 1, mobile: false },
    ]) {
      await onlinePage.send("Emulation.setDeviceMetricsOverride", {
        ...viewport,
        screenWidth: viewport.width,
        screenHeight: viewport.height,
      });
      const layout = await onlinePage.evaluate(`(() => {
        const header = document.querySelector('.site-header');
        const control = document.querySelector('[data-testid="site-theme-toggle"]');
        const panel = document.querySelector('.accessibility-settings-panel');
        const settings = document.querySelector('.accessibility-settings');
        const panelStyle = panel ? getComputedStyle(panel) : null;
        const ancestorPositions = [];
        for (let node = panel?.parentElement; node && node !== document.documentElement; node = node.parentElement) {
          const style = getComputedStyle(node);
          const rect = node.getBoundingClientRect();
          ancestorPositions.push({
            tag: node.tagName,
            className: typeof node.className === "string" ? node.className : "",
            position: style.position,
            transform: style.transform,
            translate: style.translate,
            contain: style.contain,
            containerType: style.containerType,
            left: rect.left,
            width: rect.width,
          });
        }
        return {
          theme: document.documentElement.dataset.theme,
          background: getComputedStyle(document.querySelector('.archon-site')).backgroundColor,
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          headerLeft: header?.getBoundingClientRect().left ?? -1,
          headerRight: header?.getBoundingClientRect().right ?? Infinity,
          panelLeft: panel?.getBoundingClientRect().left ?? -1,
          panelRight: panel?.getBoundingClientRect().right ?? Infinity,
          panelPosition: panelStyle?.position ?? "missing",
          panelCssLeft: panelStyle?.left ?? "",
          panelCssRight: panelStyle?.right ?? "",
          panelCssWidth: panelStyle?.width ?? "",
          ancestorPositions,
          settingsLeft: settings?.getBoundingClientRect().left ?? -1,
          settingsRight: settings?.getBoundingClientRect().right ?? Infinity,
          controlLeft: control?.getBoundingClientRect().left ?? -1,
          controlRight: control?.getBoundingClientRect().right ?? Infinity,
          width: document.documentElement.clientWidth,
          innerWidth: window.innerWidth,
          mobileQuery: matchMedia("(max-width: 767px)").matches,
          visualViewportLeft: window.visualViewport?.offsetLeft ?? null,
        };
      })()`);
      assert.equal(layout.theme, theme, `${viewport.name} must retain ${theme} mode.`);
      assert.equal(layout.background, expectedBackground, `${viewport.name} must render the expected ${theme} surface.`);
      assert.equal(layout.overflow, false, `${viewport.name} must not have horizontal overflow in ${theme} mode.`);
      assert.ok(layout.headerLeft >= 0 && layout.headerRight <= layout.width + 1, `${viewport.name} header must fit in ${theme} mode.`);
      assert.ok(
        layout.controlLeft >= 0 && layout.controlRight <= layout.width + 1,
        `${viewport.name} theme control must fit in ${theme} mode: ${JSON.stringify(layout)}`,
      );
    }
  };
  await assertThemeLayouts("day", "rgb(242, 240, 232)");
  await reloadAndWaitForLoad(onlinePage, "persisted Light / Day theme");
  assert.equal(
    await onlinePage.evaluate(`document.documentElement.dataset.theme`),
    "day",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="theme-low-glare"]').click()`);
  await waitFor(
    () => onlinePage.evaluate(`document.documentElement.dataset.theme === 'low-glare'`),
    "Dark / Low-glare theme applied",
  );
  assert.equal(
    await onlinePage.evaluate(`JSON.parse(localStorage.getItem('archon-accessibility-preferences-v1') || '{}').theme`),
    "low-glare",
  );
  await assertThemeLayouts("low-glare", "rgb(11, 14, 17)");
  await onlinePage.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 3,
    mobile: true,
    screenWidth: 390,
    screenHeight: 844,
  });
  await onlinePage.evaluate(`localStorage.setItem(
    'archon-accessibility-preferences-v1',
    ${JSON.stringify(originalPreferences ?? "")}
  )`);
  if (originalPreferences) {
    await reloadAndWaitForLoad(onlinePage, "restored original theme preference");
  } else {
    await onlinePage.evaluate(`localStorage.removeItem('archon-accessibility-preferences-v1')`);
  }
  await onlinePage.evaluate(`(() => {
    const language = document.querySelector('#site-language');
    language.value = 'es';
    language.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('.site-header-research-nav a[aria-current="page"]')?.textContent?.trim() === 'Inicio'`),
    "Spanish homepage navigation label",
  );
  await navigateAndWaitForLoad(
    onlinePage,
    new URL("/learn/", baseUrl).href,
    "open translated Learn route",
  );
  assert.equal(
    await onlinePage.evaluate(`document.querySelector('[data-testid="journey-stage-discover"] .lj-step-label')?.textContent?.trim()`),
    "Descubrir",
  );
  await reloadAndWaitForLoad(onlinePage, "persisted Spanish language preference");
  assert.equal(
    await onlinePage.evaluate(`document.querySelector('[data-testid="journey-stage-discover"] .lj-step-label')?.textContent?.trim()`),
    "Descubrir",
  );
  await onlinePage.evaluate(`(() => {
    const control = document.querySelector('[data-testid="button-accessibility-settings"]');
    if (!document.querySelector('.accessibility-settings')?.open) control.click();
    const language = document.querySelector('#site-language');
    language.value = 'en-US';
    language.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="journey-stage-discover"] .lj-step-label')?.textContent?.trim() === 'Discover'`),
    "restore English after translation check",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="button-accessibility-settings"]').focus()`);
  await press(onlinePage, "Escape");
  const accessibilityEscape = await onlinePage.evaluate(
    `document.querySelector('.accessibility-settings')?.open === false &&
     document.activeElement === document.querySelector('[data-testid="button-accessibility-settings"]')`,
  );
  assert.equal(accessibilityEscape, true);

  await navigateAndWaitForLoad(
    onlinePage,
    new URL("/labs/#g4lo-math", baseUrl).href,
    "open interactive G4LO Device Lab exercise",
  );
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('#g4lo-math'))`),
    "G4LO math exercise loaded on the evidence route",
  );
  await onlinePage.evaluate(`(() => {
    const control = document.querySelector('#site-math-display');
    control.value = 'words';
    control.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => onlinePage.evaluate(`!document.querySelector('math')`),
    "words-only math display",
  );
  const wordsOnlyMath = await onlinePage.evaluate(`({
    equationHidden: !document.querySelector('math'),
    wordsVisible: [...document.querySelectorAll('#g4lo-math p')]
      .some((paragraph) => paragraph.innerText.includes('delta x divided by one metre'))
  })`);
  assert.equal(wordsOnlyMath.equationHidden, true);
  assert.equal(wordsOnlyMath.wordsVisible, true);

  await onlinePage.evaluate(`(() => {
    const mathControl = document.querySelector('#site-math-display');
    mathControl.value = 'equation';
    mathControl.dispatchEvent(new Event('change', { bubbles: true }));
    const textControl = document.querySelector('#site-text-size');
    textControl.value = 'large';
    textControl.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.documentElement.dataset.textSize === 'large' &&
         Boolean(document.querySelector('[data-testid="fixture-equation-scroll-region"] math'))`,
      ),
    "equation mode and larger text",
  );
  await onlinePage.send("Emulation.setDeviceMetricsOverride", {
    width: 195,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  const narrowMath = await onlinePage.evaluate(`(() => {
    const region = document.querySelector('[data-testid="fixture-equation-scroll-region"]');
    const math = region?.querySelector('math');
    const regionRect = region?.getBoundingClientRect();
    return {
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      regionWidth: regionRect?.width,
      regionClientWidth: region?.clientWidth,
      regionScrollWidth: region?.scrollWidth,
      regionTabIndex: region?.tabIndex,
      regionLabel: region?.getAttribute('aria-label'),
      mathLabel: math?.getAttribute('aria-label'),
      mathFontSize: math ? getComputedStyle(math).fontSize : null,
      textSize: document.documentElement.dataset.textSize,
    };
  })()`);
  assert.ok(
    narrowMath.documentWidth <= narrowMath.viewportWidth,
    `Large-text narrow layout overflows (${narrowMath.documentWidth}px > ${narrowMath.viewportWidth}px).`,
  );
  assert.ok(narrowMath.regionWidth <= narrowMath.viewportWidth);
  assert.ok(narrowMath.regionScrollWidth >= narrowMath.regionClientWidth);
  assert.ok(narrowMath.regionTabIndex >= 0);
  assert.match(narrowMath.regionLabel, /normalized six-coordinate denominator/i);
  assert.match(narrowMath.mathLabel, /delta x divided by one metre/i);
  assert.ok(Number.parseFloat(narrowMath.mathFontSize) > 20);
  await onlinePage.evaluate(`(() => {
    const region = document.querySelector('[data-testid="fixture-equation-scroll-region"]');
    region.scrollLeft = 0;
    region.focus();
  })()`);
  for (let index = 0; index < 5; index += 1) {
    await press(onlinePage, "ArrowRight");
  }
  const keyboardEquationScroll = await onlinePage.evaluate(`({
    scrollLeft: document.querySelector('[data-testid="fixture-equation-scroll-region"]')?.scrollLeft,
    focused: document.activeElement?.getAttribute('data-testid') === 'fixture-equation-scroll-region'
  })`);
  assert.equal(keyboardEquationScroll.focused, true);
  assert.ok(
    keyboardEquationScroll.scrollLeft > 0,
    `The narrow equation region must scroll by keyboard: ${JSON.stringify({ narrowMath, keyboardEquationScroll })}`,
  );
  await press(onlinePage, "ArrowLeft");
  const keyboardEquationScrollBack = await onlinePage.evaluate(`({
    scrollLeft: document.querySelector('[data-testid="fixture-equation-scroll-region"]')?.scrollLeft,
    focused: document.activeElement?.getAttribute('data-testid') === 'fixture-equation-scroll-region'
  })`);
  assert.equal(keyboardEquationScrollBack.focused, true);
  assert.ok(keyboardEquationScrollBack.scrollLeft < keyboardEquationScroll.scrollLeft);
  const equationTree = await onlinePage.send("Accessibility.getFullAXTree");
  assert.ok(
    equationTree.nodes.some(
      (node) =>
        node.role?.value === "math" &&
        node.name?.value?.includes("delta x divided by one metre"),
    ),
    "The equation must expose its spoken formula in the browser accessibility tree.",
  );
  if (process.env.ARCHON_MATH_ONLY === "1") {
    console.log(JSON.stringify({
      status: "passed",
      staticMathReference: staticMathAudit,
      directRouteReloads: {
        math: directMathReloadAudit,
        researchTesting: directRoadmapReloadAudit,
      },
      interactiveGeometry: {
        viewportWidth: narrowMath.viewportWidth,
        documentWidth: narrowMath.documentWidth,
        regionWidth: narrowMath.regionWidth,
        regionScrollWidth: narrowMath.regionScrollWidth,
        textSize: narrowMath.textSize,
        mathFontSize: narrowMath.mathFontSize,
        arrowRightScroll: keyboardEquationScroll.scrollLeft,
        arrowLeftScroll: keyboardEquationScrollBack.scrollLeft,
        spokenEquationInAccessibilityTree: true,
      },
      physicalIphone: "not tested",
    }, null, 2));
    throw Object.assign(new Error("Math-only browser checks completed."), {
      code: "ARCHON_MATH_ONLY_COMPLETE",
    });
  }
  await onlinePage.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await onlinePage.evaluate(`(() => {
    const control = document.querySelector('#site-text-size');
    control.value = 'standard';
    control.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => onlinePage.evaluate(`document.documentElement.dataset.textSize === 'standard'`),
    "standard text reset",
  );

  await onlinePage.evaluate(
    `document.querySelector('#iphone-install-guide').focus()`,
  );
  await press(onlinePage, "Enter");
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('#iphone-install-guide')?.parentElement.open === true`,
      ),
    "keyboard-opened iPhone install instructions",
  );
  const installInstructions = await onlinePage.evaluate(`({
    title: document.querySelector('#iphone-install-guide')?.innerText,
    stepCount: document.querySelector('#iphone-install-guide')?.parentElement.querySelectorAll('ol li').length,
    steps: [...(document.querySelector('#iphone-install-guide')?.parentElement.querySelectorAll('ol li') || [])]
      .map((step) => step.innerText)
  })`);
  assert.equal(installInstructions.stepCount, 5);
  assert.ok(installInstructions.steps.join(" ").includes("Add to Home Screen"));
  await press(onlinePage, "Enter");

  await navigateAndWaitForLoad(
    onlinePage,
    new URL("/learn/", baseUrl).href,
    "return to Learn journey controls",
  );
  const axTree = await onlinePage.send("Accessibility.getFullAXTree");
  const journeyControlNames = axTree.nodes
    .filter((node) => node.role?.value === "button" || node.role?.value === "link")
    .map((node) => node.name?.value || "")
    .filter((name) => ["Discover", "Understand", "One Triangle", "Inspect", "Experiment"]
      .some((label) => name.includes(label)));
  for (const label of ["Discover", "Understand", "One Triangle", "Inspect", "Experiment"]) {
    assert.ok(
      journeyControlNames.some((name) => name.includes(label)),
      `The accessibility tree must expose ${label} as a named journey control.`,
    );
  }
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="journey-stage-launch"]').focus()`,
  );
  await press(onlinePage, "Enter");
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="button-journey-launch-demo"]'))`),
    "keyboard navigation opened the Experiment stage",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="button-journey-launch-demo"]').focus()`);
  await press(onlinePage, "Enter");
  await waitFor(
    () => onlinePage.evaluate(`location.hash === '#use-archon' && document.activeElement?.id === 'use-archon'`),
    "keyboard-selected browser-local demo action loaded and focused the text demo",
  );
  await navigateAndWaitForLoad(
    onlinePage,
    new URL("/learn/", baseUrl).href,
    "return to Learn for Device Lab journey link",
  );
  await waitFor(
    () =>
      onlinePage.evaluate(
        `Boolean(document.querySelector('[data-testid="journey-stage-launch"]'))`,
      ),
    "Learn journey stage controls hydrated after return navigation",
  );
  await clickElement(onlinePage, '[data-testid="journey-stage-launch"]');
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('.lj-launch-actions a[href="/labs/#device-study"]'))`),
    "Launch stage Device Lab route",
  );
  await onlinePage.evaluate(
    `document.querySelector('.lj-launch-actions a[href="/labs/#device-study"]').click()`,
  );
  await waitFor(
    () => onlinePage.evaluate(
      `location.pathname === '/labs/' &&
       location.hash === '#device-study' &&
       Boolean(document.querySelector('#device-study'))`,
    ),
    "Device Lab link opened its D001 evidence notebook",
  );
  await waitFor(
    () => onlinePage.evaluate(`Boolean(
      document.querySelector('[data-testid="runtime-caveat-compare"]') &&
      document.querySelector('[data-testid="runtime-caveat-benchmark"]')
    )`),
    "hydrated runtime caveats appeared before model controls",
  );
  const runtimeCaveats = await onlinePage.evaluate(`(() => {
    const expected = 'Runtime: Dequantized F32 compute · Not native INT8. 71.8% is file-size reduction only; 19/20 is host-side agreement, not accuracy.';
    const compareNotice = document.querySelector('[data-testid="runtime-caveat-compare"]');
    const compareButton = document.querySelector('[data-testid="button-g4lo-compare"]');
    const benchmarkNotice = document.querySelector('[data-testid="runtime-caveat-benchmark"]');
    const benchmarkButton = document.querySelector('[data-testid="benchmark-start"]');
    return {
      expected,
      compareText: compareNotice?.textContent?.trim(),
      benchmarkText: benchmarkNotice?.textContent?.trim(),
      compareBeforeAction: Boolean(compareNotice && compareButton &&
        compareNotice.compareDocumentPosition(compareButton) & Node.DOCUMENT_POSITION_FOLLOWING),
      benchmarkBeforeAction: Boolean(benchmarkNotice && benchmarkButton &&
        benchmarkNotice.compareDocumentPosition(benchmarkButton) & Node.DOCUMENT_POSITION_FOLLOWING),
    };
  })()`);
  assert.equal(runtimeCaveats.compareText, runtimeCaveats.expected);
  assert.equal(runtimeCaveats.benchmarkText, runtimeCaveats.expected);
  assert.equal(runtimeCaveats.compareBeforeAction, true);
  assert.equal(runtimeCaveats.benchmarkBeforeAction, true);

  const onlineComparison = await loadAndCompare(onlinePage);
  assert.match(onlineComparison.geometry, /Normalized denominator \(unitless\): 5/);
  assert.match(onlineComparison.reference, /Raw model continuation/i);
  assert.match(onlineComparison.experimental8bit, /Raw model continuation/i);

  await onlinePage.evaluate(`document.querySelector('#dynamic-patching')?.scrollIntoView({ block: 'start' })`);
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="dynamic-patching-lab"]'))`),
    "Dynamic Patching experiment loaded without another model bundle",
  );
  await onlinePage.evaluate(`(() => {
    const select = document.querySelector('[data-testid="dynamic-patch-choice"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    setter.call(select, 'dpv01-runtime-cap-8');
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await clickElement(onlinePage, '[data-testid="review-dynamic-patch"]');
  await waitFor(
    () => onlinePage.evaluate(
      `document.querySelector('[data-testid="patch-after"]')?.innerText.includes('8 generated tokens')`,
    ),
    "bounded runtime patch validated and previewed",
  );
  await waitFor(
    () => onlinePage.evaluate(
      `!document.querySelector('[data-testid="review-dynamic-patch"]').disabled &&
       document.querySelector('[data-testid="dynamic-patch-status"]')?.innerText.includes('passed the local V0.1 checks')`,
    ),
    "patch proposal and local journal transaction finish",
  );
  const patchPreview = await onlinePage.evaluate(`({
    manifest: document.querySelector('[data-testid="dynamic-patch-inspector"]')?.innerText || '',
    before: document.querySelector('[data-testid="patch-before"]')?.innerText || '',
    after: document.querySelector('[data-testid="patch-after"]')?.innerText || '',
    capBeforeApproval: document.querySelector('[data-testid="dynamic-patch-runtime-cap"]')?.innerText || '',
    approvalDisabled: document.querySelector('[data-testid="approve-dynamic-patch"]')?.disabled,
    activationDisabled: document.querySelector('[data-testid="activate-dynamic-patch"]')?.disabled,
    byteSize: document.querySelector('[data-testid="dynamic-patching-lab"]')?.innerText.match(/Package size\\s+(\\d+) bytes/)?.[1] || ''
  })`);
  assert.match(patchPreview.manifest, /payloadSha256/);
  assert.match(patchPreview.manifest, /maxGeneratedTokens/);
  assert.match(patchPreview.before, /16 generated tokens/);
  assert.match(patchPreview.after, /8 generated tokens/);
  assert.match(patchPreview.capBeforeApproval, /16 \/ 16 tokens/);
  assert.equal(patchPreview.approvalDisabled, true);
  assert.equal(patchPreview.activationDisabled, true);
  assert.ok(Number(patchPreview.byteSize) > 0);

  await onlinePage.evaluate(`document.querySelector('[data-testid="dynamic-patch-approval-check"]').click()`);
  await clickElement(onlinePage, '[data-testid="approve-dynamic-patch"]');
  await waitFor(
    () => onlinePage.evaluate(
      `!document.querySelector('[data-testid="activate-dynamic-patch"]').disabled`,
    ),
    "explicit patch approval recorded separately from activation",
  );

  // Start a real BPE comparison and verify activation is unavailable while the
  // shared worker is busy. The domain suite exercises the underlying busy gate.
  const busyBoundaryLock = await onlinePage.evaluate(`(async () => {
      document.querySelector('[data-testid="button-g4lo-compare"]').click();
      await new Promise((resolve) => setTimeout(resolve, 0));
      const compare = document.querySelector('[data-testid="button-g4lo-compare"]');
      const activate = document.querySelector('[data-testid="activate-dynamic-patch"]');
      return {
        compareDisabled: Boolean(compare?.disabled),
        activationDisabled: Boolean(activate?.disabled),
      };
    })()`);
  assert.equal(busyBoundaryLock.compareDisabled, true);
  assert.equal(busyBoundaryLock.activationDisabled, true);
  await waitFor(
    () => onlinePage.evaluate(
      `!document.querySelector('[data-testid="button-g4lo-compare"]').disabled`,
    ),
    "real BPE inference reaches an idle boundary",
  );

  // The transition lock is set synchronously before IndexedDB preparation. Even
  // a forced click on Compare in that same task must not post another worker job.
  const transitionLockAttempt = await onlinePage.evaluate(`(() => {
    let forbiddenComparePosts = 0;
    const originalPostMessage = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(message, ...args) {
      if (window.__countPatchTransitionCompare && message?.type === 'compare') {
        forbiddenComparePosts += 1;
      }
      return originalPostMessage.call(this, message, ...args);
    };
    window.__countPatchTransitionCompare = true;
    document.querySelector('[data-testid="activate-dynamic-patch"]').click();
    const compare = document.querySelector('[data-testid="button-g4lo-compare"]');
    compare.disabled = false;
    compare.click();
    window.__countPatchTransitionCompare = false;
    return forbiddenComparePosts;
  })()`);
  assert.equal(transitionLockAttempt, 0, "no compare request may start during the activation transaction");
  await waitFor(
    () => onlinePage.evaluate(
      `document.querySelector('[data-testid="dynamic-patch-active"]')?.innerText.includes('dpv01-runtime-cap-8') &&
       document.querySelector('[data-testid="dynamic-patch-runtime-cap"]')?.innerText.includes('8 / 16 tokens') &&
       document.querySelector('[data-testid="dynamic-patch-runtime-status"]')?.innerText.includes('8 / 16 tokens')`,
    ),
    "approved runtime overlay activated and passed into the existing BPE worker",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="button-g4lo-compare"]').click()`);
  await waitFor(
    () => onlinePage.evaluate(
      `document.querySelector('[data-testid="output-f32-reference"]')?.innerText.includes('Generated 8 tokens')`,
    ),
    "patched BPE run observes the reduced generation cap",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="dynamic-patch-events"]')?.closest('details')?.setAttribute('open', '')`);
  const patchJournal = await onlinePage.evaluate(`({
    events: document.querySelector('[data-testid="dynamic-patch-events"]')?.innerText || '',
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
    labelledChoice: document.querySelector('label[for="dynamic-patch-choice"]')?.innerText || '',
    focusableApproval: (() => {
      const target = document.querySelector('[data-testid="dynamic-patch-inspector"]');
      target.focus();
      return document.activeElement === target;
    })()
  })`);
  assert.match(patchJournal.events, /Proposal recorded/);
  assert.match(patchJournal.events, /Human approval recorded/);
  assert.match(patchJournal.events, /Patch activated/);
  assert.ok(patchJournal.documentWidth <= patchJournal.viewportWidth);
  assert.equal(patchJournal.focusableApproval, true);
  assert.match(patchJournal.labelledChoice, /Choose a built-in data-only patch/);
  const patchViewportChecks = [];
  for (const width of [375, 390, 430]) {
    await onlinePage.send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    patchViewportChecks.push(await onlinePage.evaluate(`({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      section: Math.round(document.querySelector('[data-testid="dynamic-patching-lab"]').getBoundingClientRect().width)
    })`));
  }
  assert.ok(patchViewportChecks.every((item) => item.document <= item.viewport));
  await onlinePage.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });

  await onlinePage.evaluate(`document.querySelector('#backpropagation-lab')?.scrollIntoView({ block: 'start' })`);
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="backpropagation-lab"]'))`),
    "Backpropagation Lab loaded as a separate scalar fixture",
  );
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="backprop-baseline-status"]')?.innerText.includes('SHA-256')`),
    "immutable scalar-fixture baseline hash became available",
  );
  const scalarDefault = await onlinePage.evaluate(`({
    preview: document.querySelector('[data-testid="backprop-trace-step--1"]')?.innerText || '',
    overlay: document.querySelector('[data-testid="backprop-candidate-overlay"]')?.innerText || '',
    textPlot: document.querySelector('[data-testid="backprop-error-plot-text"]')?.innerText || '',
    quantVanishing: document.querySelector('[data-testid="backprop-quantization-example-1"]')?.innerText || '',
    quantCrossing: document.querySelector('[data-testid="backprop-quantization-example-2"]')?.innerText || '',
    inputLabel: document.querySelector('label[for="backprop-eta"]')?.innerText || ''
  })`);
  for (const expected of ["2.5", "-27", "0.05", "1.35", "3.85", "20.25", "0.2025"]) {
    assert.ok(scalarDefault.preview.includes(expected), `Default scalar preview must include ${expected}.`);
  }
  assert.match(scalarDefault.overlay, /No candidate overlay/);
  assert.match(scalarDefault.textPlot, /e0=/);
  assert.match(scalarDefault.quantVanishing, /q = 10/);
  assert.match(scalarDefault.quantCrossing, /q = 11/);
  assert.match(scalarDefault.inputLabel, /Learning rate/);
  await onlinePage.send("Accessibility.getFullAXTree").then((tree) => {
    assert.ok(
      tree.nodes.some((node) => node.role?.value === "image" && /Scalar error by update step/.test(node.name?.value || "")),
      "The scalar plot must have an accessible image name.",
    );
  });

  await clickElement(onlinePage, '[data-testid="button-backprop-eta-one-eighteenth"]');
  await clickElement(onlinePage, '[data-testid="button-backprop-apply-step"]');
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="backprop-candidate-overlay"]')?.innerText.includes('Candidate: w = 4')`),
    "exact 1/18 update reached the one-step fixed point",
  );
  const oneStepBoundary = await onlinePage.evaluate(`document.querySelector('[data-testid="backprop-trace-step--1"]')?.innerText || ''`);
  assert.match(oneStepBoundary, /one step|one-step/i);
  assert.match(oneStepBoundary, /Loss after\s+0/);

  await clickElement(onlinePage, '[data-testid="button-backprop-eta-one-ninth"]');
  await clickElement(onlinePage, '[data-testid="button-backprop-apply-step"]');
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="backprop-status"]')?.innerText.includes('rejected')`),
    "governed mode rejected the exact persistent-oscillation boundary",
  );
  assert.match(
    await onlinePage.evaluate(`document.querySelector('[data-testid="backprop-candidate-overlay"]')?.innerText || ''`),
    /Candidate: w = 4/,
    "A rejected step must leave the prior scalar candidate unchanged.",
  );

  await clickElement(onlinePage, '[data-testid="button-backprop-discard-overlay"]');
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="backprop-baseline-status"]')?.innerText.includes('original scalar-fixture bytes and SHA-256 verified')`),
    "discard reread and verified the immutable base bytes and hash",
  );
  assert.match(
    await onlinePage.evaluate(`document.querySelector('[data-testid="backprop-candidate-overlay"]')?.innerText || ''`),
    /No candidate overlay/,
  );

  await onlinePage.evaluate(`(() => {
    const input = document.querySelector('[data-testid="input-backprop-eta"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, '0.2');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-testid="radio-backprop-educational"]').click();
  })()`);
  await clickElement(onlinePage, '[data-testid="button-backprop-apply-step"]');
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="backprop-candidate-overlay"]')?.innerText.includes('Candidate: w = 7.9')`),
    "educational mode displayed the unstable scalar candidate without changing model weights",
  );
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="backprop-trace-step-0"]'))`),
    "educational update trace became visible",
  );
  const unstableScalarTrace = await onlinePage.evaluate(`document.querySelector('[data-testid="backprop-trace-step-0"]')?.innerText || ''`);
  assert.match(unstableScalarTrace, /divergence/);
  assert.match(unstableScalarTrace, /Loss after/);
  assert.match(unstableScalarTrace, /Loss before/);
  assert.match(
    await onlinePage.evaluate(`document.querySelector('[data-testid="backprop-quantization-preview"]')?.innerText || ''`),
    /not native INT8 model computation/i,
  );

  await onlinePage.evaluate(`document.querySelector('#backprop-eta').focus()`);
  await press(onlinePage, "Tab");
  assert.equal(
    await onlinePage.evaluate(`document.activeElement?.dataset?.testid || ''`),
    "button-backprop-eta-zero",
    "The learning-rate controls must remain keyboard reachable in DOM order.",
  );
  const backpropViewportChecks = [];
  for (const width of [375, 390, 430]) {
    await onlinePage.send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    backpropViewportChecks.push(await onlinePage.evaluate(`({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      section: Math.round(document.querySelector('[data-testid="backpropagation-lab"]').getBoundingClientRect().width)
    })`));
  }
  assert.ok(backpropViewportChecks.every((item) => item.document <= item.viewport), "The scalar lab must not cause horizontal page overflow at 375, 390, or 430px.");
  await onlinePage.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await onlinePage.evaluate(`document.documentElement.style.fontSize = '24px'`);
  const largeTextOverflow = await onlinePage.evaluate(`document.documentElement.scrollWidth > window.innerWidth`);
  assert.equal(largeTextOverflow, false, "The lab must remain within the viewport at increased root text size.");
  await onlinePage.evaluate(`document.documentElement.style.fontSize = ''`);
  await onlinePage.evaluate(`document.querySelector('[data-testid="button-backprop-discard-overlay"]').click()`);
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="backprop-baseline-status"]')?.innerText.includes('original scalar-fixture bytes and SHA-256 verified')`),
    "educational candidate was discarded and immutable base reverified",
  );

  await onlinePage.evaluate(`document.querySelector('#backpropagation-research-experiments')?.scrollIntoView({ block: 'start' })`);
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="button-run-backprop-research"]'))`),
    "the Stage 02–07 deterministic research runner is mounted",
  );
  assert.equal(
    await onlinePage.evaluate(`document.querySelector('[data-testid="button-run-backprop-research"]')?.disabled`),
    true,
    "The lab must require an explicit local run approval.",
  );
  await clickElement(onlinePage, '[data-testid="checkbox-run-coupled-lab"]');
  await clickElement(onlinePage, '[data-testid="button-run-backprop-research"]');
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="backprop-research-results"]'))`),
    "the coupled, patch, quantization and Stage 07 results rendered",
    30_000,
  );
  const stageExperimentResults = await onlinePage.evaluate(`({
    status: document.querySelector('[data-testid="backprop-research-status"]')?.innerText || '',
    coupledRows: document.querySelectorAll('[data-testid="coupled-runs-table"] tbody tr').length,
    geometry: document.querySelector('[data-testid="coupled-geometry-plot"]')?.innerText || '',
    antagonist: document.querySelector('[data-testid="patch-proof-antagonistic-exact"]')?.innerText || '',
    q61: document.querySelector("[data-testid='stage06-row-Q6.1']")?.innerText || '',
    q64: document.querySelector("[data-testid='stage06-row-Q6.4']")?.innerText || '',
    pareto: document.querySelector('[data-testid="stage07-candidates"]')?.innerText || '',
    runActivationDisabled: document.querySelector('[data-testid="button-activate-toy-patches"]')?.disabled
  })`);
  assert.match(stageExperimentResults.status, /No model weights.*phone.*energy meter/i);
  assert.equal(stageExperimentResults.coupledRows, 8);
  assert.match(stageExperimentResults.geometry, /both valid exact solutions/i);
  assert.match(stageExperimentResults.antagonist, /PROOF_REJECTED/);
  assert.match(stageExperimentResults.q61, /REJECTED_PARITY/);
  assert.match(stageExperimentResults.q64, /ACCEPTED/);
  assert.match(stageExperimentResults.pareto, /tangent-projected/);
  assert.match(stageExperimentResults.pareto, /f32-analytic-patch-B/);
  assert.equal(stageExperimentResults.runActivationDisabled, true);
  const stageJumpLinks = await onlinePage.evaluate(`({
    links: [...document.querySelectorAll('[aria-label="Backpropagation experiment stages"] a')]
      .map((link) => ({ href: link.getAttribute('href'), targetExists: Boolean(document.querySelector(link.getAttribute('href'))) }))
  })`);
  assert.equal(stageJumpLinks.links.length, 6);
  assert.ok(stageJumpLinks.links.every((link) => link.targetExists), "Each interactive stage jump must resolve to a rendered stage.");
  await clickElement(onlinePage, '[data-testid="button-recover-interrupted-promotion"]');
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="patch-ledger-state"]')?.innerText.includes('recovery')`),
    "interrupted toy activation recovered before promotion",
  );
  await clickElement(onlinePage, '[data-testid="checkbox-patch-activation"]');
  await clickElement(onlinePage, '[data-testid="button-activate-toy-patches"]');
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="patch-ledger-state"]')?.innerText.includes('task-a, task-b')`),
    "separately approved toy pair activated in the in-memory ledger",
  );
  await clickElement(onlinePage, '[data-testid="button-rollback-toy-patches"]');
  await waitFor(
    () => onlinePage.evaluate(`document.querySelector('[data-testid="patch-ledger-state"]')?.innerText.includes('Active demo IDs: none')`),
    "toy patch rollback restored the empty active list",
  );
  assert.match(
    await onlinePage.evaluate(`document.querySelector('[data-testid="backprop-research-status"]')?.innerText || ''`),
    /immutable base hash was rechecked/i,
  );
  const stage07ViewportChecks = [];
  for (const width of [375, 390, 430]) {
    await onlinePage.send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    stage07ViewportChecks.push(await onlinePage.evaluate(`({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      results: Math.round(document.querySelector('[data-testid="backprop-research-results"]').getBoundingClientRect().width)
    })`));
  }
  assert.ok(stage07ViewportChecks.every((item) => item.document <= item.viewport), "Stage result tables must scroll locally without page-width overflow.");
  await onlinePage.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await onlinePage.evaluate(`document.documentElement.style.fontSize = '24px'`);
  assert.equal(
    await onlinePage.evaluate(`document.documentElement.scrollWidth > window.innerWidth`),
    false,
    "Stage result content must support increased text size without page overflow.",
  );
  await onlinePage.evaluate(`document.documentElement.style.fontSize = ''`);

  await navigateAndWaitForLoad(
    onlinePage,
    new URL("/evidence/#backpropagation-roadmap", baseUrl).toString(),
    "open the no-JS-backed Evidence route with its interactive roadmap",
  );
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('#backpropagation-roadmap') && document.querySelectorAll('#backpropagation-roadmap li').length === 8)`),
    "Evidence route exposes seven software stages and the separate physical gate",
  );
  const stage01Evidence = await onlinePage.evaluate(`({
    language: document.querySelector('#backpropagation-roadmap')?.getAttribute('lang'),
    status: document.querySelector('#backprop-stage-01')?.innerText || '',
    future: [...document.querySelectorAll('#backpropagation-roadmap li')].slice(1).map((node) => node.innerText).join(' ')
  })`);
  assert.equal(stage01Evidence.language, "en");
  assert.match(stage01Evidence.status, /Scalar baseline/);
  assert.match(stage01Evidence.future, /Six-coordinate governance gates/);
  assert.match(stage01Evidence.future, /Physical iPhone acceptance/);
  const stageLabLinks = await onlinePage.evaluate(`({
    links: [...document.querySelectorAll('#backpropagation-roadmap li a')]
      .map((link) => ({ href: link.getAttribute('href'), label: link.innerText }))
  })`);
  assert.equal(stageLabLinks.links.length, 8);
  for (const number of ["01", "02", "03", "04", "05", "06", "07"]) {
    assert.ok(stageLabLinks.links.some((link) => link.href?.includes(`#backprop-stage-${number}-lab`) || (number === "01" && link.href?.includes("#backpropagation-lab"))), `Stage ${number} needs a direct lab link: ${JSON.stringify(stageLabLinks.links)}`);
  }
  await onlinePage.evaluate(`document.querySelector('[data-testid="link-archon-chat"]').click()`);
  await waitFor(
    () => onlinePage.evaluate(`location.pathname === '/labs/' && Boolean(document.querySelector('[data-testid="panel-archon-chat"]'))`),
    "the A mark opens Archon chat in the Device Lab",
  );
  const logoChatLaunch = await onlinePage.evaluate(`({
    title: document.querySelector('[data-testid="panel-archon-chat"] h2')?.innerText,
    modelStatus: document.querySelector('[data-testid="status-model-ready"]')?.innerText,
    focusTag: document.activeElement?.tagName,
    instructions: document.querySelector('[data-testid="panel-archon-chat"]')?.innerText || ''
  })`);
  assert.equal(logoChatLaunch.title, "Archon chat");
  assert.match(logoChatLaunch.modelStatus, /Local model not ready/i);
  assert.equal(logoChatLaunch.focusTag, "H2");
  assert.match(logoChatLaunch.instructions, /Load both verified model files/);
  await onlinePage.evaluate(`document.querySelector('[data-testid="button-chat-close"]').click()`);
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="button-chat-open"]'))`),
    "chat launcher returns after closing the A-mark launch",
  );
  await loadSavedAndCompare(onlinePage);

  const chatNetworkEventStart = onlinePage.events.length;
  const chatOpen = await openChat(onlinePage);
  assert.equal(chatOpen.title, "Archon chat");
  assert.equal(chatOpen.launcher.accessibleName, "Open local chat");
  assert.equal(chatOpen.launcher.visibleLabel, "Chat");
  assert.ok(chatOpen.launcher.width <= 130, "The phone launcher should not obscure the full-width entry CTA.");
  assert.ok(chatOpen.launcher.height >= 44);
  assert.equal(chatOpen.focusTag, "H2", "Opening chat should move keyboard focus into the panel.");
  assert.match(chatOpen.modelReady, /Local model ready/i);
  assert.equal(chatOpen.pilotLabel, true);
  assert.equal(chatOpen.inputFontSize, "16px", "iPhone text input must avoid browser zoom.");
  assert.ok(chatOpen.sendHeight >= 44, "Touch controls must be at least 44 CSS pixels tall.");
  assert.equal(chatOpen.sendVisible, true, "Opening Archon chat should expose the send control without clipping.");
  assert.equal(chatOpen.localOnly, true);
  await onlinePage.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  const chatReducedMotion = await onlinePage.evaluate(`({
    animation: getComputedStyle(document.querySelector('[data-testid="panel-archon-chat"]')).animationName,
    transition: getComputedStyle(document.querySelector('[data-testid="panel-archon-chat"]')).transitionDuration
  })`);
  assert.equal(chatReducedMotion.animation, "none");
  assert.equal(chatReducedMotion.transition, "0s");
  const chatAxTree = await onlinePage.send("Accessibility.getFullAXTree");
  assert.ok(
    chatAxTree.nodes.some(
      (node) =>
        node.role?.value === "log" &&
        node.name?.value === "Conversation",
    ),
    "The transcript should expose a screen-reader live log.",
  );
  await onlinePage.send("Emulation.setEmulatedMedia", { features: [] });
  const chatTabPath = [];
  let chatInputFocused = false;
  for (let index = 0; index < 10 && !chatInputFocused; index += 1) {
    await press(onlinePage, "Tab");
    const focusTestId = await onlinePage.evaluate(
      `document.activeElement?.getAttribute('data-testid') || ''`,
    );
    chatTabPath.push(focusTestId);
    chatInputFocused = focusTestId === "input-chat-prompt";
  }
  assert.equal(chatInputFocused, true, `Keyboard must reach prompt field: ${chatTabPath.join(", ")}`);
  const chatPrompt = "Hi 👋 PRIVATE-DOCK-TEST-6A9";
  await onlinePage.send("Input.insertText", { text: chatPrompt });
  const chatDraftBytes = await onlinePage.evaluate(`({
    value: document.querySelector('[data-testid="input-chat-prompt"]').value,
    byteCount: document.querySelector('[data-testid="status-prompt-byte-count"]').innerText
  })`);
  assert.equal(chatDraftBytes.value, chatPrompt, "Unicode text should remain intact in the native textarea.");
  assert.match(chatDraftBytes.byteCount, /^\d+ \/ 512 bytes$/);
  await pressControlEnter(onlinePage);
  const onlineChatReply = await waitForChatReply(onlinePage);
  assert.equal(onlineChatReply.role, "ARCHON / RAW OUTPUT");
  assert.match(onlineChatReply.detail, /Finish:/);
  assert.match(onlineChatReply.detail, /EOS means generation stopped/);
  const promptClearedAfterAck = await onlinePage.evaluate(
    `document.querySelector('[data-testid="input-chat-prompt"]').value === ''`,
  );
  assert.equal(promptClearedAfterAck, true, "The prompt should clear only after the worker replies.");

  await onlinePage.evaluate(`(() => {
    const nativeWrite = navigator.clipboard?.writeText?.bind(navigator.clipboard) ??
      (async () => { throw new Error('clipboard unavailable'); });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.__archonClipboardText = text;
          return nativeWrite(text);
        }
      }
    });
  })()`);
  await clickElement(
    onlinePage,
    '.archon-chat-message.is-assistant [data-testid^="button-copy-message-"]',
  );
  const copySucceeded = await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('.archon-chat-message.is-assistant [data-testid^="status-copy-message-"]')?.innerText.includes('Copied to clipboard')`,
      ),
    "explicit per-message copy success announcement",
  );
  assert.equal(copySucceeded, true);
  const copiedText = await onlinePage.evaluate("window.__archonClipboardText");
  assert.equal(copiedText, onlineChatReply.text, "Copy should pass the exact assistant text to the browser clipboard.");
  await onlinePage.evaluate(`(() => {
    const nativeWrite = navigator.clipboard?.writeText?.bind(navigator.clipboard) ??
      (async () => { throw new Error('clipboard unavailable'); });
    const nativeExec = typeof document.execCommand === 'function'
      ? document.execCommand.bind(document)
      : () => false;
    window.__archonClipboardShouldFail = true;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text) => {
          if (window.__archonClipboardShouldFail) throw new Error('simulated clipboard denial');
          return nativeWrite(text);
        }
      }
    });
    document.execCommand = (command) =>
      window.__archonClipboardShouldFail ? false : nativeExec(command);
    document.querySelector('.archon-chat-message.is-user [data-testid^="button-copy-message-"]').click();
  })()`);
  const copyFailure = await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('.archon-chat-message.is-user [data-testid^="status-copy-message-"]')?.innerText.includes('Copy failed')`,
      ),
    "explicit copy failure announcement",
  );
  assert.equal(copyFailure, true);
  await onlinePage.evaluate(`(() => {
    window.__archonClipboardShouldFail = false;
  })()`);
  await clickElement(
    onlinePage,
    '.archon-chat-message.is-assistant [data-testid^="button-copy-message-"]',
  );
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('.archon-chat-message.is-assistant [data-testid^="status-copy-message-"]')?.innerText.includes('Copied to clipboard')`,
      ),
    "copy retry success after a denied clipboard write",
  );

  await browser.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: profile,
  });
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-chat-export-ledger"]').click()`,
  );
  const chatLedgerFile = await waitFor(async () => {
    const files = await readdir(profile);
    return files.find(
      (name) => name.startsWith("archon-chat-metadata-") && name.endsWith(".json"),
    );
  }, "user-requested metadata-only chat JSON export");
  const exportedChatLedger = JSON.parse(
    await readFile(path.join(profile, chatLedgerFile), "utf8"),
  );
  assert.equal(exportedChatLedger.records.length, 1);
  assert.equal(exportedChatLedger.records[0].source, "unknown");
  assert.equal(exportedChatLedger.records[0].copyOutcome, "copied");
  assert.equal(exportedChatLedger.records[0].characterUnit, "unicode-code-points");
  assert.equal(JSON.stringify(exportedChatLedger).includes(chatPrompt), false);
  assert.equal(JSON.stringify(exportedChatLedger).includes(onlineChatReply.text), false);

  const longContextPrompt =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+-=[]{};':,./<>?".repeat(2);
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="input-chat-prompt"]').focus()`,
  );
  await onlinePage.send("Input.insertText", { text: longContextPrompt });
  assert.equal(
    await onlinePage.evaluate(
      `document.querySelector('[data-testid="button-chat-submit"]').disabled`,
    ),
    false,
    "A prompt within the byte cap can still be rejected by the model token context.",
  );
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-chat-submit"]').click()`,
  );
  const contextError = await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('[data-testid="status-chat-error"]')?.innerText || ''`,
      ),
    "model context boundary error",
  );
  assert.match(contextError, /model context is 64/i);
  const preservedContextDraft = await onlinePage.evaluate(`({
    value: document.querySelector('[data-testid="input-chat-prompt"]').value,
    modelReady: document.querySelector('[data-testid="status-model-ready"]').innerText
  })`);
  assert.equal(preservedContextDraft.value, longContextPrompt);
  assert.match(preservedContextDraft.modelReady, /Local model ready/);
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-chat-clear"]').click()`,
  );
  const pasteEvent = await onlinePage.evaluate(`(() => {
    const input = document.querySelector('[data-testid="input-chat-prompt"]');
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: new DataTransfer(),
    });
    input.dispatchEvent(event);
    return { tagName: input.tagName, defaultPrevented: event.defaultPrevented };
  })()`);
  assert.equal(pasteEvent.tagName, "TEXTAREA");
  assert.equal(pasteEvent.defaultPrevented, false, "The app must not block the browser's native paste event.");

  const speechDisabledBeforeConsent = await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-speech-toggle"]').disabled`,
  );
  assert.equal(speechDisabledBeforeConsent, true);
  await onlinePage.evaluate(`(() => {
    const nativeSetTimeout = window.setTimeout.bind(window);
    const nativeClearTimeout = window.clearTimeout.bind(window);
    window.setTimeout = (callback, delay, ...args) => {
      if (delay === 45000) {
        window.__archonSpeechWatchdog = callback;
        return 987654;
      }
      return nativeSetTimeout(callback, delay, ...args);
    };
    window.clearTimeout = (handle) => {
      if (handle === 987654) {
        window.__archonSpeechWatchdog = null;
        return;
      }
      nativeClearTimeout(handle);
    };
    document.querySelector('[data-testid="input-speech-consent"]').click();
    document.querySelector('[data-testid="button-speech-toggle"]').click();
  })()`);
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('[data-testid="status-speech"]')?.innerText.includes('Listening')`,
      ),
    "explicitly consented web speech session",
  );
  const speechPrompt = "Count 3 apples in box 8.";
  await onlinePage.evaluate(
    `window.__archonFakeSpeech.emit(${JSON.stringify(speechPrompt)})`,
  );
  const speechDraft = await onlinePage.evaluate(`({
    value: document.querySelector('[data-testid="input-chat-prompt"]').value,
    status: document.querySelector('[data-testid="status-speech"]').innerText
  })`);
  assert.equal(speechDraft.value, speechPrompt);
  assert.match(speechDraft.status, /Review or edit it/);
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-chat-submit"]').click()`,
  );
  const speechChatReply = await waitForChatReply(onlinePage);
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-chat-export-ledger"]').click()`,
  );
  const speechLedgerFile = await waitFor(async () => {
    const files = await readdir(profile);
    const candidates = files.filter(
      (name) => name.startsWith("archon-chat-metadata-") && name.endsWith(".json"),
    );
    return candidates.length > 1 ? candidates.at(-1) : null;
  }, "updated speech-source metadata export");
  const speechLedger = JSON.parse(
    await readFile(path.join(profile, speechLedgerFile), "utf8"),
  );
  assert.equal(speechLedger.records.length, 1);
  assert.equal(speechLedger.records[0].source, "web-speech");
  assert.equal(JSON.stringify(speechLedger).includes(speechPrompt), false);
  assert.equal("prompt" in speechLedger.records[0], false);
  assert.equal("output" in speechLedger.records[0], false);
  assert.equal("text" in speechLedger.records[0], false);

  await onlinePage.evaluate(`(() => {
    document.querySelector('[data-testid="button-speech-toggle"]').click();
  })()`);
  await waitFor(
    () =>
      onlinePage.evaluate(
        `typeof window.__archonSpeechWatchdog === 'function'`,
      ),
    "speech watchdog armed before recognition",
  );
  await onlinePage.evaluate(`window.__archonSpeechWatchdog()`);
  const speechTimeout = await onlinePage.evaluate(`({
    status: document.querySelector('[data-testid="status-speech"]').innerText,
    listening: document.querySelector('[data-testid="button-speech-toggle"]').getAttribute('aria-pressed'),
    draft: document.querySelector('[data-testid="input-chat-prompt"]').value
  })`);
  assert.match(speechTimeout.status, /timed out/i);
  assert.equal(speechTimeout.listening, "false");
  assert.equal(speechTimeout.draft, "", "Late speech callbacks must not restore a stale transcript.");
  await onlinePage.evaluate(
    `window.__archonFakeSpeech.emit("STALE-TRANSCRIPT-MUST-NOT-APPEAR")`,
  );
  assert.equal(
    await onlinePage.evaluate(
      `document.querySelector('[data-testid="input-chat-prompt"]').value`,
    ),
    "",
    "Callbacks from the timed-out speech session must be ignored.",
  );

  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-chat-clear"]').click()`,
  );
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelectorAll('.archon-chat-message').length === 0 &&
         document.querySelector('[data-testid="input-chat-prompt"]').value === ''`,
      ),
    "clear page transcript and persistent Day 27 receipts",
  );
  const chatCleared = await onlinePage.evaluate(`({
    messages: document.querySelectorAll('.archon-chat-message').length,
    count: document.querySelector('[data-testid="button-chat-export-ledger"]').innerText,
    draft: document.querySelector('[data-testid="input-chat-prompt"]').value
  })`);
  assert.equal(chatCleared.messages, 0);
  assert.match(chatCleared.count, /Export metadata \(0\)/);
  assert.equal(chatCleared.draft, "");
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="button-chat-close"]').click()`,
  );
  const chatFocusRestored = await onlinePage.evaluate(
    `document.activeElement === document.querySelector('[data-testid="button-chat-open"]')`,
  );
  assert.equal(chatFocusRestored, true);
  await onlinePage.evaluate(`document.querySelector('[data-testid="link-archon-chat"]').click()`);
  await waitFor(
    () => onlinePage.evaluate(`Boolean(document.querySelector('[data-testid="panel-archon-chat"]'))`),
    "the A mark reopens chat while already in the Device Lab",
  );
  await onlinePage.evaluate(`document.querySelector('[data-testid="button-chat-close"]').click()`);
  const chatNetworkRequests = onlinePage.events
    .slice(chatNetworkEventStart)
    .filter((event) => event.method === "Network.requestWillBeSent")
    .map((event) => event.params.request.url);
  const chatExternalRequests = chatNetworkRequests.filter((url) => {
    try {
      return new URL(url).origin !== new URL(baseUrl).origin;
    } catch {
      return true;
    }
  });
  assert.deepEqual(chatExternalRequests, [], "Chat and its speech test must not call a third-party endpoint.");

  await onlinePage.evaluate(`(() => {
    const lab = document.querySelector('#benchmark-lab');
    if (!lab) throw new Error('Benchmark Lab is not on the evidence route.');
    history.pushState(null, '', '#benchmark-lab');
    lab.scrollIntoView({ block: 'start' });
    lab.focus();
  })()`);
  await waitFor(
    () =>
      onlinePage.evaluate(
        `location.hash === '#benchmark-lab' &&
         document.activeElement?.id === 'benchmark-lab'`,
      ),
    "Evidence-route navigation and keyboard focus to Benchmark Lab",
  );
  const benchmarkNetworkStart = onlinePage.events.length;
  await onlinePage.evaluate(`(() => {
    document.querySelector('[data-testid="benchmark-keep-history"]').click();
    const profile = document.querySelector('[data-testid="benchmark-profile"]');
    profile.value = 'idle-control';
    profile.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  assert.equal(
    await onlinePage.evaluate(
      `document.querySelector('[data-testid="benchmark-start"]').disabled`,
    ),
    true,
    "idle-control profile must not launch model inference",
  );
  await onlinePage.evaluate(`(() => {
    const profile = document.querySelector('[data-testid="benchmark-profile"]');
    profile.value = 'controlled-inference';
    profile.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('[data-testid="benchmark-device-protocol"]').open = true;
    document.querySelector('[data-testid="benchmark-observation-start"]').click();
  })()`);
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="benchmark-mode-validation"]').click()`,
  );
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="benchmark-start"]').click()`,
  );
  const validationRecord = await waitFor(
    () =>
      onlinePage.evaluate(`(() => {
        const record = document.querySelector('[data-testid^="benchmark-record-"]');
        if (!record?.querySelector('[data-testid^="benchmark-details-"]')) return null;
        return {
          text: record.innerText,
          caseCount: record.querySelectorAll('[data-testid^="benchmark-case-"]').length,
          timingDetails: Boolean(record.querySelector('[data-testid^="benchmark-stage-timings-"]'))
        };
      })()`),
    "three real local validation pairs",
    120_000,
  );
  assert.match(validationRecord.text, /complete/i);
  assert.match(validationRecord.text, /3 \/ 3/);
  assert.equal(validationRecord.caseCount, 3);
  assert.equal(validationRecord.timingDetails, true);
  await onlinePage.evaluate(
    `document.querySelector('[data-testid^="benchmark-stage-timings-"] summary')?.click()`,
  );
  const stageTimingAudit = await onlinePage.evaluate(`(() => {
    const details = document.querySelector('[data-testid^="benchmark-stage-timings-"]');
    return {
      open: details?.open,
      text: details?.innerText || '',
      rows: details?.querySelectorAll('tbody tr').length ?? 0
    };
  })()`);
  assert.equal(stageTimingAudit.open, true);
  assert.match(stageTimingAudit.text, /Source: (file-selected|local-indexeddb)/);
  assert.match(stageTimingAudit.text, /Warm samples: 3; p95 uses nearest rank/);
  assert.match(stageTimingAudit.text, /Ragged reducer called: no/);
  assert.match(stageTimingAudit.text, /Inference network requests: 0/);
  assert.match(stageTimingAudit.text, /JS heap delta: N\/A|JS heap delta: -?\d+ B/);
  assert.ok(stageTimingAudit.rows >= 10);
  await onlinePage.evaluate(
    `document.querySelector('[data-testid^="benchmark-details-"]')?.click()`,
  );
  const validationOutputs = await onlinePage.evaluate(`(() => ({
    cases: [...document.querySelectorAll('[data-testid^="benchmark-case-"]')]
      .map((item) => item.innerText),
    exportEnabled: !document.querySelector('[data-testid="benchmark-export"]').disabled
  }))()`);
  assert.match(validationOutputs.cases.join(" "), /Independent fixture expectation:\s*5/);
  assert.match(validationOutputs.cases.join(" "), /Independent fixture expectation:\s*0/);
  assert.match(validationOutputs.cases.join(" "), /Independent fixture expectation:\s*0\.000001/);
  assert.match(validationOutputs.cases.join(" "), /F32 actual output/);
  assert.match(validationOutputs.cases.join(" "), /8-bit actual output/);
  assert.equal(validationOutputs.exportEnabled, true);
  await onlinePage.evaluate(`(() => {
    const setValue = (selector, value) => {
      const input = document.querySelector(selector);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
        .set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    setValue('[data-testid="manual-startBatteryPercent"]', '');
    setValue('[data-testid="manual-endBatteryPercent"]', '');
    setValue('[data-testid="manual-elapsedMinutes"]', '');
    setValue('[data-testid="manual-browserDescription"]', 'Browser version not measured in this form test');
    setValue('[data-testid="manual-failureNotes"]', '');
    document.querySelector('[data-testid="benchmark-observation-finish"]').click();
  })()`);
  const manualObservationResult = await onlinePage.evaluate(`(() => ({
    text: document.querySelector('[data-testid="benchmark-device-protocol"]').innerText,
    pairWindow: document.querySelector('[data-testid="benchmark-device-protocol"]')
      .innerText.includes('This window contains 3 paired runs.'),
    batteryNotRecorded: document.querySelector('[data-testid="benchmark-device-protocol"]')
      .innerText.includes('Battery change') &&
      document.querySelector('[data-testid="benchmark-device-protocol"]').innerText.includes('Not recorded')
  }))()`);
  assert.equal(manualObservationResult.pairWindow, true);
  assert.equal(manualObservationResult.batteryNotRecorded, true);
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="benchmark-add-manual-record"]').click()`,
  );

  await onlinePage.evaluate(
    `document.querySelector('[data-testid="benchmark-mode-endurance"]').click()`,
  );
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="benchmark-count-100"]').click()`,
  );
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="benchmark-start"]').click()`,
  );
  const enduranceProgress = await waitFor(
    () =>
      onlinePage.evaluate(`(() => {
        const text = document.querySelector('[data-testid="benchmark-status"]')?.innerText || '';
        return text.includes('of 100 runs') ? text : null;
      })()`),
    "endurance run start status",
  );
  assert.match(enduranceProgress, /of 100 runs/);
  await waitFor(
    () =>
      onlinePage.evaluate(
        `Boolean(document.querySelector('[data-testid="benchmark-pause"]'))`,
      ),
    "endurance pause control",
  );
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="benchmark-pause"]').click()`,
  );
  await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('[data-testid="benchmark-status"]')?.innerText.includes('paused')`,
      ),
    "benchmark pause state",
  );
  const resumeThenStop = await onlinePage.evaluate(`(() => {
    const resume = document.querySelector('[data-testid="benchmark-resume"]');
    const stop = document.querySelector('[data-testid="benchmark-stop"]');
    const stopWasEnabled = !stop.disabled;
    resume.click();
    const resumeStatus = document.querySelector('[data-testid="benchmark-status"]').innerText;
    stop.click();
    return { resumeClicked: true, stopClicked: true, stopWasEnabled, resumeStatus };
  })()`);
  assert.equal(resumeThenStop.resumeClicked, true);
  assert.equal(resumeThenStop.stopClicked, true);
  assert.equal(resumeThenStop.stopWasEnabled, true);
  const stoppedBenchmarkRecord = await waitFor(
    () =>
      onlinePage.evaluate(`(() => {
        const records = [...document.querySelectorAll('[data-testid^="benchmark-record-"]')];
        if (records.length < 3) return null;
        return records[0].innerText.split('\\n')
          .map((line) => line.trim().toLowerCase())
          .find((line) => ['complete', 'stopped', 'failed'].includes(line)) || null;
      })()`),
    "benchmark completion record after the stop request",
  );
  assert.equal(
    stoppedBenchmarkRecord,
    "stopped",
    `Stop request should preserve a stopped run, got ${stoppedBenchmarkRecord}.`,
  );
  const savedHistoryStatus = await waitFor(
    () =>
      onlinePage.evaluate(
        `document.querySelector('[data-testid="benchmark-history-status"]')?.innerText.includes('3 saved results')`,
      ),
    "three opt-in append-only history records",
  );
  await browser.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: profile,
  });
  await onlinePage.evaluate(
    `document.querySelector('[data-testid="benchmark-export"]').click()`,
  );
  const exportedFile = await waitFor(async () => {
    const files = await readdir(profile);
    return files.find(
      (name) =>
        name.startsWith("archon-benchmark-session-") && name.endsWith(".json"),
    );
  }, "user-requested benchmark JSON export");
  const exportedReport = JSON.parse(
    await readFile(path.join(profile, exportedFile), "utf8"),
  );
  assert.equal(exportedReport.format, "archon-local-benchmark-export-v2");
  assert.match(exportedReport.build.identity, /^[0-9a-f]{12}-(clean|dirty)$/);
  assert.equal(
    exportedReport.build.identity.endsWith("-dirty"),
    exportedReport.build.workingTreeDirty,
  );
  assert.match(exportedReport.build.inputHashes.referenceBundleSha256, /^[a-f0-9]{64}$/);
  assert.match(exportedReport.build.inputHashes.int8StoredBundleSha256, /^[a-f0-9]{64}$/);
  assert.equal(exportedReport.releaseConsent.forPublicRelease, false);
  assert.equal(exportedReport.records.length, 3);
  assert.ok(exportedReport.records.some((record) =>
    record.cases.length === 3 &&
    record.timingProfile?.warmSampleCount === 3 &&
    record.timingProfile?.generationProfiles.reference.length === 3 &&
    record.timingProfile?.compute.quantizedComputeDtype === "fp32-dequantized" &&
    record.timingProfile?.environment.scope === "browser_session_unverified",
  ));
  assert.ok(
    exportedReport.records.some(
      (record) =>
        record.mode === "manual-control" &&
        record.manualObservations.windowStartedAfterPairs === 0 &&
        record.manualObservations.windowFinishedAfterPairs === 3 &&
        record.manualObservations.startBatteryPercent === "" &&
        record.manualObservations.endBatteryPercent === "" &&
        record.manualObservations.airplaneModeObservation === "unknown" &&
        record.manualObservations.browserDescription === "Browser version not measured in this form test",
    ),
  );
  assert.ok(
    exportedReport.records.some(
      (record) =>
        record.referenceMeanFirstTokenMs !== null &&
        record.referenceFileBytes > 0 &&
        record.modelLoadDurationMs >= 0 &&
        record.workerInitializationMs >= 0,
    ),
  );
  assert.match(exportedReport.note, /not uploaded/i);
  const { page: importPage, targetId: importTarget } = await newPage({
    url: new URL("/evidence/#benchmark-lab", baseUrl).href,
  });
  await waitFor(
    () => importPage.evaluate(`Boolean(document.querySelector('[data-testid="benchmark-import"]'))`),
    "open a fresh page for benchmark JSON import",
  );
  await selectFile(importPage, '[data-testid="benchmark-import"]', path.join(profile, exportedFile));
  const importResult = await waitFor(
    () => importPage.evaluate(`(() => {
      const status = document.querySelector('[data-testid="benchmark-import-status"]')?.innerText || '';
      const consent = document.querySelector('[data-testid="benchmark-public-release-consent"]');
      const records = document.querySelectorAll('[data-testid^="benchmark-record-"]').length;
      return status.includes('Imported 3 dated records') ? {
        status, consentChecked: consent?.checked, records
      } : null;
    })()`),
    "validated local import keeps the imported public-consent choice unchecked",
  );
  assert.equal(importResult.consentChecked, false);
  assert.equal(importResult.records, 3);
  assert.match(importResult.status, /Nothing was uploaded or saved automatically/);
  await browser.send("Target.closeTarget", { targetId: importTarget });
  importPage.close();
  const benchmarkNetworkRequests = onlinePage.events
    .slice(benchmarkNetworkStart)
    .filter((event) => event.method === "Network.requestWillBeSent")
    .map((event) => event.params?.request?.url)
    .filter(Boolean);
  const previewOrigin = new URL(baseUrl).origin;
  assert.ok(
    benchmarkNetworkRequests.every((url) => new URL(url).origin === previewOrigin),
    `Benchmark inference attempted an external network request: ${JSON.stringify(benchmarkNetworkRequests)}`,
  );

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
      modelStatus: document.querySelector('[data-testid="model-files-status"]').innerText,
      storageStatus: document.querySelector('[data-testid="public-model-storage-status"]').innerText
    };
  })()`);
  assert.ok(cacheSummary.cacheNames.some((name) => name.startsWith("archon-offline-shell-")));
  assert.equal(cacheSummary.weightFilesCached, false);
  assert.match(cacheSummary.modelStatus, /not verified in this session/i);
  assert.match(cacheSummary.storageStatus, /saved files passed the local SHA-256 checks/i);

  await browser.send("Target.closeTarget", { targetId: onlineTarget });
  onlinePage.close();

  const { page: backgroundPage, targetId: backgroundTarget } = await newPage({
    url: new URL("/labs/#g4lo-math", baseUrl).href,
  });
  await waitFor(
    () =>
      backgroundPage.evaluate(
        `Boolean(document.querySelector('#g4lo-math') && navigator.serviceWorker.controller)`,
      ),
    "background-stop test page and cached app shell",
  );
  await waitFor(
    () => backgroundPage.evaluate(`Boolean(document.querySelector('#benchmark-lab'))`),
    "Benchmark Lab mounted on the background test page",
  );
  await loadSavedAndCompare(backgroundPage);
  await backgroundPage.evaluate(`(() => {
    window.__archonWorkerTerminationCount = 0;
    const originalTerminate = Worker.prototype.terminate;
    Worker.prototype.terminate = function(...args) {
      window.__archonWorkerTerminationCount += 1;
      return originalTerminate.apply(this, args);
    };
  })()`);
  await openChat(backgroundPage);
  const backgroundPrompt = "Stop this local job when hidden.";
  await backgroundPage.evaluate(
    `document.querySelector('[data-testid="input-chat-prompt"]').focus()`,
  );
  await backgroundPage.send("Input.insertText", { text: backgroundPrompt });
  await backgroundPage.evaluate(`(() => {
    const originalPostMessage = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(message, ...transfer) {
      if (message?.type === 'chat') {
        window.__deferredBackgroundChat = { worker: this, message };
        return;
      }
      return originalPostMessage.call(this, message, ...transfer);
    };
    window.__restoreBackgroundChatPost = () => {
      Worker.prototype.postMessage = originalPostMessage;
    };
  })()`);
  await backgroundPage.evaluate(
    `document.querySelector('[data-testid="button-chat-submit"]').click()`,
  );
  try {
    await waitFor(
      () =>
        backgroundPage.evaluate(
          `document.querySelector('[data-testid="status-chat-live"]')?.innerText
            .includes('Running one user-triggered local job')`,
        ),
      "local chat job reserved before the background-stop event",
    );
  } catch (error) {
    const chatState = await backgroundPage.evaluate(`(() => ({
      status: document.querySelector('[data-testid="status-chat-live"]')?.innerText || '',
      error: document.querySelector('[data-testid="status-chat-error"]')?.innerText || '',
      draft: document.querySelector('[data-testid="input-chat-prompt"]')?.value || '',
      submitDisabled: document.querySelector('[data-testid="button-chat-submit"]')?.disabled,
      modelReady: document.querySelector('[data-testid="status-model-ready"]')?.innerText || '',
      exerciseStatus: document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText || '',
      visibility: document.visibilityState,
      inputSource: document.activeElement?.tagName || ''
    }))()`);
    throw new Error(`${error.message}; chat state=${JSON.stringify(chatState)}`);
  }
  await backgroundPage.evaluate(`(() => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => window.__archonVisibilityState,
    });
    window.__archonVisibilityState = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
  })()`);
  const backgroundChatStop = await waitFor(
    () =>
      backgroundPage.evaluate(`(() => {
        const status = document.querySelector('[data-testid="status-chat-live"]')?.innerText || '';
        const prompt = document.querySelector('[data-testid="input-chat-prompt"]')?.value || '';
        return /stopped because the page moved to the background/i.test(status) &&
          prompt === ${JSON.stringify(backgroundPrompt)} &&
          window.__archonWorkerTerminationCount > 0
          ? { status, prompt, terminationCalls: window.__archonWorkerTerminationCount }
          : null;
      })()`),
    "backgrounding stops chat generation and preserves its draft",
  );
  assert.equal(backgroundChatStop.prompt, backgroundPrompt);
  await backgroundPage.evaluate(`window.__restoreBackgroundChatPost()`);
  await backgroundPage.evaluate(`(() => {
    window.__archonVisibilityState = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
  })()`);
  await loadSavedAndCompare(backgroundPage);
  await backgroundPage.evaluate(
    `document.querySelector('[data-testid="button-chat-clear"]').click()`,
  );
  await waitFor(
    () =>
      backgroundPage.evaluate(
        `document.querySelectorAll('.archon-chat-message').length === 0 &&
         document.querySelector('[data-testid="input-chat-prompt"]').value === ''`,
      ),
    "clear stopped chat before the worker watchdog case",
  );
  await backgroundPage.evaluate(`(() => {
    const originalPostMessage = Worker.prototype.postMessage;
    const originalSetTimeout = window.setTimeout.bind(window);
    const originalClearTimeout = window.clearTimeout.bind(window);
    Worker.prototype.postMessage = function(message, ...transfer) {
      if (message?.type === 'chat') {
        window.__blockedChatPrompt = message.prompt;
        return;
      }
      return originalPostMessage.call(this, message, ...transfer);
    };
    window.setTimeout = (callback, delay, ...args) => {
      if (delay === 60000) {
        window.__archonChatWatchdog = callback;
        return 606061;
      }
      return originalSetTimeout(callback, delay, ...args);
    };
    window.clearTimeout = (handle) => {
      if (handle === 606061) {
        window.__archonChatWatchdog = null;
        return;
      }
      return originalClearTimeout(handle);
    };
    window.__restoreArchonWatchdogTest = () => {
      Worker.prototype.postMessage = originalPostMessage;
      window.setTimeout = originalSetTimeout;
      window.clearTimeout = originalClearTimeout;
    };
  })()`);
  const watchdogPrompt = "Stop a stuck local model job.";
  await backgroundPage.evaluate(
    `document.querySelector('[data-testid="input-chat-prompt"]').focus()`,
  );
  await backgroundPage.send("Input.insertText", { text: watchdogPrompt });
  await backgroundPage.evaluate(
    `document.querySelector('[data-testid="button-chat-submit"]').click()`,
  );
  await waitFor(
    () =>
      backgroundPage.evaluate(
        `document.querySelector('[data-testid="status-chat-live"]')?.innerText
          .includes('Running one user-triggered local job') &&
         typeof window.__archonChatWatchdog === 'function'`,
      ),
    "bounded local inference watchdog armed",
  );
  await backgroundPage.evaluate(`window.__archonChatWatchdog()`);
  const chatWatchdogResult = await waitFor(
    () =>
      backgroundPage.evaluate(`(() => {
        const status = document.querySelector('[data-testid="status-chat-error"]')?.innerText || '';
        const prompt = document.querySelector('[data-testid="input-chat-prompt"]')?.value || '';
        return /60-second limit/i.test(status) &&
          prompt === ${JSON.stringify(watchdogPrompt)} &&
          document.querySelector('[data-testid="status-model-ready"]')?.innerText
            .includes('not ready')
          ? {
              status,
              prompt,
              terminationCalls: window.__archonWorkerTerminationCount
            }
          : null;
      })()`),
    "watchdog terminates a stalled job and preserves its prompt",
  );
  await backgroundPage.evaluate(`window.__restoreArchonWatchdogTest()`);
  assert.equal(chatWatchdogResult.prompt, watchdogPrompt);
  assert.ok(chatWatchdogResult.terminationCalls > 0);
  await loadSavedAndCompare(backgroundPage);
  await backgroundPage.evaluate(
    `document.querySelector('[data-testid="button-chat-close"]').click()`,
  );
  await backgroundPage.evaluate(`(() => {
    const lab = document.querySelector('#benchmark-lab');
    if (!lab) throw new Error('Benchmark Lab is not on the evidence route.');
    history.pushState(null, '', '#benchmark-lab');
    lab.scrollIntoView({ block: 'start' });
    lab.focus();
  })()`);
  await waitFor(
    () =>
      backgroundPage.evaluate(
        `location.hash === '#benchmark-lab' &&
         document.activeElement?.id === 'benchmark-lab'`,
      ),
    "background-stop page reached Benchmark Lab",
  );
  await backgroundPage.evaluate(
    `document.querySelector('[data-testid="benchmark-mode-endurance"]').click()`,
  );
  await sleep(100);
  await backgroundPage.evaluate(
    `document.querySelector('[data-testid="benchmark-count-100"]').click()`,
  );
  await sleep(100);
  const backgroundTermination = await backgroundPage.evaluate(`(() => {
    const start = document.querySelector('[data-testid="benchmark-start"]');
    if (!start || start.disabled) throw new Error('Endurance run did not become startable.');
    start.click();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => window.__archonVisibilityState,
    });
    window.__archonVisibilityState = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    return true;
  })()`);
  assert.equal(backgroundTermination, true);
  const backgroundStopResult = await waitFor(
    () =>
      backgroundPage.evaluate(`(() => {
        const status = document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText || '';
        const records = [...document.querySelectorAll('[data-testid^="benchmark-record-"]')];
        const stopped = records.find((record) => /stopped/i.test(record.innerText));
        return status.toLowerCase().includes('stopped when the page went into the background') &&
          stopped && window.__archonWorkerTerminationCount > 0
          ? {
              status,
              terminationCalls: window.__archonWorkerTerminationCount,
              record: stopped.innerText,
              compareDisabled: document.querySelector('[data-testid="button-g4lo-compare"]').disabled,
              loadSavedEnabled: !document.querySelector('[data-testid="button-g4lo-load-saved"]').disabled
            }
          : null;
      })()`),
    "backgrounding stopped the benchmark and terminated its worker",
    60_000,
    10,
  );
  assert.match(backgroundStopResult.record, /stopped/i);
  assert.equal(backgroundStopResult.compareDisabled, true);
  assert.equal(backgroundStopResult.loadSavedEnabled, true);
  await backgroundPage.evaluate(`(() => {
    window.__archonVisibilityState = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
  })()`);
  await sleep(100);
  assert.equal(
    await backgroundPage.evaluate(
      `document.querySelector('[data-testid="button-g4lo-compare"]').disabled`,
    ),
    true,
    "returning to the foreground must not restart inference automatically",
  );
  await browser.send("Target.closeTarget", { targetId: backgroundTarget });
  backgroundPage.close();

  const { page: offlinePage, targetId: offlineTarget } = await newPage({
    url: new URL("/labs/#g4lo-math", baseUrl).href,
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
  await waitFor(
    () => offlinePage.evaluate(`Boolean(document.querySelector('#benchmark-lab'))`),
    "Benchmark Lab mounted after offline relaunch",
  );
  await waitFor(
    () => offlinePage.evaluate(
      `Boolean(document.querySelector('[data-testid="dynamic-patching-lab"]')) &&
       document.querySelector('[data-testid="dynamic-patch-runtime-cap"]')?.innerText.includes('8 / 16 tokens')`,
    ),
    "saved Dynamic Patching overlay restored after offline relaunch",
  );
  const offlineInitialState = await offlinePage.evaluate(`({
    online: navigator.onLine,
    title: document.title,
    appStatus: document.querySelector('[data-testid="offline-app-status"]').innerText,
    modelStatus: document.querySelector('[data-testid="model-files-status"]').innerText,
    heading: document.querySelector('#evidence-page-title')?.innerText,
    hash: location.hash,
    activeId: document.activeElement?.id
  })`);
  assert.match(offlineInitialState.appStatus.toLowerCase(), /can open offline/);
  assert.match(offlineInitialState.modelStatus, /Not verified/);
  assert.equal(offlineInitialState.online, false);
  assert.equal(offlineInitialState.hash, "#g4lo-math");
  assert.match(offlineInitialState.heading, /Offline model bench/i);
  await waitFor(
    () =>
      offlinePage.evaluate(
        `location.hash === '#g4lo-math' &&
         document.activeElement?.id === 'g4lo-math'`,
      ),
    "direct offline G4LO anchor navigation and focus",
  );
  await navigateAndWaitForLoad(
    offlinePage,
    new URL("/#public-demo", baseUrl).href,
    "offline homepage reload for the browser-local demo",
  );
  await waitFor(
    () =>
      offlinePage.evaluate(
        `Boolean(document.querySelector('[data-testid="button-run-public-demo"]')) &&
         Boolean(document.querySelector('#public-demo'))`,
      ),
    "cached browser-local demo chunk after offline homepage reload",
  );
  await waitFor(
    () => offlinePage.evaluate(`Boolean(document.querySelector('[data-testid="button-run-public-demo"]') && !document.querySelector('[data-testid="button-run-public-demo"]').disabled)`),
    "cached public model manifest enabled Generate offline",
  );
  await offlinePage.evaluate(`document.querySelector('[data-testid="button-run-public-demo"]').focus()`);
  await press(offlinePage, "Enter");
  await waitFor(
    () =>
      offlinePage.evaluate(
        `Boolean(document.querySelector('[data-testid="result-public-demo"]') ||
                 document.querySelector('[data-testid="status-public-demo-error"]'))`,
      ),
    "offline browser-local generation from saved, verified weights",
  );
  const offlineHomepageInference = await offlinePage.evaluate(`({
    online: navigator.onLine,
    text: document.querySelector('[data-testid="text-public-demo-response"]')?.textContent || "",
    error: document.querySelector('[data-testid="status-public-demo-error"]')?.textContent || "",
    modelStatus: document.querySelector('[data-testid="status-public-demo-loading"]')?.textContent || "",
    digest: document.querySelector('[data-testid="result-public-demo"]')?.innerText.match(/model SHA-256 ([a-f0-9]{12})/)?.[1] || ""
  })`);
  assert.equal(offlineHomepageInference.online, false);
  assert.equal(offlineHomepageInference.error, "", `Offline homepage inference failed: ${offlineHomepageInference.error}`);
  assert.ok(offlineHomepageInference.text.length > 0, "Offline inference should return actual generated text.");
  assert.ok(offlineHomepageInference.digest.length > 0, "Offline output should identify the verified model.");
  await navigateAndWaitForLoad(
    offlinePage,
    new URL("/labs/#g4lo-math", baseUrl).href,
    "return to the offline Device Lab after homepage inference",
  );
  await waitFor(
    () => offlinePage.evaluate(`Boolean(document.querySelector('#benchmark-lab'))`),
    "offline Device Lab remounted after homepage inference",
  );
  const offlinePatchedComparison = await loadSavedAndCompare(offlinePage);
  assert.match(offlinePatchedComparison.reference, /Generated 8 tokens/);
  assert.match(offlinePatchedComparison.experimental8bit, /Generated 8 tokens/);
  await waitFor(
    () => offlinePage.evaluate(`(() => {
      const button = document.querySelector('[data-testid="rollback-dynamic-patch"]');
      return button && !button.disabled;
    })()`),
    "offline comparison worker returned to an idle rollback boundary",
  );
  const offlineRollbackHitTest = await offlinePage.evaluate(`(() => {
    const button = document.querySelector('[data-testid="rollback-dynamic-patch"]');
    button?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    if (!button) return { present: false, hit: false, topElement: null };
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const top = document.elementFromPoint(x, y);
    return {
      present: true,
      hit: Boolean(top && (top === button || button.contains(top))),
      topElement: top?.tagName ?? null,
      topTestId: top?.getAttribute('data-testid') ?? null,
      buttonRect: { x, y, width: rect.width, height: rect.height }
    };
  })()`);
  assert.equal(
    offlineRollbackHitTest.hit,
    true,
    `Offline rollback button must be pointer-reachable: ${JSON.stringify(offlineRollbackHitTest)}`,
  );
  await offlinePage.evaluate(`(() => {
    window.__rollbackButtonClicks = 0;
    document.addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('[data-testid="rollback-dynamic-patch"]')) {
        window.__rollbackButtonClicks += 1;
      }
    }, { capture: true });
    document.querySelector('[data-testid="rollback-dynamic-patch"]').focus();
  })()`);
  await press(offlinePage, "Enter");
  await waitFor(
    () => offlinePage.evaluate(`window.__rollbackButtonClicks === 1`),
    "keyboard activation delivers one click to the offline rollback control",
  );
  const offlineRollbackClickCount = await offlinePage.evaluate(`window.__rollbackButtonClicks ?? null`);
  let offlineRollbackState = null;
  try {
    await waitFor(
      () => offlinePage.evaluate(`(() => {
      const active = document.querySelector('[data-testid="dynamic-patch-active"]')?.innerText || '';
      const cap = document.querySelector('[data-testid="dynamic-patch-runtime-cap"]')?.innerText || '';
      const error = document.querySelector('[data-testid="dynamic-patch-error"]')?.innerText || '';
      const status = document.querySelector('[data-testid="dynamic-patch-status"]')?.innerText || '';
      const button = document.querySelector('[data-testid="rollback-dynamic-patch"]');
      const runtime = document.querySelector('[data-testid="benchmark-runtime-generation-cap"]')?.innerText || '';
      return {
        active,
        cap,
        error,
        status,
        rollbackButtonPresent: Boolean(button),
        rollbackButtonDisabled: button?.disabled ?? null,
        rollbackButtonClickCount: ${JSON.stringify(offlineRollbackClickCount)},
        runtime
      };
    })()`).then((state) => {
        offlineRollbackState = state;
        return state.active.includes('none — immutable baseline') &&
          state.cap.includes('16 / 16 tokens') && !state.error
          ? state
          : null;
      }),
      "offline rollback restores the immutable baseline runtime cap",
    );
  } catch (error) {
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}; observed state=${JSON.stringify(offlineRollbackState)}`,
    );
  }
  const offlineComparison = await loadComparisonFromModels(offlinePage);
  assert.match(offlineComparison.reference, /Generated 16 tokens/);
  assert.match(offlineComparison.experimental8bit, /Generated 16 tokens/);
  const withoutBrowserTiming = (value) => value.replace(/\nThis browser run:[\s\S]*$/, "");
  assert.equal(
    withoutBrowserTiming(offlineComparison.reference),
    withoutBrowserTiming(onlineComparison.reference),
  );
  assert.equal(
    withoutBrowserTiming(offlineComparison.experimental8bit),
    withoutBrowserTiming(onlineComparison.experimental8bit),
  );
  await offlinePage.evaluate(`document.querySelector('[data-testid="dynamic-patch-events"]')?.closest('details')?.setAttribute('open', '')`);
  const offlinePatchEvents = await offlinePage.evaluate(
    `document.querySelector('[data-testid="dynamic-patch-events"]')?.innerText || ''`,
  );
  assert.match(offlinePatchEvents, /Patch activated/);
  assert.match(offlinePatchEvents, /Returned to baseline/);
  assert.match(offlineComparison.geometry, /Normalized denominator \(unitless\): 5/);
  assert.match(offlineComparison.reference, /Raw model continuation/i);
  assert.match(offlineComparison.experimental8bit, /Raw model continuation/i);
  await clickElement(offlinePage, '[data-testid="radio-triangle-mode-actual-local"]');
  await waitFor(
    () => offlinePage.evaluate(`document.querySelector('[data-testid="button-triangle-run"]')?.disabled === false`),
    "actual One Triangle comparison enabled only after shared weights are verified",
  );
  await offlinePage.evaluate(`(() => {
    const limit = document.querySelector('#triangle-model-output-limit');
    limit.value = '4';
    limit.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await offlinePage.evaluate(`(() => {
    window.__triangleOriginalPostMessage = Worker.prototype.postMessage;
    window.__triangleRequestHeld = false;
    window.__triangleWorkerMessages = [];
    window.__triangleRunClickCount = 0;
    document.addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('[data-testid="button-triangle-run"]')) {
        window.__triangleRunClickCount += 1;
      }
    }, { capture: true });
    Worker.prototype.postMessage = function(message, ...transfer) {
      window.__triangleWorkerMessages.push(message?.type ?? typeof message);
      if (message?.type === 'triangle-compare') {
        window.__triangleRequestHeld = true;
        return;
      }
      return window.__triangleOriginalPostMessage.call(this, message, ...transfer);
    };
  })()`);
  await offlinePage.evaluate(`document.querySelector('[data-testid="button-triangle-run"]')?.focus()`);
  await press(offlinePage, "Enter");
  try {
    await waitFor(
      () => offlinePage.evaluate(`window.__triangleRequestHeld === true && Boolean(document.querySelector('[data-testid="button-triangle-model-cancel"]'))`),
      "One Triangle cancellation control while local request is pending",
    );
  } catch (error) {
    const observed = await offlinePage.evaluate(`({
      held: window.__triangleRequestHeld,
      workerMessages: window.__triangleWorkerMessages,
      clickCount: window.__triangleRunClickCount,
      runButton: document.querySelector('[data-testid="button-triangle-run"]')?.textContent?.trim(),
      runDisabled: document.querySelector('[data-testid="button-triangle-run"]')?.disabled,
      cancelPresent: Boolean(document.querySelector('[data-testid="button-triangle-model-cancel"]')),
      modeSelected: document.querySelector('[data-testid="radio-triangle-mode-actual-local"]')?.checked,
      status: document.querySelector('[data-testid="status-triangle-model"]')?.textContent?.trim(),
      error: document.querySelector('[data-testid="error-triangle-run"]')?.textContent?.trim(),
    })`);
    throw new Error(`${error instanceof Error ? error.message : String(error)}; observed=${JSON.stringify(observed)}`);
  }
  await offlinePage.evaluate(`document.querySelector('[data-testid="button-triangle-model-cancel"]')?.focus()`);
  await press(offlinePage, "Enter");
  await waitFor(
    () => offlinePage.evaluate(`document.querySelector('[data-testid="triangle-model-evidence"]')?.textContent.includes('rejection')`),
    "cancelled One Triangle attempt is retained as a failure event",
  );
  const triangleCancelEvidence = await offlinePage.evaluate(`({
    onlineHint: navigator.onLine,
    rejectionRecorded: document.querySelector('[data-testid="triangle-model-evidence"]')?.textContent.includes('rejection'),
    identityRecorded: document.querySelector('[data-testid="triangle-model-evidence"]')?.textContent.includes('runtimeIdentity') &&
      document.querySelector('[data-testid="triangle-model-evidence"]')?.textContent.includes('modelDigests'),
    approvalEnabled: document.querySelector('[data-testid="button-triangle-model-approve"]')?.disabled === false,
    ready: document.querySelector('[data-testid="shared-model-loader-status"]')?.innerText.includes('verified and loaded'),
  })`);
  assert.equal(triangleCancelEvidence.onlineHint, false);
  assert.equal(triangleCancelEvidence.rejectionRecorded, true);
  assert.equal(triangleCancelEvidence.identityRecorded, true);
  assert.equal(triangleCancelEvidence.approvalEnabled, false);
  await offlinePage.evaluate(`Worker.prototype.postMessage = window.__triangleOriginalPostMessage`);
  await loadSavedAndCompare(offlinePage);
  const offlineEfficiencyLab = await runOfflineEfficiencyLab(offlinePage);

  await offlinePage.evaluate(`(() => {
    window.__triangleVisibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => window.__triangleForceHidden ? 'hidden' : 'visible',
    });
    window.__triangleForceHidden = false;
    window.__triangleRequestHeld = false;
    window.__triangleOriginalPostMessage = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(message, ...transfer) {
      if (message?.type === 'triangle-compare') {
        window.__triangleRequestHeld = true;
        return;
      }
      return window.__triangleOriginalPostMessage.call(this, message, ...transfer);
    };
  })()`);
  await offlinePage.evaluate(`document.querySelector('[data-testid="button-triangle-run"]')?.focus()`);
  await press(offlinePage, "Enter");
  await waitFor(
    () => offlinePage.evaluate(`window.__triangleRequestHeld === true`),
    "One Triangle worker request pending before simulated background event",
  );
  const triangleEvidenceCountBeforeBackground = await offlinePage.evaluate(
    `document.querySelector('[data-testid="triangle-model-evidence"]')?.querySelectorAll('details li').length ?? 0`,
  );
  await offlinePage.evaluate(`(() => {
    window.__triangleForceHidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
  })()`);
  await waitFor(
    () => offlinePage.evaluate(`(() => {
      const workerStatus = document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText ?? '';
      const events = [...(document.querySelector('[data-testid="triangle-model-evidence"]')?.querySelectorAll('details li') ?? [])];
      const latestEvent = events.at(-1)?.textContent ?? '';
      return events.length > ${triangleEvidenceCountBeforeBackground} &&
        workerStatus.includes('Stopped when the page went into the background') &&
        latestEvent.includes('Triangle inference stopped because the page went into the background.');
    })()`),
    "backgrounded One Triangle run is stopped and recorded",
  );
  const triangleBackgroundEvidence = await offlinePage.evaluate(`({
    workerStatus: document.querySelector('[data-testid="g4lo-model-status-message"]')?.innerText,
    sharedLoaderStatus: document.querySelector('[data-testid="shared-model-loader-status"]')?.innerText,
    rejectionRecorded: document.querySelector('[data-testid="triangle-model-evidence"]')?.textContent.includes('rejection'),
    eventCount: document.querySelector('[data-testid="triangle-model-evidence"]')?.querySelectorAll('details li').length ?? 0,
    latestEvent: [...(document.querySelector('[data-testid="triangle-model-evidence"]')?.querySelectorAll('details li') ?? [])].at(-1)?.textContent ?? '',
    approvalEnabled: document.querySelector('[data-testid="button-triangle-model-approve"]')?.disabled === false,
  })`);
  assert.match(triangleBackgroundEvidence.workerStatus, /Stopped when the page went into the background/i);
  assert.equal(triangleBackgroundEvidence.rejectionRecorded, true);
  assert.equal(triangleBackgroundEvidence.eventCount, triangleEvidenceCountBeforeBackground + 1);
  assert.match(triangleBackgroundEvidence.latestEvent, /Triangle inference stopped because the page went into the background/i);
  assert.equal(triangleBackgroundEvidence.approvalEnabled, false);
  await offlinePage.evaluate(`(() => {
    Worker.prototype.postMessage = window.__triangleOriginalPostMessage;
    window.__triangleForceHidden = false;
    if (window.__triangleVisibilityDescriptor) {
      Object.defineProperty(document, 'visibilityState', window.__triangleVisibilityDescriptor);
    } else {
      delete document.visibilityState;
    }
  })()`);
  await loadSavedAndCompare(offlinePage);
  await offlinePage.evaluate(`document.querySelector('[data-testid="button-triangle-run"]')?.focus()`);
  await press(offlinePage, "Enter");
  await waitFor(
    () => offlinePage.evaluate(`(() => {
      const status = document.querySelector('[data-testid="status-triangle-model"]')?.textContent ?? '';
      const failure = document.querySelector('[data-testid="error-triangle-run"]')?.textContent ?? '';
      return status.includes('Actual local model execution finished') ||
        status.includes('failed or was stopped') ? { status, failure } : null;
    })()`),
    "actual local F32/INT8-stored One Triangle inference or recorded failure while offline",
  );
  const offlineTriangleModelAudit = await offlinePage.evaluate(`(() => {
    const result = document.querySelector('[data-testid="triangle-model-evidence"]');
    const events = [...(result?.querySelectorAll('details li') || [])].map((item) => item.textContent);
    const text = result?.innerText || '';
    return {
      status: document.querySelector('[data-testid="status-triangle-model"]')?.textContent,
      error: document.querySelector('[data-testid="error-triangle-run"]')?.textContent,
      f32HashPresent: /F32 model SHA-256\\s+[a-f0-9]{64}/i.test(text),
      int8HashPresent: /INT8-stored SHA-256\\s+[a-f0-9]{64}/i.test(text),
      backend: text.includes('JavaScript Web Worker'),
      agreementSeparate: text.includes('Output agreement:'),
      correctnessSeparate: text.includes('Correctness: F32'),
      offlineHint: text.includes('navigator.onLine = false'),
      candidateReported: text.includes('Candidate area') && text.includes('Candidate perimeter'),
      promptTokenCountReported: text.includes('Prompt tokens / context'),
      modelSeedReported: text.includes('Model training seed') && text.includes('7331'),
      outputDigestReported: events.join(' ').includes('candidateOutputs') &&
        events.join(' ').includes('"sha256"'),
      eventTypes: events.join(' '),
      exportEnabled: document.querySelector('[data-testid="button-triangle-export-evidence"]')?.disabled === false,
      rawPromptOmitted: !JSON.stringify(events).includes('A0,0 B4,0 C0,3'),
      online: navigator.onLine,
    };
  })()`);
  assert.match(
    offlineTriangleModelAudit.status,
    /Actual local model execution finished/,
    JSON.stringify(offlineTriangleModelAudit),
  );
  assert.equal(offlineTriangleModelAudit.f32HashPresent, true);
  assert.equal(offlineTriangleModelAudit.int8HashPresent, true);
  assert.equal(offlineTriangleModelAudit.backend, true);
  assert.equal(offlineTriangleModelAudit.agreementSeparate, true);
  assert.equal(offlineTriangleModelAudit.correctnessSeparate, true);
  assert.equal(offlineTriangleModelAudit.offlineHint, true);
  assert.equal(offlineTriangleModelAudit.candidateReported, true);
  assert.equal(offlineTriangleModelAudit.promptTokenCountReported, true);
  assert.equal(offlineTriangleModelAudit.modelSeedReported, true);
  assert.equal(
    offlineTriangleModelAudit.outputDigestReported,
    true,
    JSON.stringify(offlineTriangleModelAudit),
  );
  assert.match(offlineTriangleModelAudit.eventTypes, /proposal/);
  assert.match(offlineTriangleModelAudit.eventTypes, /validation/);
  assert.equal(offlineTriangleModelAudit.exportEnabled, true);
  assert.equal(offlineTriangleModelAudit.rawPromptOmitted, true);
  assert.equal(offlineTriangleModelAudit.online, false);
  const offlineChatOpen = await openChat(offlinePage);
  assert.match(offlineChatOpen.modelReady, /Local model ready/i);
  await offlinePage.evaluate(
    `document.querySelector('[data-testid="input-chat-prompt"]').focus()`,
  );
  const offlinePrompt = "One offline local generation.";
  await offlinePage.send("Input.insertText", { text: offlinePrompt });
  await offlinePage.evaluate(
    `document.querySelector('[data-testid="button-chat-submit"]').click()`,
  );
  const offlineChatReply = await waitForChatReply(offlinePage);
  assert.ok(offlineChatReply.text.length > 0);
  assert.equal(
    await offlinePage.evaluate("navigator.onLine"),
    false,
    "The offline chat query must run while the browser is offline.",
  );
  assert.match(offlineChatReply.detail, /Finish:/);
  const offlineBridgeRecords = await offlinePage.evaluate(`(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('archon-day27-mobile-bridge', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const records = await new Promise((resolve, reject) => {
      const request = database.transaction('submission-receipts', 'readonly')
        .objectStore('submission-receipts').getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return records;
  })()`);
  const offlineBridgeRecord = offlineBridgeRecords.find(
    (record) =>
      record.status === "complete" &&
      record.receipt.connectivityObservation === "offline-observed",
  );
  assert.ok(offlineBridgeRecord);
  assert.equal(offlineBridgeRecord.receipt.physicalValidation, false);
  assert.equal(offlineBridgeRecord.receipt.requiresReplication, true);
  assert.equal(offlineBridgeRecord.receipt.runtimeClassification, "SOFTWARE_MODEL_ONLY");
  assert.equal(offlineBridgeRecord.expectedRequestDigest.length, 64);
  const offlineBridgeJson = JSON.stringify(offlineBridgeRecords);
  assert.equal(offlineBridgeJson.includes(offlinePrompt), false);
  assert.equal(offlineBridgeJson.includes(offlineChatReply.text), false);

  await offlinePage.evaluate(`sessionStorage.setItem(
    'archon-day27-pending-intent-v1',
    JSON.stringify({
      intentId: ${JSON.stringify(offlineBridgeRecord.intentId)},
      requestDigest: ${JSON.stringify(offlineBridgeRecord.expectedRequestDigest)}
    })
  )`);
  await offlinePage.send("Page.reload", { ignoreCache: true });
  await waitFor(
    () => offlinePage.evaluate(`Boolean(document.querySelector('#g4lo-math'))`),
    "offline relaunch for Day 27 replay check",
  );
  const replayComparison = await loadSavedAndCompare(offlinePage);
  assert.match(replayComparison.geometry, /Normalized denominator \(unitless\): 5/);
  await openChat(offlinePage);
  await offlinePage.evaluate(
    `document.querySelector('[data-testid="input-chat-prompt"]').focus()`,
  );
  await offlinePage.send("Input.insertText", { text: offlinePrompt });
  await offlinePage.evaluate(
    `document.querySelector('[data-testid="button-chat-submit"]').click()`,
  );
  const replayStatus = await waitFor(
    () =>
      offlinePage.evaluate(
        `document.querySelector('[data-testid="status-chat-live"]')?.innerText
          .includes('exact intent already has a local receipt')`,
      ),
    "same intent deduplicated after an offline page reload",
  );
  assert.equal(replayStatus, true);
  assert.equal(
    await offlinePage.evaluate(
      `document.querySelectorAll('.archon-chat-message.is-assistant').length`,
    ),
    0,
    "A completed intent must not trigger a second inference after reload.",
  );
  const offlineReplayCount = await offlinePage.evaluate(`(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('archon-day27-mobile-bridge', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const count = await new Promise((resolve, reject) => {
      const request = database.transaction('submission-receipts', 'readonly')
        .objectStore('submission-receipts').count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return count;
  })()`);
  assert.equal(offlineReplayCount, offlineBridgeRecords.length);
  await offlinePage.evaluate(
    `document.querySelector('[data-testid="button-chat-close"]').click()`,
  );
  await offlinePage.evaluate(`location.hash = '#benchmark-lab'`);
  await waitFor(
    () =>
      offlinePage.evaluate(
        `document.querySelector('[data-testid="benchmark-history-status"]')?.innerText.includes('3 saved result')`,
      ),
    "detect saved benchmark history after offline relaunch",
  );
  await offlinePage.evaluate(
    `document.querySelector('[data-testid="benchmark-load-history"]').click()`,
  );
  const offlineHistory = await waitFor(
    () =>
      offlinePage.evaluate(`(() => {
        const records = [...document.querySelectorAll('[data-testid^="benchmark-record-"]')];
        return records.length ? {
          count: records.length,
          manual: records.some((record) => record.innerText.includes('Manual observation')),
          status: document.querySelector('[data-testid="benchmark-history-status"]').innerText
        } : null;
      })()`),
    "load the user's opted-in benchmark history after a fresh offline relaunch",
  );
  assert.equal(offlineHistory.count, 3);
  assert.equal(offlineHistory.manual, true);

  await offlinePage.evaluate(`(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('archon-public-bpe-models', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction('verified-bundles', 'readwrite');
    const store = transaction.objectStore('verified-bundles');
    const request = store.get('quantized');
    const record = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!record?.data || record.data.byteLength === 0) {
      database.close();
      throw new Error('No saved experimental model bytes were available to corrupt.');
    }
    new Uint8Array(record.data)[0] ^= 1;
    store.put(record);
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    database.close();
  })()`);
  await offlinePage.evaluate(`(() => {
    window.__archonWorkerTerminationCount = 0;
    const originalTerminate = Worker.prototype.terminate;
    Worker.prototype.terminate = function(...args) {
      window.__archonWorkerTerminationCount += 1;
      return originalTerminate.apply(this, args);
    };
    document.querySelector('[data-testid="button-g4lo-load-saved"]').click();
  })()`);
  const corruptRecoveryFailure = await waitFor(
    () =>
      offlinePage.evaluate(`(() => {
        const error = document.querySelector('[role="alert"]')?.innerText || '';
        return /SHA-256 check/i.test(error) &&
          window.__archonWorkerTerminationCount > 0
          ? {
              error,
              terminationCalls: window.__archonWorkerTerminationCount,
              compareDisabled: document.querySelector('[data-testid="button-g4lo-compare"]').disabled,
              status: document.querySelector('[data-testid="public-model-storage-status"]').innerText
            }
          : null;
      })()`),
    "corrupt saved model rejected and loaded worker stopped",
  );
  assert.equal(corruptRecoveryFailure.compareDisabled, true);
  assert.match(corruptRecoveryFailure.status, /not loaded/i);
  const corruptRecoverySuccess = await loadAndCompare(offlinePage);
  assert.match(corruptRecoverySuccess.geometry, /Normalized denominator \(unitless\): 5/);
  assert.match(corruptRecoverySuccess.reference, /Raw model continuation/i);
  assert.match(corruptRecoverySuccess.experimental8bit, /Raw model continuation/i);

  await offlinePage.evaluate(`(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('archon-dynamic-patching-v01', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction('state', 'readwrite');
    const store = tx.objectStore('state');
    const request = store.get('runtime');
    request.onsuccess = () => {
      const state = request.result;
      state.activePatchId = null;
      state.pendingPatchId = 'dpv01-runtime-cap-8';
      state.approvedPatchIds = ['dpv01-runtime-cap-8'];
      store.put(state);
    };
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
  })()`);
  await reloadAndWaitForLoad(offlinePage, "offline interrupted patch activation recovery reload");
  await waitFor(
    () => offlinePage.evaluate(
      `Boolean(document.querySelector('[data-testid="dynamic-patching-lab"]')) &&
       document.querySelector('[data-testid="dynamic-patch-runtime-cap"]')?.innerText.includes('16 / 16 tokens')`,
    ),
    "interrupted patch write resets to baseline after offline restart",
  );
  await offlinePage.evaluate(`document.querySelector('[data-testid="dynamic-patch-events"]')?.closest('details')?.setAttribute('open', '')`);
  await waitFor(
    () => offlinePage.evaluate(
      `document.querySelector('[data-testid="dynamic-patch-events"]')?.innerText
        .includes('interrupted-activation-reset-to-baseline')`,
    ),
    "interrupted patch recovery evidence is rendered",
  );
  const interruptedPatchRecovery = await offlinePage.evaluate(`({
    active: document.querySelector('[data-testid="dynamic-patch-active"]')?.innerText || '',
    events: document.querySelector('[data-testid="dynamic-patch-events"]')?.innerText || ''
  })`);
  assert.match(interruptedPatchRecovery.active, /none — immutable baseline/);
  assert.match(interruptedPatchRecovery.events, /Recovered to baseline/);
  assert.match(interruptedPatchRecovery.events, /interrupted-activation-reset-to-baseline/);

  await offlinePage.evaluate(`(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('archon-dynamic-patching-v01', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction(['state', 'patches'], 'readwrite');
    const stateStore = tx.objectStore('state');
    const patchStore = tx.objectStore('patches');
    const stateRequest = stateStore.get('runtime');
    const patchRequest = patchStore.get('dpv01-runtime-cap-8');
    await Promise.all([
      new Promise((resolve, reject) => {
        stateRequest.onsuccess = () => {
          const state = stateRequest.result;
          state.activePatchId = 'dpv01-runtime-cap-8';
          state.pendingPatchId = null;
          state.approvedPatchIds = [];
          stateStore.put(state);
          resolve();
        };
        stateRequest.onerror = () => reject(stateRequest.error);
      }),
      new Promise((resolve, reject) => {
        patchRequest.onsuccess = () => {
          const record = patchRequest.result;
          const pkg = JSON.parse(record.packageText);
          pkg.payload.maxGeneratedTokens = 7;
          record.packageText = JSON.stringify(pkg);
          patchStore.put(record);
          resolve();
        };
        patchRequest.onerror = () => reject(patchRequest.error);
      }),
    ]);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
  })()`);
  await reloadAndWaitForLoad(offlinePage, "offline corrupted saved-patch recovery reload");
  await waitFor(
    () => offlinePage.evaluate(`(() => {
      const active = document.querySelector('[data-testid="dynamic-patch-active"]')?.innerText || '';
      const status = document.querySelector('[data-testid="dynamic-patch-status"]')?.innerText || '';
      const cap = document.querySelector('[data-testid="dynamic-patch-runtime-cap"]')?.innerText || '';
      return active.includes('none — immutable baseline') &&
        status.includes('failed revalidation') &&
        cap.includes('16 / 16 tokens');
    })()`),
    "corrupted persisted patch is rejected and baseline restored offline",
  );
  await offlinePage.evaluate(`document.querySelector('[data-testid="dynamic-patch-events"]')?.closest('details')?.setAttribute('open', '')`);
  const corruptedStoredPatchRecovery = await offlinePage.evaluate(`({
    active: document.querySelector('[data-testid="dynamic-patch-active"]')?.innerText || '',
    status: document.querySelector('[data-testid="dynamic-patch-status"]')?.innerText || '',
    events: document.querySelector('[data-testid="dynamic-patch-events"]')?.innerText || ''
  })`);
  assert.match(corruptedStoredPatchRecovery.events, /saved-patch-failed-integrity-or-compatibility/);
  await loadSavedAndCompare(offlinePage);
  const efficiencyUserCancellation = await stopEfficiencyWithMockedWorker(
    offlinePage,
    "user",
  );
  await loadSavedAndCompare(offlinePage);
  const efficiencyBackgroundStop = await stopEfficiencyWithMockedWorker(
    offlinePage,
    "hidden",
  );
  await offlinePage.send("Page.navigate", { url: new URL("/legal/", baseUrl).href });
  const offlineLegalPage = await waitFor(
    () => offlinePage.evaluate(`(() => {
      if (location.pathname !== '/legal/' || !document.querySelector('#main')) return null;
      const text = document.body.innerText || '';
      return {
        path: location.pathname,
        title: document.title,
        disclosureVisible: text.includes('Research scope, privacy, and license') &&
          text.includes('Archon makes no zero-knowledge, zero-logging, no-tracking, or universal offline guarantee.'),
        workerControlled: Boolean(navigator.serviceWorker?.controller),
        online: navigator.onLine,
        width: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth
      };
    })()`),
    "offline legal disclosure route from the precached static page",
  );
  assert.equal(offlineLegalPage.disclosureVisible, true);
  assert.equal(offlineLegalPage.workerControlled, true);
  assert.equal(offlineLegalPage.online, false);
  assert.ok(offlineLegalPage.width <= offlineLegalPage.viewportWidth + 1);

  const mathEfficiencyUrl = new URL("/math/#efficiency-standard", baseUrl).href;
  const { page: mathEfficiencyPage, targetId: mathEfficiencyTarget } = await newPage({
    url: mathEfficiencyUrl,
    width: 390,
  });
  await waitFor(
    () => mathEfficiencyPage.evaluate(`document.readyState === "complete" &&
      location.hash === "#efficiency-standard" &&
      Boolean(document.querySelector("#efficiency-standard"))`),
    "JavaScript Math page loaded directly at the efficiency-standard anchor",
  );
  const mathEfficiencyDeepLinkAudit = await waitFor(
    () => mathEfficiencyPage.evaluate(`(() => {
      const card = document.querySelector('#efficiency-standard');
      const disclosure = card?.closest('details');
      return card && disclosure?.open && document.activeElement === card
        ? { hash: location.hash, title: card.querySelector('h2')?.textContent?.trim() ?? '' }
        : null;
    })()`),
    "Math efficiency-standard deep link opens and focuses the collapsed section",
  );
  assert.equal(mathEfficiencyDeepLinkAudit.hash, "#efficiency-standard");
  assert.equal(mathEfficiencyDeepLinkAudit.title, "How much energy buys a correct answer?");
  await browser.send("Target.closeTarget", { targetId: mathEfficiencyTarget });
  mathEfficiencyPage.close();

  console.log(
    JSON.stringify(
      {
        status: "passed",
        browser: browserInfo.Browser,
        routeCount: routeVisualSpecs.length,
        routeViewportAuditCount: routeVisualAudits.length,
        noJavaScriptHomepageVerified: true,
        phoneLandscapeAudit: {
          viewportWidth: landscapeAudit.viewportWidth,
          viewportHeight: landscapeAudit.viewportHeight,
          overflow: landscapeAudit.pageWidth > landscapeAudit.viewportWidth ||
            landscapeAudit.bodyWidth > landscapeAudit.viewportWidth,
        },
        homepageWidthAuditCount: homepageWidthAudits.length,
        firstLoad: {
          totalTransferredBytes: initialTransfer,
          javascriptTransferredBytes: initialJsTransfer,
          resourceCount: initialResources.length,
          lazyModuleStatesAfterScroll: lazyModulesAfterScroll,
        },
        buildInfo: pwaMetadata.buildInfo,
        mathEfficiencyDeepLink: mathEfficiencyDeepLinkAudit,
        publicModelBundleChecks: pwaMetadata.modelBundleChecks,
        accessibilitySettings: {
          accessibleName: accessibilityName,
          themeNames: accessibilityControls.themeNames,
          themeTargetHeights: accessibilityControls.themeTargetHeights,
          escapeRestoredFocus: accessibilityEscape,
        },
        offline: {
          cachedAssetCount: cacheSummary.cachedAssetCount,
          modelWeightsCached: cacheSummary.weightFilesCached,
          freshTabOffline: offlineInitialState.online === false,
          offlineHomepageInference: {
            completed: offlineHomepageInference.online === false &&
              offlineHomepageInference.error === "" &&
              offlineHomepageInference.text.length > 0,
            outputCharacters: offlineHomepageInference.text.length,
            modelDigest: offlineHomepageInference.digest,
          },
          efficiencyLab: offlineEfficiencyLab,
          efficiencyInterruptions: [
            efficiencyUserCancellation,
            efficiencyBackgroundStop,
          ],
          rollbackRestoredBaseline: offlineRollbackState.active.includes("none — immutable baseline") &&
            offlineRollbackState.cap.includes("16 / 16 tokens") &&
            !offlineRollbackState.error,
          rollbackClickCount: offlineRollbackClickCount,
          corruptSavedModelRejected: Boolean(corruptRecoveryFailure.error) &&
            corruptRecoveryFailure.compareDisabled &&
            corruptRecoveryFailure.terminationCalls > 0,
          recoveredComparisonCompleted: Boolean(corruptRecoverySuccess.reference) &&
            Boolean(corruptRecoverySuccess.experimental8bit),
          legalRoute: {
            visible: offlineLegalPage.disclosureVisible,
            serviceWorkerControlled: offlineLegalPage.workerControlled,
            online: offlineLegalPage.online,
          },
        },
        physicalIphone: "not tested",
      },
      null,
      2,
    ),
  );
  if (staticMathTarget) {
    await browser.send("Target.closeTarget", { targetId: staticMathTarget });
    staticMathPage?.close();
  }
  await browser.send("Target.closeTarget", { targetId: offlineTarget });
  offlinePage.close();
} catch (error) {
  if (error?.code === "ARCHON_MATH_ONLY_COMPLETE") {
    // The focused math-browser run finished; let the shared cleanup run.
  } else {
    console.error(chromeStderr.slice(-4000));
    throw error;
  }
} finally {
  browser.close();
  if (chrome.exitCode === null && chrome.signalCode === null) {
    await new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        if (chrome.exitCode === null && chrome.signalCode === null) {
          try {
            chrome.kill("SIGKILL");
          } catch {
            // Chromium may exit between the state check and signal.
          }
        }
        finish();
      }, 5_000);
      chrome.once("exit", finish);
      try {
        chrome.kill("SIGTERM");
      } catch {
        finish();
      }
      if (chrome.exitCode !== null || chrome.signalCode !== null) finish();
    });
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await rm(profile, { recursive: true, force: true });
      break;
    } catch (error) {
      if (error?.code !== "ENOTEMPTY" || attempt === 4) throw error;
      await sleep(100);
    }
  }
}

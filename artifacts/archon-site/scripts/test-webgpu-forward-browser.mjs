import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const previewUrl = process.env.ARCHON_WEBGPU_PREVIEW_URL || "http://127.0.0.1:80/labs/#webgpu-forward-lab";
const extraBrowserArgs = (process.env.ARCHON_WEBGPU_CHROME_ARGS || "")
  .split(/\s+/)
  .filter(Boolean);
const profile = await mkdtemp(path.join(os.tmpdir(), "archon-webgpu-browser-"));
const chrome = spawn(
  chromiumPath,
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--enable-unsafe-webgpu",
    "--remote-allow-origins=*",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    ...extraBrowserArgs,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);
let stderr = "";
chrome.stderr.setEncoding("utf8");
chrome.stderr.on("data", (chunk) => {
  stderr += chunk;
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(fn, description, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      last = await fn();
      if (last) return last;
    } catch {
      // The browser endpoint may still be starting.
    }
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${description}; last=${JSON.stringify(last)}`);
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} from Chromium endpoint.`);
  return response.json();
}

class Cdp {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("DevTools WebSocket timed out.")), 10_000);
      this.socket.addEventListener("open", () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
      this.socket.addEventListener("error", () => {
        clearTimeout(timer);
        reject(new Error("DevTools WebSocket failed."));
      }, { once: true });
    });
    this.socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id === undefined) {
        this.events.push(message);
        return;
      }
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result ?? {});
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

let browser;
let page;
try {
  const debugPort = await waitFor(() => {
    const match = stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
    return match?.[1] ? Number(match[1]) : null;
  }, "Chromium remote-debugging port");
  const debugBase = `http://127.0.0.1:${debugPort}`;
  const browserInfo = await waitFor(
    () => getJson(`${debugBase}/json/version`),
    "Chromium debugger",
  );
  browser = new Cdp(browserInfo.webSocketDebuggerUrl);
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
  const target = await waitFor(async () => {
    const targets = await getJson(`${debugBase}/json/list`);
    return targets.find((entry) => entry.id === targetId);
  }, "browser page target");
  page = new Cdp(target.webSocketDebuggerUrl);
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Network.enable");
  await page.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await page.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await page.send("Page.navigate", { url: previewUrl });
  await waitFor(
    () => page.evaluate(`Boolean(document.querySelector('[data-testid="button-run-webgpu-forward"]'))`),
    "responsive Device Lab and WebGPU test control",
  );

  const initial = await page.evaluate(`(() => ({
    viewportWidth: innerWidth,
    viewportHeight: innerHeight,
    documentWidth: document.documentElement.scrollWidth,
    section: document.querySelector('[data-testid="webgpu-forward-lab"]')?.id ?? null,
    sectionTop: document.querySelector('[data-testid="webgpu-forward-lab"]')?.getBoundingClientRect().top ?? null,
    stickyClearance: (() => {
      const header = document.querySelector('.labs-site-header')?.getBoundingClientRect().height ?? 0;
      const nav = document.querySelector('[aria-label="Device Lab sections"]')?.getBoundingClientRect().height ?? 0;
      const target = document.querySelector('[data-testid="webgpu-forward-lab"]')?.getBoundingClientRect().top ?? -1;
      return target - header - nav;
    })(),
    disclaimer: document.querySelector('[data-testid="webgpu-forward-disclaimer"]')?.innerText ?? null,
    promptLabel: document.querySelector('label[for="webgpu-forward-prompt"]')?.innerText ?? null,
    runName: document.querySelector('[data-testid="button-run-webgpu-forward"]')?.innerText ?? null
  }))()`);
  assert.equal(initial.section, "webgpu-forward-lab");
  assert.ok(initial.documentWidth <= initial.viewportWidth, "Labs section should fit a mobile viewport.");
  assert.ok(initial.sectionTop >= 0 && initial.sectionTop < initial.viewportHeight, "Direct WebGPU hash load should scroll the target into view.");
  assert.ok(initial.stickyClearance >= 0, "Direct hash navigation should leave the target below the sticky header and section navigation.");
  assert.match(initial.disclaimer, /CPU reference retained/);
  assert.match(initial.promptLabel, /512 UTF-8 bytes/);

  await page.evaluate(`document.querySelector('[data-testid="button-run-webgpu-forward"]').click()`);
  await waitFor(
    async () => {
      const state = await page.evaluate(`(() => ({
        complete: Boolean(document.querySelector('[data-testid="result-webgpu-forward"]')),
        failed: Boolean(document.querySelector('[data-testid="error-webgpu-forward"]'))
      }))()`);
      return state.complete || state.failed ? state : null;
    },
    "local CPU fallback or verified WebGPU completion",
    240_000,
  );

  const errorText = await page.evaluate(
    `document.querySelector('[data-testid="error-webgpu-forward"]')?.innerText ?? ''`,
  );
  assert.equal(errorText, "", `WebGPU verification UI reported an error: ${errorText}`);
  const summary = await page.evaluate(`(() => {
    const result = document.querySelector('[data-testid="result-webgpu-forward"]');
    const text = result?.innerText ?? '';
    const rows = [...result.querySelectorAll('[data-testid^="webgpu-synthetic-row-"]')].map((row) => row.innerText);
    return {
      adapterText: result.querySelector('[aria-labelledby="webgpu-adapter-title"]')?.innerText ?? '',
      modelText: result.querySelector('[aria-labelledby="webgpu-model-results-title"]')?.innerText ?? '',
      modelCards: [...result.querySelectorAll('[data-testid^="webgpu-model-"]')].map((card) => card.innerText),
      syntheticRows: rows,
      forcedChunking: {
        status: result.querySelector('[data-testid="webgpu-forced-chunking"] h4')?.innerText ?? '',
        f32: result.querySelector('[data-testid="webgpu-forced-f32"]')?.innerText ?? '',
        f32Bytes: result.querySelector('[data-testid="webgpu-forced-f32-bytes"]')?.innerText ?? '',
        int8: result.querySelector('[data-testid="webgpu-forced-int8"]')?.innerText ?? '',
        int8Bytes: result.querySelector('[data-testid="webgpu-forced-int8-bytes"]')?.innerText ?? '',
      },
      syntheticStatuses: [...result.querySelectorAll('[data-testid^="webgpu-synthetic-row-"]')].map((row) => {
        const cells = [...row.querySelectorAll('td')].map((cell) => cell.innerText);
        return { f32: cells[0] ?? '', int8: cells[4] ?? '' };
      }),
      containsAccuracyDisclaimer: text.includes('Accuracy was not scored'),
      containsNoEnergyOrDeviceClaim: document.body.innerText.includes('not a speedup measure')
    };
  })()`);
  assert.match(summary.adapterText, /Adapter and execution status/);
  assert.match(summary.modelText, /94,528 parameters/);
  assert.equal(summary.syntheticRows.length, 11);
  assert.equal(summary.containsAccuracyDisclaimer, true);
  assert.equal(summary.containsNoEnergyOrDeviceClaim, true);
  if (summary.adapterText.includes("Available · browser returned a device")) {
    assert.equal(summary.modelCards.length, 2);
    assert.ok(summary.modelCards.every((card) => card.includes("actual-dispatch-parity-passed")), "Both public model paths should report real dispatch and projection parity.");
    assert.ok(summary.syntheticStatuses.every((row) => row.f32.startsWith("passed") && row.int8.startsWith("passed")), "All synthetic F32 and INT8 rows, including scalar tails, should pass the CPU tolerance.");
    assert.match(summary.forcedChunking.status, /passed/);
    assert.match(summary.forcedChunking.f32, /^5 · parity passed/);
    assert.match(summary.forcedChunking.int8, /^2 · parity passed/);
    assert.match(summary.forcedChunking.f32Bytes, /112 bytes/);
    assert.match(summary.forcedChunking.int8Bytes, /128 bytes/);
  } else {
    assert.match(summary.adapterText, /Unavailable · no GPU dispatch claimed/);
    assert.match(summary.forcedChunking.status, /unavailable/);
  }

  const browserErrors = page.events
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
  assert.deepEqual(browserErrors, [], "No browser console or uncaught errors expected.");

  console.log(JSON.stringify({
    browser: browserInfo.Browser,
    url: previewUrl,
    softwareAdapterForced: extraBrowserArgs.includes("--use-angle=swiftshader"),
    mobileViewport: `${initial.viewportWidth}px`,
    documentWidth: initial.documentWidth,
    stickyClearance: initial.stickyClearance,
    initialAccessChecks: {
      labeledPrompt: Boolean(initial.promptLabel),
      runButtonName: initial.runName,
      disclaimerVisible: Boolean(initial.disclaimer),
    },
    adapter: summary.adapterText,
    model: summary.modelText,
    syntheticLadder: summary.syntheticRows,
    forcedChunking: summary.forcedChunking,
    browserErrors,
    note: "The test reports unavailable devices as such. If softwareAdapterForced is true, dispatches were through the requested software SwiftShader adapter, not a physical GPU. No iPhone, energy, battery, or accuracy claim is inferred.",
  }, null, 2));
} catch (error) {
  console.error(stderr.slice(-3000));
  throw error;
} finally {
  page?.close();
  browser?.close();
  if (chrome.exitCode === null && chrome.signalCode === null) {
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        try {
          chrome.kill("SIGKILL");
        } catch {
          // Process may already have exited.
        }
      }, 5_000);
      chrome.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
      try {
        chrome.kill("SIGTERM");
      } catch {
        clearTimeout(timer);
        resolve();
      }
    });
  }
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 200,
  });
}

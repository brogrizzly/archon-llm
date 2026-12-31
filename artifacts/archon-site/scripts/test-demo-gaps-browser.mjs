import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

// Public demo cases the earlier audit did not exercise. Runs the public browser
// pilot on its own verified files; it trains nothing and measures no hardware.
const models = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/models");
const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const baseUrl = (process.env.ARCHON_PREVIEW_URL || "http://127.0.0.1:80").replace(/\/+$/, "");
const profile = await mkdtemp(path.join(os.tmpdir(), "archon-demo-gaps-"));
const chrome = spawn(
  chromiumPath,
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--disable-background-networking",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-allow-origins=*",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"], detached: true },
);

let stderr = "";
chrome.stderr.setEncoding("utf8");
chrome.stderr.on("data", (chunk) => { stderr += chunk; });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(fn, description, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    try {
      last = await fn();
      if (last) return last;
    } catch {
      // The browser or page may still be starting.
    }
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${description}; last=${JSON.stringify(last)}`);
}

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

class CdpPage {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.sequence = 0;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error("DevTools WebSocket timed out.")), 10_000);
      this.socket.addEventListener("open", () => {
        clearTimeout(timeout);
        resolve();
      }, { once: true });
      this.socket.addEventListener("error", () => {
        clearTimeout(timeout);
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
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result?.value;
  }

  close() {
    this.socket.close();
  }
}

function browserErrors(page) {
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

async function navigate(page, url) {
  const eventStart = page.events.length;
  const result = await page.send("Page.navigate", { url });
  if (result.loaderId) {
    await waitFor(
      () => page.events.slice(eventStart).some((event) => event.method === "Page.loadEventFired"),
      `load of ${url}`,
    );
  } else {
    await waitFor(
      () => page.evaluate(`location.href === ${JSON.stringify(url)}`),
      `same-document navigation to ${url}`,
    );
  }
}

let browserPage;
try {
  const debugPort = await waitFor(() => {
    const match = stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
    return match ? Number(match[1]) : null;
  }, "Chromium DevTools endpoint");
  const browserInfo = await waitFor(
    () => json(`http://127.0.0.1:${debugPort}/json/version`),
    "Chromium debugger",
  );
  const browser = new CdpPage(browserInfo.webSocketDebuggerUrl);
  const target = await browser.send("Target.createTarget", { url: "about:blank" });
  const targetInfo = await waitFor(async () => {
    const pages = await json(`http://127.0.0.1:${debugPort}/json/list`);
    return pages.find((page) => page.id === target.targetId);
  }, "browser page target");
  browserPage = new CdpPage(targetInfo.webSocketDebuggerUrl);
  await browserPage.send("Page.enable");
  await browserPage.send("Runtime.enable");
  await browserPage.send("Log.enable");
  await browserPage.send("Network.enable");

  await navigate(browserPage, new URL("/labs/#offline-model-lab", baseUrl).href);
  const run = (expression) => browserPage.evaluate(expression);
  const exists = (selector) => run(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
  const click = (testId) => run(`document.querySelector('[data-testid="${testId}"]').click()`);
  const disabled = (testId) => run(`document.querySelector('[data-testid="${testId}"]').disabled`);
  await waitFor(() => exists('[data-testid="input-g4lo-reference-file"]'), "model file inputs");
  await browserPage.send("DOM.enable");
  for (const [testId, file] of [
    ["input-g4lo-reference-file", "archon-bpe-reference-f32.safetensors"],
    ["input-g4lo-quantized-file", "archon-bpe-experimental-int8-rowwise.safetensors"],
  ]) {
    const { root } = await browserPage.send("DOM.getDocument", { depth: -1, pierce: true });
    const { nodeId } = await browserPage.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: `[data-testid="${testId}"]`,
    });
    await browserPage.send("DOM.setFileInputFiles", { files: [path.join(models, file)], nodeId });
  }
  await waitFor(async () => !(await disabled("button-g4lo-load-models")), "both files selected");
  await click("button-g4lo-load-models");
  await waitFor(
    () => run(`document.querySelector('[data-testid="model-files-status"]')?.innerText.toLowerCase().includes('loaded for this session')`),
    "public bundles verified and loaded",
    120_000,
  );
  const inferenceStart = browserPage.events.length;

  // Chat: empty, whitespace and byte-limit edges must not send anything.
  await click("button-chat-open");
  await waitFor(() => exists('[data-testid="input-chat-prompt"]'), "chat panel");
  const type = async (value) => {
    await run(`(() => {
      const input = document.querySelector('[data-testid="input-chat-prompt"]');
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await sleep(150);
  };
  const messageCount = () => run(`document.querySelectorAll('.archon-chat-message').length`);
  const submitForm = () => run(`document.querySelector('[data-testid="input-chat-prompt"]').closest('form').requestSubmit()`);
  const chatCases = [];
  for (const [name, value, sendable] of [
    ["empty", "", false],
    ["whitespace", "   \n ", false],
    ["512 UTF-8 bytes", "\u00e9".repeat(256), true],
    ["514 UTF-8 bytes", "\u00e9".repeat(257), false],
  ]) {
    await type(value);
    const enabled = !(await disabled("button-chat-submit"));
    assert.equal(enabled, sendable, `chat send state for ${name}`);
    if (!sendable) {
      await submitForm();
      await sleep(400);
      assert.equal(await messageCount(), 0, `${name} prompt must not be sent`);
    }
    chatCases.push({ name, sendEnabled: enabled });
  }
  await type("");
  await click("button-chat-close");

  // Benchmark presets the earlier audit skipped, plus the smallest stress run.
  const records = () => run(`[...document.querySelectorAll('[data-testid^="benchmark-record-"]')].map((item) => item.innerText)`);
  const benchmarks = [];
  for (const [mode, expected] of [["quick", 1], ["comparison", 1], ["device-stress", 20]]) {
    await click(`benchmark-mode-${mode}`);
    await sleep(150);
    if (mode === "device-stress") {
      await click("benchmark-count-20");
      await sleep(150);
    }
    const before = (await records()).length;
    await waitFor(async () => !(await disabled("benchmark-start")), `${mode} start enabled`);
    await click("benchmark-start");
    const all = await waitFor(async () => {
      const current = await records();
      return current.length > before && (await exists('[data-testid="benchmark-start"]')) ? current : null;
    }, `${mode} run record`, 240_000);
    assert.equal(all.length, before + 1, `${mode} adds exactly one record`);
    const text = all.find((item) => item.includes(`${expected} / ${expected}`) && /complete/i.test(item));
    assert.ok(text, `${mode} should complete ${expected} / ${expected}: ${all.join("\n---\n").slice(0, 1500)}`);
    benchmarks.push({ mode, completedPairs: `${expected} / ${expected}` });
  }

  const offOrigin = browserPage.events.slice(inferenceStart)
    .filter((event) => event.method === "Network.requestWillBeSent")
    .map((event) => event.params.request)
    .filter((request) => /^https?:/.test(request.url) &&
      (request.method !== "GET" || new URL(request.url).origin !== new URL(baseUrl).origin));
  assert.deepEqual(offOrigin.map((request) => request.url), [], "no uploads or off-origin requests");
  assert.deepEqual(browserErrors(browserPage), []);
  console.log(JSON.stringify({ chatCases, benchmarks, offOriginRequests: 0, physicalIphone: "not tested" }, null, 2));
} finally {
  browserPage?.close();
  const exited = new Promise((resolve) => chrome.once("exit", resolve));
  try {
    process.kill(-chrome.pid, "SIGTERM");
  } catch {
    chrome.kill("SIGTERM");
  }
  if (chrome.exitCode === null) await Promise.race([exited, sleep(5_000)]);
  await rm(profile, { recursive: true, force: true });
}

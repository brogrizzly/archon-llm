import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const previewUrl = (process.env.ARCHON_PREVIEW_URL || "http://127.0.0.1:22435").replace(/\/+$/, "");
const profile = await mkdtemp(path.join(os.tmpdir(), "archon-jan01-browser-"));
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

let stderr = "";
let socket;
let sequence = 0;
const pending = new Map();
const pageErrors = [];
const modelRequests = [];
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(check, label, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const value = await check();
      if (value) return value;
    } catch {}
    await pause(50);
  }
  throw new Error(`Timed out waiting for ${label}. ${stderr}`);
}

try {
  chrome.stderr.setEncoding("utf8");
  chrome.stderr.on("data", (chunk) => { stderr += chunk; });
  const debugPort = await waitFor(async () => {
    try {
      return Number((await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]);
    } catch {
      return null;
    }
  }, "Chromium DevTools");
  const target = await waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
    return response.ok ? (await response.json()).find((item) => item.type === "page") : null;
  }, "Chromium page");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data));
    if (message.method === "Runtime.exceptionThrown") {
      pageErrors.push(message.params.exceptionDetails?.text ?? "browser exception");
    }
    if (message.method === "Network.requestWillBeSent") {
      const url = message.params.request?.url ?? "";
      if (/(?:\.safetensors|\.pt|\.pth|\/api\/archon\/demo)/i.test(url)) modelRequests.push(url);
    }
    const resolve = pending.get(message.id);
    if (resolve) {
      pending.delete(message.id);
      if (message.error) resolve.reject(new Error(message.error.message));
      else resolve.resolve(message.result ?? {});
    }
  });

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result?.value;
  };
  const setViewport = (width, height) => send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 600,
    screenWidth: width,
    screenHeight: height,
  });
  const navigate = async (route) => {
    const targetPath = new URL(route, `${previewUrl}/`).pathname;
    await send("Page.navigate", { url: `${previewUrl}${route}` });
    await waitFor(
      () => evaluate(`location.pathname === ${JSON.stringify(targetPath)} && document.readyState === "complete" && Boolean(document.querySelector("main"))`),
      `${targetPath} route`,
    );
    await pause(160);
  };
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setBypassServiceWorker", { bypass: true });

  const imageUrl = new URL("/images/archon-2027-01-01-boundaries-governance.png", `${previewUrl}/`);
  const imageResponse = await fetch(imageUrl);
  assert.equal(imageResponse.status, 200, "approved infographic returns HTTP 200");
  assert.match(imageResponse.headers.get("content-type") ?? "", /^image\/png\b/i);
  const servedImage = Buffer.from(await imageResponse.arrayBuffer());
  assert.equal(servedImage.length, 2_889_023, "served PNG preserves the approved byte count");
  assert.equal(
    createHash("sha256").update(servedImage).digest("hex"),
    "fa99e4e678e2af682646aba684ce20b8b34c45ea5d551ee2568288fb845c3638",
    "HTTP-served PNG preserves the approved bytes",
  );

  const checked = [];
  for (const [width, height] of [[390, 844], [1280, 900]]) {
    await setViewport(width, height);
    await navigate("/");
    await evaluate(`document.querySelector('[data-testid="img-january-01-governance"]')?.scrollIntoView({block:"center"})`);
    await waitFor(
      () => evaluate(`document.querySelector('[data-testid="img-january-01-governance"]')?.naturalWidth === 1536`),
      `${width}px infographic decode`,
    );
    const home = await evaluate(`(() => {
      const card = document.querySelector('[data-testid="january-01-governance"]');
      const image = card?.querySelector('img');
      const action = document.querySelector(".portal-home-actions a");
      const dec31 = document.querySelector("#december-31-portal-validation");
      const overflow = [card, ...(card ? [...card.querySelectorAll("*")] : [])]
        .filter((element) => {
          if (!element || element.closest("details:not([open])")) return false;
          const rect = element.getBoundingClientRect();
          if (rect.right <= innerWidth + 1 && rect.left >= -1) return false;
          let parent = element.parentElement;
          while (parent && parent !== card) {
            if (["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(parent).overflowX)) return false;
            parent = parent.parentElement;
          }
          return true;
        }).map((element) => ({tag:element.tagName,id:element.id,right:Math.round(element.getBoundingClientRect().right)}));
      return {
        title: card?.querySelector("h2")?.textContent.trim(),
        imageAlt: image?.alt,
        imageWidth: image?.naturalWidth,
        imageHeight: image?.naturalHeight,
        imageRenderedWidth: image?.getBoundingClientRect().width,
        viewport: document.documentElement.clientWidth,
        documentScrollWidth: document.documentElement.scrollWidth,
        homeOrder: Boolean(action && card && dec31 && action.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING && card.compareDocumentPosition(dec31) & Node.DOCUMENT_POSITION_FOLLOWING),
        researchHref: card?.querySelector('[data-testid="link-january-01-research"]')?.getAttribute("href"),
        evidenceHref: card?.querySelector('[data-testid="link-january-01-evidence"]')?.getAttribute("href"),
        hasTextEquivalent: card?.querySelector("details")?.textContent.includes("95/95"),
        hasFreshReproduction: card?.querySelector("details")?.textContent.includes("20270101T185039Z-3711"),
        hasSupervisionCorrection: card?.querySelector("details")?.textContent.includes("R3 already used"),
        overflow
      };
    })()`);
    assert.equal(home.title, "Boundaries & Governance", `${width}px Home title`);
    assert.match(home.imageAlt, /C64 pixel-art infographic/);
    assert.equal(home.imageWidth, 1536);
    assert.equal(home.imageHeight, 1024);
    assert.ok(home.imageRenderedWidth <= width, `${width}px infographic fits the viewport`);
    assert.ok(home.documentScrollWidth <= width + 1, `${width}px Home has no horizontal page overflow`);
    assert.deepEqual(home.overflow, [], `${width}px governance card has no uncontained overflow`);
    assert.equal(home.homeOrder, true, `${width}px local demo action precedes Jan 1 and Dec 31 remains after it`);
    assert.equal(home.researchHref, "/research/#january-01-governance-record");
    assert.equal(home.evidenceHref, "/evidence/#january-01-governance-record");
    assert.equal(home.hasTextEquivalent, true);
    assert.equal(home.hasFreshReproduction, true);
    assert.equal(home.hasSupervisionCorrection, true);

    for (const [route, selector, expectedText] of [
      ["/research/", "#january-01-masked-supervision", "ignore_index=-100"],
      ["/evidence/", "#january-01-governance-record", "20270101T185039Z-3711"],
      ["/math/", "#january-01-masked-supervision", "48 - 16 = 32"],
    ]) {
      await navigate(route);
      const page = await evaluate(`(() => {
        const main = document.querySelector("main");
        return {
          present: Boolean(document.querySelector(${JSON.stringify(selector)})),
          text: main?.textContent ?? "",
          width: document.documentElement.scrollWidth,
          viewport: document.documentElement.clientWidth,
          checkpoint: document.querySelector('[data-testid="link-jan01-github-index"]')?.getAttribute("href")
        };
      })()`);
      assert.equal(page.present, true, `${width}px ${route} includes its dated record`);
      assert.ok(page.text.includes(expectedText), `${width}px ${route} includes ${expectedText}`);
      assert.ok(page.width <= page.viewport + 1, `${width}px ${route} has no horizontal overflow`);
      assert.equal(
        page.checkpoint,
        "https://github.com/brogrizzly/archon-llm/blob/ef986ba93cf7e97b4e79ec3c160eca4613b414e6/docs/research/2027-01-01-boundaries-and-governance-index.md",
        `${width}px ${route} links to the pinned GitHub source`,
      );
    }
    checked.push(`${width}px`);
  }

  assert.deepEqual(pageErrors, [], `browser errors: ${JSON.stringify(pageErrors)}`);
  assert.deepEqual(modelRequests, [], "the page must not automatically request model weights or inference");
  console.log(
    `January 1 browser checks passed at ${checked.join(" and ")}: PNG HTTP 200/image/png, 1536×1024 render, responsive overflow, Home order, Research/Evidence/Math links; automatic model requests ${modelRequests.length}.`,
  );
} finally {
  if (socket && socket.readyState === WebSocket.OPEN) socket.close();
  if (chrome.pid && chrome.exitCode === null && chrome.signalCode === null) {
    try {
      process.kill(process.platform === "win32" ? chrome.pid : -chrome.pid, "SIGTERM");
    } catch {
      chrome.kill("SIGTERM");
    }
    const waitForClose = () =>
      chrome.exitCode !== null || chrome.signalCode !== null
        ? Promise.resolve(true)
        : new Promise((resolve) => chrome.once("close", () => resolve(true)));
    const stopped = await Promise.race([
      waitForClose(),
      new Promise((resolve) => setTimeout(() => resolve(false), 3_000)),
    ]);
    if (!stopped) {
      try {
        process.kill(process.platform === "win32" ? chrome.pid : -chrome.pid, "SIGKILL");
      } catch {
        chrome.kill("SIGKILL");
      }
      await Promise.race([
        waitForClose(),
        new Promise((resolve) => setTimeout(resolve, 1_000)),
      ]);
    }
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

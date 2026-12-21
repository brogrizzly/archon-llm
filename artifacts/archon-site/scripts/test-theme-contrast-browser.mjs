import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const previewUrl = (process.env.ARCHON_PREVIEW_URL || "http://127.0.0.1:80").replace(/\/+$/, "");
const profile = await mkdtemp(path.join(os.tmpdir(), "archon-theme-contrast-"));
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
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(readiness, description, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const value = await readiness();
      if (value) return value;
    } catch {
      // Chromium may still be starting or navigating.
    }
    await sleep(50);
  }
  throw new Error(`Timed out waiting for ${description}. ${chromeStderr}`);
}

let socket;
let sequence = 0;
const pending = new Map();
try {
  const debugPort = await waitFor(async () => {
    try {
      return Number((await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]);
    } catch {
      return null;
    }
  }, "Chromium DevTools port");
  const targets = await waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
    if (!response.ok) return null;
    const pages = (await response.json()).filter((target) => target.type === "page");
    return pages[0] ?? null;
  }, "Chromium page target");
  socket = new WebSocket(targets.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data));
    const resolver = pending.get(message.id);
    if (!resolver) return;
    pending.delete(message.id);
    resolver(message);
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++sequence;
      pending.set(id, (message) => {
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result ?? {});
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const response = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (response.exceptionDetails) {
      throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    }
    return response.result?.value;
  };
  const setTheme = async (theme, contrast, scriptsEnabled) => {
    if (scriptsEnabled) {
      await evaluate(
        `(() => { const root = document.documentElement; root.dataset.theme = ${JSON.stringify(theme)}; root.dataset.highContrast = ${JSON.stringify(contrast)}; })()`,
      );
      return;
    }
    await send("DOM.enable");
    const { root } = await send("DOM.getDocument", { depth: 0 });
    const html = await send("DOM.querySelector", { nodeId: root.nodeId, selector: "html" });
    await send("DOM.setAttributeValue", { nodeId: html.nodeId, name: "data-theme", value: theme });
    await send("DOM.setAttributeValue", {
      nodeId: html.nodeId,
      name: "data-high-contrast",
      value: contrast,
    });
  };
  const setViewport = (width, height) =>
    send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 768,
    });

  const routes = [
    ["/", "home"],
    ["/learn/", "learn"],
    ["/evidence/", "evidence"],
    ["/research/", "research alias"],
    ["/labs/", "labs"],
    ["/math/", "math"],
    ["/support/", "support"],
    ["/legal/", "legal"],
  ];
  const themeModes = [
    ["day", "standard"],
    ["day", "high"],
    ["low-glare", "standard"],
    ["low-glare", "high"],
    ["red-relief", "standard"],
    ["red-relief", "high"],
  ];
  const viewportCases = [
    [320, 800, "320 portrait"],
    [375, 812, "375 portrait"],
    [390, 844, "390 portrait"],
    [430, 932, "430 portrait"],
    [768, 900, "768 wide"],
    [1280, 900, "1280 desktop"],
    [844, 390, "844 landscape"],
  ];
  let contrastPairs = 0;
  let viewportChecks = 0;
  let emptyHeadingChecks = 0;
  const observed = [];

  const inspectThemeExpression = `(() => {
    const parse = (value) => {
      const open = value.indexOf("(");
      const close = value.lastIndexOf(")");
      if (open < 0 || close <= open) return null;
      const values = value.slice(open + 1, close).split(",").map((part) => Number.parseFloat(part.trim()));
      return [values[0], values[1], values[2], values.length > 3 ? values[3] : 1];
    };
    const blend = (foreground, background) => {
      const alpha = foreground[3];
      return [
        foreground[0] * alpha + background[0] * (1 - alpha),
        foreground[1] * alpha + background[1] * (1 - alpha),
        foreground[2] * alpha + background[2] * (1 - alpha),
        1,
      ];
    };
    const luminance = ([red, green, blue]) => {
      const linear = [red, green, blue].map((channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    };
    const ratio = (first, second) => {
      const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
      return Number(((values[0] + 0.05) / (values[1] + 0.05)).toFixed(2));
    };
    const opaqueBackground = (element) => {
      let background = [255, 255, 255, 1];
      const chain = [];
      for (let node = element; node && node instanceof Element; node = node.parentElement) chain.push(node);
      for (const node of chain.reverse()) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color && color[3] > 0) background = blend(color, background);
      }
      return background;
    };
    const colorText = (value) => parse(value);
    const pairs = [];
    const add = (label, element) => {
      if (!element || !element.getClientRects().length) return;
      const style = getComputedStyle(element);
      const foreground = colorText(style.color);
      if (!foreground) return;
      pairs.push({
        label,
        foreground: style.color,
        background: style.backgroundColor,
        ratio: ratio(foreground, opaqueBackground(element)),
        text: element.textContent.trim().slice(0, 90),
        element: element.outerHTML.slice(0, 180),
      });
    };
    add("page body", document.body);
    add("main heading", document.querySelector("main h1, #route-reading h1, .static-reader h1"));
    const main = document.querySelector("main");
    add("first main paragraph", main?.querySelector("p"));
    for (const [index, link] of [...document.querySelectorAll("header nav a[href]")].entries()) {
      add("header link " + index, link);
    }
    for (const [index, link] of [...document.querySelectorAll("footer a[href]")].entries()) {
      add("footer link " + index, link);
    }
    const disclaimer = document.querySelector(".why-archon-disclaimer");
    add("homepage disclaimer", disclaimer);
    add("homepage disclaimer text", disclaimer?.querySelector("strong"));
    add("homepage disclaimer paragraph", disclaimer?.querySelector("p"));
    for (const [index, link] of [...document.querySelectorAll(".labs-section-nav a[href], nav[aria-label='Device Lab sections'] a[href]")].entries()) {
      add("Device Lab section link " + index, link);
    }
    for (const [index, note] of [...document.querySelectorAll(".runtime-note")].entries()) {
      add("research/lab notice " + index, note);
    }
    const legalMark = document.querySelector(".legal-page .static-mark");
    add("legal A mark", legalMark);
    add("legal wordmark", document.querySelector(".legal-page .static-wordmark"));
    add("legal accessibility control", document.querySelector(".legal-page .access-link"));
    const emptyHeadings = [...document.querySelectorAll("h2, h3, h4")].filter((heading) => !heading.textContent.trim()).length;
    const width = document.documentElement.clientWidth;
    const scrollWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    const accessControl = document.querySelector("header .accessibility-settings-trigger, header summary.access-link, .legal-page .access-link");
    const accessRect = accessControl?.getBoundingClientRect();
    const skip = document.activeElement?.matches(".static-skip-link, a.sr-only[href='#main']") ? document.activeElement : null;
    const skipRect = skip?.getBoundingClientRect();
    const skipStyle = skip ? getComputedStyle(skip) : null;
    return {
      pairs,
      emptyHeadings,
      width,
      scrollWidth,
      accessSize: accessRect ? [Number(accessRect.width.toFixed(1)), Number(accessRect.height.toFixed(1))] : null,
      skipVisible: Boolean(skipRect && skipStyle && skipRect.width > 0 && skipRect.height > 0 && skipRect.top >= 0 && skipStyle.visibility === "visible"),
    };
  })()`;

  for (const [routePath, routeName] of routes) {
    await setViewport(1280, 900);
    await send("Page.navigate", { url: `${previewUrl}${routePath}` });
    await waitFor(async () => {
      try {
        return await evaluate("document.readyState === 'complete' && Boolean(document.body)");
      } catch {
        return false;
      }
    }, `${routeName} route load`);
    const buildIdentity = await waitFor(
      () => evaluate(`(() => {
        const footer = document.querySelector("footer");
        const identity = footer?.querySelector('[data-build-identity="generated"], [data-testid="footer-build-identity"]');
        const sha = identity?.querySelector("code")?.textContent.trim();
        const link = identity?.querySelector('a[href*="build-info.json"]');
        return sha && /^[a-f0-9]{40}$/.test(sha) && link
          ? {sha, metadataPath: new URL(link.href).pathname}
          : null;
      })()`),
      `${routeName} footer full source/build identity`,
    );
    assert.ok(buildIdentity.metadataPath.endsWith("/build-info.json"), `${routeName}: footer metadata link must resolve to build-info.json`);
    await sleep(120);
    if (routeName === "home") {
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    }

    for (const [theme, contrast] of themeModes) {
      await setTheme(theme, contrast, true);
      await sleep(35);
      const scan = await evaluate(inspectThemeExpression);
      const pairs = scan.pairs;
      for (const pair of pairs) {
        assert.ok(pair.ratio >= 4.5, `${routeName} / ${theme} / contrast=${contrast}: ${pair.label} ${pair.ratio}:1 (${pair.foreground} on ${pair.background})`);
        contrastPairs += 1;
      }
      assert.equal(scan.emptyHeadings, 0, `${routeName} / ${theme}: no empty H2-H4 headings`);
      emptyHeadingChecks += 1;
      if (routeName === "labs" && scan.accessSize) {
        assert.ok(scan.accessSize[0] >= 44 && scan.accessSize[1] >= 44, `${theme}: Aa Access hit area must be at least 44px`);
      }
      observed.push({ route: routeName, theme, contrast, sampledTextPairs: pairs.length });
    }
    if (routeName === "home") {
      const skip = await evaluate(inspectThemeExpression);
      assert.ok(skip.skipVisible, "Keyboard Tab must reveal the homepage skip link.");
    }

    for (const [width, height, label] of viewportCases) {
      await setViewport(width, height);
      await sleep(25);
      const dimensions = await evaluate(`({width:document.documentElement.clientWidth, scrollWidth:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)})`);
      assert.ok(
        dimensions.scrollWidth <= dimensions.width + 1,
        `${routeName} / ${label}: horizontal overflow ${dimensions.scrollWidth}px > ${dimensions.width}px`,
      );
      viewportChecks += 1;
    }

    if (routeName === "home") {
      await setViewport(390, 844);
      const demoResult = await evaluate(`(() => {
        const link = document.querySelector('.portal-home-actions a[href*="use-archon"], a[href="#use-archon"]');
        const target = document.getElementById("use-archon");
        if (!link || !target) return false;
        link.click();
        return window.location.hash.includes("use-archon") && target.isConnected;
      })()`);
      assert.equal(demoResult, true, "Homepage local-demo action must still resolve to its existing target.");
    }
  }

  let noJavaScriptChecks = 0;
  await send("Emulation.setScriptExecutionDisabled", { value: true });
  for (const [routePath, routeName] of routes) {
    await setViewport(390, 844);
    await send("Page.navigate", { url: `${previewUrl}${routePath}` });
    await waitFor(async () => {
      try {
        return await evaluate("document.readyState === 'complete' && Boolean(document.body)");
      } catch {
        return false;
      }
    }, `${routeName} no-JavaScript route load`);
    const noJsBuildIdentity = await evaluate(`(() => {
      const footer = document.querySelector("footer");
      const identity = footer?.querySelector('[data-build-identity="generated"]');
      const sha = identity?.querySelector("code")?.textContent.trim();
      const link = identity?.querySelector('a[href*="build-info.json"]');
      return sha && /^[a-f0-9]{40}$/.test(sha) && link
        ? {sha, metadataPath: new URL(link.href).pathname}
        : null;
    })()`);
    assert.ok(noJsBuildIdentity, `${routeName} no-JavaScript: static footer must expose full build metadata.`);
    assert.ok(noJsBuildIdentity.metadataPath.endsWith("/build-info.json"), `${routeName} no-JavaScript: metadata link must resolve to build-info.json`);
    for (const [theme, contrast] of themeModes) {
      await setTheme(theme, contrast, false);
      const scan = await evaluate(inspectThemeExpression);
      for (const pair of scan.pairs) {
        assert.ok(pair.ratio >= 4.5, `${routeName} no-JavaScript / ${theme} / contrast=${contrast}: ${pair.label} ${pair.ratio}:1 (${pair.foreground} on ${pair.background}); ${pair.text}; ${pair.element}`);
        contrastPairs += 1;
      }
      assert.equal(scan.emptyHeadings, 0, `${routeName} no-JavaScript / ${theme}: no empty H2-H4 headings`);
      emptyHeadingChecks += 1;
      noJavaScriptChecks += 1;
    }
  }
  await send("Emulation.setScriptExecutionDisabled", { value: false });

  console.log(
    `Theme contrast/browser checks passed: ${contrastPairs} WCAG AA text pairs, ${viewportChecks} route/viewport overflow checks, ${emptyHeadingChecks} route/theme empty-heading checks, ${noJavaScriptChecks} no-JavaScript theme-route states.`,
  );
  console.log(JSON.stringify(observed));
} finally {
  socket?.close();
  chrome.kill("SIGTERM");
  await new Promise((resolve) => chrome.once("exit", resolve)).catch(() => {});
  await rm(profile, { recursive: true, force: true });
}

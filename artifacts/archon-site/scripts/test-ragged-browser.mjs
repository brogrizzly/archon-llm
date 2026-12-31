import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const baseUrl = (process.env.ARCHON_PREVIEW_URL || "http://127.0.0.1:80").replace(/\/+$/, "");
const profile = await mkdtemp(path.join(os.tmpdir(), "archon-ragged-browser-"));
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

  const expectedActivePath = new Map([
    ["/", "/"],
    ["/evidence/", "/evidence/"],
    ["/labs/", "/labs/"],
    ["/math/", "/math/"],
  ]);
  const routeAudits = [];
  for (const viewportWidth of [1440, 390]) {
    await browserPage.send("Emulation.setDeviceMetricsOverride", {
      width: viewportWidth,
      height: viewportWidth > 767 ? 1000 : 844,
      deviceScaleFactor: 1,
      mobile: viewportWidth <= 767,
    });
    for (const route of expectedActivePath.keys()) {
      const eventStart = browserPage.events.length;
      await navigate(browserPage, new URL(route, baseUrl).href);
      await waitFor(
        () => browserPage.evaluate(`Boolean(document.querySelector('header.site-header, header .header-row, .header-row'))`),
        `${route} site header`,
      );
      await waitFor(
        () => browserPage.evaluate(`Boolean([...document.querySelectorAll('header img.header-mascot, header img.brand-mascot')].some((image) => image.naturalWidth > 0))`),
        `${route} Bigfoot image`,
      );
      // Let the navigation link's CSS colour transition finish before reading computed colours.
      await sleep(500);
      const header = await browserPage.evaluate(`(() => {
          const root = document.querySelector('header');
          const nav = root?.querySelector('nav.site-header-research-nav, nav.site-nav');
          const active = nav?.querySelector('a[aria-current="page"]');
          const access = root?.querySelector('#accessibility-settings > summary, .access-link');
          const brand = root?.querySelector('.brand-mark, .brand-group');
          const wordmark = root?.querySelector('.brand-wordmark');
          const mascot = root?.querySelector('img.header-mascot, img.brand-mascot');
          const navLinks = [...nav.querySelectorAll('a')];
          const activeStyle = getComputedStyle(active);
          const rect = (element) => {
            const box = element?.getBoundingClientRect();
            return box ? { left: box.left, right: box.right, top: box.top, bottom: box.bottom } : null;
          };
          return {
            labels: navLinks.map((link) => link.textContent.trim()),
            paths: navLinks.map((link) => new URL(link.getAttribute('href'), location.href).pathname),
            activePath: new URL(active.getAttribute('href'), location.href).pathname,
            activeCue: [activeStyle.borderTopColor, activeStyle.backgroundColor, activeStyle.textDecorationLine].join('|'),
            inactiveCue: (() => {
              const style = getComputedStyle(navLinks.find((link) => link !== active));
              return [style.borderTopColor, style.backgroundColor, style.textDecorationLine].join('|');
            })(),
            accessOutsideNav: !nav.contains(access),
            brandWordmark: wordmark.textContent.trim(),
            mascotLoaded: mascot.naturalWidth > 0,
            accessRect: rect(access),
            menuRect: rect([...root.querySelectorAll('button, summary')].find((element) => /menu/i.test((element.getAttribute('aria-label') ?? '') + ' ' + element.className) && element.getBoundingClientRect().width > 0)),
            navRect: rect(nav),
            brandRect: rect(brand),
            headerRect: rect(root),
            documentWidth: document.documentElement.scrollWidth,
            viewportWidth: innerWidth,
          };
        })()`);
      assert.deepEqual(header.labels, [
        "Home",
        "Learn",
        "Research & testing",
        "Device lab",
        "Math guide",
        "Support",
        "Legal",
      ]);
      assert.deepEqual(header.paths, [
        "/",
        "/learn/",
        "/evidence/",
        "/labs/",
        "/math/",
        "/support/",
        "/legal/",
      ]);
      assert.equal(header.activePath, expectedActivePath.get(route));
      assert.notEqual(header.activeCue, header.inactiveCue, `${route}: active navigation must be visibly distinct (border, background or underline)`);
      assert.equal(header.accessOutsideNav, true);
      assert.equal(header.brandWordmark.toLowerCase(), "archon.");
      assert.equal(header.mascotLoaded, true);
      assert.ok(header.documentWidth <= viewportWidth + 1, `${route} overflows at ${viewportWidth}px`);
      if (viewportWidth > 767) {
        assert.ok(header.accessRect.left >= header.navRect.right - 1, `${route} Access control is not right of navigation.`);
      }
      if (route === "/math/" && viewportWidth <= 767) {
        assert.ok(header.menuRect, "Math mobile header has no visible menu button.");
        assert.ok(header.accessRect.right <= header.menuRect.left + 1, `Math Aa Access overlaps the menu button: ${JSON.stringify(header)}`);
        assert.ok(header.menuRect.right >= header.headerRect.right - 32, `Math menu button is not at the far right: ${JSON.stringify(header)}`);
      }
      await sleep(200);
      assert.deepEqual(browserErrors({
        events: browserPage.events.slice(eventStart),
      }), [], `${route} at ${viewportWidth}px emitted a browser console error.`);
      routeAudits.push({ route, viewportWidth, activePath: header.activePath, navLinkCount: header.labels.length });
    }
  }

  await browserPage.send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await navigate(browserPage, new URL("/evidence/#three-seed-gate", baseUrl).href);
  await waitFor(
    () => browserPage.evaluate(`Boolean(document.querySelector('#three-seed-gate > summary'))`),
    "proposed three-seed gate disclosure",
  );
  // The deep link may already open this disclosure; clicking an open one would close it.
  await sleep(500);
  await browserPage.evaluate(`document.querySelector('#three-seed-gate').open || document.querySelector('#three-seed-gate > summary').click()`);
  const seedGateAudit = await waitFor(
    () => browserPage.evaluate(`(() => {
      const disclosure = document.querySelector('#three-seed-gate');
      if (!disclosure?.open) return null;
      const text = disclosure.innerText;
      return {
        open: disclosure.open,
        hasPassThreshold: text.includes('at least 122/144 exact answers') && text.includes('at least 54/72 complete pairs'),
        hasHardStops: text.includes('fewer than 112/144 exact answers') && text.includes('fewer than 42/72 complete pairs'),
        selection: text.includes('Seed 44') && text.includes('Seed 33'),
        syntheticScope: text.includes('not a trained model’s ability to reject fake premises'),
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth,
      };
    })()`),
    "three-seed gate content opened",
  );
  assert.equal(seedGateAudit.open, true);
  assert.equal(seedGateAudit.hasPassThreshold, true);
  assert.equal(seedGateAudit.hasHardStops, true);
  assert.equal(seedGateAudit.selection, true);
  assert.equal(seedGateAudit.syntheticScope, true);
  assert.ok(seedGateAudit.pageWidth <= seedGateAudit.viewportWidth + 1);
  await navigate(browserPage, new URL("/evidence/#ablation-engine-2026-12-14", baseUrl).href);
  const ablationCheckpoint = await waitFor(
    () => browserPage.evaluate(`Boolean(document.querySelector('[data-testid="ablation-engine-section"]') &&
      document.querySelector('#ablation-engine-title')?.textContent.includes('Ablation Engine v0.1'))`),
    "December 14 ablation checkpoint section",
  );
  assert.equal(ablationCheckpoint, true);
  await browserPage.evaluate(`document.querySelector('#ablation-hypotheses > summary').click()`);
  const ablationAudit = await waitFor(
    () => browserPage.evaluate(`(() => {
      const section = document.querySelector('[data-testid="ablation-engine-section"]');
      const hypotheses = document.querySelector('#ablation-hypotheses');
      if (!section || !hypotheses?.open) return null;
      const text = section.innerText;
      return {
        open: hypotheses.open,
        allHypotheses: ['H001', 'H002', 'H003', 'H004', 'H005'].every((id) => text.includes(id)),
        hasNullAndFalsification: text.includes('Null hypothesis') && text.includes('Falsification criterion'),
        draftOnly: text.includes('ABL-0001') && text.includes('unregistered') && text.includes('unauthorized') && text.includes('not run'),
        noExecutionAuthority: text.includes('UNLOCK grants eligibility for human review only, never execution authority'),
        nullIsMissing: text.includes('Missing values remain null, never zero'),
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth,
      };
    })()`),
    "five-hypothesis checkpoint details",
  );
  assert.equal(ablationAudit.open, true);
  assert.equal(ablationAudit.allHypotheses, true);
  assert.equal(ablationAudit.hasNullAndFalsification, true);
  assert.equal(ablationAudit.draftOnly, true);
  assert.equal(ablationAudit.noExecutionAuthority, true);
  assert.equal(ablationAudit.nullIsMissing, true);
  assert.ok(ablationAudit.pageWidth <= ablationAudit.viewportWidth + 1);
  assert.deepEqual(browserErrors(browserPage), []);
  await navigate(browserPage, new URL("/research/", baseUrl).href);
  await waitFor(
    () => browserPage.evaluate(`Boolean(document.querySelector('a[href="#ablation-engine-2026-12-14"]'))`),
    "research page link to the December 14 ablation checkpoint",
  );
  await browserPage.evaluate(`document.querySelector('a[href="#ablation-engine-2026-12-14"]').click()`);
  const homepageAblationLink = await waitFor(
    () => browserPage.evaluate(`location.pathname === '/research/' &&
      location.hash === '#ablation-engine-2026-12-14' &&
      Boolean(document.querySelector('[data-testid="ablation-engine-section"]'))`),
    "research page link to the December 14 ablation checkpoint",
  );
  assert.equal(homepageAblationLink, true);
  await navigate(browserPage, new URL("/labs/#iphone-install-guide", baseUrl).href);
  const directPhoneGuide = await waitFor(
    () => browserPage.evaluate(`(() => {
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
    "direct iPhone setup hash disclosure",
  );
  assert.equal(directPhoneGuide.open, true);
  assert.equal(directPhoneGuide.focused, true);
  assert.ok(directPhoneGuide.pageWidth <= directPhoneGuide.viewportWidth);

  await browserPage.evaluate(`(() => {
    const summary = document.querySelector('#iphone-install-guide');
    const details = summary?.closest('details');
    if (!details) throw new Error('The iPhone setup disclosure is missing.');
    details.open = false;
    document.querySelector('[data-testid="link-labs-section-iphone-install-guide"]')?.click();
  })()`);
  await waitFor(
    () => browserPage.evaluate(`location.hash === '#iphone-install-guide' &&
      document.querySelector('#iphone-install-guide')?.closest('details')?.open === true &&
      document.activeElement?.id === 'iphone-install-guide'`),
    "iPhone setup same-hash click reopens and focuses its disclosure",
  );

  await navigate(browserPage, new URL("/math/", baseUrl).href);
  await browserPage.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: "reduce" }],
  });
  await navigate(browserPage, new URL("/labs/#ragged-bench", baseUrl).href);
  await waitFor(
    () => browserPage.evaluate(`Boolean(document.querySelector('[data-testid="ragged-bench-run"]') &&
      document.querySelector('#ragged-bench-title')?.textContent.includes('Ragged vs. Dense CPU Reference Bench'))`),
    "interactive ragged CPU section",
  );
  const sectionPosition = await browserPage.evaluate(`({
    hash: location.hash,
    scrollY,
    top: document.querySelector('#ragged-bench')?.getBoundingClientRect().top,
    margin: getComputedStyle(document.querySelector('#ragged-bench')).scrollMarginTop,
    activeLocation: document.querySelector('[data-testid="labs-section-navigation"] a[aria-current="location"]')?.getAttribute('href')
  })`);
  assert.equal(
    sectionPosition.activeLocation,
    "#ragged-bench",
    `Ragged anchor should be the active section after direct load: ${JSON.stringify(sectionPosition)}`,
  );
  assert.ok(Number.parseFloat(sectionPosition.margin) > 0);
  assert.ok(
    sectionPosition.top >= -1 && sectionPosition.top <= Number.parseFloat(sectionPosition.margin) + 16,
    `Direct ragged hash should align below the sticky navigation: ${JSON.stringify(sectionPosition)}`,
  );

  const buttonStyle = await browserPage.evaluate(`(() => {
    const button = document.querySelector('[data-testid="ragged-bench-run"]');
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
      pageWidth: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
    };
  })()`);
  assert.deepEqual(
    { color: buttonStyle.color, background: buttonStyle.background },
    { color: "rgb(11, 14, 17)", background: "rgb(184, 199, 111)" },
  );
  assert.ok(buttonStyle.contrast >= 4.5);
  assert.equal(buttonStyle.disclaimer, "JS CPU reference only · not WASM SIMD, not WebGPU, not physical iPhone telemetry.");
  assert.ok(buttonStyle.pageWidth <= buttonStyle.viewportWidth);

  await sleep(500);
  let requestCount = browserPage.events.filter((event) => event.method === "Network.requestWillBeSent").length;
  await browserPage.evaluate(`document.querySelector('[data-testid="ragged-bench-run"]').click()`);
  const canonicalResult = await waitFor(
    () => browserPage.evaluate(`document.querySelector('[data-testid="ragged-bench-results"]')?.innerText || null`),
    "canonical benchmark result",
  );
  assert.match(canonicalResult, /37 bytes packed vs 28 bytes dense/);
  assert.match(canonicalResult, /49 bytes packed incl\. patch\/sequence offsets vs 56 bytes dense incl\. validity mask/);
  assert.match(canonicalResult, /Exact scalar parity\s+Yes/);
  assert.match(canonicalResult, /Cold · one run/);
  assert.match(canonicalResult, /Warm · median of 10/);

  await browserPage.evaluate(`(() => {
    const preset = document.querySelector('#ragged-bench-preset');
    preset.value = 'december-13';
    preset.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => browserPage.evaluate(`document.querySelector('[data-testid="ragged-bench-preview"]')?.innerText.includes('64 patches · 1,000 rows · d=64 · FP32')`),
    "December 13 dimensions and seed",
  );
  assert.equal(
    await browserPage.evaluate(`document.querySelector('#ragged-bench')?.innerText.includes('not an exact reproduction of the December 13 sample')`),
    true,
  );
  await browserPage.evaluate(`document.querySelector('[data-testid="ragged-bench-run"]').click()`);
  const decemberResult = await waitFor(
    () => browserPage.evaluate(`document.querySelector('[data-testid="ragged-bench-results"]')?.innerText || null`),
    "December 13 same-shape browser run",
  );
  assert.match(decemberResult, /256,296 bytes/);
  assert.match(decemberResult, /526,336 bytes/);
  assert.match(decemberResult, /51\.3%/);
  assert.match(decemberResult, /Exact scalar parity\s+Yes/);

  await browserPage.evaluate(`(() => {
    const preset = document.querySelector('#ragged-bench-preset');
    preset.value = 'custom';
    preset.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => browserPage.evaluate(`Boolean(document.querySelector('#ragged-custom-sequences'))`),
    "bounded custom controls",
  );
  await browserPage.evaluate(`(() => {
    const input = document.querySelector('#ragged-custom-sequences');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '9');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(
    () => browserPage.evaluate(`document.querySelector('[data-testid="ragged-bench-preview"]')?.innerText.includes('Input rejected before buffers are allocated')`),
    "custom allocation-cap validation",
  );
  assert.equal(
    await browserPage.evaluate(`document.querySelector('[data-testid="ragged-bench-run"]')?.disabled`),
    true,
  );

  await sleep(300);
  requestCount = browserPage.events.filter((event) => event.method === "Network.requestWillBeSent").length - requestCount;
  assert.equal(requestCount, 0, "The benchmark must not issue network requests.");
  await navigate(browserPage, new URL("/math/", baseUrl).href);
  await navigate(browserPage, new URL("/labs/#offline-phone-slice-01", baseUrl).href);
  await waitFor(
    () => browserPage.evaluate(`Boolean(document.querySelector('[data-testid="button-triangle-run"]'))`),
    "existing One Triangle software control",
  );
  const triangleBefore = await browserPage.evaluate(`({
    label: document.querySelector('[data-testid="button-triangle-run"]')?.textContent?.trim(),
    disabled: document.querySelector('[data-testid="button-triangle-run"]')?.disabled,
    selectedMode: document.querySelector('input[name="triangle-mode"]:checked')?.value,
    focused: document.activeElement?.id === 'offline-phone-slice-01'
  })`);
  await browserPage.evaluate(`document.querySelector('[data-testid="button-triangle-run"]').click()`);
  const triangleResult = await waitFor(
    () => browserPage.evaluate(`(() => {
      const receipt = document.querySelector('[data-testid="result-triangle-receipt"]');
      const status = document.querySelector('[data-testid="status-triangle-run"]')?.textContent?.trim();
      const error = document.querySelector('[data-testid="error-triangle-run"]')?.textContent?.trim();
      if (receipt) return { receipt: receipt.innerText, status, error };
      if (status?.startsWith('Run failed') || error) return { receipt: null, status, error };
      return null;
    })()`),
    "existing One Triangle software run",
    20_000,
  );
  assert.ok(triangleResult.receipt, `One Triangle software control failed: ${JSON.stringify({ triangleBefore, triangleResult })}`);
  assert.deepEqual(browserErrors(browserPage), []);
  console.log(JSON.stringify({
    status: "passed",
    routeHeaders: routeAudits,
    seedGateAudit,
    ablationAudit,
    homepageAblationLink,
    directPhoneGuide: directPhoneGuide,
    sectionPosition,
    canonicalResult,
    decemberResult,
    triangleBefore,
    triangleResult,
    networkRequestsDuringBenchmark: requestCount,
    browserErrors: [],
    physicalIphone: "not tested",
  }, null, 2));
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

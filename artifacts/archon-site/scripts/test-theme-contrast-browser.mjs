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
  { stdio: ["ignore", "ignore", "pipe"], detached: process.platform !== "win32" },
);

let chromeStderr = "";
let currentRouteName = "browser setup";
const browserErrors = [];
const failedRequests = [];
const unexpectedModelRequests = [];
chrome.stderr.setEncoding("utf8");
chrome.stderr.on("data", (chunk) => {
  chromeStderr += chunk;
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const inspectNewYearsImageRender = `(async () => {
  const renderedImage = () => [...document.querySelectorAll('img[data-testid="img-new-years-validation"]')]
    .find((candidate) => [...candidate.getClientRects()].some((rect) => rect.width > 0 && rect.height > 0));
  let image = renderedImage();
  if (!image) return null;
  const previousScrollY = window.scrollY;
  image.scrollIntoView({ block: "center" });
  image = await new Promise((resolve) => {
    const deadline = Date.now() + 10_000;
    const poll = () => {
      const candidate = renderedImage();
      if (candidate?.complete && candidate.naturalWidth > 0) return resolve(candidate);
      if (Date.now() >= deadline) return resolve(candidate ?? image);
      setTimeout(poll, 50);
    };
    poll();
  });
  let decodeError = false;
  try {
    await image.decode();
  } catch {
    decodeError = true;
  }
  image = renderedImage() ?? image;
  image = renderedImage() ?? image;
  const imageRect = image.getBoundingClientRect();
  const figureRect = image.closest("figure")?.getBoundingClientRect();
  const imageStyle = getComputedStyle(image);
  const figureStyle = image.closest("figure") ? getComputedStyle(image.closest("figure")) : null;
  const result = {
    complete: image.complete,
    decodeError,
    loading: image.loading,
    currentSrc: image.currentSrc,
    naturalWidth: image.naturalWidth,
    naturalHeight: image.naturalHeight,
    imageWidth: imageRect.width,
    imageRect: { left: imageRect.left, top: imageRect.top, width: imageRect.width, height: imageRect.height },
    imageDisplay: imageStyle.display,
    imageObjectFit: imageStyle.objectFit,
    figureRect: figureRect ? { left: figureRect.left, top: figureRect.top, width: figureRect.width, height: figureRect.height } : null,
    figureDisplay: figureStyle?.display ?? null,
    centered: figureRect
      ? Math.abs((figureRect.left + figureRect.right) / 2 - document.documentElement.clientWidth / 2) <= 2
      : false,
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
    objectFit: getComputedStyle(image).objectFit,
  };
  window.scrollTo(0, previousScrollY);
  return result;
})()`;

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
    if (message.method === "Runtime.exceptionThrown") {
      browserErrors.push({
        route: currentRouteName,
        kind: "exception",
        message: message.params.exceptionDetails?.exception?.description ??
          message.params.exceptionDetails?.text ??
          "Unspecified JavaScript exception",
      });
    } else if (message.method === "Log.entryAdded" && message.params.entry?.level === "error") {
      browserErrors.push({
        route: currentRouteName,
        kind: "console",
        message: message.params.entry.text,
      });
    } else if (message.method === "Network.loadingFailed") {
      failedRequests.push({
        route: currentRouteName,
        url: message.params.request?.url,
        error: message.params.errorText,
      });
    } else if (
      message.method === "Network.responseReceived" &&
      message.params.response?.status >= 400
    ) {
      failedRequests.push({
        route: currentRouteName,
        url: message.params.response.url,
        status: message.params.response.status,
      });
    }
    if (
      message.method === "Network.requestWillBeSent" &&
      /(?:\.safetensors|\.pt|\.pth|\/api\/archon\/demo)/i.test(message.params.request?.url ?? "")
    ) {
      unexpectedModelRequests.push({
        route: currentRouteName,
        url: message.params.request.url,
      });
    }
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
  const dispatchKey = async (key, { shift = false } = {}) => {
    const keyCode = key === "Enter" ? 13 : key === "Tab" ? 9 : key === "Escape" ? 27 : 0;
    const event = {
      key,
      code: key,
      windowsVirtualKeyCode: keyCode,
      nativeVirtualKeyCode: keyCode,
      modifiers: shift ? 8 : 0,
      ...(key === "Enter" ? { text: "\r", unmodifiedText: "\r" } : {}),
    };
    await send("Input.dispatchKeyEvent", { type: "keyDown", ...event });
    await send("Input.dispatchKeyEvent", { type: "keyUp", ...event });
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
  const setSavedLanguage = async (language) => {
    await evaluate(`(() => {
      const key = "archon-accessibility-preferences-v1";
      const current = JSON.parse(localStorage.getItem(key) || "{}");
      localStorage.setItem(key, JSON.stringify({ ...current, language: ${JSON.stringify(language)} }));
    })()`);
    await send("Page.reload", { ignoreCache: true });
    await waitFor(
      () => evaluate(`document.readyState === "complete" && Boolean(document.querySelector("#root .archon-site"))`),
      `${currentRouteName} language preference reload`,
    );
  };
  const setViewport = (width, height) =>
    send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 768,
    });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Network.enable");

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
    [640, 900, "640 CSS px (1280px at 200% zoom equivalent)"],
    [768, 900, "768 wide"],
    [1280, 900, "1280 desktop"],
    [1280, 937, "1280 × 937 desktop"],
    [844, 390, "844 landscape"],
  ];
  let contrastPairs = 0;
  let viewportChecks = 0;
  let emptyHeadingChecks = 0;
  let collapsedDisclosureHeadingObservations = 0;
  const collapsedDisclosureHeadingCountsByRoute = {};
  const noJavaScriptCollapsedHeadingCountsByRoute = {};
  let pageHeadingTypographyBaseline = null;
  let mobileTargetChecks = 0;
  let checkboxRadioLabelChecks = 0;
  let mobileMenuCycles = 0;
  let labsSkipLinkChecks = 0;
  let minimumContrast = null;
  let minimumEvidenceLinkContrast = null;
  let minimumReviewLinkContrast = null;
  const homeHeightMeasurements = {};
  const longPageHeightMeasurements = {};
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
    for (const [index, text] of [...document.querySelectorAll(".new-years-validation :is(h2, h3, p, li, figcaption, summary, a)")].entries()) {
      add("New Year validation text " + index, text);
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
    const evidenceVerification = [...document.querySelectorAll("details")].find((details) =>
      details.querySelector("summary")?.textContent.toLowerCase().includes("verification data"),
    );
    for (const [index, link] of [...(evidenceVerification?.querySelectorAll("a[href]") ?? [])].entries()) {
      add("evidence verification link " + index, link);
    }
    const reviewTranscript = document.querySelector("#research-review-transcript");
    for (const [index, link] of [...(reviewTranscript?.querySelectorAll("a[href]") ?? [])].entries()) {
      add("research review link " + index, link);
    }
    const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")];
    const headingName = (heading) => {
      const ariaLabel = heading.getAttribute("aria-label")?.trim();
      const labelledBy = (heading.getAttribute("aria-labelledby") ?? "")
        .split(/\\s+/)
        .map((id) => document.getElementById(id)?.textContent.trim() ?? "")
        .filter(Boolean)
        .join(" ");
      return ariaLabel || labelledBy || heading.textContent.trim();
    };
    // innerText omits headings inside closed native disclosures; do not count
    // those named headings as empty.
    const emptyHeadings = headings.filter((heading) => !headingName(heading)).length;
    const innerTextBlankHeadings = headings.filter((heading) => !heading.innerText.trim());
    const namedHeadingsInClosedDetails = innerTextBlankHeadings.filter((heading) =>
      headingName(heading) && heading.closest("details:not([open])"),
    ).length;
    const visibleBlankHeadingsOutsideDetails = innerTextBlankHeadings.filter((heading) =>
      headingName(heading) &&
      !heading.closest("details:not([open])") &&
      !heading.closest('[aria-hidden="true"]') &&
      getComputedStyle(heading).display !== "none" &&
      getComputedStyle(heading).visibility !== "hidden",
    ).length;
    const namedHeadingLevels = headings
      .filter((heading) => headingName(heading))
      .map((heading) => Number(heading.tagName.slice(1)));
    const headingLevelSkips = namedHeadingLevels.reduce(
      (skips, level, index) => skips + (index > 0 && level > namedHeadingLevels[index - 1] + 1 ? 1 : 0),
      0,
    );
    const width = document.documentElement.clientWidth;
    const scrollWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    const accessControl = document.querySelector("header .accessibility-settings-trigger, header summary.access-link, header a[href*='accessibility-controls'], .legal-page .access-link");
    const accessRect = accessControl?.getBoundingClientRect();
    const controlTargets = [...document.querySelectorAll('input[type="checkbox"], input[type="radio"]')]
      .flatMap((input) => [...(input.labels ?? [])])
      .filter((label) => label.getClientRects().length)
      .map((label) => {
        const rect = label.getBoundingClientRect();
        return {
          text: label.textContent.trim().slice(0, 80),
          width: Number(rect.width.toFixed(1)),
          height: Number(rect.height.toFixed(1)),
        };
      });
    const skip = document.activeElement?.matches(".static-skip-link, a.sr-only[href='#main']") ? document.activeElement : null;
    const skipRect = skip?.getBoundingClientRect();
    const skipStyle = skip ? getComputedStyle(skip) : null;
    return {
      pairs,
      emptyHeadings,
      innerTextBlankHeadingCount: innerTextBlankHeadings.length,
      namedHeadingsInClosedDetails,
      visibleBlankHeadingsOutsideDetails,
      headingLevelSkips,
      namedH1Count: headings.filter((heading) => heading.tagName === "H1" && headingName(heading)).length,
      width,
      scrollWidth,
      accessSize: accessRect ? [Number(accessRect.width.toFixed(1)), Number(accessRect.height.toFixed(1))] : null,
      controlTargets,
      skipVisible: Boolean(skipRect && skipStyle && skipRect.width > 0 && skipRect.height > 0 && skipRect.top >= 0 && skipStyle.visibility === "visible"),
    };
  })()`;
const mobileHitTargetExpression = `(() => {
  const access = document.querySelector("header .accessibility-settings-trigger, header summary.access-link, header a[href*='accessibility-controls'], .legal-page .access-link");
  const learn = [...document.querySelectorAll("footer a[href]")].find((link) => new URL(link.href).pathname.endsWith("/learn/"));
  const size = (element) => {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    return [Number(rect.width.toFixed(1)), Number(rect.height.toFixed(1))];
  };
  return {access:size(access), learn:size(learn)};
})()`;
const headerLayoutExpression = `(() => {
  const header = document.querySelector("header");
  const container = header?.matches(".portal-header")
    ? header
    : header?.querySelector(".portal-header") ?? header;
  const nav = container?.querySelector("nav.portal-desktop-nav, nav.portal-static-nav, nav.site-header-research-nav, nav.site-nav");
  const search = container?.querySelector(":scope > details.site-search");
  const access = container?.querySelector(":scope > .accessibility-settings-group, :scope > details.static-accessibility-settings, :scope > #accessibility-controls");
  const brand = container?.querySelector(":scope > .brand-mark, :scope > .portal-static-brand, :scope > .brand-group");
  const childIndex = (element) => element ? [...container.children].indexOf(element) : -1;
  const linkTops = [...(nav?.querySelectorAll("a[href]") ?? [])]
    .map((link) => Number(link.getBoundingClientRect().top.toFixed(1)));
  const firstHeading = document.querySelector("h1, h2, h3, h4");
  const pageHeading = document.querySelector("main h1, #route-reading h1");
  const pageHeadingStyle = pageHeading ? getComputedStyle(pageHeading) : null;
  const bounds = (element) => {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    return { left: Number(rect.left.toFixed(1)), right: Number(rect.right.toFixed(1)), width: Number(rect.width.toFixed(1)) };
  };
  const settingsInHeadingOutline = [...document.querySelectorAll("h1, h2, h3, h4")]
    .some((heading) => heading.textContent.trim() === "Display and language");
  const mark = container?.querySelector(".brand-monogram, .static-mark, .brand-square");
  const markStyle = mark ? getComputedStyle(mark) : null;
  const searchRect = search?.querySelector("summary")?.getBoundingClientRect() ?? search?.getBoundingClientRect();
  const accessRect = access?.getBoundingClientRect();
  return {
    navLinks: [...(nav?.querySelectorAll("a[href]") ?? [])].map((link) => link.textContent.trim()),
    navLinkStyles: [...(nav?.querySelectorAll("a[href]") ?? [])].map((link) => ({
      current: link.getAttribute("aria-current") === "page",
      borderColor: getComputedStyle(link).borderColor,
    })),
    navWidth: nav?.clientWidth ?? 0,
    navScrollWidth: nav?.scrollWidth ?? 0,
    brandText: container?.querySelector(".portal-static-brand, .brand-mark, .brand-group")?.textContent.trim() ?? "",
    markBackground: markStyle?.backgroundColor ?? null,
    markBorder: markStyle?.borderColor ?? null,
    currentCount: nav?.querySelectorAll('a[aria-current="page"]').length ?? 0,
    searchCount: container?.querySelectorAll(":scope > details.site-search").length ?? 0,
    accessCount: container?.querySelectorAll(":scope > .accessibility-settings-group, :scope > .portal-static-accessibility").length ?? 0,
    menuCount: container?.querySelectorAll(":scope > button.portal-menu-toggle").length ?? 0,
    order: { brand: childIndex(brand), nav: childIndex(nav), search: childIndex(search), access: childIndex(access) },
    searchAccessGap: searchRect && accessRect ? Number((accessRect.left - searchRect.right).toFixed(1)) : null,
    columnGap: getComputedStyle(container).columnGap,
    gridColumns: getComputedStyle(container).gridTemplateColumns,
    searchBounds: bounds(search?.querySelector("summary") ?? search),
    accessBounds: bounds(access),
    headerBounds: bounds(container),
    rowTops: [...new Set(linkTops)],
    firstHeading: firstHeading?.tagName ?? null,
    pageHeadingTypography: pageHeadingStyle ? {
      family: pageHeadingStyle.fontFamily,
      size: pageHeadingStyle.fontSize,
      weight: pageHeadingStyle.fontWeight,
      lineHeight: pageHeadingStyle.lineHeight,
      letterSpacing: pageHeadingStyle.letterSpacing,
    } : null,
    settingsInHeadingOutline,
    skipCount: document.querySelectorAll('a[href="#main"].sr-only, a.skip-link[href="#route-reading"], a.static-skip-link[href="#main"]').length,
  };
})()`;

  for (const [routePath, routeName] of routes) {
    currentRouteName = routeName;
    await setViewport(1280, 900);
    const expectedPath = new URL(routePath, `${previewUrl}/`).pathname.replace(/\/?$/, "/");
    const activeRoutePath = routeName === "research alias"
      ? `${previewUrl.replace(/^https?:\/\/[^/]+/, "")}/evidence/`
      : expectedPath;
    const acceptedRoutePaths = routeName === "research alias"
      ? [expectedPath, activeRoutePath]
      : [expectedPath];
    await send("Page.navigate", { url: `${previewUrl}${routePath}` });
    await waitFor(async () => {
      try {
        return await evaluate(`(() => {
          if (document.readyState !== "complete" || !document.body) return false;
          if (!${JSON.stringify(acceptedRoutePaths)}.includes(location.pathname.replace(/\\/?$/, "/"))) return false;
          if (["home", "learn", "evidence", "research alias", "labs", "support"].includes(${JSON.stringify(routeName)})) {
            return Boolean(document.querySelector("#root .archon-site"));
          }
          if (${JSON.stringify(routeName)} === "math") return Boolean(document.querySelector("#root .portal-math-tools"));
          return Boolean(document.querySelector("main.legal-page h1"));
        })()`);
      } catch {
        return false;
      }
    }, `${routeName} route load`);
    const activePaths = await evaluate(`[...document.querySelectorAll('header nav a[aria-current="page"]')].map((link) => new URL(link.href).pathname.replace(/\\/?$/, "/"))`);
    assert.ok(activePaths.length > 0 && activePaths.every((activePath) => activePath === activeRoutePath), `${routeName}: shared navigation must mark only the current route active.`);
    const headerLayout = await evaluate(headerLayoutExpression);
    assert.equal(headerLayout.navLinks.length, 7, `${routeName}: shared header must expose all seven public routes.`);
    assert.deepEqual(
      headerLayout.navLinks,
      ["Home", "Learn", "Research & testing", "Device lab", "Math guide", "Support", "Legal"],
      `${routeName}: English route navigation labels and order must match.`,
    );
    assert.ok(headerLayout.brandText.includes("Archon"), `${routeName}: the shared brand must use Archon casing.`);
    assert.ok(
      headerLayout.markBackground !== "rgb(108, 85, 204)" &&
        headerLayout.markBorder !== null &&
        headerLayout.markBorder !== "rgba(0, 0, 0, 0)",
      `${routeName}: the A square must use the neutral branded tile with a visible border.`,
    );
    assert.ok(
      headerLayout.navScrollWidth <= headerLayout.navWidth + 1,
      `${routeName}: header navigation clips at desktop: ${JSON.stringify({ width: headerLayout.navWidth, scrollWidth: headerLayout.navScrollWidth })}.`,
    );
    assert.equal(headerLayout.currentCount, 1, `${routeName}: exactly one route must be marked current.`);
    assert.equal(headerLayout.searchCount, 1, `${routeName}: the shared header must contain one Search control.`);
    assert.equal(headerLayout.accessCount, 1, `${routeName}: the shared header must contain one Aa Access control.`);
    assert.equal(headerLayout.menuCount, 1, `${routeName}: the shared header must contain one mobile menu control.`);
    assert.equal(headerLayout.firstHeading, "H1", `${routeName}: the main page title must come before secondary headings.`);
    assert.equal(headerLayout.settingsInHeadingOutline, false, `${routeName}: Display and language must not precede the main title in heading navigation.`);
    assert.ok(
      headerLayout.searchAccessGap >= 6,
      `${routeName}: Search and Aa Access must have clear separation: ${JSON.stringify({
        gap: headerLayout.searchAccessGap,
        columnGap: headerLayout.columnGap,
        gridColumns: headerLayout.gridColumns,
        search: headerLayout.searchBounds,
        access: headerLayout.accessBounds,
        header: headerLayout.headerBounds,
      })}.`,
    );
    assert.ok(headerLayout.pageHeadingTypography, `${routeName}: the main title must expose shared typography.`);
    if (pageHeadingTypographyBaseline === null) {
      pageHeadingTypographyBaseline = headerLayout.pageHeadingTypography;
    } else {
      assert.deepEqual(
        headerLayout.pageHeadingTypography,
        pageHeadingTypographyBaseline,
        `${routeName}: page titles must share the same family, size, weight, spacing, and line height.`,
      );
    }
    assert.ok(
      headerLayout.order.brand >= 0 &&
        headerLayout.order.brand < headerLayout.order.nav &&
        headerLayout.order.nav < headerLayout.order.search &&
        headerLayout.order.search < headerLayout.order.access,
      `${routeName}: header order must be branding, navigation, Search, then Aa Access; got ${JSON.stringify(headerLayout.order)}.`,
    );
    assert.ok(
      headerLayout.rowTops.length <= 1,
      `${routeName}: 1280px navigation must stay on one row; link tops were ${JSON.stringify(headerLayout.rowTops)}.`,
    );
    assert.ok(
      headerLayout.navLinkStyles.filter((link) => !link.current).every((link) => link.borderColor === "rgba(0, 0, 0, 0)"),
      `${routeName}: inactive desktop navigation links must share the borderless treatment.`,
    );
    if (routeName === "labs") {
      const labsFooter = await evaluate(`(() => {
        const main = document.querySelector("main");
        const footer = document.querySelector("footer.portal-site-footer");
        return {
          tag: footer?.tagName ?? null,
          label: footer?.getAttribute("aria-label") ?? null,
          followsMain: Boolean(main && footer && main.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING),
        };
      })()`);
      assert.deepEqual(
        labsFooter,
        { tag: "FOOTER", label: "Footer navigation", followsMain: true },
        `Labs must expose a named contentinfo landmark after main: ${JSON.stringify(labsFooter)}.`,
      );
      assert.equal(headerLayout.skipCount, 1, "Labs must expose exactly one main-content skip link.");
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
      const labsSkipFocus = await evaluate(`(() => {
        const link = document.activeElement;
        if (!link?.matches('a[href="#main"], a[href="#route-reading"]')) return null;
        const rect = link.getBoundingClientRect();
        return { href: link.getAttribute("href"), visible: rect.width > 0 && rect.height > 0 && rect.top >= 0 };
      })()`);
      assert.ok(labsSkipFocus?.visible, `Labs skip link must be keyboard-visible; got ${JSON.stringify(labsSkipFocus)}.`);
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await waitFor(
        () => evaluate(`Boolean(document.getElementById(location.hash.slice(1)))`),
        "Labs keyboard skip target",
      );
      const targetFocused = await evaluate(`document.activeElement === document.getElementById(location.hash.slice(1))`);
      assert.equal(targetFocused, true, "Activating the Labs skip link must move focus to main content.");
      labsSkipLinkChecks += 1;
      const notebook = await evaluate(`(() => {
        const details = document.querySelector("details.portal-labs-notebook");
        const summary = details?.querySelector(":scope > summary");
        if (!details || !summary) return null;
        const bounds = details.getBoundingClientRect();
        const summaryBounds = summary.getBoundingClientRect();
        return {
          detailsWidth: bounds.width,
          detailsCenter: bounds.left + bounds.width / 2,
          summaryCenter: summaryBounds.left + summaryBounds.width / 2,
          summaryTextAlign: getComputedStyle(summary).textAlign,
        };
      })()`);
      assert.ok(
        notebook && notebook.detailsWidth <= 1122 &&
          Math.abs(notebook.detailsCenter - notebook.summaryCenter) <= 1 &&
          notebook.summaryTextAlign === "center",
        `Labs: notebook disclosure bar must be centered to the content column: ${JSON.stringify(notebook)}.`,
      );
    }
    if (routeName === "home") {
      const homeActions = await evaluate(`(() => {
        const primary = [...document.querySelectorAll('.portal-home-actions[aria-label="Primary actions"] a[href]')];
        const status = document.querySelector('#december-30-home');
        const statusRect = status?.getBoundingClientRect();
        const datedCards = [...document.querySelectorAll(".portal-home-hero .portal-home-status")];
        const cardHeadings = datedCards.map((card) => card.querySelector("h2")).filter(Boolean);
        const headingStyles = cardHeadings.map((heading) => {
          const style = getComputedStyle(heading);
          return {
            family: style.fontFamily,
            size: style.fontSize,
            weight: style.fontWeight,
            lineHeight: style.lineHeight,
          };
        });
        const figureCenters = [...document.querySelectorAll(".portal-home-hero .portal-home-status figure")]
          .map((figure) => {
            const rect = figure.getBoundingClientRect();
            const content = figure.closest(".portal-home-hero").getBoundingClientRect();
            return { delta: Math.abs((rect.left + rect.right) / 2 - (content.left + content.right) / 2), width: rect.width };
          });
        const actionRects = primary.map((link) => {
          const bounds = link.getBoundingClientRect();
          return { top: bounds.top, bottom: bounds.bottom };
        });
        return {
          actionCount: primary.length,
          actionLabel: primary[0]?.textContent.trim() ?? null,
          hasOrphanMathAction: primary.some((link) => new URL(link.href).pathname.endsWith("/math/")),
          datedCardHeadings: datedCards.map((card) => card.querySelector("h2")?.textContent.trim() ?? ""),
          headingStyles,
          figureCenters,
          seasonalStampPresent: Boolean(document.querySelector("#home-holiday-stamp")),
          hasLatestCheckpoint: Boolean(
            status &&
              status.textContent.includes("December 30, 2026 · AMC-001 R3") &&
              status.textContent.includes("One space changed the score"),
          ),
          oneEvidenceLink: status?.querySelectorAll('a[href*="#december-30-evidence"]').length === 1,
          demoActionFirst:
            primary.length === 1 &&
            primary[0].textContent.includes("Try the text generator") &&
            Boolean(actionRects[0] && statusRect && actionRects[0].bottom <= statusRect.top),
          statusVisible: Boolean(statusRect && statusRect.width > 0 && statusRect.top >= 0),
          actionRects,
          viewportHeight: window.innerHeight,
        };
      })()`);
      assert.equal(homeActions.actionCount, 1, "Home must keep the single prominent local demo action.");
      assert.match(homeActions.actionLabel, /Try the text generator/i, "interactive primary action matches the no-JavaScript CTA");
      assert.equal(homeActions.hasOrphanMathAction, false, "Home must not add a third orphan Math CTA.");
      assert.equal(homeActions.oneEvidenceLink, true, "The latest research card must have exactly one evidence link.");
      assert.equal(homeActions.demoActionFirst, true, "The local demo action must precede the latest research card.");
      assert.equal(homeActions.hasLatestCheckpoint, true, "Home must show the compact December 30 R3 status.");
      assert.equal(homeActions.statusVisible, true, "The latest checkpoint must start in the visible Home content.");
      assert.equal(
        homeActions.datedCardHeadings.join("|"),
        "Boundaries & Governance|New Year’s Testing & Validation|One space changed the score|Learning without forgetting",
        "Home keeps January 1, December 31, December 30, and December 29 in that order.",
      );
      assert.ok(homeActions.headingStyles.length >= 4, "all four dated Home cards have semantic H2 headings");
      assert.ok(
        homeActions.headingStyles.every((style) => JSON.stringify(style) === JSON.stringify(homeActions.headingStyles[0])),
        `All dated Home cards share one H2 style: ${JSON.stringify(homeActions.headingStyles)}.`,
      );
      assert.ok(
        homeActions.figureCenters.every((figure) => figure.delta <= 2 && figure.width <= 928),
        `Research infographics are centered without forced cropping: ${JSON.stringify(homeActions.figureCenters)}.`,
      );
      assert.equal(homeActions.seasonalStampPresent, false, "expired seasonal Home artwork is not shown as current");
      assert.ok(
        homeActions.actionRects.every((rect) => rect.top >= 0 && rect.bottom <= homeActions.viewportHeight),
        `The Home primary action must be visible in the initial desktop viewport: ${JSON.stringify(homeActions.actionRects)}.`,
      );
      const validationAsset = await evaluate(`(async () => {
        const image = [...document.querySelectorAll('img[data-testid="img-new-years-validation"]')]
          .find((candidate) => [...candidate.getClientRects()].some((rect) => rect.width > 0 && rect.height > 0));
        if (!image) return null;
        const response = await fetch(image.src, { method: "HEAD", cache: "no-store" });
        return {
          status: response.status,
          contentType: response.headers.get("content-type"),
          loading: image.loading,
        };
      })()`);
      assert.deepEqual(
        validationAsset,
        { status: 200, contentType: "image/webp", loading: "lazy" },
        `The approved New Year asset must be served as its exact responsive WebP: ${JSON.stringify(validationAsset)}.`,
      );
      const desktopImageRender = await evaluate(inspectNewYearsImageRender);
      assert.ok(
        desktopImageRender &&
          desktopImageRender.complete &&
          !desktopImageRender.decodeError &&
          desktopImageRender.naturalWidth === 1536 &&
          desktopImageRender.naturalHeight === 1024 &&
          desktopImageRender.imageWidth > 0 &&
          desktopImageRender.imageWidth <= desktopImageRender.viewportWidth &&
          desktopImageRender.centered &&
          desktopImageRender.documentWidth <= desktopImageRender.viewportWidth &&
          desktopImageRender.objectFit === "contain",
        `Desktop must decode and fit the lazy New Year image without cropping or overflow: ${JSON.stringify({
          render: desktopImageRender,
          relatedFailedRequests: failedRequests.filter((request) => request.url?.includes("archon-new-years-validation-2026.webp")),
        })}.`,
      );
      await setViewport(320, 800);
      const narrowHeaderGap = await evaluate(`(() => {
        const header = document.querySelector("header.portal-header");
        const search = header?.querySelector("details.site-search");
        const access = header?.querySelector(":scope > .accessibility-settings-group");
        const searchRect = search?.querySelector("summary")?.getBoundingClientRect() ?? search?.getBoundingClientRect();
        const accessRect = access?.getBoundingClientRect();
        return searchRect && accessRect ? accessRect.left - searchRect.right : null;
      })()`);
      assert.ok(narrowHeaderGap >= 4, `320px Search and Aa Access controls stay separated: ${narrowHeaderGap}px.`);
      await setViewport(390, 844);
      const mobilePrimaryAction = await evaluate(`(() => {
        const action = document.querySelector('.portal-home-actions[aria-label="Primary actions"] a[href]');
        const rect = action?.getBoundingClientRect();
        const header = document.querySelector("header.portal-header");
        const search = header?.querySelector("details.site-search");
        const access = header?.querySelector(":scope > .accessibility-settings-group");
        const searchRect = search?.querySelector("summary")?.getBoundingClientRect() ?? search?.getBoundingClientRect();
        const accessRect = access?.getBoundingClientRect();
        return rect ? {
          top: rect.top,
          bottom: rect.bottom,
          label: action.textContent.trim(),
          searchAccessGap: searchRect && accessRect ? accessRect.left - searchRect.right : null,
        } : null;
      })()`);
      assert.ok(
        mobilePrimaryAction && mobilePrimaryAction.top >= 0 && mobilePrimaryAction.bottom <= 844,
        `The Home local-demo action must remain visible in the initial iPhone-sized viewport: ${JSON.stringify(mobilePrimaryAction)}.`,
      );
      assert.ok(
        mobilePrimaryAction.searchAccessGap >= 4,
        `Mobile Search and Aa Access controls must remain visibly separated: ${JSON.stringify(mobilePrimaryAction)}.`,
      );
      const mobileImageRender = await evaluate(inspectNewYearsImageRender);
      assert.ok(
        mobileImageRender &&
          mobileImageRender.complete &&
          !mobileImageRender.decodeError &&
          mobileImageRender.naturalWidth === 1536 &&
          mobileImageRender.naturalHeight === 1024 &&
          mobileImageRender.imageWidth > 0 &&
          mobileImageRender.imageWidth <= mobileImageRender.viewportWidth &&
          mobileImageRender.centered &&
          mobileImageRender.documentWidth <= mobileImageRender.viewportWidth &&
          mobileImageRender.objectFit === "contain",
        `Mobile must decode and fit the lazy New Year image without cropping or overflow: ${JSON.stringify({
          render: mobileImageRender,
          relatedFailedRequests: failedRequests.filter((request) => request.url?.includes("archon-new-years-validation-2026.webp")),
        })}.`,
      );
      await setViewport(1280, 900);
    }
    if (routeName === "learn") {
      const cleanLearnState = await evaluate(`(() => {
        const level = document.querySelector('[data-testid="select-journey-reading-level"]');
        const glossary = [...document.querySelectorAll('[data-testid="button-journey-glossary"]')];
        const step = document.querySelector(".lj-progress-meta [aria-live]");
        return {
          level: level?.value ?? null,
          glossaryCount: glossary.length,
          glossaryExpanded: glossary[0]?.getAttribute("aria-expanded") ?? null,
          step: step?.textContent.trim() ?? null,
        };
      })()`);
      assert.equal(cleanLearnState.level, "beginner", `Learn clean visit must start at Beginner: ${JSON.stringify(cleanLearnState)}.`);
      assert.equal(cleanLearnState.glossaryCount, 1, "Learn must have exactly one glossary toggle.");
      assert.equal(cleanLearnState.glossaryExpanded, "false", "Learn glossary must start collapsed on a clean visit.");
      assert.match(cleanLearnState.step ?? "", /1\s*(of|\/)\s*5/i, "Learn clean visit must start at step 1 of 5.");
      await evaluate(`(() => {
        const level = document.querySelector('[data-testid="select-journey-reading-level"]');
        const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
        if (!level || !setter) throw new Error("Learn reading-level control is unavailable.");
        setter.call(level, "technical");
        level.dispatchEvent(new Event("change", { bubbles: true }));
        document.querySelector('[data-testid="button-journey-glossary"]')?.click();
      })()`);
      await waitFor(
        () => evaluate(`document.querySelector('[data-testid="button-journey-glossary"]')?.getAttribute("aria-expanded") === "true"`),
        "saved Learn accessibility preferences",
      );
      await send("Page.reload", { ignoreCache: true });
      await waitFor(
        () => evaluate(`document.readyState === "complete" && document.querySelector('[data-testid="select-journey-reading-level"]')?.value === "technical" && document.querySelector('[data-testid="button-journey-glossary"]')?.getAttribute("aria-expanded") === "true"`),
        "Learn saved preferences after reload",
      );
      await send("Page.navigate", { url: `${previewUrl}/learn/#lj-term-tokenization` });
      await waitFor(
        () => evaluate(`Boolean(
          document.querySelector('#lj-glossary:not([hidden]) #lj-term-tokenization') &&
          document.querySelector('[data-testid="button-journey-glossary"]')?.getAttribute("aria-expanded") === "true"
        )`),
        "Learn direct glossary deep link",
      );
    }
    if (routeName === "evidence") {
      assert.equal(headerLayout.skipCount, 1, "Evidence must expose exactly one main-content skip link.");
      const englishScopeNotice = await evaluate(`document.querySelector("main")?.innerText.includes("The site navigation, page introductions, and selected research summaries are translated.") ?? false`);
      assert.equal(englishScopeNotice, false, "Evidence must not show its English translation-scope notice in English.");
      await setSavedLanguage("ja");
      assert.equal(
        await evaluate(`Boolean(document.querySelector('main section[lang="ja"][aria-label]')?.innerText.trim())`),
        true,
        "Evidence must retain its translated-scope notice for Japanese readers.",
      );
      await setViewport(390, 844);
      assert.ok(
        await evaluate(`document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1`),
        "Evidence Japanese scope notice must wrap without mobile overflow.",
      );
      await setViewport(1280, 900);
      await setSavedLanguage("en-US");
    }
    if (routeName === "support") {
      const supportCard = await evaluate(`(() => {
        const card = document.querySelector("#support-the-project");
        const title = card?.querySelector("h2");
        const titleStyle = title ? getComputedStyle(title) : null;
        const cardStyle = card ? getComputedStyle(card) : null;
        return {
          titleSize: titleStyle ? Number.parseFloat(titleStyle.fontSize) : 0,
          paddingTop: cardStyle ? Number.parseFloat(cardStyle.paddingTop) : 0,
          paddingLeft: cardStyle ? Number.parseFloat(cardStyle.paddingLeft) : 0,
          notice: document.querySelector("main")?.innerText.includes("Detailed content on this page is currently in English") ?? false,
        };
      })()`);
      assert.ok(supportCard.titleSize >= 24, `Support project heading must use heading typography: ${JSON.stringify(supportCard)}.`);
      assert.ok(supportCard.paddingTop >= 16 && supportCard.paddingLeft >= 16, `Support project card needs comfortable padding: ${JSON.stringify(supportCard)}.`);
      assert.equal(supportCard.notice, false, "Support must not show its English translation-scope notice in English.");
      const collectionAudit = await evaluate(`(() => {
        const collection = document.querySelector("#founders-collection");
        return {
          products: [...(collection?.querySelectorAll(".founders-collection-product") ?? [])].map((item) => item.innerText.replace(/\\s+/g, " ").trim()),
          statusCount: collection?.querySelectorAll(".founders-collection-status").length ?? 0,
          activeLinks: collection?.querySelectorAll("a[href]").length ?? 0,
          imageAlt: collection?.querySelector(".founders-collection-art img")?.alt ?? "",
          imageLoaded: (collection?.querySelector(".founders-collection-art img")?.naturalWidth ?? 0) > 0,
        };
      })()`);
      assert.equal(collectionAudit.products.length, 2, "The separate collection must show exactly the two approved product concepts.");
      assert.ok(collectionAudit.products[0].includes("Founder’s Edition Hoodie") && collectionAudit.products[0].includes("$500"));
      assert.ok(collectionAudit.products[1].includes("Morgan Company Stickers") && collectionAudit.products[1].includes("$5"));
      assert.equal(collectionAudit.statusCount, 2, "Both product concepts must remain marked Coming Soon.");
      assert.equal(collectionAudit.activeLinks, 0, "No unverified external product or checkout link may appear.");
      assert.match(collectionAudit.imageAlt, /not a photograph of either proposed product/);
      assert.equal(collectionAudit.imageLoaded, true, "The approved local Morgan artwork must load in the Support route.");
      await setSavedLanguage("ja");
      assert.equal(
        await evaluate(`Boolean(document.querySelector('main p[lang="ja"]')?.innerText.includes("詳細"))`),
        true,
        "Support must retain a Japanese scope notice for non-English readers.",
      );
      await setViewport(390, 844);
      assert.ok(
        await evaluate(`document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1`),
        "Support Japanese scope notice must wrap without mobile overflow.",
      );
      await setViewport(1280, 900);
      await setSavedLanguage("en-US");
    }
    if (routeName === "math") {
      const mathStructure = await evaluate(`(() => {
        const main = document.querySelector("main#main");
        const footer = document.querySelector("footer");
        const tools = document.querySelector("#math-tools");
        return {
          footerAfterMain: Boolean(main && footer && main.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING),
          toolsInsideMain: Boolean(main && tools && main.contains(tools)),
          energyLinkCount: [...document.querySelectorAll('a[href="#energy"]')].length,
          legalLinkCount: [...document.querySelectorAll('header nav a[href*="/legal/"]')].length,
        };
      })()`);
      assert.equal(mathStructure.footerAfterMain, true, "Math footer must follow all main content and interactive tools in DOM order.");
      assert.equal(mathStructure.toolsInsideMain, true, "Math calculators must remain inside main content.");
      assert.ok(mathStructure.energyLinkCount > 0, "Math must retain a working Energy jump link.");
      assert.equal(mathStructure.legalLinkCount, 1, "Math must have exactly one Legal header link.");
      assert.equal(
        await evaluate(`Boolean(document.querySelector("main#main nav.portal-quick-jumps") && document.querySelector("main#main .plain-note.portal-callout"))`),
        true,
        "Math must use the shared quick-jump and compact callout patterns.",
      );
    }
    if (routeName === "legal") {
      const wordmarkStyle = await evaluate(`(() => {
        const wordmark = document.querySelector(".legal-page .static-wordmark");
        return wordmark ? getComputedStyle(wordmark).textDecorationLine : null;
      })()`);
      assert.equal(wordmarkStyle, "none", "Legal’s Archon wordmark must not have an underline.");
    }
    const footerAlignment = await evaluate(`(() => {
      const identity = document.querySelector('footer [data-build-identity="generated"], footer [data-testid="footer-build-identity"]');
      if (!identity) return null;
      const rect = identity.getBoundingClientRect();
      return { center: rect.left + rect.width / 2, viewportCenter: document.documentElement.clientWidth / 2, width: rect.width };
    })()`);
    assert.ok(
      footerAlignment && Math.abs(footerAlignment.center - footerAlignment.viewportCenter) <= 1,
      `${routeName}: generated source/build identity must be centered: ${JSON.stringify(footerAlignment)}.`,
    );
    if (routeName === "evidence") {
      const evidenceLinks = await evaluate(`(() => {
        const summary = [...document.querySelectorAll("summary")].find((item) =>
          item.textContent.toLowerCase().includes("verification data"),
        );
        if (!summary) return false;
        const details = summary.closest("details");
        details.open = true;
        const transcript = document.querySelector("#research-review-transcript");
        return details.querySelectorAll("a[href]").length >= 3 &&
          (transcript?.querySelectorAll("a[href]").length ?? 0) >= 4;
      })()`);
      assert.equal(evidenceLinks, true, "Expanded Evidence verification and presentation links must remain present for contrast checks.");
    }
    if (routeName === "home") {
      const disclaimerCount = await evaluate(`document.querySelectorAll(".why-archon-disclaimer").length`);
      assert.equal(disclaimerCount, 1, "The homepage must keep one consolidated research disclaimer.");
      const batteryUpdate = await evaluate(`(async () => {
        const status = document.querySelector('[data-testid="home-latest-status"]');
        const image = status?.querySelector('.home-research-graphic img');
        const figure = status?.querySelector('.home-research-graphic');
        image?.scrollIntoView({ block: "center" });
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await image?.decode();
        const details = status?.querySelector('details');
        const hero = document.querySelector(".portal-home-hero");
        const heroStyle = hero && getComputedStyle(hero);
        const heroRect = hero?.getBoundingClientRect();
        const statusRect = status?.getBoundingClientRect();
        const expectedLeft = heroRect && heroStyle
          ? heroRect.left + parseFloat(heroStyle.paddingLeft)
          : NaN;
        const expectedWidth = heroRect && heroStyle
          ? heroRect.width - parseFloat(heroStyle.paddingLeft) - parseFloat(heroStyle.paddingRight)
          : NaN;
        const checks = {
          date: status?.textContent.includes("Synthetic evidence · December 29, 2026"),
          title: status?.textContent.includes("Learning without forgetting"),
          testCount: status?.textContent.includes("14/14 focused Pareto-selector tests"),
          noWinner: status?.textContent.includes("full gate picked no winner"),
          directParagraphCount: status?.querySelectorAll(":scope > p:not(.font-code)").length,
          imageDimensions: image?.naturalWidth === 1536 && image.naturalHeight === 1024,
          imageAlt: Boolean(image?.alt),
          lazyImage: image?.loading === "lazy",
          imageWidth: image?.getBoundingClientRect().width,
          minimumImageWidth: image ? Math.min(status.clientWidth - 24, 544) * 0.95 : null,
          figureWidth: figure?.getBoundingClientRect().width,
          closedTextEquivalent: details ? !details.open : false,
          evidenceLinkCount: status?.querySelectorAll('a[href*="#december-29-evidence"]').length,
          researchLinkCount: status?.querySelectorAll('a[href*="#december-29-research-status"]').length,
        };
        checks.content = Boolean(
          checks.date &&
          checks.title &&
          checks.testCount &&
          checks.noWinner &&
          checks.directParagraphCount === 3 &&
          checks.imageDimensions &&
          checks.imageAlt &&
          checks.lazyImage &&
          checks.imageWidth >= checks.minimumImageWidth &&
          checks.imageWidth <= 545 &&
          checks.figureWidth <= 545 &&
          checks.closedTextEquivalent &&
          checks.evidenceLinkCount === 1 &&
          checks.researchLinkCount === 1,
        );
        window.scrollTo(0, 0);
        return {
          content: checks.content,
          checks,
          statusLeft: statusRect?.left,
          statusWidth: statusRect?.width,
          expectedLeft,
          expectedWidth,
        };
      })()`);
      assert.equal(
        batteryUpdate.content,
        true,
        `The homepage must show the December 29 summary, lazy responsive graphic, text equivalent and both links: ${JSON.stringify(batteryUpdate)}.`,
      );
      assert.ok(
        Math.abs(batteryUpdate.statusLeft - batteryUpdate.expectedLeft) <= 1 &&
          Math.abs(batteryUpdate.statusWidth - batteryUpdate.expectedWidth) <= 1,
        `The homepage research card must align to the hero content width: ${JSON.stringify(batteryUpdate)}.`,
      );
    }
    if (routeName === "support") {
      await evaluate(`document.documentElement.dataset.textSize = "large"`);
      await sleep(80);
      const supportTitleBounds = await evaluate(`(() => {
        const title = document.querySelector("#support-the-project #complementing-intelligence-title");
        const card = title?.closest(".support-project-section") ?? title?.closest("#support-the-project");
        if (!title || !card) return null;
        const titleRect = title.getBoundingClientRect();
        const cardRect = card.getBoundingClientRect();
        return {
          title: title.textContent.trim(),
          titleWidth: title.clientWidth,
          titleScrollWidth: title.scrollWidth,
          titleLeft: titleRect.left,
          titleRight: titleRect.right,
          cardLeft: cardRect.left,
          cardRight: cardRect.right,
          titleHeight: title.clientHeight,
          titleScrollHeight: title.scrollHeight,
          titleOverflowY: getComputedStyle(title).overflowY,
          cardOverflowX: getComputedStyle(card).overflowX,
        };
      })()`);
      assert.ok(supportTitleBounds, `${routeName}: Support card heading must be present at enlarged text.`);
      assert.ok(
        supportTitleBounds.titleScrollWidth <= supportTitleBounds.titleWidth + 1 &&
          supportTitleBounds.titleLeft >= supportTitleBounds.cardLeft - 1 &&
          supportTitleBounds.titleRight <= supportTitleBounds.cardRight + 1 &&
          !["hidden", "clip"].includes(supportTitleBounds.titleOverflowY) &&
          !["hidden", "clip"].includes(supportTitleBounds.cardOverflowX),
        `${routeName}: Support heading clipped or overflowed at enlarged text: ${JSON.stringify(supportTitleBounds)}.`,
      );
      await evaluate(`document.documentElement.dataset.textSize = "standard"`);
    }
    const buildIdentity = await waitFor(
      () => evaluate(`(() => {
        const footer = [...document.querySelectorAll("footer")].find((candidate) =>
          candidate.querySelector('[data-build-identity="generated"], [data-testid="footer-build-identity"]'),
        );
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
    if (["evidence", "labs", "math"].includes(routeName)) {
      const routeHeight = await evaluate("document.documentElement.scrollHeight");
      longPageHeightMeasurements[`${routeName} at 1280 × 900`] = routeHeight;
      assert.ok(
        Number.isFinite(routeHeight) && routeHeight > 0,
        `${routeName}: document height must be a finite positive measurement, got ${routeHeight}px.`,
      );
    }
    if (routeName === "evidence") {
      await evaluate(`(() => {
        const transcript = document.querySelector("#research-review-transcript");
        if (transcript) transcript.open = true;
      })()`);
    }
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
      if (routeName === "evidence") {
        const evidencePairs = pairs.filter((pair) => pair.label.startsWith("evidence verification link "));
        const reviewPairs = pairs.filter((pair) => pair.label.startsWith("research review link "));
        assert.ok(
          evidencePairs.length >= 3,
          `${theme}/${contrast}: expanded Evidence links must be included in actual-background contrast checks.`,
        );
        assert.ok(
          reviewPairs.length >= 4,
          `${theme}/${contrast}: expanded research-review links must be included in actual-background contrast checks.`,
        );
        for (const pair of evidencePairs) {
          if (!minimumEvidenceLinkContrast || pair.ratio < minimumEvidenceLinkContrast.ratio) {
            minimumEvidenceLinkContrast = { route: routeName, theme, contrast, ...pair };
          }
        }
        for (const pair of reviewPairs) {
          if (!minimumReviewLinkContrast || pair.ratio < minimumReviewLinkContrast.ratio) {
            minimumReviewLinkContrast = { route: routeName, theme, contrast, ...pair };
          }
        }
      }
      for (const pair of pairs) {
        if (!minimumContrast || pair.ratio < minimumContrast.ratio) {
          minimumContrast = { route: routeName, theme, contrast, ...pair };
        }
        assert.ok(pair.ratio >= 4.5, `${routeName} / ${theme} / contrast=${contrast}: ${pair.label} ${pair.ratio}:1 (${pair.foreground} on ${pair.background})`);
        contrastPairs += 1;
      }
      assert.equal(scan.emptyHeadings, 0, `${routeName} / ${theme}: no empty H2-H4 headings`);
      assert.equal(
        scan.visibleBlankHeadingsOutsideDetails,
        0,
        `${routeName} / ${theme}: a visibility-only blank heading must be inside a closed disclosure or excluded from the accessibility tree.`,
      );
      assert.equal(scan.headingLevelSkips, 0, `${routeName} / ${theme}: the accessible heading outline must not skip a level.`);
      assert.equal(scan.namedH1Count, 1, `${routeName} / ${theme}: each page has one named H1.`);
      collapsedDisclosureHeadingObservations += scan.namedHeadingsInClosedDetails;
      if (theme === "day") collapsedDisclosureHeadingCountsByRoute[routeName] = scan.namedHeadingsInClosedDetails;
      emptyHeadingChecks += 1;
      if (routeName === "labs" && scan.accessSize) {
        assert.ok(scan.accessSize[0] >= 44 && scan.accessSize[1] >= 44, `${theme}: Aa Access hit area must be at least 44px`);
      }
      observed.push({ route: routeName, theme, contrast, sampledTextPairs: pairs.length });
    }
    if (routeName === "evidence") {
      await evaluate(`(() => {
        const transcript = document.querySelector("#research-review-transcript");
        if (transcript) transcript.open = false;
      })()`);
    }
    if (routeName === "home") {
      const skip = await evaluate(inspectThemeExpression);
      assert.ok(skip.skipVisible, "Keyboard Tab must reveal the homepage skip link.");
    }

    for (const [width, height, label] of viewportCases) {
      await setViewport(width, height);
      await sleep(25);
      const dimensions = await evaluate(`({width:document.documentElement.clientWidth, scrollWidth:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth), scrollHeight:document.documentElement.scrollHeight})`);
      assert.ok(
        dimensions.scrollWidth <= dimensions.width + 1,
        `${routeName} / ${label}: horizontal overflow ${dimensions.scrollWidth}px > ${dimensions.width}px`,
      );
      viewportChecks += 1;
      if (routeName === "evidence" && width === 390) {
        const r3HeaderLayout = await evaluate(`(() => {
          const region = document.querySelector(".december-evidence-table-region");
          const table = region?.querySelector(".december-evidence-table");
          const headers = [...(table?.querySelectorAll("thead th") ?? [])].map((heading) => ({
            text: heading.textContent.trim(),
            whiteSpace: getComputedStyle(heading).whiteSpace,
          }));
          return region && table ? {
            overflowX: getComputedStyle(region).overflowX,
            regionWidth: region.clientWidth,
            tableWidth: table.scrollWidth,
            headers,
          } : null;
        })()`);
        assert.ok(r3HeaderLayout, "Evidence must expose the R3 table and its scroll region.");
        for (const label of ["EOS", "Errors"]) {
          const header = r3HeaderLayout.headers.find((item) => item.text === label);
          assert.equal(header?.whiteSpace, "nowrap", `${label} table heading must stay on one line.`);
        }
        assert.equal(r3HeaderLayout.overflowX, "auto", "the narrow R3 table remains keyboard-scrollable within its region.");
        assert.ok(r3HeaderLayout.tableWidth > r3HeaderLayout.regionWidth, "the wide research table scrolls inside its region rather than widening the page.");
      }
      if (routeName === "home" && (width === 390 || width === 1280)) homeHeightMeasurements[`${width}px`] = dimensions.scrollHeight;
      if (["evidence", "labs", "math"].includes(routeName) && width === 1280 && height === 937) {
        longPageHeightMeasurements[`${routeName} at 1280 × 937`] = dimensions.scrollHeight;
        assert.ok(
          Number.isFinite(dimensions.scrollHeight) && dimensions.scrollHeight > 0,
          `${routeName}: desktop document height must be finite and positive, got ${dimensions.scrollHeight}px.`,
        );
      }
      if (routeName === "math" && [390, 844, 1280].includes(width)) {
        const layout = await evaluate(`(() => {
          const title = document.querySelector("main#main h1");
        const main = document.querySelector("main#main");
        const headerRow = document.querySelector("header .header-row");
        const brandGroup = document.querySelector("header .brand-group");
          const mark = document.querySelector("header .static-mark, header .brand-square");
          const nav = document.querySelector("main#main nav.portal-quick-jumps");
          if (!title || !mark || !nav) return null;
          const titleRect = title.getBoundingClientRect();
          const markRect = mark.getBoundingClientRect();
        const rectSnapshot = (element) => {
          if (!element) return null;
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return {
            left: Number(rect.left.toFixed(1)),
            width: Number(rect.width.toFixed(1)),
            paddingLeft: style.paddingLeft,
            paddingRight: style.paddingRight,
            marginLeft: style.marginLeft,
            maxWidth: style.maxWidth,
          };
        };
          const links = [...nav.querySelectorAll("a")].map((link) => {
            const rect = link.getBoundingClientRect();
            return { height: rect.height, left: rect.left, right: rect.right };
          });
          return {
            titleLeft: titleRect.left,
            markLeft: markRect.left,
            main: rectSnapshot(main),
            headerRow: rectSnapshot(headerRow),
            brandGroup: rectSnapshot(brandGroup),
            links,
            viewportWidth: document.documentElement.clientWidth,
          };
        })()`);
        assert.ok(layout, `${label}: Math title, shared brand mark, and quick-jumps must be present.`);
        assert.ok(
          Math.abs(layout.titleLeft - layout.markLeft) <= 2,
          `${label}: Math title gutter must align with the shared brand mark: ${JSON.stringify(layout)}.`,
        );
        assert.ok(
          layout.links.every((link) =>
            link.height >= 44 && link.left >= 0 && link.right <= layout.viewportWidth + 1
          ),
          `${label}: Math jump links must remain touch-sized and inside the viewport.`,
        );
      }
      if (routeName === "math") {
        const lossExposureSpacing = await evaluate(`(() => {
          const details = document.querySelector("#december-30-math > div > div[lang='en']");
          if (!details) return null;
          const style = getComputedStyle(details);
          return { display: style.display, rowGap: parseFloat(style.rowGap) };
        })()`);
        assert.ok(
          lossExposureSpacing && lossExposureSpacing.display === "grid" && lossExposureSpacing.rowGap >= 12,
          `${label}: December 30 loss/exposure text has readable spacing: ${JSON.stringify(lossExposureSpacing)}.`,
        );
      }
      if (routeName === "legal" && [390, 1280].includes(width)) {
        const layout = await evaluate(`(() => {
          const title = document.querySelector("main#main h1");
          const mark = document.querySelector("header.portal-header .static-mark");
          if (!title || !mark) return null;
          return {
            titleLeft: title.getBoundingClientRect().left,
            markLeft: mark.getBoundingClientRect().left,
          };
        })()`);
        assert.ok(layout, `${label}: Legal must expose its title and shared brand mark.`);
        assert.ok(
          Math.abs(layout.titleLeft - layout.markLeft) <= 2,
          `${label}: Legal title gutter aligns with the shared brand mark: ${JSON.stringify(layout)}.`,
        );
      }
      if (routeName === "labs" && [390, 844, 1280].includes(width)) {
        const links = await evaluate(`(() => {
          const nav = document.querySelector(".labs-section-nav");
          return nav ? [...nav.querySelectorAll("a")].map((link) => {
            const rect = link.getBoundingClientRect();
            return { text: link.textContent.trim(), height: rect.height, left: rect.left, right: rect.right };
          }) : null;
        })()`);
        assert.equal(links?.length, 10, `${label}: Device Lab must expose ten quick-jump chips.`);
        assert.ok(
          links.some((link) => link.text.includes("WebGPU")) &&
            links.every((link) => link.height >= 44 && link.left >= 0 && link.right <= width + 1),
          `${label}: all Lab quick-jump chips, including WebGPU, must stay touch-sized and inside the viewport.`,
        );
      }
      if (width === 390) {
        const targets = await evaluate(mobileHitTargetExpression);
        assert.ok(targets.access && targets.access[0] >= 44 && targets.access[1] >= 44, `${routeName} / ${label}: Aa Access hit area must be at least 44×44 CSS px.`);
        assert.ok(targets.learn && targets.learn[0] >= 44 && targets.learn[1] >= 44, `${routeName} / ${label}: footer Learn link must be at least 44×44 CSS px; measured ${JSON.stringify(targets.learn)}.`);
        mobileTargetChecks += 1;
        const controlLabels = await evaluate(inspectThemeExpression);
        for (const target of controlLabels.controlTargets) {
          assert.ok(
            target.width >= 44 && target.height >= 44,
            `${routeName} / ${label}: checkbox/radio label target "${target.text}" is ${target.width}×${target.height}px.`,
          );
          checkboxRadioLabelChecks += 1;
        }
        if (routeName === "home") {
          const primaryActionRects = await evaluate(`([...document.querySelectorAll('.portal-home-actions[aria-label="Primary actions"] a[href]')].map((link) => {
            const rect = link.getBoundingClientRect();
            return { top: rect.top, bottom: rect.bottom };
          }))`);
          assert.equal(primaryActionRects.length, 1, "Home mobile must keep one prominent local demo action.");
          assert.ok(
            primaryActionRects.every((rect) => rect.top >= 0 && rect.bottom <= 844),
            `The Home local demo action must be visible at 390×844 CSS px: ${JSON.stringify(primaryActionRects)}.`,
          );
        }
      }
    }

    if (routeName === "home") {
      await setViewport(390, 844);
      const primaryActionVisible = await evaluate(`(() => {
        const action = document.querySelector('.portal-home-actions a[href="#use-archon"]');
        if (!action) return false;
        const rect = action.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.bottom <= window.innerHeight;
      })()`);
      assert.equal(primaryActionVisible, true, "The primary local-demo action must remain visible in the first 390×844 viewport.");
      const demoResult = await evaluate(`(() => {
        const link = document.querySelector('.portal-home-actions a[href*="use-archon"], a[href="#use-archon"]');
        const target = document.getElementById("use-archon");
        if (!link || !target) return false;
        link.click();
        return window.location.hash.includes("use-archon") && target.isConnected;
      })()`);
      assert.equal(demoResult, true, "Homepage local-demo action must still resolve to its existing target.");
    }
    await setViewport(390, 844);
    const mobileMenuButtonExists = await evaluate(`(() => {
      const button = document.querySelector('[data-testid="portal-menu-toggle"], button.portal-menu-toggle');
      if (!button) return false;
      button.focus();
      return document.activeElement === button;
    })()`);
    assert.equal(mobileMenuButtonExists, true, `${routeName}: mobile menu trigger must exist.`);
    await dispatchKey("Enter");
    await waitFor(
      () => evaluate(`document.querySelector('[data-testid="portal-menu-toggle"], button.portal-menu-toggle')?.getAttribute("aria-expanded") === "true"`),
      `${routeName} mobile menu open`,
    );
    const mobileMenuFocus = await evaluate(`(() => {
      const button = document.querySelector('[data-testid="portal-menu-toggle"], button.portal-menu-toggle');
      const nav = document.getElementById("portal-mobile-nav") ?? document.getElementById("portal-static-navigation");
      return Boolean(
        button &&
        nav &&
        !nav.hidden &&
        nav.contains(document.activeElement) &&
        document.activeElement instanceof HTMLAnchorElement &&
        document.activeElement === nav.querySelector("a[href]")
      );
    })()`);
    assert.equal(mobileMenuFocus, true, `${routeName}: opening the mobile menu must move keyboard focus into navigation.`);
    await dispatchKey("Tab", { shift: true });
    const shiftTabWrapped = await evaluate(`(() => {
      const nav = document.getElementById("portal-mobile-nav") ?? document.getElementById("portal-static-navigation");
      return document.activeElement === nav?.querySelector("a[href]:last-of-type");
    })()`);
    assert.equal(shiftTabWrapped, true, `${routeName}: Shift+Tab from the first menu link must reach the last link.`);
    await dispatchKey("Tab");
    const tabWrapped = await evaluate(`(() => {
      const nav = document.getElementById("portal-mobile-nav") ?? document.getElementById("portal-static-navigation");
      return document.activeElement === nav?.querySelector("a[href]");
    })()`);
    assert.equal(tabWrapped, true, `${routeName}: Tab from the last menu link must wrap to the first link.`);
    await dispatchKey("Escape");
    const mobileMenuRestored = await evaluate(`(() => {
      const button = document.querySelector('[data-testid="portal-menu-toggle"], button.portal-menu-toggle');
      return button?.getAttribute("aria-expanded") === "false" && document.activeElement === button;
    })()`);
    assert.equal(mobileMenuRestored, true, `${routeName}: Escape must close the mobile menu and restore focus.`);
    await evaluate(`document.querySelector('[data-testid="portal-menu-toggle"], button.portal-menu-toggle')?.click()`);
    await waitFor(
      () => evaluate(`document.querySelector('[data-testid="portal-menu-toggle"], button.portal-menu-toggle')?.getAttribute("aria-expanded") === "true"`),
      `${routeName} pointer menu open`,
    );
    await waitFor(
      () => evaluate(`(() => {
        const nav = document.getElementById("portal-mobile-nav") ?? document.getElementById("portal-static-navigation");
        return Boolean(nav && nav.contains(document.activeElement));
      })()`),
      `${routeName} pointer-open focus`,
    );
    await evaluate(`document.querySelector('[data-testid="portal-menu-toggle"], button.portal-menu-toggle')?.click()`);
    await waitFor(
      () => evaluate(`document.querySelector('[data-testid="portal-menu-toggle"], button.portal-menu-toggle')?.getAttribute("aria-expanded") === "false"`),
      `${routeName} pointer menu close`,
    );
    const pointerMenuRestored = await evaluate(`(() => {
      const button = document.querySelector('[data-testid="portal-menu-toggle"], button.portal-menu-toggle');
      return document.activeElement === button;
    })()`);
    assert.equal(pointerMenuRestored, true, `${routeName}: closing the mobile menu from its trigger must restore focus.`);
    mobileMenuCycles += 1;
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
    if (routeName === "labs") {
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
      const staticSkipFocused = await evaluate(`document.activeElement?.matches('a.skip-link[href="#route-reading"]') === true`);
      assert.equal(staticSkipFocused, true, "No-JavaScript Labs must expose its skip link first to keyboard users.");
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await waitFor(
        () => evaluate(`location.hash === "#route-reading" && document.activeElement === document.getElementById("route-reading")`),
        "No-JavaScript Labs keyboard skip target focus",
      );
      labsSkipLinkChecks += 1;
    }
    if (routeName === "evidence") {
      await evaluate(`(() => {
        const summary = [...document.querySelectorAll("summary")].find((item) =>
          item.textContent.toLowerCase().includes("verification data"),
        );
        if (summary) summary.closest("details").open = true;
        return Boolean(summary);
      })()`);
    }
    const noJsTargets = await evaluate(mobileHitTargetExpression);
    assert.ok(noJsTargets.access && noJsTargets.access[0] >= 44 && noJsTargets.access[1] >= 44, `${routeName} no-JavaScript: Aa Access hit area must be at least 44×44 CSS px.`);
    assert.ok(noJsTargets.learn && noJsTargets.learn[0] >= 44 && noJsTargets.learn[1] >= 44, `${routeName} no-JavaScript: footer Learn link must be at least 44×44 CSS px; measured ${JSON.stringify(noJsTargets.learn)}.`);
    mobileTargetChecks += 1;
    const noJsExpectedPath = new URL(routePath, `${previewUrl}/`).pathname.replace(/\/?$/, "/");
    const noJsActivePaths = await evaluate(`[...document.querySelectorAll('header nav a[aria-current="page"]')].map((link) => new URL(link.href).pathname.replace(/\\/?$/, "/"))`);
    assert.ok(noJsActivePaths.length > 0 && noJsActivePaths.every((activePath) => activePath === noJsExpectedPath), `${routeName} no-JavaScript: navigation must mark the current route active.`);
    const noJsHeader = await evaluate(`(() => {
      const header = document.querySelector("header");
      const container = header?.matches(".portal-header") ? header : header?.querySelector(".portal-header") ?? header;
      const nav = container?.querySelector("nav.portal-static-nav, nav.site-nav, nav.legal-nav");
      const search = container?.querySelector("details.site-search");
      const access = container?.querySelector("details.static-accessibility-settings");
      const mark = container?.querySelector(".static-mark, .brand-square, .brand-monogram");
      const wordmark = container?.querySelector(".static-wordmark, .brand-wordmark");
      return {
        links: [...(nav?.querySelectorAll("a[href]") ?? [])].map((link) => link.textContent.trim()),
        currentCount: nav?.querySelectorAll('a[aria-current="page"]').length ?? 0,
        searchCount: container?.querySelectorAll("details.site-search").length ?? 0,
        accessCount: container?.querySelectorAll("details.static-accessibility-settings").length ?? 0,
        mark: mark?.textContent.trim() ?? "",
        wordmark: wordmark?.textContent.trim() ?? "",
        searchBeforeAccess: Boolean(search && access && search.compareDocumentPosition(access) & Node.DOCUMENT_POSITION_FOLLOWING),
      };
    })()`);
    if (routeName !== "research alias") {
      assert.equal(noJsHeader.links.length, 7, `${routeName} no-JavaScript: static navigation must retain all seven routes.`);
      assert.equal(noJsHeader.links.at(-1), "Legal", `${routeName} no-JavaScript: Legal must be the final shared route link.`);
      assert.equal(noJsHeader.currentCount, 1, `${routeName} no-JavaScript: exactly one route must be active.`);
      assert.equal(noJsHeader.searchCount, 1, `${routeName} no-JavaScript: Search must be available once.`);
      assert.equal(noJsHeader.accessCount, 1, `${routeName} no-JavaScript: Aa Access must be available once.`);
      assert.equal(noJsHeader.mark, "A", `${routeName} no-JavaScript: the square A mark must remain present.`);
      assert.ok(noJsHeader.wordmark.includes("Archon"), `${routeName} no-JavaScript: brand casing must read Archon.`);
      assert.equal(noJsHeader.searchBeforeAccess, true, `${routeName} no-JavaScript: Search must precede Aa Access.`);
    }
    const noJsBuildIdentity = await evaluate(`(() => {
      const identity = document.querySelector('footer [data-build-identity="generated"]');
      const sha = identity?.querySelector("code")?.textContent.trim();
      const link = identity?.querySelector('a[href*="build-info.json"]');
      return sha && /^[a-f0-9]{40}$/.test(sha) && link
        ? {sha, metadataPath: new URL(link.href).pathname}
        : null;
    })()`);
    assert.ok(noJsBuildIdentity, `${routeName} no-JavaScript: static footer must expose full build metadata.`);
    assert.ok(noJsBuildIdentity.metadataPath.endsWith("/build-info.json"), `${routeName} no-JavaScript: metadata link must resolve to build-info.json`);
    if (routeName === "evidence") {
      const archiveLinks = await evaluate(`(() => {
        const transcript = document.querySelector("#research-review-transcript");
        if (transcript) transcript.open = true;
        return transcript?.querySelectorAll("a[href]").length ?? 0;
      })()`);
      assert.ok(archiveLinks >= 12, "No-JavaScript research review transcript and source links must be present for contrast checks.");
    }
    if (routeName === "home") {
      const noJavaScriptImageRender = await evaluate(inspectNewYearsImageRender);
      assert.ok(
        noJavaScriptImageRender &&
          noJavaScriptImageRender.complete &&
          noJavaScriptImageRender.naturalWidth === 1536 &&
          noJavaScriptImageRender.naturalHeight === 1024 &&
          noJavaScriptImageRender.imageWidth > 0 &&
          noJavaScriptImageRender.imageWidth <= noJavaScriptImageRender.viewportWidth &&
          noJavaScriptImageRender.centered &&
          noJavaScriptImageRender.documentWidth <= noJavaScriptImageRender.viewportWidth &&
          noJavaScriptImageRender.objectFit === "contain",
        `No-JavaScript Home must decode and fit the lazy New Year image without cropping or overflow: ${JSON.stringify(noJavaScriptImageRender)}.`,
      );
    }
    for (const [theme, contrast] of themeModes) {
      await setTheme(theme, contrast, false);
      const scan = await evaluate(inspectThemeExpression);
      if (routeName === "evidence") {
        assert.ok(
          scan.pairs.filter((pair) => pair.label.startsWith("evidence verification link ")).length >= 3,
          `No-JavaScript ${theme}/${contrast}: expanded Evidence links must be contrast-checked.`,
        );
        assert.ok(
          scan.pairs.filter((pair) => pair.label.startsWith("research review link ")).length >= 12,
          `No-JavaScript ${theme}/${contrast}: expanded research-review links must be contrast-checked.`,
        );
      }
      for (const pair of scan.pairs) {
        if (!minimumContrast || pair.ratio < minimumContrast.ratio) {
          minimumContrast = { route: `${routeName} no-JavaScript`, theme, contrast, ...pair };
        }
        assert.ok(pair.ratio >= 4.5, `${routeName} no-JavaScript / ${theme} / contrast=${contrast}: ${pair.label} ${pair.ratio}:1 (${pair.foreground} on ${pair.background}); ${pair.text}; ${pair.element}`);
        contrastPairs += 1;
      }
      if (routeName === "evidence") {
        for (const pair of scan.pairs.filter((item) => item.label.startsWith("evidence verification link "))) {
          if (!minimumEvidenceLinkContrast || pair.ratio < minimumEvidenceLinkContrast.ratio) {
            minimumEvidenceLinkContrast = { route: `${routeName} no-JavaScript`, theme, contrast, ...pair };
          }
        }
        for (const pair of scan.pairs.filter((item) => item.label.startsWith("research review link "))) {
          if (!minimumReviewLinkContrast || pair.ratio < minimumReviewLinkContrast.ratio) {
            minimumReviewLinkContrast = { route: `${routeName} no-JavaScript`, theme, contrast, ...pair };
          }
        }
      }
      assert.equal(scan.emptyHeadings, 0, `${routeName} no-JavaScript / ${theme}: no empty H2-H4 headings`);
      assert.equal(
        scan.visibleBlankHeadingsOutsideDetails,
        0,
        `${routeName} no-JavaScript / ${theme}: visibility-only blank headings are not mistaken for empty headings.`,
      );
      assert.equal(scan.headingLevelSkips, 0, `${routeName} no-JavaScript / ${theme}: the heading outline must not skip a level.`);
      assert.equal(scan.namedH1Count, 1, `${routeName} no-JavaScript / ${theme}: each page has one named H1.`);
      collapsedDisclosureHeadingObservations += scan.namedHeadingsInClosedDetails;
      if (theme === "day") noJavaScriptCollapsedHeadingCountsByRoute[routeName] = scan.namedHeadingsInClosedDetails;
      emptyHeadingChecks += 1;
      noJavaScriptChecks += 1;
    }
    if (routeName === "evidence") {
      await evaluate(`(() => {
        const transcript = document.querySelector("#research-review-transcript");
        if (transcript) transcript.open = false;
      })()`);
    }
    if (["evidence", "labs", "math"].includes(routeName)) {
      await setViewport(1280, 937);
      const height = await evaluate("document.documentElement.scrollHeight");
      longPageHeightMeasurements[`${routeName} no-JavaScript at 1280 × 937`] = height;
      assert.ok(
        Number.isFinite(height) && height > 0,
        `${routeName} no-JavaScript: desktop document height must be finite and positive, got ${height}px.`,
      );
      await setViewport(390, 844);
    }
  }

  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await setViewport(390, 844);
  await send("Page.navigate", { url: `${previewUrl}/evidence/#accessibility-design-system-2026-12-21` });
  await waitFor(async () => {
    try {
      return await evaluate(`(() => {
        const target = document.getElementById("accessibility-design-system-2026-12-21");
        const top = target?.getBoundingClientRect().top;
        return target && window.location.hash.includes("accessibility-design-system-2026-12-21") && top >= -100 && top <= 200;
      })()`);
    } catch {
      return false;
    }
  }, "no-JavaScript dated-evidence deep link");
  const noJsDeepLink = await evaluate(`Boolean(document.getElementById("accessibility-design-system-2026-12-21"))`);
  assert.equal(noJsDeepLink, true, "The dated Evidence deep link must scroll to the target without JavaScript.");
  for (const [routePath, targetId, routeName] of [
    ["/labs/#device-study", "device-study", "Labs"],
    ["/math/#energy", "energy", "Math"],
    ["/math/#math-tools", "math-tools", "Math interactive tools"],
    ["/math/#efficiency-standard", "efficiency-standard", "Math efficiency standard"],
  ]) {
    await send("Page.navigate", { url: `${previewUrl}${routePath}` });
    await waitFor(
      () => evaluate(`(() => {
        const target = document.getElementById(${JSON.stringify(targetId)});
        const details = target?.closest("details");
        return Boolean(
          target &&
          details?.open &&
          target.getBoundingClientRect().top >= -100 &&
          document.documentElement.scrollWidth <= window.innerWidth
        );
      })()`),
      `${routeName} no-JavaScript deep link disclosure`,
    );
  }
  await send("Emulation.setScriptExecutionDisabled", { value: false });
  await send("Page.navigate", { url: `${previewUrl}/evidence/#accessibility-design-system-2026-12-21` });
  await waitFor(async () => {
    try {
      return await evaluate(`(() => {
        const target = document.getElementById("accessibility-design-system-2026-12-21");
        const top = target?.getBoundingClientRect().top;
        return target && window.location.hash.includes("accessibility-design-system-2026-12-21") && top >= -100 && top <= 200;
      })()`);
    } catch {
      return false;
    }
  }, "JavaScript dated-evidence deep link");
  const jsDeepLink = await evaluate(`Boolean(document.getElementById("accessibility-design-system-2026-12-21"))`);
  assert.equal(jsDeepLink, true, "The dated Evidence deep link must scroll to the target with JavaScript.");
  for (const [routePath, targetId, routeName] of [
    ["/labs/#benchmark-lab", "benchmark-lab", "Labs"],
    ["/math/#energy", "energy", "Math"],
    ["/math/#math-tools", "math-tools", "Math interactive tools"],
    ["/math/#efficiency-standard", "efficiency-standard", "Math efficiency standard"],
  ]) {
    await send("Page.navigate", { url: `${previewUrl}${routePath}` });
    await waitFor(
      () => evaluate(`(() => {
        const target = document.getElementById(${JSON.stringify(targetId)});
        if (!target) return false;
        const ancestors = [];
        for (let node = target; node instanceof Element; node = node.parentElement) {
          if (node instanceof HTMLDetailsElement) ancestors.push(node);
        }
        return ancestors.length > 0 &&
          ancestors.every((details) => details.open) &&
          document.documentElement.scrollWidth <= window.innerWidth;
      })()`),
      `${routeName} JavaScript deep link disclosure`,
    );
  }
  await send("Emulation.setEmulatedMedia", { features: [] });

  await setViewport(390, 844);
  await send("Page.navigate", { url: `${previewUrl}/` });
  await waitFor(async () => {
    try {
      return await evaluate("document.readyState === 'complete' && Boolean(document.querySelector('[data-testid=\"portal-menu-toggle\"]'))");
    } catch {
      return false;
    }
  }, "interactive homepage keyboard navigation");
  await evaluate(`document.querySelector('[data-testid="portal-menu-toggle"]').click()`);
  await sleep(50);
  const menuOpened = await evaluate(`document.querySelector('[data-testid="portal-menu-toggle"]').getAttribute("aria-expanded") === "true"`);
  assert.equal(menuOpened, true, "Mobile menu button must open the navigation drawer.");
  await sleep(50);
  const drawerReceivedFocus = await evaluate(`(() => {
    const drawer = document.getElementById("portal-mobile-nav");
    return !drawer.hidden && drawer.contains(document.activeElement);
  })()`);
  assert.equal(drawerReceivedFocus, true, "Opening the mobile menu must move focus into the drawer.");
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  const menuRestoredFocus = await evaluate(`(() => {
    const button = document.querySelector('[data-testid="portal-menu-toggle"]');
    return button.getAttribute("aria-expanded") === "false" && document.activeElement === button;
  })()`);
  assert.equal(menuRestoredFocus, true, "Escape must close the mobile menu and restore focus to its trigger.");

  const settingsOpened = await evaluate(`(() => {
    const details = document.getElementById("accessibility-settings");
    details.querySelector("summary").click();
    return details.open &&
      document.querySelectorAll('#accessibility-settings-panel input[type="radio"][name="archon-color-theme"]').length === 3;
  })()`);
  assert.equal(settingsOpened, true, "Accessible settings must expose all three theme choices.");
  const settingsPanelVisible = await waitFor(
    () => evaluate(`(() => {
      const panel = document.querySelector("#accessibility-settings-panel");
      return Boolean(panel && !panel.hidden && panel.getBoundingClientRect().height > 0);
    })()`),
    "visible Accessible settings panel",
  );
  assert.equal(settingsPanelVisible, true);
  await evaluate(`document.querySelector('[data-testid="theme-day"]').click()`);
  await evaluate(`document.querySelector('[data-testid="theme-day"]').focus()`);
  await sleep(50);
  const dayPreference = await evaluate(`(() => {
    const preferences = JSON.parse(localStorage.getItem("archon-accessibility-preferences-v1") || "{}");
    return document.documentElement.dataset.theme === "day" && preferences.theme === "day";
  })()`);
  assert.equal(dayPreference, true, "The Day theme control must update the existing preference and persist it.");
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await sleep(50);
  const settingsRestoredFocus = await evaluate(`(() => {
    const details = document.getElementById("accessibility-settings");
    const summary = details.querySelector("summary");
    return !details.open && document.activeElement === summary;
  })()`);
  assert.equal(settingsRestoredFocus, true, "Escape must close Accessible settings and restore focus to Aa Access.");

  currentRouteName = "Evidence theme persistence";
  await setViewport(1280, 937);
  await send("Page.navigate", { url: `${previewUrl}/evidence/` });
  await waitFor(
    () => evaluate(`Boolean(document.querySelector(".archon-site") && document.querySelector('[data-testid="theme-day"]'))`),
    "Evidence theme persistence route",
  );
  const selectStoredTheme = async (theme) => {
    const selected = await evaluate(`(() => {
      const details = document.getElementById("accessibility-settings");
      if (!details) return false;
      if (!details.open) details.querySelector("summary").click();
      const input = document.querySelector('[data-testid="theme-${theme}"]');
      if (!input) return false;
      input.click();
      return true;
    })()`);
    assert.equal(selected, true, `${theme}: Accessible settings must select the requested theme.`);
    const expectedTheme = theme === "day" ? "day" : "low-glare";
    await waitFor(
      () => evaluate(`document.documentElement.dataset.theme === ${JSON.stringify(expectedTheme)}`),
      `${theme} theme preference application`,
    );
  };
  const checkStoredEvidenceLink = async (expectedTheme) => {
    const theme = await evaluate(`document.documentElement.dataset.theme`);
    assert.equal(theme, expectedTheme, `Reload must preserve the ${expectedTheme} preference.`);
    const opened = await evaluate(`(() => {
      const summary = [...document.querySelectorAll("summary")].find((item) =>
        item.textContent.includes("Open verification data, limitations, and related routes"),
      );
      if (!summary) return false;
      summary.closest("details").open = true;
      return true;
    })()`);
    assert.equal(opened, true, "Expanded Evidence verification disclosure must be present.");
    const scan = await evaluate(inspectThemeExpression);
    const link = scan.pairs.find((pair) => pair.label === "evidence verification link 0");
    assert.ok(link, `${expectedTheme}: expanded verification link must be visible.`);
    assert.ok(
      link.ratio >= 4.5,
      `${expectedTheme}: expanded verification link contrast is ${link.ratio}:1 (${link.foreground} on ${link.background}).`,
    );
    return { theme: expectedTheme, ratio: link.ratio, foreground: link.foreground, background: link.background };
  };
  await selectStoredTheme("low-glare");
  await send("Page.reload");
  await waitFor(
    () => evaluate(`document.documentElement.dataset.theme === "low-glare" && Boolean(document.querySelector(".archon-site"))`),
    "low-glare reload",
  );
  const lowGlareEvidenceLink = await checkStoredEvidenceLink("low-glare");
  await selectStoredTheme("day");
  await send("Page.reload");
  await waitFor(
    () => evaluate(`document.documentElement.dataset.theme === "day" && Boolean(document.querySelector(".archon-site"))`),
    "day reload",
  );
  const dayEvidenceLink = await checkStoredEvidenceLink("day");
  observed.push({
    route: "expanded Evidence link after stored theme reload",
    lowGlare: lowGlareEvidenceLink,
    day: dayEvidenceLink,
  });

  assert.deepEqual(unexpectedModelRequests, [], `Browser layout tests must not download model weights or invoke inference endpoints: ${JSON.stringify(unexpectedModelRequests)}.`);
  assert.deepEqual(failedRequests, [], `Browser layout tests encountered failed HTTP/network requests: ${JSON.stringify(failedRequests)}.`);
  assert.deepEqual(browserErrors, [], `Browser layout tests encountered JavaScript/console errors: ${JSON.stringify(browserErrors)}.`);
  console.log(
    `Theme contrast/browser checks passed: ${contrastPairs} WCAG AA text pairs, ${viewportChecks} route/viewport overflow checks, ${emptyHeadingChecks} route/theme heading-name checks, ${collapsedDisclosureHeadingObservations} named headings hidden by closed disclosures (not counted as empty), ${noJavaScriptChecks} no-JavaScript theme-route states, ${mobileTargetChecks} mobile Aa/footer hit-area checks, ${checkboxRadioLabelChecks} checkbox/radio label targets, 8 direct deep-link/disclosure checks, ${mobileMenuCycles} mobile-menu keyboard cycles, ${labsSkipLinkChecks} Labs skip-link activations, and persisted theme switching; closed-disclosure counts by route: ${JSON.stringify(collapsedDisclosureHeadingCountsByRoute)}; no-JavaScript counts: ${JSON.stringify(noJavaScriptCollapsedHeadingCountsByRoute)}; minimum sampled contrast ${JSON.stringify(minimumContrast)}, minimum expanded Evidence-link contrast ${JSON.stringify(minimumEvidenceLinkContrast)}, minimum research-review link contrast ${JSON.stringify(minimumReviewLinkContrast)}; homepage height ${JSON.stringify(homeHeightMeasurements)}; long-page heights ${JSON.stringify(longPageHeightMeasurements)}.`,
  );
  console.log(JSON.stringify(observed));
} finally {
  socket?.close();
  if (process.platform !== "win32" && chrome.pid) {
    try {
      process.kill(-chrome.pid, "SIGTERM");
    } catch {
      // The browser process group may already have exited.
    }
  }
  chrome.kill("SIGTERM");
  await new Promise((resolve) => chrome.once("exit", resolve)).catch(() => {});
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

import r3 from "../src/content/december-30-r3.json" with { type: "json" };
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { siteRouteCopy } from "../src/components/site-route-copy.ts";
import { december29HomeCopy } from "../src/components/december-29-home-copy.ts";

const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const previewUrl = (process.env.ARCHON_PREVIEW_URL || "http://127.0.0.1:80").replace(/\/+$/, "");
const languages = ["en-US", "en-GB", "es", "fr", "ja", "ko", "uk"];
const routes = [
  { path: "/", anchor: "home-latest-research-title", mode: "home", staticLang: "en-US", staticMainLang: "en-US" },
  { path: "/learn/", anchor: "journey-discover", mode: "learn", staticLang: "en-US", staticMainLang: "en" },
  { path: "/evidence/", anchor: "research-questions", mode: "evidence", staticLang: "en", staticMainLang: "en" },
  { path: "/research/", anchor: "research-questions", mode: "research", staticLang: "en", staticMainLang: "en" },
  { path: "/labs/", anchor: "device-study", mode: "labs", staticLang: "en", staticMainLang: "en" },
  { path: "/math/", anchor: "stage05-pareto-math", mode: "math", staticLang: "en", staticMainLang: "en" },
  { path: "/support/", anchor: "support-the-project", mode: "support", staticLang: "en-US", staticMainLang: "en" },
  { path: "/legal/", anchor: "research-title", mode: "static", staticLang: "en", staticMainLang: "en" },
];
const themeLabels = {
  "en-US": "Color theme",
  "en-GB": "Color theme",
  es: "Tema de color",
  fr: "Thème de couleur",
  ja: "配色",
  ko: "색상 테마",
  uk: "Колірна тема",
};
const themeOptionLabels = {
  "en-US": ["Light / Day", "Dark / Low-glare", "Red relief"],
  "en-GB": ["Light / Day", "Dark / Low-glare", "Red relief"],
  es: ["Claro / día", "Oscuro / menos brillo", "Modo rojo de alivio"],
  fr: ["Clair / jour", "Sombre / faible luminosité", "Mode rouge apaisant"],
  ja: ["ライト / 昼", "ダーク / 低グレア", "赤色軽減"],
  ko: ["밝게 / 주간", "어둡게 / 눈부심 완화", "적색 완화"],
  uk: ["Світла / день", "Темна / менше відблисків", "Червоний режим"],
};
const accessibilityControlLabels = {
  "en-US": {
    open: "Aa Access · text, contrast, and math",
    language: "Language",
    math: "Math display",
    textSize: "Text size",
    contrast: "Higher contrast",
  },
  "en-GB": {
    open: "Aa Access · text, contrast, and math",
    language: "Language",
    math: "Math display",
    textSize: "Text size",
    contrast: "Higher contrast",
  },
  es: { open: "Acceso — Ajustes de accesibilidad", language: "Idioma", math: "Formato matemático", textSize: "Tamaño del texto", contrast: "Más contraste" },
  fr: { open: "Accès — Paramètres d’accessibilité", language: "Langue", math: "Affichage des maths", textSize: "Taille du texte", contrast: "Contraste renforcé" },
  ja: { open: "設定 — アクセシビリティ設定", language: "言語", math: "数式の表示", textSize: "文字サイズ", contrast: "高コントラスト" },
  ko: { open: "설정 — 접근성 설정", language: "언어", math: "수식 표시", textSize: "글자 크기", contrast: "고대비" },
  uk: { open: "Доступ — Налаштування доступності", language: "Мова", math: "Відображення математики", textSize: "Розмір тексту", contrast: "Вищий контраст" },
};
const staticScopePhrases = {
  "en-US": "static reader",
  "en-GB": "static reader",
  es: "versión estática",
  fr: "version statique",
  ja: "静的",
  ko: "정적",
  uk: "Статична",
};
const storageKey = "archon-accessibility-preferences-v1";
const profile = await mkdtemp(path.join(os.tmpdir(), "archon-localization-"));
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
let socket;
let sequence = 0;
const pending = new Map();
const browserErrors = [];
const failedRequests = [];
const expectedNavigationCancellations = [];
const requestsById = new Map();
const unexpectedModelRequests = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(readiness, description, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const value = await readiness();
      if (value) return value;
    } catch {
      // Navigation and hydration can briefly interrupt a protocol evaluation.
    }
    await sleep(40);
  }
  throw new Error(`Timed out waiting for ${description}. ${chromeStderr}`);
}

chrome.stderr.setEncoding("utf8");
chrome.stderr.on("data", (chunk) => {
  chromeStderr += chunk;
});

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
    return (await response.json()).find((target) => target.type === "page") ?? null;
  }, "Chromium page");
  socket = new WebSocket(targets.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data));
    if (message.method === "Runtime.exceptionThrown") {
      browserErrors.push(message.params.exceptionDetails?.exception?.description ?? message.params.exceptionDetails?.text ?? "Browser exception");
    }
    if (message.method === "Log.entryAdded" && message.params.entry?.level === "error") {
      browserErrors.push(message.params.entry.text);
    }
    if (message.method === "Network.requestWillBeSent") {
      const { requestId, request, type } = message.params;
      requestsById.set(requestId, { url: request?.url ?? "unknown", type: type ?? "unknown" });
      if (/(?:\.safetensors|\.pt|\.pth|\/api\/archon\/demo|model[-_/]?weights)/i.test(request?.url ?? "")) {
        unexpectedModelRequests.push(request.url);
      }
    }
    if (message.method === "Network.loadingFinished") {
      requestsById.delete(message.params.requestId);
    }
    if (message.method === "Network.loadingFailed") {
      const request = requestsById.get(message.params.requestId) ?? { url: "unknown", type: "unknown" };
      requestsById.delete(message.params.requestId);
      if (message.params.errorText === "net::ERR_ABORTED" && message.params.canceled === true) {
        expectedNavigationCancellations.push(request);
      } else {
        failedRequests.push(`${request.type} ${request.url}: ${message.params.errorText}`);
      }
    }
    if (message.method === "Network.responseReceived" && message.params.response?.status >= 400) {
      failedRequests.push(`${message.params.response.url}: HTTP ${message.params.response.status}`);
    }
    const resolver = pending.get(message.id);
    if (!resolver) return;
    pending.delete(message.id);
    resolver(message);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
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
  const setViewport = (width, height) => send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 600,
    screenWidth: width,
    screenHeight: height,
  });
  const navigate = async (path, label, anchor = "") => {
    const url = `${previewUrl}${path}${anchor ? `#${anchor}` : ""}`;
    const expectedPath = new URL(url).pathname;
    await send("Page.navigate", { url });
    await waitFor(
      () => evaluate(`location.pathname === ${JSON.stringify(expectedPath)} && document.readyState === "complete" && ${anchor ? `Boolean(document.getElementById(${JSON.stringify(anchor)}))` : `Boolean(document.querySelector("main"))`}`),
      `${label} page load`,
    );
    await sleep(140);
  };
  const checkOverflow = async (label, width) => {
    const measurement = await evaluate(`({
      innerWidth: window.innerWidth,
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      header: (() => {
        const header = document.querySelector(".portal-header");
        if (!header) return null;
        const style = getComputedStyle(header);
        return {
          left: Math.round(header.getBoundingClientRect().left),
          right: Math.round(header.getBoundingClientRect().right),
          width: Math.round(header.getBoundingClientRect().width),
          gridTemplateColumns: style.gridTemplateColumns,
          gridTemplateAreas: style.gridTemplateAreas,
          inlineStyle: header.getAttribute("style"),
          responsiveBreakpoint: window.matchMedia("(min-width: 1024px) and (max-width: 1399px)").matches,
          stylesheetLinks: [...document.styleSheets].map((sheet) => sheet.href),
          responsiveRules: (() => {
            return [...document.styleSheets]
              .flatMap((sheet) => [...sheet.cssRules])
              .filter((rule) => rule.cssText.includes("1399px"))
              .map((rule) => rule.cssText);
          })(),
          children: [...header.children].map((child) => ({
            className: typeof child.className === "string" ? child.className : "",
            left: Math.round(child.getBoundingClientRect().left),
            right: Math.round(child.getBoundingClientRect().right),
            width: Math.round(child.getBoundingClientRect().width)
          }))
        };
      })(),
      offenders: [...document.querySelectorAll("body *")]
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            tag: element.tagName.toLowerCase(),
            id: element.id,
            className: typeof element.className === "string" ? element.className : "",
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
            text: element.textContent.trim().slice(0, 100)
          };
        })
        .filter((element) => element.width > 0 && (element.left < -1 || element.right > window.innerWidth + 1))
        .slice(0, 12)
    })`);
    assert.equal(measurement.innerWidth, width, `${label}: viewport width`);
    assert.ok(
      measurement.scrollWidth <= measurement.clientWidth + 1,
      `${label}: horizontal overflow ${JSON.stringify(measurement)}`,
    );
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Network.enable");
  await send("Network.setBypassServiceWorker", { bypass: true });
  await setViewport(390, 844);
  await navigate("/", "fresh default");
  await evaluate("localStorage.clear()");
  await navigate("/", "fresh default after clearing preferences");
  await waitFor(() => evaluate(`document.documentElement.lang === "en-US" && Boolean(document.querySelector('[data-testid="home-latest-status"]'))`), "fresh US default");
  const freshDefault = await evaluate(`({
    lang: document.documentElement.lang,
    title: document.querySelector("#home-latest-research-title")?.textContent.trim(),
    stored: localStorage.getItem(${JSON.stringify(storageKey)})
  })`);
  assert.equal(freshDefault.lang, "en-US", "fresh interactive default must be US English");
  assert.equal(freshDefault.title, r3.locales["en-US"].title, "fresh homepage has the US December 30 title");
  assert.equal(freshDefault.stored, JSON.stringify({ language: "en-US", mathDisplay: "words", largeText: false, highContrast: false, theme: "system" }), "fresh defaults persist without adding settings");

  const persisted = { language: "uk", mathDisplay: "equation", largeText: true, highContrast: true, theme: "red-relief" };
  await evaluate(`localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(JSON.stringify(persisted))})`);
  await navigate("/", "explicit persisted preference");
  await waitFor(() => evaluate(`document.documentElement.lang === "uk" && document.documentElement.dataset.theme === "red-relief"`), "persisted explicit preference");
  await evaluate(`document.querySelector('[data-testid="button-accessibility-settings"]').click()`);
  let persistedState = await evaluate(`({
    lang: document.documentElement.lang,
    theme: document.documentElement.dataset.theme,
    textSize: document.documentElement.dataset.textSize,
    contrast: document.documentElement.dataset.highContrast,
    display: document.querySelector("#site-math-display")?.value
  })`);
  assert.deepEqual(persistedState, { lang: "uk", theme: "red-relief", textSize: "large", contrast: "high", display: "equation" });
  await send("Page.reload", { ignoreCache: true });
  await waitFor(() => evaluate(`document.documentElement.lang === "uk" && document.documentElement.dataset.theme === "red-relief"`), "preference persistence after reload");
  await evaluate(`document.querySelector('[data-testid="button-accessibility-settings"]').click()`);
  persistedState = await evaluate(`({
    lang: document.documentElement.lang,
    theme: document.documentElement.dataset.theme,
    textSize: document.documentElement.dataset.textSize,
    contrast: document.documentElement.dataset.highContrast,
    display: document.querySelector("#site-math-display")?.value
  })`);
  assert.deepEqual(persistedState, { lang: "uk", theme: "red-relief", textSize: "large", contrast: "high", display: "equation" });

  let viewportCases = 0;
  let mobileNavigationChecks = 0;
  let mathLanguageChecks = 0;
  let noJavaScriptChecks = 0;
  for (const language of languages) {
    await evaluate(`localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(JSON.stringify({
      language,
      mathDisplay: "words",
      largeText: false,
      highContrast: false,
      theme: "low-glare",
    }))})`);
    await send("Page.reload", { ignoreCache: true });
    await waitFor(() => evaluate('document.readyState === "complete"'), `${language} preference reload`);
    for (const [width, height] of [[390, 844], [1280, 900]]) {
      await setViewport(width, height);
      for (const route of routes) {
        const label = `${language} ${width}px ${route.path}`;
        const anchor = route.path === "/" ? route.anchor : route.anchor;
        await navigate(route.path, label, anchor);
        await checkOverflow(label, width);
        const page = await evaluate(`(() => {
          const nav = document.querySelector("header nav.portal-static-nav, header nav.site-nav, header nav.legal-nav, .site-header-research-nav");
          const activeNav = document.querySelector(".portal-desktop-nav");
          const routeNav = activeNav ?? nav;
          const main = document.querySelector("main");
          return {
            htmlLang: document.documentElement.lang,
            mainLang: main?.getAttribute("lang"),
            targetExists: Boolean(document.getElementById(location.hash.slice(1))),
            routeNavLabel: routeNav?.getAttribute("aria-label"),
            routeNavLang: routeNav?.getAttribute("lang"),
            routeLinks: [...(routeNav?.querySelectorAll("a") ?? [])].map((link) => link.textContent.trim()),
            r3Summary: document.querySelector('[data-testid="r3-summary"]')?.textContent.trim(),
            r3Language: document.querySelector('[data-testid="r3-summary"]')?.closest("section")?.getAttribute("lang"),
            r3ImageAlt: [...document.querySelectorAll('#december-30-home img, #december-30-research img, #december-30-evidence img')].find((image) => image.getClientRects().length > 0)?.alt,
            r3ImageUrl: [...document.querySelectorAll('#december-30-home img, #december-30-research img, #december-30-evidence img')].find((image) => image.getClientRects().length > 0)?.src,
            previousTitle: document.querySelector('#home-december-29-title')?.textContent.trim(),
            homeTitle: document.querySelector("#home-latest-research-title")?.textContent.trim(),
            homeSummaryLang: document.querySelector("#home-latest-research-title")?.closest("section")?.getAttribute("lang"),
            january01Summary: document.querySelector("#january-01-governance .new-years-validation-summary")?.textContent.trim(),
            january01Language: document.querySelector("#january-01-governance")?.getAttribute("lang"),
            newYearsTitle: document.querySelector("#new-years-validation-title")?.textContent.trim(),
            newYearsLanguage: document.querySelector("#december-31-portal-validation")?.getAttribute("lang"),
            newYearsSummary: document.querySelector("#december-31-portal-validation .new-years-validation-summary")?.textContent.trim(),
            newYearsAfterPrimaryAction: (() => {
              const actions = document.querySelector(".portal-home-actions");
              const section = document.querySelector("#december-31-portal-validation");
              return Boolean(actions && section && (actions.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING));
            })(),
            homeScope: document.querySelector('[data-testid="home-language-scope"]')?.textContent.trim(),
            learnIntro: document.querySelector(".portal-learn-page .portal-page-intro p:not(.font-code)")?.textContent.trim(),
            supportScope: document.querySelector('[data-testid="support-language-scope"]')?.textContent.trim(),
            researchSummary: document.querySelector('[data-testid="localized-december-29-summary"] p:last-child')?.textContent.trim(),
            researchSummaryLang: document.querySelector('[data-testid="localized-december-29-summary"]')?.getAttribute("lang"),
            researchThesisQuestion: document.querySelector('[data-testid="research-thesis-question"]')?.textContent.trim(),
            researchThesisQuestionLang: document.querySelector('[data-testid="research-thesis-question"]')?.closest("section[lang]")?.getAttribute("lang"),
            researchQuestionsSectionCount: document.querySelectorAll("#research-questions").length,
            researchQuestionLabels: [...document.querySelectorAll("#research-questions ol > li strong")].map((node) => node.textContent.trim()),
            homeResearchQuestionsHref: document.querySelector("#research-questions-link a")?.getAttribute("href"),
            researchThesisBody: document.querySelector('[data-testid="research-thesis-body"]')?.textContent.trim(),
            researchThesisStatus: document.querySelector('[data-testid="research-thesis-status"]')?.textContent.trim(),
            researchThesisUses: document.querySelector('[data-testid="research-thesis-uses"]')?.textContent.trim(),
            researchThesisEfficiencyLink: document.querySelector('[data-testid="research-thesis-efficiency-link"]')?.textContent.trim(),
            researchThesisEfficiencyHref: document.querySelector('[data-testid="research-thesis-efficiency-link"]')?.getAttribute("href"),
            researchScope: document.querySelector("#main section[aria-label] p.border-l-2")?.textContent.trim(),
            labsScope: document.querySelector('[data-testid="labs-language-scope"]')?.textContent.trim(),
            labsScopeLang: document.querySelector('[data-testid="labs-language-scope"]')?.getAttribute("lang"),
            supportScopeLang: document.querySelector('[data-testid="support-language-scope"]')?.getAttribute("lang"),
            staticNotice: document.querySelector(".language-scope, main .portal-callout, .plain-note.portal-callout")?.textContent.trim(),
            mathScope: document.querySelector("#math-language-scope")?.textContent.trim(),
            mathScopeLang: document.querySelector("#math-language-scope")?.getAttribute("lang"),
            mathLanguage: document.querySelector("#math-language")?.value,
            mathLanguageLabel: document.querySelector('label[for="math-language"]')?.textContent.trim(),
            mathTextSizeDisabled: document.querySelector("#math-text-size")?.disabled,
            accessibilitySummary: document.querySelector("#accessibility-settings-title")?.textContent.trim(),
            documentTitle: document.title
          };
        })()`);
        if (["home", "research", "evidence"].includes(route.mode)) {
          assert.equal(page.r3Summary, r3.locales[language].summary);
          assert.equal(page.r3Language, language, `${label}: R3 summary lang metadata`);
          assert.equal(page.r3ImageAlt, r3.locales[language].imageAlt, `${label}: infographic alt text`);
          assert.match(page.r3ImageUrl, /archon-december-30-r3-seed55\.png$/);
          if (language === "en-US" && width === 390) {
            const imageWidth = await evaluate(`(async () => {
              const image = [...document.querySelectorAll('#december-30-${route.mode} img')].find((candidate) => candidate.getClientRects().length > 0);
              image.loading = "eager";
              image.scrollIntoView({ block: "center" });
              await image.decode();
              return image.naturalWidth;
            })()`);
            assert.equal(imageWidth, 1536, `${label}: exact R3 infographic loaded`);
          }
        } else if (route.mode === "math") {
          assert.equal(page.r3Summary, r3.locales["en-US"].summary);
          assert.equal(page.r3Language, "en", `${label}: Math research detail remains English`);
        }
        assert.equal(page.targetExists, true, `${label}: target anchor #${route.anchor} exists`);
        if (route.mode === "home") {
          assert.equal(page.htmlLang, language, `${label}: interactive document lang`);
          assert.equal(page.homeTitle, r3.locales[language].title);
          assert.equal(page.january01Summary, "The January 1 research work strengthened the mathematical, computational and governance boundaries required for trustworthy model experimentation.", `${label}: January 1 English-only summary`);
          assert.equal(page.january01Language, "en", `${label}: January 1 evidence language is explicit`);
          assert.equal(page.newYearsTitle, "New Year’s Testing & Validation", `${label}: dated validation summary remains readable`);
          assert.equal(page.newYearsLanguage, "en", `${label}: English evidence language is explicit`);
          assert.match(page.newYearsSummary, /Clean checkpoint reproduced; software acceptance passed, research limitations remain\./);
          assert.equal(page.newYearsAfterPrimaryAction, true, `${label}: primary local demo action remains before the infographic`);
          assert.equal(page.previousTitle, december29HomeCopy[language].title, `${label}: localized Dec 29 headline`);
          assert.equal(page.homeSummaryLang, language, `${label}: localized summary lang`);
          assert.ok(page.homeScope, `${label}: localized homepage scope disclosure`);
          assert.equal(page.homeResearchQuestionsHref, "/evidence/#research-questions", `${label}: homepage question link target`);
          assert.equal(page.routeNavLabel, siteRouteCopy[language].mainNavigation, `${label}: accessible navigation name`);
          assert.equal(page.routeNavLang, language, `${label}: navigation lang`);
          assert.deepEqual(
            page.routeLinks.slice(0, 7),
            [siteRouteCopy[language].home, siteRouteCopy[language].learn, siteRouteCopy[language].evidence, siteRouteCopy[language].labs, siteRouteCopy[language].math, siteRouteCopy[language].support, siteRouteCopy[language].legal],
            `${label}: localized route links`,
          );
          if (width === 390) {
            await evaluate(`document.querySelector('[data-testid="portal-menu-toggle"]').click()`);
            const menu = await evaluate(`(() => {
              const toggle = document.querySelector('[data-testid="portal-menu-toggle"]');
              const drawer = document.querySelector("#portal-mobile-nav");
              return {
                expanded: toggle?.getAttribute("aria-expanded"),
                toggleLabel: toggle?.getAttribute("aria-label"),
                drawerLabel: drawer?.getAttribute("aria-label"),
                hidden: drawer?.hidden,
                links: [...(drawer?.querySelectorAll("a") ?? [])].map((link) => link.textContent.trim())
              };
            })()`);
            assert.equal(menu.expanded, "true", `${label}: mobile navigation opens`);
            assert.equal(menu.toggleLabel, siteRouteCopy[language].mainMenuClose, `${label}: close control label`);
            assert.equal(menu.drawerLabel, siteRouteCopy[language].mainNavigation, `${label}: mobile navigation name`);
            assert.equal(menu.hidden, false, `${label}: mobile drawer is visible`);
            assert.deepEqual(
              menu.links,
              [siteRouteCopy[language].home, siteRouteCopy[language].learn, siteRouteCopy[language].evidence, siteRouteCopy[language].labs, siteRouteCopy[language].math, siteRouteCopy[language].support, siteRouteCopy[language].legal],
              `${label}: mobile route links`,
            );
            await evaluate(`document.querySelector('[data-testid="portal-menu-toggle"]').click()`);
            mobileNavigationChecks += 1;
          }
          await evaluate(`document.querySelector('[data-testid="button-accessibility-settings"]').click()`);
          const settings = await evaluate(`(() => {
            const panel = document.querySelector("#accessibility-settings-panel");
            const legend = panel?.querySelector(".site-theme-toggle legend");
            const radios = [...(panel?.querySelectorAll('input[name="archon-color-theme"]') ?? [])];
            return {
              language: panel?.querySelector("#site-language")?.value,
              panelLang: panel?.getAttribute("lang"),
              hidden: panel?.hidden,
              themeLegend: legend?.textContent.trim(),
              radioValues: radios.map((radio) => radio.value),
              radioLabels: radios.map((radio) => radio.getAttribute("aria-label")),
              openLabel: document.querySelector('[data-testid="button-accessibility-settings"]')?.getAttribute("aria-label"),
              languageLabel: panel?.querySelector('label[for="site-language"] span')?.textContent.trim(),
              mathLabel: panel?.querySelector('label[for="site-math-display"] span')?.textContent.trim(),
              textSizeLabel: panel?.querySelector('label[for="site-text-size"] span')?.textContent.trim(),
              contrastLabel: panel?.querySelector('label[for="site-high-contrast"] span')?.textContent.trim(),
              scope: panel?.querySelector(".accessibility-help p:last-child")?.textContent.trim()
            };
          })()`);
          assert.equal(settings.language, language, `${label}: selected language setting`);
          assert.equal(settings.panelLang, language, `${label}: accessibility panel lang`);
          assert.equal(settings.hidden, false, `${label}: accessibility settings open`);
          assert.equal(settings.themeLegend, themeLabels[language], `${label}: localized theme setting label`);
          assert.deepEqual(settings.radioValues, ["day", "low-glare", "red-relief"], `${label}: theme choices unchanged`);
          assert.deepEqual(settings.radioLabels, themeOptionLabels[language], `${label}: localized theme option labels`);
          assert.equal(settings.openLabel, accessibilityControlLabels[language].open, `${label}: localized accessibility opener`);
          assert.equal(settings.languageLabel, accessibilityControlLabels[language].language, `${label}: localized language label`);
          assert.equal(settings.mathLabel, accessibilityControlLabels[language].math, `${label}: localized math-display label`);
          assert.equal(settings.textSizeLabel, accessibilityControlLabels[language].textSize, `${label}: localized text-size label`);
          assert.equal(settings.contrastLabel, accessibilityControlLabels[language].contrast, `${label}: localized contrast label`);
          assert.ok(settings.scope?.includes(staticScopePhrases[language]), `${label}: settings explain static-reader limits`);
        } else if (route.mode === "learn") {
          assert.equal(page.htmlLang, language, `${label}: interactive document lang`);
          assert.equal(page.mainLang, language, `${label}: Learn content lang`);
          assert.equal(page.learnIntro, siteRouteCopy[language].learnIntro, `${label}: localized Learn introduction`);
          assert.equal(page.routeNavLabel, siteRouteCopy[language].mainNavigation, `${label}: accessible navigation name`);
          assert.equal(page.routeNavLang, language, `${label}: navigation lang`);
          assert.deepEqual(
            page.routeLinks.slice(0, 7),
            [siteRouteCopy[language].home, siteRouteCopy[language].learn, siteRouteCopy[language].evidence, siteRouteCopy[language].labs, siteRouteCopy[language].math, siteRouteCopy[language].support, siteRouteCopy[language].legal],
            `${label}: localized route links`,
          );
        } else if (route.mode === "support") {
          assert.equal(page.htmlLang, language, `${label}: interactive document lang`);
          assert.equal(page.mainLang, "en", `${label}: Support article remains English`);
          assert.equal(page.routeNavLabel, siteRouteCopy[language].mainNavigation, `${label}: accessible navigation name`);
          assert.equal(page.routeNavLang, language, `${label}: navigation lang`);
          assert.deepEqual(
            page.routeLinks.slice(0, 7),
            [siteRouteCopy[language].home, siteRouteCopy[language].learn, siteRouteCopy[language].evidence, siteRouteCopy[language].labs, siteRouteCopy[language].math, siteRouteCopy[language].support, siteRouteCopy[language].legal],
            `${label}: localized route links`,
          );
          if (language !== "en-US") {
            assert.equal(page.supportScope, siteRouteCopy[language].supportLanguageScope, `${label}: Support states its English-only scope`);
            assert.equal(page.supportScopeLang, language, `${label}: Support scope lang`);
          }
        } else if (route.mode === "math") {
          assert.equal(page.htmlLang, language, `${label}: interactive controls document preference`);
          assert.equal(page.mainLang, "en", `${label}: Math article remains English`);
          assert.equal(page.mathLanguage, language, `${label}: Math notice language setting persisted`);
          assert.equal(page.mathScopeLang, language, `${label}: translated Math notice lang`);
          assert.match(page.mathScope, /remain(?:s)? in English|sigu(?:e|en) en inglés|restent en anglais|英語のまま|영어로 제공|залишаються англійською/i, `${label}: Math notice never implies article translation`);
          assert.equal(page.mathTextSizeDisabled, false, `${label}: JavaScript activates Math accessibility controls`);
          assert.ok(page.mathLanguageLabel?.length > 0, `${label}: Math language label is present`);
          mathLanguageChecks += 1;
        } else if (route.mode === "evidence" || route.mode === "research") {
          assert.equal(page.htmlLang, language, `${label}: interactive document lang`);
          assert.equal(page.mainLang, "en", `${label}: detailed research record language`);
          assert.equal(page.researchQuestionsSectionCount, 1, `${label}: one shared question section`);
          assert.equal(page.researchThesisQuestion, siteRouteCopy[language].researchThesisQuestion, `${label}: localized central question`);
          assert.equal(page.researchThesisQuestionLang, language, `${label}: question language metadata`);
          assert.deepEqual(page.researchQuestionLabels, siteRouteCopy[language].researchQuestions.map(({ label: itemLabel }) => itemLabel), `${label}: four localized question labels`);
          assert.equal(page.researchThesisBody, siteRouteCopy[language].researchThesisBody, `${label}: localized rationale`);
          assert.equal(page.researchThesisStatus, siteRouteCopy[language].researchThesisStatus, `${label}: localized status summary`);
          assert.equal(page.researchThesisUses, siteRouteCopy[language].researchThesisUses, `${label}: localized hypothesis wording`);
          assert.equal(page.researchThesisEfficiencyLink, siteRouteCopy[language].researchThesisEfficiencyLink, `${label}: localized efficiency link`);
          assert.ok(page.researchThesisEfficiencyHref?.endsWith("/math/#efficiency-standard"), `${label}: local Math efficiency anchor`);
          const expectedSummary = route.mode === "research"
            ? siteRouteCopy[language].december29ResearchSummary
            : siteRouteCopy[language].december29EvidenceSummary;
          assert.equal(page.researchSummary, expectedSummary, `${label}: localized December 29 reader summary`);
          assert.equal(page.researchSummaryLang, language, `${label}: reader summary lang`);
          assert.equal(page.routeNavLabel, siteRouteCopy[language].mainNavigation, `${label}: accessible navigation name`);
          assert.equal(page.routeNavLang, language, `${label}: navigation lang`);
          assert.deepEqual(
            page.routeLinks.slice(0, 7),
            [siteRouteCopy[language].home, siteRouteCopy[language].learn, siteRouteCopy[language].evidence, siteRouteCopy[language].labs, siteRouteCopy[language].math, siteRouteCopy[language].support, siteRouteCopy[language].legal],
            `${label}: localized route links`,
          );
          if (language !== "en-US") {
            const expectedScope = route.mode === "research"
              ? siteRouteCopy[language].researchLanguageScope
              : siteRouteCopy[language].evidenceLanguageScope;
            assert.ok(page.researchScope?.includes(expectedScope), `${label}: localized English-only research scope`);
          }
        } else if (route.mode === "labs") {
          assert.equal(page.htmlLang, language, `${label}: interactive document lang`);
          assert.equal(page.mainLang, "en", `${label}: detailed Lab content language`);
          assert.equal(page.routeNavLabel, siteRouteCopy[language].mainNavigation, `${label}: accessible navigation name`);
          assert.equal(page.routeNavLang, language, `${label}: navigation lang`);
          assert.deepEqual(
            page.routeLinks.slice(0, 7),
            [siteRouteCopy[language].home, siteRouteCopy[language].learn, siteRouteCopy[language].evidence, siteRouteCopy[language].labs, siteRouteCopy[language].math, siteRouteCopy[language].support, siteRouteCopy[language].legal],
            `${label}: localized route links`,
          );
          if (language !== "en-US") {
            assert.equal(page.labsScope, siteRouteCopy[language].labsLanguageScope, `${label}: localized English-only Lab scope`);
            assert.equal(page.labsScopeLang, language, `${label}: Lab scope lang`);
          }
        } else {
          assert.equal(page.htmlLang, route.staticLang, `${label}: static document language stays English`);
          assert.equal(page.mainLang, "en", `${label}: static article language`);
          assert.ok(page.staticNotice, `${label}: English-only static scope note is visible`);
          assert.ok(page.routeNavLabel && page.routeLinks.length >= 7, `${label}: static accessible navigation remains available`);
        }
        viewportCases += 1;
      }
    }
  }

  assert.equal(viewportCases, languages.length * routes.length * 2, "all seven locales, eight routes, and two viewport sizes are covered");
  assert.equal(mobileNavigationChecks, languages.length, "mobile navigation is checked in all seven languages");
  assert.equal(mathLanguageChecks, languages.length * 2, "Math notice behavior is checked at both viewport sizes in all seven languages");

  await send("Emulation.setScriptExecutionDisabled", { value: true });
  for (const [width, height] of [[390, 844], [1280, 900]]) {
    await setViewport(width, height);
    for (const route of routes) {
      const label = `no-JavaScript ${width}px ${route.path}`;
      await navigate(route.path, label, route.anchor);
      await checkOverflow(label, width);
      const staticPage = await evaluate(`(() => {
        const notice = document.querySelector(
          'main noscript .portal-callout, main .language-scope, main .portal-callout, main .plain-note.portal-callout'
        );
        const style = notice ? getComputedStyle(notice) : null;
        return {
          htmlLang: document.documentElement.lang,
          mainLang: document.querySelector("main")?.getAttribute("lang"),
          targetExists: Boolean(document.getElementById(location.hash.slice(1))),
          notice: notice?.textContent.trim(),
          noticeVisible: Boolean(notice && style && style.display !== "none" && style.visibility !== "hidden" && notice.getClientRects().length),
          researchQuestion: document.querySelector("#research-questions [data-testid='research-thesis-question']")?.textContent.trim(),
          researchQuestionCount: document.querySelectorAll("#research-questions ol > li").length,
          researchQuestionSectionCount: document.querySelectorAll("#research-questions").length,
          newYearsTitle: document.querySelector("#new-years-validation-title")?.textContent.trim(),
          newYearsLanguage: document.querySelector("#december-31-portal-validation")?.getAttribute("lang"),
          newYearsImage: document.querySelector("#december-31-portal-validation img")?.getAttribute("src"),
          newYearsResearchHref: document.querySelector("#december-31-portal-validation a[href='/evidence/#research-testing']")?.getAttribute("href"),
          newYearsCheckpointHref: document.querySelector("#december-31-portal-validation a[href*='tree/730f1381e194be7a1f6a5df79e327a80e5d055ee']")?.getAttribute("href"),
          mathLanguageDisabled: document.querySelector("#math-language")?.disabled,
          mathNoJavaScriptNotice: [...document.querySelectorAll(".site-header noscript p")]
            .find((paragraph) => paragraph.textContent.includes("disabled settings"))?.textContent.trim(),
          january01Summary: document.querySelector("#january-01-governance .new-years-validation-summary")?.textContent.trim(),
          january01Language: document.querySelector("#january-01-governance")?.getAttribute("lang"),
          january01Image: document.querySelector("#january-01-governance img")?.getAttribute("src"),
          january01EvidenceHref: document.querySelector("#january-01-governance a[data-testid='link-january-01-evidence']")?.getAttribute("href"),
          newYearsSummary: document.querySelector("#december-31-portal-validation .new-years-validation-summary")?.textContent.trim()
        };
      })()`);
      assert.equal(staticPage.htmlLang, route.staticLang, `${label}: static document language`);
      assert.equal(staticPage.mainLang, route.staticMainLang, `${label}: static article language`);
      assert.equal(staticPage.targetExists, true, `${label}: no-JavaScript deep link target`);
      assert.ok(staticPage.noticeVisible, `${label}: an English-only scope note is visible`);
      if (route.path === "/") {
        assert.equal(staticPage.january01Summary, "The January 1 research work strengthened the mathematical, computational and governance boundaries required for trustworthy model experimentation.", `${label}: no-JavaScript January 1 summary`);
        assert.equal(staticPage.january01Language, "en", `${label}: no-JavaScript January 1 language metadata`);
        assert.equal(staticPage.january01Image, "/images/archon-2027-01-01-boundaries-governance.png", `${label}: no-JavaScript exact infographic path`);
        assert.equal(staticPage.january01EvidenceHref, "/evidence/#january-01-governance-record", `${label}: no-JavaScript Evidence link`);
        assert.equal(staticPage.newYearsTitle, "New Year’s Testing & Validation", `${label}: no-JavaScript homepage includes the dated validation summary`);
        assert.equal(staticPage.newYearsLanguage, "en", `${label}: static English evidence has language metadata`);
        assert.match(staticPage.newYearsSummary, /Clean checkpoint reproduced; software acceptance passed, research limitations remain\./);
        assert.equal(staticPage.newYearsImage, "/images/archon-new-years-validation-2026.webp", `${label}: exact local image is used`);
        assert.equal(staticPage.newYearsResearchHref, "/evidence/#research-testing", `${label}: Research link remains present without JavaScript`);
        assert.ok(staticPage.newYearsCheckpointHref?.endsWith("/tree/730f1381e194be7a1f6a5df79e327a80e5d055ee"), `${label}: exact checkpoint link remains present without JavaScript`);
      }
      if (route.mode === "evidence" || route.mode === "research") {
        assert.equal(staticPage.researchQuestion, "How little intelligence is sufficient to accomplish a useful task reliably?", `${label}: static English central question`);
        assert.equal(staticPage.researchQuestionCount, 4, `${label}: static reader includes all four open questions`);
        assert.equal(staticPage.researchQuestionSectionCount, 1, `${label}: static reader has one shared question section`);
      }
      if (route.path === "/math/") {
        assert.equal(staticPage.mathLanguageDisabled, true, `${label}: Math preferences are disabled without JavaScript`);
        assert.match(staticPage.mathNoJavaScriptNotice, /Math guide and page navigation are English-only/);
        assert.match(staticPage.mathNoJavaScriptNotice, /disabled settings do not work or persist/);
      }
      noJavaScriptChecks += 1;
    }
    for (const routePath of ["/evidence/", "/research/"]) {
      const label = `no-JavaScript ${width}px ${routePath} research-questions anchor`;
      await navigate(routePath, label, "research-questions");
      await checkOverflow(label, width);
      const section = await evaluate(`({
        question: document.querySelector("#research-questions [data-testid='research-thesis-question']")?.textContent.trim(),
        count: document.querySelectorAll("#research-questions ol > li").length,
        target: Boolean(document.getElementById("research-questions")),
      })`);
      assert.deepEqual(section, {
        question: "How little intelligence is sufficient to accomplish a useful task reliably?",
        count: 4,
        target: true,
      }, `${label}: static deep link opens the shared question section`);
      noJavaScriptChecks += 1;
    }
  }
  await send("Emulation.setScriptExecutionDisabled", { value: false });

  let researchNavigationChecks = 0;
  for (const [width, height] of [[390, 844], [1280, 900]]) {
    await setViewport(width, height);
    await evaluate(`localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(JSON.stringify({
      language: "en-US",
      mathDisplay: "words",
      largeText: false,
      highContrast: false,
      theme: "day",
    }))})`);
    await navigate("/", `Research & testing navigation ${width}px`);
    const homeTarget = await evaluate(`document.querySelector("#research-questions-link a")?.getAttribute("href")`);
    assert.equal(homeTarget, "/evidence/#research-questions", `${width}px: homepage research card link target`);
    if (width === 390) {
      await evaluate(`document.querySelector('[data-testid="portal-menu-toggle"]').click()`);
      await evaluate(`document.querySelector("#portal-mobile-nav a[href='/evidence/']").click()`);
    } else {
      await evaluate(`document.querySelector("header nav a[href='/evidence/']")?.click()`);
    }
    await waitFor(
      () => evaluate(`location.pathname === "/evidence/" && document.querySelector("#research-questions")?.textContent.includes("How little intelligence is sufficient to accomplish a useful task reliably?")`),
      `${width}px Research & testing navigation destination`,
    );
    const landing = await evaluate(`({
      path: location.pathname,
      question: document.querySelector("#research-questions [data-testid='research-thesis-question']")?.textContent.trim(),
      anchor: Boolean(document.getElementById("research-questions")),
    })`);
    assert.deepEqual(landing, {
      path: "/evidence/",
      question: "How little intelligence is sufficient to accomplish a useful task reliably?",
      anchor: true,
    }, `${width}px Research & testing navigation lands on visible research questions`);
    researchNavigationChecks += 1;
  }

  assert.equal(noJavaScriptChecks, routes.length * 2 + 4, "no-JavaScript routes and both research-question deep links are checked at mobile and desktop sizes");
  assert.equal(researchNavigationChecks, 2, "Research & testing navigation is clicked and verified on mobile and desktop");
  assert.deepEqual(unexpectedModelRequests, [], "no model weights or inference endpoint requests");
  assert.deepEqual(failedRequests, [], "all non-canceled site requests load successfully");
  assert.deepEqual(browserErrors, [], "no browser console errors");
  const canceledTypes = [...new Set(expectedNavigationCancellations.map((request) => request.type))].sort();
  console.log(`Localization browser checks passed: ${viewportCases} locale/route/viewport states; ${noJavaScriptChecks} no-JavaScript route/viewport states; ${researchNavigationChecks} Research & testing click destinations; fresh US default; persisted Ukrainian/theme/text/math settings; ${mobileNavigationChecks} mobile menu checks; ${mathLanguageChecks} Math notice checks; ${expectedNavigationCancellations.length} explicitly canceled in-flight requests (${canceledTypes.join(", ") || "none"}); no model requests.`);
} finally {
  try {
    socket?.close();
  } catch {}
  if (chrome.exitCode === null) {
    try {
      if (process.platform === "win32") chrome.kill();
      else process.kill(-chrome.pid, "SIGTERM");
    } catch {}
    await Promise.race([
      new Promise((resolve) => chrome.once("exit", resolve)),
      sleep(3_000),
    ]);
    if (chrome.exitCode === null) {
      try {
        if (process.platform === "win32") chrome.kill("SIGKILL");
        else process.kill(-chrome.pid, "SIGKILL");
      } catch {}
      await Promise.race([
        new Promise((resolve) => chrome.once("exit", resolve)),
        sleep(1_000),
      ]);
    }
  }
  await rm(profile, { recursive: true, force: true });
}

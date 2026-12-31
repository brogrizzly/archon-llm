import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { siteRouteCopy } from "../src/components/site-route-copy.ts";

const chromiumPath = process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium";
const previewUrl = (process.env.ARCHON_PREVIEW_URL || "http://127.0.0.1:80").replace(/\/+$/, "");
const profile = await mkdtemp(path.join(os.tmpdir(), "archon-research-questions-"));
const chrome = spawn(chromiumPath, [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
  "--no-first-run", "--no-default-browser-check", "--remote-allow-origins=*",
  "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
], { stdio: ["ignore", "ignore", "pipe"], detached: process.platform !== "win32" });

let stderr = "";
let socket;
let sequence = 0;
const pending = new Map();
const modelRequests = [];
const errors = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const uncontainedOverflowExpression = (scopeSelector) => `(() => {
  const scope = document.querySelector(${JSON.stringify(scopeSelector)});
  const viewportWidth = document.documentElement.clientWidth;
  if (!scope) return [];
  const candidates = [scope, ...scope.querySelectorAll("*")];
  return candidates.flatMap((element) => {
    if (element.closest("[hidden]") || element.closest("details:not([open])")) return [];
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return [];
    const rect = element.getBoundingClientRect();
    if (rect.right <= viewportWidth + 1 && rect.left >= -1) return [];
    let parent = element.parentElement;
    while (parent && parent !== scope) {
      if (["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(parent).overflowX)) return [];
      parent = parent.parentElement;
    }
    return [{ tag: element.tagName, id: element.id, className: typeof element.className === "string" ? element.className.slice(0, 60) : "", left: Math.round(rect.left), right: Math.round(rect.right) }];
  }).slice(0, 12);
})()`;
const waitFor = async (predicate, description) => {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    try {
      const value = await predicate();
      if (value) return value;
    } catch {}
    await sleep(40);
  }
  throw new Error(`Timed out waiting for ${description}. ${stderr}`);
};

try {
  chrome.stderr.setEncoding("utf8");
  chrome.stderr.on("data", (chunk) => { stderr += chunk; });
  const debugPort = await waitFor(async () => {
    try {
      const { readFile } = await import("node:fs/promises");
      return Number((await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]);
    } catch { return null; }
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
    const message = JSON.parse(event.data);
    if (message.method === "Network.requestWillBeSent" &&
        /(?:\.safetensors|\.pt|\.pth|\/api\/archon\/demo|model[-_/]?weights)/i.test(message.params.request?.url ?? "")) {
      modelRequests.push(message.params.request.url);
    }
    if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails?.text ?? "browser exception");
    const resolve = pending.get(message.id);
    if (resolve) {
      pending.delete(message.id);
      resolve(message);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, (message) => message.error ? reject(new Error(message.error.message)) : resolve(message.result ?? {}));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result?.value;
  };
  const viewport = (width, height) => send("Emulation.setDeviceMetricsOverride", {
    width, height, deviceScaleFactor: 1, mobile: width < 600, screenWidth: width, screenHeight: height,
  });
  const navigate = async (route, hash = "") => {
    const targetUrl = `${previewUrl}${route}${hash ? `#${hash}` : ""}`;
    const targetPath = new URL(targetUrl).pathname;
    await send("Page.navigate", { url: targetUrl });
    await waitFor(() => evaluate(`location.pathname === ${JSON.stringify(targetPath)} && document.readyState === "complete" && Boolean(document.querySelector("main"))`), `${targetPath} page`);
    await sleep(140);
  };
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setBypassServiceWorker", { bypass: true });

  const question = "How little intelligence is sufficient to accomplish a useful task reliably?";
  const navChecks = [];
  for (const [width, height] of [[390, 844], [1280, 900]]) {
    await viewport(width, height);
    await navigate("/");
    const homeLink = await evaluate(`document.querySelector("#research-questions-link a")?.getAttribute("href")`);
    assert.equal(homeLink, "/evidence/#research-questions", `${width}px homepage research link target`);
    if (width < 600) {
      await evaluate(`document.querySelector('[data-testid="portal-menu-toggle"]')?.click()`);
      await evaluate(`document.querySelector("#portal-mobile-nav a[href='/evidence/']")?.click()`);
    } else {
      await evaluate(`document.querySelector("header nav a[href='/evidence/']")?.click()`);
    }
    await waitFor(() => evaluate(`location.pathname === "/evidence/" && document.querySelector("#research-questions")?.textContent.includes(${JSON.stringify(question)})`), `${width}px Research & testing destination`);
    await sleep(350);
    const landed = await evaluate(`({
      question: document.querySelector("#research-questions [data-testid='research-thesis-question']")?.textContent.trim(),
      sectionCount: document.querySelectorAll("#research-questions").length,
      bibliographyHref: (() => {
        const href = document.querySelector("#research-questions [data-testid='research-bibliography-link']")?.getAttribute("href");
        return href ? new URL(href, location.href).pathname + new URL(href, location.href).hash : null;
      })(),
      bibliographyCount: document.querySelectorAll("#bibliography").length,
      navLabel: document.querySelector("header nav[aria-label]")?.getAttribute("aria-label"),
      width: document.documentElement.clientWidth,
      uncontainedOverflow: ${uncontainedOverflowExpression("#research-questions")}
    })`);
    assert.equal(landed.question, question, `${width}px Research & testing shows the exact central question`);
    assert.equal(landed.sectionCount, 1, `${width}px shows one shared question section`);
    assert.equal(landed.bibliographyHref, "/evidence/#bibliography", `${width}px Research questions link directly to the bibliography`);
    assert.equal(landed.bibliographyCount, 1, `${width}px Evidence has one canonical bibliography`);
    assert.ok(landed.navLabel, `${width}px accessible navigation has a name`);
    assert.deepEqual(landed.uncontainedOverflow, [], `${width}px Evidence route has no uncontained horizontal overflow`);
    await evaluate(`document.querySelector("#research-questions [data-testid='research-bibliography-link']")?.click()`);
    await waitFor(() => evaluate(`location.hash === "#bibliography" && Boolean(document.querySelector("#bibliography[data-testid='research-bibliography']"))`), `${width}px bibliography anchor`);
    await evaluate(`document.querySelectorAll("#bibliography details").forEach((details) => { details.open = true; })`);
    const bibliographyLayout = await evaluate(`({
      title: document.querySelector("#research-bibliography-title")?.textContent.trim(),
      citations: document.querySelectorAll("#bibliography cite").length,
      focusableSummaries: [...document.querySelectorAll("#bibliography summary")].every((summary) => summary.tabIndex === 0),
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      uncontainedOverflow: ${uncontainedOverflowExpression("#bibliography")}
    })`);
    assert.equal(bibliographyLayout.title, siteRouteCopy["en-US"].bibliographyTitle, `${width}px bibliography title`);
    assert.equal(bibliographyLayout.citations, 50, `${width}px all external and pinned project references render`);
    assert.equal(bibliographyLayout.focusableSummaries, true, `${width}px grouped disclosures are keyboard focusable`);
    assert.deepEqual(bibliographyLayout.uncontainedOverflow, [], `${width}px bibliography has no uncontained horizontal overflow`);
    navChecks.push(landed);
  }

  const localeChecks = [];
  await viewport(1280, 900);
  for (const language of ["en-US", "en-GB", "es", "fr", "ja", "ko", "uk"]) {
    await evaluate(`(() => {
      const key = "archon-accessibility-preferences-v1";
      const current = JSON.parse(localStorage.getItem(key) || "{}");
      current.language = ${JSON.stringify(language)};
      localStorage.setItem(key, JSON.stringify(current));
    })()`);
    await navigate("/evidence/");
    const expectedQuestion = siteRouteCopy[language].researchThesisQuestion;
    const localized = await waitFor(() => evaluate(`(() => {
      const section = document.querySelector("#research-questions");
      const question = section?.querySelector("[data-testid='research-thesis-question']");
      const bibliography = document.querySelector("#bibliography");
      return section?.getAttribute("lang") === ${JSON.stringify(language)} &&
        question?.textContent.trim() === ${JSON.stringify(expectedQuestion)}
        ? {
            lang: section.getAttribute("lang"),
            question: question.textContent.trim(),
            bibliographyTitle: bibliography?.querySelector("#research-bibliography-title")?.textContent.trim(),
            bibliographyLang: bibliography?.getAttribute("lang")
          }
        : null;
    })()`), `${language} interactive Research question`);
    assert.equal(localized.question, expectedQuestion, `${language} interactive question copy`);
    assert.equal(localized.bibliographyTitle, siteRouteCopy[language].bibliographyTitle, `${language} localized bibliography title`);
    assert.equal(localized.bibliographyLang, language, `${language} bibliography language metadata`);
    localeChecks.push(language);
  }

  let deepLinkChecks = 0;
  await send("Emulation.setScriptExecutionDisabled", { value: true });
  for (const [width, height] of [[390, 844], [1280, 900]]) {
    await viewport(width, height);
    for (const route of ["/evidence/", "/research/"]) {
      await navigate(`${route}?nojs=${width}-${deepLinkChecks}`, "research-questions");
      const content = await evaluate(`({
        question: document.querySelector("#research-questions [data-testid='research-thesis-question']")?.textContent.trim(),
        count: document.querySelectorAll("#research-questions ol > li").length,
        lang: document.querySelector("#research-questions")?.getAttribute("lang"),
        target: Boolean(document.getElementById("research-questions")),
        bibliography: document.querySelectorAll("#bibliography").length,
        bibliographyDetails: document.querySelectorAll("#bibliography details").length,
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        questionOverflow: ${uncontainedOverflowExpression("#research-questions")},
        bibliographyOverflow: ${uncontainedOverflowExpression("#bibliography")}
      })`);
      assert.equal(content.question, question, `${width}px no-JavaScript ${route} exact English question`);
      assert.equal(content.count, 4, `${width}px no-JavaScript ${route} has all four questions`);
      assert.equal(content.lang, "en-US", `${width}px no-JavaScript ${route} English section metadata`);
      assert.equal(content.target, true, `${width}px no-JavaScript ${route} anchor exists`);
      assert.equal(content.bibliography, route === "/evidence/" ? 1 : 0, `${width}px static bibliography appears only once on canonical Evidence route`);
      if (route === "/evidence/") assert.ok(content.bibliographyDetails >= 10, `${width}px no-JavaScript native disclosures include grouped references`);
       assert.deepEqual(content.questionOverflow, [], `${width}px ${route} research questions fit the viewport`);
       assert.deepEqual(content.bibliographyOverflow, [], `${width}px ${route} bibliography fits the viewport`);
      deepLinkChecks += 1;
    }
    await navigate(`/math/?nojs=${width}-${deepLinkChecks}`);
    const mathReferenceHref = await evaluate(`document.querySelector('.portal-quick-jumps a[href="../evidence/#bibliography"]')?.getAttribute("href")`);
    assert.equal(mathReferenceHref, "../evidence/#bibliography", `${width}px static Math link targets the bibliography`);
    await navigate("/evidence/", "bibliography");
    assert.equal(
      await evaluate(`Boolean(document.querySelector("#bibliography[data-testid='research-bibliography']"))`),
      true,
      `${width}px no-JavaScript Math reference target resolves`,
    );
    deepLinkChecks += 1;
  }
  assert.deepEqual(modelRequests, [], "research pages do not request model weights or inference");
  assert.deepEqual(errors, [], "browser reports no page exceptions");
  console.log(`Research/bibliography browser checks passed: ${navChecks.length} mobile/desktop Research & testing clicks; ${localeChecks.length} interactive locales; ${deepLinkChecks} no-JavaScript deep links; 50 source records, four questions, native static disclosures, accessible navigation, no overflow, and no model requests.`);
} finally {
  try { socket?.close(); } catch {}
  if (chrome.exitCode === null) {
    try {
      if (process.platform === "win32") chrome.kill();
      else process.kill(-chrome.pid, "SIGTERM");
    } catch {}
    await Promise.race([new Promise((resolve) => chrome.once("exit", resolve)), sleep(2_000)]);
    if (chrome.exitCode === null) {
      try {
        if (process.platform === "win32") chrome.kill("SIGKILL");
        else process.kill(-chrome.pid, "SIGKILL");
      } catch {}
    }
  }
  await rm(profile, { recursive: true, force: true });
}

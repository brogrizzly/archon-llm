import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFile(path.join(siteDir, relativePath), "utf8");
const [preferences, app, int4, staticRouteRenderer, reactCss, staticCss, portalCss, searchCss, shell, entry, home, evidence, labs, math, legal, manifestWriter, appInjector, benchmarkLab, backpropToy, learnPage, supportPage, researchAlias] =
  await Promise.all([
    read("src/components/accessibility-settings.tsx"),
    read("src/App.tsx"),
    read("src/components/int4-research-explainer.tsx"),
    read("scripts/render-static-route-copy.mjs"),
    read("src/index.css"),
    read("public/site-theme.css"),
    read("public/site-portal.css"),
    read("public/site-search.css"),
    read("public/site-shell.js"),
    read("index.html"),
    read("scripts/landing-page-template.html"),
    read("public/evidence/index.html"),
    read("public/labs/index.html"),
    read("public/math/index.html"),
    read("public/legal/index.html"),
    read("scripts/write-offline-manifest.mjs"),
    read("scripts/inject-portal-app.mjs"),
    read("src/components/benchmark-lab.tsx"),
    read("src/components/backprop-governance-toy.tsx"),
    read("public/learn/index.html"),
    read("public/support/index.html"),
    read("public/research/index.html"),
  ]);

let checks = 0;
const check = (condition, message) => {
  assert.ok(condition, message);
  checks += 1;
};

check(preferences.includes('const STORAGE_KEY = "archon-accessibility-preferences-v1"'), "Theme must use the existing accessibility preference record.");
check(preferences.includes('theme: "system" as ThemePreference'), "First visit must defer to the operating-system color preference.");
check(preferences.includes('window.matchMedia?.("(prefers-color-scheme: light)")'), "The preference owner must observe system color changes.");
check(preferences.includes('root.dataset.theme = nextTheme'), "The preference owner must apply the selected theme.");
check(preferences.includes('JSON.stringify({ language, mathDisplay, largeText, highContrast, theme })'), "Theme persistence must retain existing accessibility preferences.");
check(preferences.includes('data-testid="theme-day"') && preferences.includes('data-testid="theme-low-glare"') && preferences.includes('data-testid="theme-red-relief"'), "All three theme options must be testable.");
const settingsPanelIndex = preferences.indexOf('className="accessibility-settings-panel"');
const themeToggleIndex = preferences.indexOf('className="site-theme-toggle"');
check(settingsPanelIndex >= 0 && themeToggleIndex > settingsPanelIndex, "React theme choices must be inside the Accessible settings panel.");
check(preferences.includes('aria-label={text.day}') && preferences.includes('aria-label={text.lowGlare}'), "Theme options must have explicit accessible names.");
check(preferences.includes('onClick={() => setTheme("day")}') && preferences.includes('onClick={() => setTheme("low-glare")}'), "Clicking the currently resolved system theme must persist an explicit choice.");
check(preferences.includes('day: "Light / Day"') && preferences.includes('lowGlare: "Dark / Low-glare"'), "English controls must use the requested labels.");
for (const localeText of ["Claro / día", "Clair / jour", "ライト / 昼", "밝게 / 주간", "Світла / день", "Modo rojo de alivio", "Mode rouge apaisant", "赤色軽減", "적색 완화", "Червоний режим"]) {
  check(preferences.includes(localeText), `Theme labels should be present for supported locale: ${localeText}`);
}

check(reactCss.includes("--morgan-page: #f2f0e8"), "Day mode must use a neutral off-white surface.");
check(reactCss.includes("--color-morgan-cyan: #004b59"), "Day mode must override the legacy pastel link utility with a darker, high-contrast teal.");
check(reactCss.includes("--c64-cyan: #004b59"), "Day mode C64 turquoise text must use the darker accessible teal.");
check(staticCss.includes("--reader-link: #004b59") && staticCss.includes("--teal: #004b59"), "Static day-mode links and teal labels must use the same darker accessible teal.");
check(reactCss.includes("--c64-yellow: #4d4310"), "Day accent text must use a stronger dark-gold foreground.");
check(reactCss.includes("html[data-theme=\"low-glare\"]"), "Dark low-glare mode must remain available.");
check(portalCss.includes("@media (prefers-color-scheme: light)") && portalCss.includes("html:not([data-theme])") && portalCss.includes("--portal-page: #f2f0e8") && portalCss.includes("--portal-ink: #202724") && portalCss.includes("--portal-link: #004b59"), "No-JavaScript first visits must resolve the shared portal tokens to readable Day colors when the system requests light.");
check(searchCss.includes("var(--portal-panel, var(--reader-panel") && searchCss.includes("var(--portal-ink, var(--reader-ink") && searchCss.includes("var(--portal-link, var(--reader-link"), "Search panels and results must follow the shared theme tokens instead of retaining a fixed dark palette.");
check(reactCss.includes('html[data-theme="red-relief"] .archon-site') && reactCss.includes("--morgan-page: #211719"), "Red relief must use the shared React theme tokens.");
check(reactCss.includes('html[data-theme="red-relief"][data-high-contrast="high"]'), "High contrast must also override red relief.");
check(reactCss.includes('html[data-theme="day"][data-high-contrast="high"]'), "High contrast must override the day palette.");
check(reactCss.includes('html[data-theme="low-glare"][data-high-contrast="high"]'), "High contrast must override the low-glare palette.");
check(reactCss.includes("min-height: 44px"), "Theme controls must meet the 44-pixel touch target.");
check(reactCss.includes("box-sizing: border-box") && reactCss.includes("width: min(23rem, calc(100vw - 1rem))"), "The React accessibility panel must fit inside narrow viewports.");
check(reactCss.includes("@media (prefers-reduced-motion: reduce)"), "Existing reduced-motion support must remain.");
check(staticCss.includes("@media (prefers-color-scheme: light)"), "Static readers must honor system preference without JavaScript.");
check(staticCss.includes("--reader-ink: #242a27") && home.includes(".static-reader .static-wordmark { color: var(--reader-ink, #f4f4f4);"), "The static home wordmark must use the dark day-mode theme foreground instead of white text.");
check(entry.includes('class="static-brand-group"') && entry.includes('class="static-mark"') && entry.includes('aria-label="Open Archon local chat"'), "The root mobile fallback must retain the branded A-in-a-square chat mark.");
check(shell.includes(".static-brand-group, .static-wordmark") && portalCss.includes(".static-site-header .static-mark") && portalCss.includes(".static-site-header .static-wordmark"), "Static mobile navigation must enhance the complete brand group and style both the square mark and wordmark.");
check(entry.includes('class="brand-mascot" src="assets/runway-msc-bigfoot-decal-144.webp"') && app.includes('className="brand-mascot h-auto max-h-11 w-10 shrink-0 object-contain sm:w-16" src={runwayBigfootDecal}'), "The root fallback and React header must both retain the existing MSC Bigfoot decal.");
check(portalCss.includes(".portal-header .brand-mascot") && portalCss.includes("width: clamp(2.5rem, 10vw, 3rem)") && !portalCss.includes(".portal-header .portal-static-brand .brand-mascot { display: none; }"), "The shared header must keep the Bigfoot decal visible at mobile widths.");
check(portalCss.includes("html[data-theme] #route-reading") && portalCss.includes("html #route-reading > header.portal-header nav.portal-static-nav a"), "The legacy Research route alias must use shared theme tokens for its content and current shared navigation structure.");
check(int4.includes("<h3 className=\"font-semibold\">{candidate.name}</h3>") && staticRouteRenderer.includes("<h3>${escapeHtml(candidate.name)}</h3>"), "Interactive and static INT4 candidate cards must keep semantic H3 headings beneath the H2 checkpoint.");
check(researchAlias.includes('<footer class="route-footer portal-static-footer"') && researchAlias.includes('href="../evidence/"') && researchAlias.includes('href="../legal/"'), "The legacy Research route must retain a no-JavaScript shared footer with Evidence and legal links.");
for (const [route, page] of [["Learn", learnPage], ["Support", supportPage], ["Legal", legal]]) {
  check(page.includes('class="static-mark"') && page.includes('class="brand-mascot"') && page.includes('aria-label="Open Archon local chat"'), `${route} no-JavaScript header must preserve both existing brand marks.`);
}
check(staticCss.includes(".static-accessibility-settings[open] > .site-theme-toggle"), "Static theme controls must open inside Accessible settings.");
check(staticCss.includes('html[data-theme="day"] .equation-region') && staticCss.includes("background: var(--reader-panel)"), "Day mode must keep static Math equation text on a light surface.");
check(staticCss.includes('html[data-theme="red-relief"]') && staticCss.includes("--reader-page: #211719"), "Static readers must reuse the red-relief palette.");
check(staticCss.includes('html[data-text-size="large"]'), "Static pages must reuse saved large-text preference.");
check(shell.includes("window.localStorage.getItem(storageKey)"), "Static theme must read the shared preference key.");
check(shell.includes("window.localStorage.setItem(storageKey"), "Static theme must persist with browser-storage fallback.");
check(shell.includes("radio.addEventListener(\"click\", selectTheme)"), "Static readers must persist an explicit choice even when it matches the current system appearance.");
check(shell.includes("data-static-theme-toggle"), "Static/offline pages must expose the same toggle when JavaScript is available.");
check(shell.includes('preference === "red-relief"') && shell.includes('radio.value !== "red-relief"'), "Static/offline theme selection must persist red relief.");
check(shell.includes("input.checked = input.value === theme"), "Static radio state must reflect the persisted theme.");
check(shell.includes('main#route-reading > header') && shell.includes(".brand-link"), "Evidence and Device Lab reader headers must receive the shared mobile controls.");

for (const [route, content] of [["home", home], ["evidence", evidence], ["labs", labs], ["math", math], ["legal", legal]]) {
  check(content.includes('name="archon-color-theme" value="day"'), `${route} must offer Light / Day.`);
  check(content.includes('name="archon-color-theme" value="low-glare"'), `${route} must offer Dark / Low-glare.`);
  check(content.includes('name="archon-color-theme" value="red-relief"'), `${route} must offer Red relief.`);
  const settings = content.indexOf('<details class="static-accessibility-settings">');
  const fieldset = content.indexOf('class="site-theme-toggle" data-static-theme-toggle', settings);
  const closeSettings = content.indexOf("</details>", settings);
  check(settings >= 0 && fieldset > settings && closeSettings > fieldset, `${route} theme options must be nested in Aa Access settings.`);
  check(content.includes("This static page follows your device color preference."), `${route} no-JavaScript mode must explain system theme fallback.`);
  if (route !== "home" && route !== "math") {
    check(content.includes("site-theme.css"), `${route} must load the shared static theme tokens.`);
  }
}
check(entry.includes('href="site-theme.css"'), "The no-JavaScript home shell must load the shared theme stylesheet.");
check(math.includes("border: 1px solid var(--teal); background: var(--panel)"), "Static Math equation regions must follow the day and low-glare surface tokens.");
check((math.match(/<summary[^>]*Aa Access/g) ?? []).length === 1, "Math must expose a single Aa Access control.");
check(math.includes('id="accessibility-controls" class="accessibility-controls"'), "Math controls must live within the shared Aa settings.");
check(portalCss.includes("font-size: 0.6rem") && portalCss.includes("white-space: nowrap"), "The mobile Search control must not wrap its label.");
check(portalCss.includes("box-sizing: border-box") && portalCss.includes("calc(100vw - 1rem)"), "The mobile accessibility panel must stay inside the viewport.");
check(portalCss.includes("grid-template-columns: minmax(0, 1fr) repeat(3, 44px)") && portalCss.includes("portal-menu-toggle { width: 44px; min-width: 44px; }"), "The narrowest header must keep all standalone controls at least 44 pixels wide.");
check(portalCss.includes(".portal-header .brand-mark > a:first-child { width: 44px; min-width: 44px;") && portalCss.includes(".portal-header .portal-static-brand > a:first-child { width: 44px; min-width: 44px;"), "React and static Archon marks must remain 44-pixel touch targets at narrow widths.");
check(portalCss.includes(".portal-header .portal-static-brand > a {\n  display: inline-flex;\n  min-height: 44px;"), "Static home-brand links must have a 44-pixel hit area.");
check(portalCss.includes("position: fixed") && portalCss.includes("calc(100vw - 1rem)"), "Static accessibility settings must stay within the mobile viewport.");
check(portalCss.includes('html[data-theme="red-relief"]') && portalCss.includes("--portal-page: #211719"), "Static portal headers and cards must share the red-relief palette.");
check(portalCss.includes("--portal-font-sans: system-ui") && portalCss.includes("--portal-body-size: 1.0625rem"), "The shared portal typography must use native fonts and at least 17px body text.");
check(portalCss.includes("--portal-meta-size: 0.875rem") && portalCss.includes("--portal-prose-width: 68ch"), "Portal metadata and reading measure must follow the accessible type scale.");
check(portalCss.includes("@media (orientation: landscape)") && portalCss.includes("max-height: 500px"), "Short landscape screens must use the compact navigation layout.");
check(portalCss.includes(".portal-math-tools > .mx-auto.grid") && portalCss.includes("grid-template-columns: minmax(0, 1fr)"), "Responsive Math tools must not expand the mobile layout from intrinsic width.");
check(manifestWriter.includes("data-shared-site-theme"), "The static Math guide must inline the shared theme without adding an external stylesheet dependency.");
check(manifestWriter.includes('href="../site-portal.css"') && manifestWriter.includes("filter((tag) => /href="), "Nested static routes must load the shared header styles after the hashed app CSS.");
check(appInjector.includes("data-shared-site-portal") && appInjector.includes("public\", \"site-portal.css"), "App-enhanced static routes must inline the shared header styles after their bundle CSS.");
check(evidence.includes('href="../site-portal.css"') && labs.includes('href="../site-portal.css"') && !math.includes('href="../site-portal.css"') && legal.includes('href="../site-portal.css"'), "Static Math must remain self-contained while other reader routes load the shared portal styles.");
check(math.includes("#main :is(p, li, a, code) { overflow-wrap: anywhere; }"), "Math prose must wrap long identifiers without expanding the reader viewport.");
check(benchmarkLab.includes("flex min-w-0 shrink flex-wrap items-center justify-end gap-2"), "The Device Lab status controls must wrap within narrow screens.");
check(backpropToy.includes("grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2"), "The Backpropagation Lab governance controls must use a shrink-safe mobile grid.");
check(backpropToy.includes('className="min-h-11 w-full min-w-0 max-w-full border border-morgan-line bg-morgan-panel px-3 text-base"'), "The governance numeric input must fit its mobile label and grid track.");

check(app.includes(">{text.legal}</a>"), "The React footer must use the shared Legal route label.");
check(app.includes('event.key === "Escape"') && app.includes("menuButtonRef.current?.focus({ preventScroll: true })"), "Escape must close the React navigation and restore focus without shifting the viewport.");
check(!app.includes('<li id="int4-research-checkpoint"') && app.includes('href="#int4-research-checkpoint"') && app.includes("<Int4ResearchExplainer />"), "The INT4 evidence index must link to its single detailed same-route checkpoint target.");
check(int4.includes('id="int4-research-checkpoint"') && int4.includes("scroll-mt-24"), "The INT4 target must expose its anchor with a visible-header scroll offset.");
check(benchmarkLab.includes('className="inline-flex min-h-11 items-center font-code text-morgan-cyan underline underline-offset-4"'), "The standalone external artifact-manifest link must have a 44-pixel target.");
check(home.includes('href="/legal/"'), "The static home footer must link to the disclosure.");
check(evidence.includes('href="../legal/"') && labs.includes('href="../legal/"') && math.includes('href="../legal/"'), "Static route footers must link to the disclosure.");
check(legal.includes('<header class="site-header portal-header">') && legal.includes('class="site-search" data-site-search'), "The legal route must use the shared responsive header and local site search.");
check(legal.includes('<a href="./" aria-current="page">Legal</a>'), "The legal route must expose its current route through the shared active navigation pattern.");
for (const [route, content] of [["home", home], ["evidence", evidence], ["labs", labs], ["math", math], ["legal", legal]]) {
  check(content.includes("Search Home, Learn, Evidence, Labs, Math, and Support"), `${route} search must name the six routes included in the local public index.`);
}
check(legal.includes("no zero-knowledge, zero-logging, no-tracking, or universal offline guarantee"), "The legal page must retain scoped privacy language.");
check(legal.includes("If a visitor uses that route, the submitted prompt is sent to the server"), "The legal page must distinguish server and local inference paths.");
check(manifestWriter.includes('"legal/index.html"') && manifestWriter.includes('"site-theme.css"'), "Offline packaging must include the disclosure and theme stylesheet.");
check(/grid-template-columns: minmax\(0, 12rem\)/.test(reactCss) && /grid-template-columns: minmax\(0, 12rem\)/.test(home), "Tuna art must remain a compact supplementary illustration.");
check(!app.includes("Preview prompts are not stored or logged"), "The homepage must not make the unscoped prompt-storage claim.");
check(reactCss.includes("background: var(--morgan-panel)") && reactCss.includes("color: var(--morgan-ink)"), "The React homepage disclaimer must use its theme surface and text tokens.");
check(reactCss.includes(".why-archon-disclaimer strong { color: var(--c64-yellow); }"), "The React disclaimer emphasis must use the theme-aware accent.");
check(home.includes("background: var(--portal-panel)") && home.includes("color: var(--portal-ink)"), "The no-JavaScript homepage disclaimer must use shared portal theme tokens.");
check(home.includes(".static-reader .why-archon-disclaimer strong { color: var(--portal-accent); }"), "The no-JavaScript disclaimer emphasis must use the shared theme accent.");
check(!app.includes("Research aims · not production claims") && !home.includes("Research aims · not production claims"), "The duplicate homepage research-status kicker must be consolidated into the adjacent full disclaimer.");
check(app.includes("These are research objectives under active investigation, not established production capabilities.") && home.includes("These are research objectives under active investigation, not established production capabilities."), "The full homepage research caveat must remain in JavaScript and no-JavaScript versions.");
check(reactCss.includes(".archon-site .labs-site-header") && reactCss.includes("background: var(--morgan-page)") && reactCss.includes("color: var(--morgan-ink)"), "The Device Lab sticky header must use readable theme-aware foreground and background tokens.");
check(reactCss.includes("background: var(--morgan-panel)") && reactCss.includes("color: var(--morgan-ink)") && reactCss.includes(".labs-section-nav a[aria-current=\"location\"]"), "The active Device Lab section link must remain readable in each theme.");
check(portalCss.includes(".runtime-note") && portalCss.includes("background: var(--portal-panel)") && portalCss.includes("color: var(--portal-ink)"), "Static evidence and lab notices must use shared readable surface tokens.");
check(portalCss.includes(".legal-page .static-mark") && portalCss.includes(".legal-page .static-wordmark") && portalCss.includes(".legal-page .access-link"), "The legal header brand mark, wordmark, and Aa Access control must use shared portal styling.");
check(shell.includes('footer.classList.add("portal-static-footer")'), "Static route footers must receive the shared footer treatment.");
check(app.includes("function FooterBuildIdentity()") && app.includes("metadata.commitSha") && app.includes("^[a-f0-9]{40}$"), "React footers must display only a full SHA received from generated build metadata.");
check(app.includes('<footer className="portal-site-footer"') && app.includes("<FooterBuildIdentity />"), "React route footers must expose the generated source/build identity.");
check(manifestWriter.includes("await addFooterBuildIdentity()") && manifestWriter.includes("buildInfo.commitSha") && manifestWriter.includes('data-build-identity="generated"'), "Static/no-JavaScript footers must receive build identity from the generated build manifest.");
for (const [route, content] of [["home", entry], ["home reader", home], ["evidence", evidence], ["labs", labs], ["math", math], ["legal", legal], ["learn", learnPage], ["support", supportPage], ["research alias", researchAlias]]) {
  check(!/<h[1-6]\b[^>]*>\s*<\/h[1-6]>/i.test(content), `${route} must not contain empty section headings.`);
}

function luminance(hex) {
  const channels = hex.match(/[a-f\d]{2}/gi).map((channel) => parseInt(channel, 16) / 255);
  const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrastRatio(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
check(contrastRatio("#242a27", "#f2f0e8") >= 7, "Day body text must have strong contrast on off-white.");
check(contrastRatio("#004b59", "#f2f0e8") >= 8, "Day turquoise text must have strong contrast on off-white.");
check(contrastRatio("#4d4310", "#f2f0e8") >= 8, "Day gold accent text must have stronger contrast on off-white.");
check(contrastRatio("#f3ecd7", "#09272b") >= 7, "Low-glare body text must remain strongly readable.");
check(contrastRatio("#f3e9e3", "#211719") >= 7, "Red-relief body text must remain strongly readable.");
check(contrastRatio("#ffc0ad", "#211719") >= 7, "Red-relief links must remain strongly readable.");
const themeContrastCases = [
  ["day", "#202724", "#faf8f1", "#004b59", "#42542b"],
  ["day high contrast", "#000000", "#ffffff", "#003c47", "#42542b"],
  ["low-glare", "#f1f0e8", "#121a1e", "#8adce5", "#b8c76f"],
  ["low-glare high contrast", "#ffffff", "#050505", "#a8f5ff", "#b8c76f"],
  ["red relief", "#f3e9e3", "#2c2022", "#ffc0ad", "#d28b78"],
  ["red relief high contrast", "#ffffff", "#050505", "#ffb3a8", "#d28b78"],
];
for (const [themeName, foreground, panel, link, accent] of themeContrastCases) {
  check(contrastRatio(foreground, panel) >= 4.5, `${themeName} body text must meet WCAG AA contrast.`);
  check(contrastRatio(link, panel) >= 4.5, `${themeName} links must meet WCAG AA contrast.`);
  check(contrastRatio(accent, panel) >= 4.5, `${themeName} emphasized text must meet WCAG AA contrast.`);
}

console.log(`Theme/accessibility regression checks passed: ${checks} assertions.`);

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFile(path.join(siteDir, relativePath), "utf8");
const [preferences, app, reactCss, staticCss, shell, entry, home, evidence, labs, math, legal, manifestWriter] =
  await Promise.all([
    read("src/components/accessibility-settings.tsx"),
    read("src/App.tsx"),
    read("src/index.css"),
    read("public/site-theme.css"),
    read("public/site-shell.js"),
    read("index.html"),
    read("scripts/landing-page-template.html"),
    read("public/evidence/index.html"),
    read("public/labs/index.html"),
    read("public/math/index.html"),
    read("public/legal/index.html"),
    read("scripts/write-offline-manifest.mjs"),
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
check(preferences.includes('data-testid="theme-day"') && preferences.includes('data-testid="theme-low-glare"'), "Both visible theme options must be testable.");
const settingsPanelIndex = preferences.indexOf('className="accessibility-settings-panel"');
const themeToggleIndex = preferences.indexOf('className="site-theme-toggle"');
check(settingsPanelIndex >= 0 && themeToggleIndex > settingsPanelIndex, "React theme choices must be inside the Accessible settings panel.");
check(preferences.includes('aria-label={text.day}') && preferences.includes('aria-label={text.lowGlare}'), "Theme options must have explicit accessible names.");
check(preferences.includes('onClick={() => setTheme("day")}') && preferences.includes('onClick={() => setTheme("low-glare")}'), "Clicking the currently resolved system theme must persist an explicit choice.");
check(preferences.includes('day: "Light / Day"') && preferences.includes('lowGlare: "Dark / Low-glare"'), "English controls must use the requested labels.");
for (const localeText of ["Claro / día", "Clair / jour", "ライト / 昼", "밝게 / 주간", "Світла / день"]) {
  check(preferences.includes(localeText), `Theme labels should be present for supported locale: ${localeText}`);
}

check(reactCss.includes("--morgan-page: #f2f0e8"), "Day mode must use a neutral off-white surface.");
check(reactCss.includes("--color-morgan-cyan: #004b59"), "Day mode must override the legacy pastel link utility with a darker, high-contrast teal.");
check(reactCss.includes("--c64-cyan: #004b59"), "Day mode C64 turquoise text must use the darker accessible teal.");
check(staticCss.includes("--reader-link: #004b59") && staticCss.includes("--teal: #004b59"), "Static day-mode links and teal labels must use the same darker accessible teal.");
check(reactCss.includes("--c64-yellow: #4d4310"), "Day accent text must use a stronger dark-gold foreground.");
check(reactCss.includes("html[data-theme=\"low-glare\"]"), "Dark low-glare mode must remain available.");
check(reactCss.includes('html[data-theme="day"][data-high-contrast="high"]'), "High contrast must override the day palette.");
check(reactCss.includes('html[data-theme="low-glare"][data-high-contrast="high"]'), "High contrast must override the low-glare palette.");
check(reactCss.includes("min-height: 44px"), "Theme controls must meet the 44-pixel touch target.");
check(reactCss.includes("@media (prefers-reduced-motion: reduce)"), "Existing reduced-motion support must remain.");
check(staticCss.includes("@media (prefers-color-scheme: light)"), "Static readers must honor system preference without JavaScript.");
check(staticCss.includes(".static-accessibility-settings[open] > .site-theme-toggle"), "Static theme controls must open inside Accessible settings.");
check(staticCss.includes('html[data-theme="day"] .equation-region') && staticCss.includes("background: var(--reader-panel)"), "Day mode must keep static Math equation text on a light surface.");
check(staticCss.includes('html[data-text-size="large"]'), "Static pages must reuse saved large-text preference.");
check(shell.includes("window.localStorage.getItem(storageKey)"), "Static theme must read the shared preference key.");
check(shell.includes("window.localStorage.setItem(storageKey"), "Static theme must persist with browser-storage fallback.");
check(shell.includes("radio.addEventListener(\"click\", selectTheme)"), "Static readers must persist an explicit choice even when it matches the current system appearance.");
check(shell.includes("data-static-theme-toggle"), "Static/offline pages must expose the same toggle when JavaScript is available.");

for (const [route, content] of [["home", home], ["evidence", evidence], ["labs", labs], ["math", math], ["legal", legal]]) {
  check(content.includes('name="archon-color-theme" value="day"'), `${route} must offer Light / Day.`);
  check(content.includes('name="archon-color-theme" value="low-glare"'), `${route} must offer Dark / Low-glare.`);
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
check(manifestWriter.includes("data-shared-site-theme"), "The static Math guide must inline the shared theme without adding an external stylesheet dependency.");

check(app.includes("Research &amp; privacy limits"), "The React footer must link to the disclosure.");
check(home.includes('href="/legal/"'), "The static home footer must link to the disclosure.");
check(evidence.includes('href="../legal/"') && labs.includes('href="../legal/"') && math.includes('href="../legal/"'), "Static route footers must link to the disclosure.");
check(legal.includes("no zero-knowledge, zero-logging, no-tracking, or universal offline guarantee"), "The legal page must retain scoped privacy language.");
check(legal.includes("If a visitor uses that route, the submitted prompt is sent to the server"), "The legal page must distinguish server and local inference paths.");
check(manifestWriter.includes('"legal/index.html"') && manifestWriter.includes('"site-theme.css"'), "Offline packaging must include the disclosure and theme stylesheet.");
check(/grid-template-columns: minmax\(0, 12rem\)/.test(reactCss) && /grid-template-columns: minmax\(0, 12rem\)/.test(home), "Tuna art must remain a compact supplementary illustration.");
check(!app.includes("Preview prompts are not stored or logged"), "The homepage must not make the unscoped prompt-storage claim.");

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

console.log(`Theme/accessibility regression checks passed: ${checks} assertions.`);

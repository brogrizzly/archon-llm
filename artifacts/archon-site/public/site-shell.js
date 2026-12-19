(() => {
  const storageKey = "archon-accessibility-preferences-v1";
  const manifest = document.querySelector('link[rel="manifest"]');
  const manifestUrl = manifest instanceof HTMLLinkElement ? manifest.href : null;
  const themeRoot = document.documentElement;

  function readPreferences() {
    try {
      const stored = JSON.parse(window.localStorage.getItem(storageKey) || "{}");
      return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
    } catch {
      return {};
    }
  }

  function applyTheme(preference) {
    const systemPrefersDay = window.matchMedia?.("(prefers-color-scheme: light)").matches ?? false;
    const theme = preference === "day" || (preference === "system" && systemPrefersDay)
      ? "day"
      : "low-glare";
    themeRoot.dataset.theme = theme;
    themeRoot.dataset.themePreference = preference;
    themeRoot.style.colorScheme = theme === "day" ? "light" : "dark";
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", theme === "day" ? "#f2f0e8" : "#0b0e11");
    document.querySelectorAll("[data-static-theme-toggle] label").forEach((label) => {
      const input = label.querySelector('input[name="archon-color-theme"]');
      label.classList.toggle("is-selected", input instanceof HTMLInputElement && input.value === theme);
    });
  }

  const initialPreferences = readPreferences();
  const initialTheme = initialPreferences.theme === "day" || initialPreferences.theme === "low-glare"
    ? initialPreferences.theme
    : "system";
  themeRoot.dataset.textSize = initialPreferences.largeText === true ? "large" : "standard";
  themeRoot.dataset.highContrast = initialPreferences.highContrast === true ? "high" : "standard";
  applyTheme(initialTheme);

  const colorScheme = window.matchMedia?.("(prefers-color-scheme: light)");
  colorScheme?.addEventListener("change", () => {
    const preference = readPreferences().theme;
    if (preference !== "day" && preference !== "low-glare") applyTheme("system");
  });

  function bindStaticThemeControls() {
    document.querySelectorAll("[data-static-theme-toggle]").forEach((toggle) => {
      const radios = toggle.querySelectorAll('input[name="archon-color-theme"]');
      if (!radios.length) return;
      radios.forEach((radio) => {
        if (!(radio instanceof HTMLInputElement)) return;
        radio.checked = radio.value === themeRoot.dataset.theme;
        const selectTheme = () => {
          if (radio.value !== "day" && radio.value !== "low-glare") return;
          const current = readPreferences();
          if (current.theme === radio.value) return;
          const next = { ...current, theme: radio.value };
          applyTheme(radio.value);
          try {
            window.localStorage.setItem(storageKey, JSON.stringify(next));
          } catch {
            // The selected theme remains active for this page if storage is unavailable.
          }
        };
        radio.addEventListener("change", selectTheme);
        radio.addEventListener("click", selectTheme);
      });
      toggle.hidden = false;
    });
  }

  function registerWorker() {
    if (document.querySelector(".archon-site") || !("serviceWorker" in navigator) || !manifestUrl) return;
    const manifestLocation = new URL(manifestUrl);
    const workerUrl = new URL("service-worker.js", manifestLocation);
    const scope = new URL("./", manifestLocation).pathname;
    navigator.serviceWorker.register(workerUrl, { scope }).catch(() => {});
  }

  function revealHashTarget() {
    if (document.querySelector(".archon-site")) return;
    if (!window.location.hash) return;
    let id;
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }
    const target = document.getElementById(id);
    if (!(target instanceof HTMLElement)) return;
    for (let parent = target; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    requestAnimationFrame(() => {
      target.tabIndex = -1;
      target.scrollIntoView({ block: "start", behavior: "auto" });
      target.focus({ preventScroll: true });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindStaticThemeControls, { once: true });
    document.addEventListener("DOMContentLoaded", revealHashTarget, { once: true });
    document.addEventListener("DOMContentLoaded", () => window.setTimeout(registerWorker, 0), { once: true });
  } else {
    bindStaticThemeControls();
    revealHashTarget();
    window.setTimeout(registerWorker, 0);
  }
  window.addEventListener("hashchange", revealHashTarget);
  window.addEventListener("popstate", revealHashTarget);
})();

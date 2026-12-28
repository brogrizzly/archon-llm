(() => {
  const storageKey = "archon-accessibility-preferences-v1";
  const manifest = document.querySelector('link[rel="manifest"]');
  const manifestUrl = manifest instanceof HTMLLinkElement ? manifest.href : null;
  const themeRoot = document.documentElement;

  function ensurePortalStyles() {
    if (document.querySelector('link[data-portal-styles], link[href*="site-portal.css"]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL("../site-portal.css", window.location.href).href;
    link.dataset.portalStyles = "true";
    document.head.append(link);
  }

  function enhanceStaticNavigation() {
    if (document.querySelector(".archon-site")) return;
    document.querySelectorAll("footer").forEach((footer) => {
      footer.classList.add("portal-static-footer");
    });
    const header =
      document.querySelector("header.static-site-header, header.site-header") ??
      document.querySelector("main#route-reading > header");
    if (!(header instanceof HTMLElement)) return;
    const container = header.querySelector(".header-row") ?? header;
    const nav = container.querySelector(
      'nav[aria-label="Main navigation"], nav[aria-label="Archon sections"], nav.site-nav',
    ) ?? [...container.querySelectorAll("nav")].find((candidate) =>
      candidate.getAttribute("aria-label") !== "Footer navigation",
    );
    if (!(nav instanceof HTMLElement)) return;

    const ensureLink = (label, path) => {
      const expected = new URL(path, window.location.href);
      const existing = [...nav.querySelectorAll("a[href]")].find(
        (link) => new URL(link.href).pathname === expected.pathname,
      );
      if (existing) {
        existing.textContent = label;
        return;
      }
      const link = document.createElement("a");
      link.href = expected.pathname;
      link.textContent = label;
      nav.append(link);
    };
    const routeLinks = [
      ["Home", "../"],
      ["Learn", "../learn/"],
      ["Research & testing", "../evidence/"],
      ["Device lab", "../labs/"],
      ["Math guide", "../math/"],
      ["Support", "../support/"],
      ["Legal", "../legal/"],
    ];
    for (const [label, path] of routeLinks) ensureLink(label, path);
    nav.setAttribute("aria-label", "Main navigation");
    const currentPath = new URL(window.location.href).pathname.replace(/\/?$/, "/");
    for (const link of nav.querySelectorAll("a[href]")) {
      const path = new URL(link.href).pathname.replace(/\/?$/, "/");
      if (path === currentPath) link.setAttribute("aria-current", "page");
      else if (link.getAttribute("aria-current") === "page") link.removeAttribute("aria-current");
    }
    for (const footerNav of document.querySelectorAll('footer nav[aria-label*="Footer"], footer nav.footer-links')) {
      const ensureFooterLink = (label, path) => {
        const expected = new URL(path, window.location.href);
        const existing = [...footerNav.querySelectorAll("a[href]")].find(
          (link) => new URL(link.href).pathname === expected.pathname,
        );
        if (existing) {
          existing.textContent = label;
          return;
        }
        const link = document.createElement("a");
        link.href = expected.pathname;
        link.textContent = label;
        footerNav.append(link);
      };
      ensureFooterLink("Learn", "../learn/");
      ensureFooterLink("Support", "../support/");
      ensureFooterLink("Legal", "../legal/");
    }

    const search = nav.querySelector("details.site-search");
    const access =
      container.querySelector(".static-accessibility-settings, #accessibility-controls, .accessibility-settings-group") ??
      null;
    if (access instanceof HTMLElement) access.classList.add("portal-static-accessibility");
    if (search instanceof HTMLElement) {
      if (access instanceof HTMLElement) container.insertBefore(search, access);
      else container.append(search);
    }
    const brand =
      container.querySelector(".static-brand-group, .static-wordmark, .site-brand, .brand-mark, .brand-group, .brand-link") ??
      container.querySelector('a[aria-label="Archon home"]')?.parentElement;
    if (brand instanceof HTMLElement) brand.classList.add("portal-static-brand");

    nav.id ||= "portal-static-navigation";
    nav.classList.add("portal-static-nav");
    container.classList.add("portal-header");
    document.documentElement.dataset.mobileNav = "ready";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "portal-menu-toggle";
    button.setAttribute("aria-label", "Open main navigation menu");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", nav.id);
    const icon = document.createElement("span");
    icon.className = "portal-menu-icon";
    icon.setAttribute("aria-hidden", "true");
    button.append(icon);
    container.append(button);

    const close = (restoreFocus = false) => {
      nav.classList.remove("is-open");
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-label", "Open main navigation menu");
      if (restoreFocus) button.focus();
    };
    const open = () => {
      nav.classList.add("is-open");
      button.setAttribute("aria-expanded", "true");
      button.setAttribute("aria-label", "Close main navigation menu");
      nav.querySelector("a[href]")?.focus();
    };
    button.addEventListener("click", () => {
      nav.classList.contains("is-open") ? close(true) : open();
    });
    nav.addEventListener("click", (event) => {
      if ((event.target instanceof Element) && event.target.closest("a[href]")) close();
    });
    document.addEventListener("keydown", (event) => {
      if (!nav.classList.contains("is-open")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close(true);
        return;
      }
      if (event.key !== "Tab") return;
      const links = [...nav.querySelectorAll("a[href]")].filter((link) => link instanceof HTMLElement);
      const first = links[0];
      const last = links.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    window.addEventListener("resize", () => {
      if (window.matchMedia("(min-width: 1024px)").matches) close();
    });
  }

  function enhanceLongStaticPageDisclosure() {
    const pathname = new URL(window.location.href).pathname.replace(/\/?$/, "/");
    if (!["/math/"].includes(pathname)) return;
    const main = document.querySelector("main#main:not(.archon-site main)");
    if (!(main instanceof HTMLElement) || main.closest(".archon-site")) return;

    const keepOpen = new Set(["energy", "math-tools", "project-documents"]);
    const openTargetDisclosure = () => {
      const targetId = decodeURIComponent(window.location.hash.slice(1));
      if (!targetId) return;
      const target = document.getElementById(targetId);
      target?.closest("details.portal-section-disclosure")?.setAttribute("open", "");
    };
    const mathToolsDisclosure = main.querySelector("#math-tools-disclosure");
    const syncMathToolsDisclosure = () => {
      if (!(mathToolsDisclosure instanceof HTMLDetailsElement)) return;
      const targetId = decodeURIComponent(window.location.hash.slice(1));
      const target = targetId ? document.getElementById(targetId) : null;
      mathToolsDisclosure.open = Boolean(target && mathToolsDisclosure.contains(target));
    };
    window.addEventListener("hashchange", openTargetDisclosure);
    window.addEventListener("hashchange", syncMathToolsDisclosure);
    for (const section of [...main.children].filter(
      (child) => child instanceof HTMLElement && child.tagName === "SECTION",
    )) {
      if (section.id === "math-tools") continue;
      const heading = section.querySelector(":scope > h2, :scope > header > h2");
      if (!(heading instanceof HTMLHeadingElement)) continue;

      const disclosure = document.createElement("details");
      disclosure.className = "portal-section-disclosure";
      disclosure.dataset.progressiveDisclosure = "true";
      disclosure.open = keepOpen.has(section.id) || Boolean(
        window.location.hash && section.contains(document.getElementById(decodeURIComponent(window.location.hash.slice(1)))),
      );
      const summary = document.createElement("summary");
      summary.append(heading);
      section.before(disclosure);
      disclosure.append(summary, section);
    }
    openTargetDisclosure();
    syncMathToolsDisclosure();
  }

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
      : preference === "red-relief"
        ? "red-relief"
        : "low-glare";
    themeRoot.dataset.theme = theme;
    themeRoot.dataset.themePreference = preference;
    themeRoot.style.colorScheme = theme === "day" ? "light" : "dark";
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.setAttribute("content", theme === "day" ? "#f2f0e8" : theme === "red-relief" ? "#211719" : "#0b0e11");
    }
    document.querySelectorAll("[data-static-theme-toggle] label").forEach((label) => {
      const input = label.querySelector('input[name="archon-color-theme"]');
      if (input instanceof HTMLInputElement) input.checked = input.value === theme;
      label.classList.toggle("is-selected", input instanceof HTMLInputElement && input.value === theme);
    });
  }

  const initialPreferences = readPreferences();
  const initialTheme = initialPreferences.theme === "day" ||
    initialPreferences.theme === "low-glare" ||
    initialPreferences.theme === "red-relief"
    ? initialPreferences.theme
    : "system";
  themeRoot.dataset.textSize = initialPreferences.largeText === true ? "large" : "standard";
  themeRoot.dataset.highContrast = initialPreferences.highContrast === true ? "high" : "standard";
  applyTheme(initialTheme);

  const colorScheme = window.matchMedia?.("(prefers-color-scheme: light)");
  colorScheme?.addEventListener("change", () => {
    const preference = readPreferences().theme;
    if (preference !== "day" && preference !== "low-glare" && preference !== "red-relief") {
      applyTheme("system");
    }
  });

  function bindStaticThemeControls() {
    document.querySelectorAll("[data-static-theme-toggle]").forEach((toggle) => {
      const radios = toggle.querySelectorAll('input[name="archon-color-theme"]');
      if (!radios.length) return;
      radios.forEach((radio) => {
        if (!(radio instanceof HTMLInputElement)) return;
        radio.checked = radio.value === themeRoot.dataset.theme;
        const selectTheme = () => {
          if (radio.value !== "day" && radio.value !== "low-glare" && radio.value !== "red-relief") return;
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
    document.addEventListener("DOMContentLoaded", ensurePortalStyles, { once: true });
    document.addEventListener("DOMContentLoaded", enhanceStaticNavigation, { once: true });
    document.addEventListener("DOMContentLoaded", enhanceLongStaticPageDisclosure, { once: true });
    document.addEventListener("DOMContentLoaded", bindStaticThemeControls, { once: true });
    document.addEventListener("DOMContentLoaded", revealHashTarget, { once: true });
    document.addEventListener("DOMContentLoaded", () => window.setTimeout(registerWorker, 0), { once: true });
  } else {
    ensurePortalStyles();
    enhanceStaticNavigation();
    enhanceLongStaticPageDisclosure();
    bindStaticThemeControls();
    revealHashTarget();
    window.setTimeout(registerWorker, 0);
  }
  window.addEventListener("hashchange", revealHashTarget);
  window.addEventListener("popstate", revealHashTarget);
})();

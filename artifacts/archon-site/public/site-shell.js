(() => {
  const manifest = document.querySelector('link[rel="manifest"]');
  const manifestUrl = manifest instanceof HTMLLinkElement ? manifest.href : null;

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
    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    requestAnimationFrame(() => {
      target.tabIndex = -1;
      target.scrollIntoView({ block: "start", behavior: "auto" });
      target.focus({ preventScroll: true });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", revealHashTarget, { once: true });
    document.addEventListener("DOMContentLoaded", () => window.setTimeout(registerWorker, 0), { once: true });
  } else {
    revealHashTarget();
    window.setTimeout(registerWorker, 0);
  }
  window.addEventListener("hashchange", revealHashTarget);
  window.addEventListener("popstate", revealHashTarget);
})();

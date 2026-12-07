const CACHE_PREFIX = "archon-offline-shell-";
const CACHE_NAME = "archon-offline-shell-__ARCHON_CACHE_VERSION__";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const manifestUrl = new URL(
        "precache-manifest.json",
        self.registration.scope,
      );
      const response = await fetch(manifestUrl, { cache: "no-store" });
      if (!response.ok) {
        throw new Error("Offline asset manifest could not be loaded.");
      }
      const manifest = await response.json();
      if (
        !manifest ||
        !Array.isArray(manifest.files) ||
        manifest.version !== CACHE_NAME.slice(CACHE_PREFIX.length)
      ) {
        throw new Error("Offline asset manifest does not match this build.");
      }
      const urls = manifest.files.map(
        (file) => new URL(file, self.registration.scope).href,
      );
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(urls);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter(
            (name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME,
          )
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  const scopeUrl = new URL(self.registration.scope);
  if (
    requestUrl.origin !== scopeUrl.origin ||
    !requestUrl.pathname.startsWith(scopeUrl.pathname)
  ) {
    return;
  }
  const relativePath = requestUrl.pathname.slice(scopeUrl.pathname.length);
  if (
    relativePath === "api" ||
    relativePath.startsWith("api/") ||
    relativePath.startsWith("__")
  ) {
    return;
  }

  if (
    (relativePath.startsWith("models/") && relativePath.endsWith(".safetensors")) ||
    relativePath === "downloads/archon-offline-exercise.zip"
  ) {
    event.respondWith(fetch(request, { cache: "no-store" }));
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;

      try {
        const networkResponse = await fetch(request);
        if (networkResponse.ok && networkResponse.type === "basic") {
          await cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch {
        if (request.mode === "navigate") {
          const pathname = requestUrl.pathname;
          const scopedPath = pathname.slice(scopeUrl.pathname.length);
          const directoryPage =
            scopedPath === "" || scopedPath.endsWith("/")
              ? `${scopedPath}index.html`
              : `${scopedPath}/index.html`;
          for (const candidate of [
            directoryPage,
            "index.html",
          ]) {
            const cachedPage = await cache.match(
              new URL(candidate, self.registration.scope).href,
              { ignoreSearch: true },
            );
            if (cachedPage) return cachedPage;
          }
        }
        return Response.error();
      }
    })(),
  );
});

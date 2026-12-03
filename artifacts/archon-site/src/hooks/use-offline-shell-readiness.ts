import { useEffect, useState } from "react";

export type OfflineShellReadiness =
  | "checking"
  | "development"
  | "unsupported"
  | "preparing"
  | "ready"
  | "error";

export function useOfflineShellReadiness(): OfflineShellReadiness {
  const [readiness, setReadiness] =
    useState<OfflineShellReadiness>("checking");

  useEffect(() => {
    if (!import.meta.env.PROD) {
      setReadiness("development");
      return;
    }
    if (!("serviceWorker" in navigator)) {
      setReadiness("unsupported");
      return;
    }

    let disposed = false;
    let registration: ServiceWorkerRegistration | null = null;
    let observedWorker: ServiceWorker | null = null;

    const updateReadiness = () => {
      if (disposed) return;
      const worker =
        registration?.installing ??
        registration?.waiting ??
        registration?.active ??
        observedWorker;
      setReadiness(
        worker?.state === "activated" && navigator.serviceWorker.controller
          ? "ready"
          : "preparing",
      );
    };

    const observeWorker = (worker: ServiceWorker | null) => {
      if (!worker || worker === observedWorker) return;
      observedWorker = worker;
      worker.addEventListener("statechange", updateReadiness);
      updateReadiness();
    };

    const basePath = import.meta.env.BASE_URL.endsWith("/")
      ? import.meta.env.BASE_URL
      : `${import.meta.env.BASE_URL}/`;
    const baseUrl = new URL(basePath, window.location.origin);
    const onControllerChange = () => updateReadiness();

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange,
    );
    void navigator.serviceWorker
      .register(new URL("service-worker.js", baseUrl), {
        scope: baseUrl.pathname,
      })
      .then((value) => {
        if (disposed) return;
        registration = value;
        registration.addEventListener("updatefound", () => {
          observeWorker(registration?.installing ?? null);
        });
        observeWorker(
          registration.installing ??
            registration.waiting ??
            registration.active,
        );
        updateReadiness();
        void navigator.serviceWorker.ready.then(() => updateReadiness());
      })
      .catch(() => {
        if (!disposed) setReadiness("error");
      });

    return () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange,
      );
      observedWorker?.removeEventListener("statechange", updateReadiness);
    };
  }, []);

  return readiness;
}

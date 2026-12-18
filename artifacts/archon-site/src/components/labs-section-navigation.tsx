import { useEffect, useRef, useState } from "react";
import { useAccessibilityPreferences } from "./accessibility-settings";
import { siteRouteCopy } from "./site-route-copy";

const labSections = [
  { id: "device-study", label: "D001 iPhone record" },
  { id: "training-history", label: "Training history" },
  { id: "offline-model-lab", label: "Offline model bench" },
  { id: "ragged-bench", label: "Ragged vs. dense CPU" },
  { id: "webgpu-forward-lab", label: "WebGPU forward test" },
  { id: "benchmark-lab", label: "F32 / INT8" },
  { id: "dynamic-patching", label: "Dynamic Patching" },
  { id: "backpropagation-lab", label: "Backpropagation" },
  { id: "offline-phone-slice-01", label: "One Triangle" },
  { id: "iphone-install-guide", label: "iPhone setup" },
] as const;

function scrollToPhoneGuide(summary: HTMLElement) {
  const details = summary.closest("details");
  if (details) details.open = true;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  requestAnimationFrame(() => {
    summary.scrollIntoView({ block: "start", behavior: reducedMotion ? "auto" : "smooth" });
    summary.focus({ preventScroll: true });
  });
}

export function LabsSectionNavigation() {
  const { language } = useAccessibilityPreferences();
  const copy = siteRouteCopy[language];
  const navRef = useRef<HTMLElement>(null);
  const [activeSection, setActiveSection] = useState<string>(() => {
    const requested = typeof window === "undefined" ? "" : window.location.hash.slice(1);
    return labSections.some((item) => item.id === requested) ? requested : labSections[0].id;
  });

  useEffect(() => {
    const nav = navRef.current;
    const header = document.querySelector<HTMLElement>(".labs-site-header");
    if (!nav) return;

    const root = document.documentElement;
    let frame = 0;
    const updateMeasuredOffsets = () => {
      root.style.setProperty(
        "--archon-header-height",
        `${header?.getBoundingClientRect().height ?? 0}px`,
      );
      root.style.setProperty("--archon-labs-subnav-height", `${nav.getBoundingClientRect().height}px`);
    };

    const updateActiveSection = () => {
      frame = 0;
      const sections = labSections
        .map(({ id }) => document.getElementById(id))
        .filter((section): section is HTMLElement => section instanceof HTMLElement);
      if (!sections.length) return;
      const threshold =
        (header?.getBoundingClientRect().height ?? 0) +
        nav.getBoundingClientRect().height +
        20;
      const atPageBottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      let current = sections[0].id;
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= threshold) current = section.id;
      }
      if (atPageBottom) current = sections[sections.length - 1].id;
      setActiveSection(current);
    };

    const scheduleUpdate = () => {
      if (!frame) frame = requestAnimationFrame(updateActiveSection);
    };
    const syncLocation = () => {
      scheduleUpdate();
      if (window.location.hash !== "#iphone-install-guide") return;
      const summary = document.getElementById("iphone-install-guide");
      if (summary) scrollToPhoneGuide(summary);
    };
    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            updateMeasuredOffsets();
            scheduleUpdate();
          });
    const contentObserver =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(scheduleUpdate);

    updateMeasuredOffsets();
    scheduleUpdate();
    if (header) resizeObserver?.observe(header);
    resizeObserver?.observe(nav);
    const main = nav.closest("main");
    if (main) contentObserver?.observe(main, { childList: true, subtree: true });
    window.addEventListener("resize", updateMeasuredOffsets);
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("hashchange", syncLocation);
    window.addEventListener("popstate", syncLocation);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      contentObserver?.disconnect();
      window.removeEventListener("resize", updateMeasuredOffsets);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("hashchange", syncLocation);
      window.removeEventListener("popstate", syncLocation);
      root.style.removeProperty("--archon-header-height");
      root.style.removeProperty("--archon-labs-subnav-height");
    };
  }, []);

  return (
    <nav
      ref={navRef}
      className="labs-section-nav mt-5 flex flex-wrap gap-2"
      aria-label={copy.labs}
      lang={language}
      data-testid="labs-section-navigation"
    >
      {labSections.map(({ id }, index) => (
        <a
          key={id}
          className="inline-flex min-h-11 shrink-0 items-center border border-morgan-line px-3 py-2 text-sm underline underline-offset-4"
          href={`#${id}`}
          aria-current={activeSection === id ? "location" : undefined}
          onClick={(event) => {
            setActiveSection(id);
            if (id !== "iphone-install-guide") return;
            const summary = document.getElementById(id);
            if (!summary) return;
            const sameHash = window.location.hash === `#${id}`;
            if (sameHash) event.preventDefault();
            scrollToPhoneGuide(summary);
          }}
          data-testid={`link-labs-section-${id}`}
        >
          {copy.labsSectionLabels[index]}
        </a>
      ))}
    </nav>
  );
}

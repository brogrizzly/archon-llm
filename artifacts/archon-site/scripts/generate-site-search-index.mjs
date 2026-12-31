import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const packageDir = process.cwd();
const outputDir = path.join(packageDir, "dist/public");
const basePath = (process.env.BASE_PATH ?? "/").replace(/\/+$/, "");
const sources = [
  {
    route: "/",
    routeLabel: "Home",
    file: path.join(packageDir, "index.html"),
  },
  {
    route: "/learn/",
    routeLabel: "Learn",
    file: path.join(packageDir, "public/learn/index.html"),
  },
  {
    route: "/evidence/",
    routeLabel: "Research & testing",
    file: path.join(packageDir, "public/evidence/index.html"),
  },
  {
    route: "/labs/",
    routeLabel: "Device lab",
    file: path.join(packageDir, "public/labs/index.html"),
  },
  {
    route: "/math/",
    routeLabel: "Math guide",
    file: path.join(packageDir, "public/math/index.html"),
  },
  {
    route: "/support/",
    routeLabel: "Support",
    file: path.join(packageDir, "public/support/index.html"),
  },
];

const stableAnchors = {
  "/": new Set([
    "why-be-excited-about-archon",
    "two-tests-two-jobs",
    "use-archon",
    "research-questions-link",
  ]),
  "/learn/": new Set(["learn-discover", "learn-understand", "learn-triangle", "learn-inspect", "learn-experiment", "learn-glossary"]),
  "/evidence/": new Set([
    "research-page-title",
    "research-questions",
    "bibliography",
    "research-bibliography-title",
    "portfolio-test-count-audit",
    "show-your-work-standard",
    "december-16-correctness-audit",
    "december-16-benchmark-canary",
    "current-research-plan",
    "ablation-engine-2026-12-14",
    "december-13-validation",
    "research-evidence-summary",
    "implementation-roadmap",
    "offline-phone-slice-01",
    "compute-backends",
    "direct-utf8-postmortem",
    "int4-research-checkpoint",
    "research-testing",
    "industry-applications",
    "future-demonstrations",
    "december-7-completeness",
    "december-6-release-audit",
    "portal-presentation-2026-12-17",
    "round-01",
    "round-02",
    "round-03",
    "round-04",
    "round-05",
    "round-06",
    "round-07",
  ]),
  "/labs/": new Set([
    "device-study",
    "historical-baseline",
    "ragged-bench",
    "webgpu-forward-lab",
    "benchmark-lab",
    "dynamic-patching",
    "training-history",
    "offline-model-lab",
    "iphone-install-guide",
    "g4lo-math",
    "int4-research-checkpoint",
    "int4-packing",
  ]),
  "/math/": new Set(["math-tools", "ledger"]),
  "/support/": new Set([
    "support-the-project",
    "complementing-intelligence-title",
    "model-agnostic-architecture-title",
    "support-project-wedge-title",
    "support-portfolio-audit-card",
  ]),
};
const anchorAliases = {
  "/": {
    "public-demo": "use-archon",
    "plain-language": "/learn/#plain-language",
    "journey-discover": "/learn/#learn-discover",
    "journey-understand": "/learn/#learn-understand",
    "journey-triangle": "/learn/#learn-triangle",
    "journey-inspect": "/learn/#learn-inspect",
    "journey-experiment": "/learn/#learn-experiment",
    "support-the-project": "/support/#support-the-project",
    "g4lo-math": "/math/#math-tools",
    "efficiency-of-intelligence": "/math/#math-tools",
    "research-questions-link": "/evidence/#research-questions",
  },
  "/evidence/": {
    "research-sufficiency-thesis-question": "/evidence/#research-questions",
    "bibliography": "/evidence/#bibliography",
    "research-bibliography-title": "/evidence/#bibliography",
    "december-12-ragged-cpu-reference": "/labs/#ragged-bench",
    "historical-baseline": "/labs/#historical-baseline",
  },
  "/labs/": {
    "device-baseline-protocol": "device-study",
    "training-history-title": "training-history",
    "offline-model-title": "offline-model-lab",
    "ragged-bench-static-title": "ragged-bench",
    "webgpu-forward-static-title": "webgpu-forward-lab",
    "benchmark-title": "benchmark-lab",
    "backpropagation-research-title": "backpropagation-research-experiments",
    "iphone-title": "iphone-install-guide",
    "count-pilot-title": "count-pilot",
    "static-archon-chat-title": "archon-chat",
  },
};
const blockTags = new Set(["h1", "h2", "h3", "h4", "p", "li", "summary", "th", "td", "dt", "dd", "figcaption"]);
const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const ignoredTags = new Set(["head", "script", "style", "svg", "noscript"]);

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, decimal) => String.fromCodePoint(Number(decimal)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)));
}

function attributes(source) {
  const result = {};
  for (const match of source.matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    result[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return result;
}

function extractBlocks(html, route, routeLabel) {
  const entries = [];
  const elements = [];
  const openBlocks = [];
  let ignoredDepth = 0;
  let currentHeading = routeLabel;

  for (const token of html.matchAll(/<!--[\s\S]*?-->|<\/?[^>]+>|[^<]+/g)) {
    const value = token[0];
    if (value.startsWith("<!--")) continue;
    if (!value.startsWith("<")) {
      if (ignoredDepth === 0) {
        const text = decodeEntities(value).replace(/\s+/g, " ");
        for (const block of openBlocks) block.text += text;
      }
      continue;
    }

    const closing = /^<\//.test(value);
    const name = value.match(/^<\/?\s*([a-zA-Z0-9-]+)/)?.[1]?.toLowerCase();
    if (!name) continue;
    if (closing) {
      if (ignoredTags.has(name) && ignoredDepth > 0) ignoredDepth -= 1;
      const blockIndex = openBlocks.map((block) => block.tag).lastIndexOf(name);
      if (blockIndex >= 0) {
        const [block] = openBlocks.splice(blockIndex, 1);
        const text = block.text.replace(/\s+/g, " ").trim();
        if (block.tag === "h1" || block.tag === "h2" || block.tag === "h3" || block.tag === "h4") {
          if (text) currentHeading = text;
        }
        if (text.length >= 18) {
          const stable = stableAnchors[route];
          const mapped = block.anchor ? anchorAliases[route]?.[block.anchor] : null;
          const mappedTarget = mapped?.startsWith("/") ? mapped : null;
          const anchor = block.anchor
            ? (mapped ?? (stable?.has(block.anchor) ? block.anchor : null))
            : null;
          const routePath = mappedTarget
            ? `${basePath}${mappedTarget.split("#")[0]}`
            : `${basePath}${route}`;
          const targetHash = mappedTarget
            ? mappedTarget.split("#")[1]
            : anchor && !anchor.startsWith("/") ? anchor : null;
          entries.push({
            route,
            routeLabel,
            title: block.tag.startsWith("h") ? text : currentHeading,
            text: text.slice(0, 4000),
            href: `${routePath}${targetHash ? `#${encodeURIComponent(targetHash)}` : ""}`,
          });
        }
      }
      const elementIndex = elements.map((element) => element.tag).lastIndexOf(name);
      if (elementIndex >= 0) elements.splice(elementIndex);
      continue;
    }

    const attrs = attributes(value.slice(name.length + 1));
    if (ignoredTags.has(name)) ignoredDepth += 1;
    if (ignoredDepth === 0 && blockTags.has(name)) {
      const nearestAnchor = attrs.id || [...elements].reverse().find((element) => element.id)?.id || null;
      openBlocks.push({ tag: name, anchor: nearestAnchor, text: "" });
    }
    if (!voidTags.has(name) && !/\/>$/.test(value)) elements.push({ tag: name, id: attrs.id || null });
  }
  return entries;
}

const allEntries = [];
for (const source of sources) {
  const html = await readFile(source.file, "utf8");
  allEntries.push(...extractBlocks(html, source.route, source.routeLabel));
}

const seen = new Set();
const entries = allEntries.filter((entry) => {
  const key = `${entry.route}\n${entry.href}\n${entry.text}`;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});

const output = path.join(outputDir, "site-search-index.json");
const serialized = `${JSON.stringify({ schema: "archon-public-search.v1", entries }, null, 2)}\n`;
await writeFile(output, serialized, "utf8");
console.log(`Generated ${entries.length} public search records (${Buffer.byteLength(serialized)} bytes).`);

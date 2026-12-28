const node = (...args) => ({ command: process.execPath, args });

const commonBuildSteps = [
  node("scripts/render-static-learn.mjs"),
  node("scripts/render-static-route-copy.mjs"),
  node("scripts/render-static-math-cards.mjs"),
];

const verifiedSiteSteps = [
  node("scripts/verify-public-model-assets.mjs"),
  { command: "pnpm", args: ["exec", "vite", "build", "--config", "vite.config.ts"] },
  node("scripts/render-december-review-archive.mjs"),
  node("scripts/inject-portal-app.mjs"),
  node("scripts/generate-site-search-index.mjs"),
  node("scripts/write-offline-manifest.mjs"),
];

export function getSiteBuildPlan(mode) {
  if (mode === "package") {
    return [node("scripts/package-offline-exercise.mjs")];
  }

  if (mode === "full") {
    return [
      ...commonBuildSteps,
      node("scripts/prepare-public-models.mjs"),
      node("scripts/verify-public-model-assets.mjs"),
      ...verifiedSiteSteps.slice(1),
    ];
  }

  if (mode === "portal" || mode === "release") {
    return [
      ...commonBuildSteps,
      ...verifiedSiteSteps,
      ...(mode === "portal" ? [node("scripts/package-offline-exercise.mjs")] : []),
    ];
  }

  throw new Error(`Unknown site build mode: ${mode}`);
}

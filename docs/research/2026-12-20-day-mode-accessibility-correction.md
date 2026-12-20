# Day-mode contrast and accessibility settings correction

**Date:** 20 December 2026  
**Status:** Implemented in the workspace; not pushed or published.

## Problem and hypothesis

The Light / Day and Dark / Low-glare radio controls were exposed in the header
instead of inside the existing Aa Access settings. The day-mode gold accent also
looked weak against the neutral off-white page. The hypothesis was that putting
the choices inside the existing settings disclosure and darkening that accent
would make the preference easier to find and read without adding another
preference system.

## Change and worked contrast example

The existing React accessibility panel and static/offline reader headers now
place theme choices inside Aa Access. The static pages retain a no-JavaScript
message that they follow the device color preference. The day gold accent is
`#4d4310`, and turquoise text and links use `#004b59`; the page background
remains `#f2f0e8`.

For sRGB relative luminance values `L(#4d4310) = 0.056295` and
`L(#f2f0e8) = 0.870236`, the contrast ratio is:

`CR = (0.870236 + 0.05) / (0.056295 + 0.05) = 8.66:1`.

This is a color contrast calculation, not a model, device, or energy
measurement. Input shapes are two sRGB hex colors; output is a unitless
contrast ratio. The turquoise contrast is independently calculated as
`CR(#004b59, #f2f0e8) = 8.56:1`; this darker shade replaces the prior day-mode
teal after the owner reported that turquoise text remained difficult to read
on mobile. Existing local persistence, system preference, low-glare,
larger-text, high-contrast, language, math-display, reduced-motion, and focus
behavior were not replaced.

## Reference and changed paths

The reference is the existing `AccessibilitySettings` preference provider and
shared static theme stylesheet. Changed paths:

- `artifacts/archon-site/src/components/accessibility-settings.tsx`
- `artifacts/archon-site/src/index.css`
- `artifacts/archon-site/public/site-theme.css`
- `artifacts/archon-site/scripts/test-theme-accessibility.mjs`
- `artifacts/archon-site/scripts/landing-page-template.html`
- static headers under `artifacts/archon-site/public/{evidence,labs,math,legal}/`
- accessibility and static-route regression tests under
  `artifacts/archon-site/scripts/`

No model code, weights, model output, training queue, or research measurements
changed.

## Verification

- `pnpm --filter @workspace/archon-site run test` — passed, including 71 theme
  and accessibility assertions, static route checks, and existing site tests.
- `pnpm --filter @workspace/archon-site run typecheck` — passed.
- `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build` — passed.
- `pnpm --filter @workspace/archon-site run package:offline` — passed ZIP
  integrity; 29 files, 6,862,820 bytes, SHA-256
  `ba7ca722d5264c70f25ca4034a134e7f0425ffa1e26260534d8896518c0284d0`
  (latest package: 6,862,814 bytes).
- `pnpm --filter @workspace/archon-site run test:pwa` — passed in Chrome 159.
  All four routes passed at 390px and 1440px, with JavaScript enabled and disabled;
  the suite also passed theme interaction/persistence, offline checks, and the
  actual local demo. An earlier run had failed a model-demo token-count
  assertion; the latest full run passed. No raw prompt or completion is kept in
  this report.
- `git diff --check` — passed.

The production build emitted non-fatal environment/bundle warnings: optional
NumPy was unavailable to the model-asset preparation script, and the main
JavaScript bundle exceeds Vite's 500 kB advisory threshold. Neither blocked
build or browser verification.
- A 390 × 844 workspace screenshot confirmed the header shows Aa Access without
  separate theme radios. The day gold accent is 8.66:1 and the darker turquoise
  is 8.56:1 against the off-white background by the calculations above.

## Identity and limits

At verification, the review-branch HEAD was
`e79b79cc942bc14851fde976402b39025a0302d8`. The workspace build reported
identity `e79b79cc942b-dirty`, built at `2026-12-20T14:33:17.095Z`; the dirty
state included website edits. The exact source-file SHA-256 values are listed
in `docs/research/artifacts/2026-12-20-day-mode-accessibility-manifest.json`
(SHA-256 `df5a53691025b914e3d53a673af894959d629cdbdba3823b85d4495fb307eed2`),
whose file entries bind the relevant source and test paths. The offline package
SHA-256 is recorded above. No GitHub push, merge,
deployment, or physical iPhone test occurred. Human review should confirm the
visual preference on the owner's device.

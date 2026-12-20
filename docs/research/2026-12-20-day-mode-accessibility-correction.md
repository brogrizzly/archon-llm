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
message that they follow the device color preference. The day accent is
`#4d4310`; the page background remains `#f2f0e8`.

For sRGB relative luminance values `L(#4d4310) = 0.056295` and
`L(#f2f0e8) = 0.870236`, the contrast ratio is:

`CR = (0.870236 + 0.05) / (0.056295 + 0.05) = 8.66:1`.

This is a color contrast calculation, not a model, device, or energy
measurement. Input shapes are two sRGB hex colors; output is a unitless
contrast ratio. Existing local persistence, system preference, low-glare,
larger-text, high-contrast, language, math-display, reduced-motion, and focus
behavior were not replaced.

## Reference and changed paths

The reference is the existing `AccessibilitySettings` preference provider and
shared static theme stylesheet. Changed paths:

- `artifacts/archon-site/src/components/accessibility-settings.tsx`
- `artifacts/archon-site/src/index.css`
- `artifacts/archon-site/public/site-theme.css`
- `artifacts/archon-site/scripts/landing-page-template.html`
- static headers under `artifacts/archon-site/public/{evidence,labs,math,legal}/`
- accessibility and static-route regression tests under
  `artifacts/archon-site/scripts/`

No model code, weights, model output, training queue, or research measurements
changed.

## Verification

- `pnpm --filter @workspace/archon-site run test` — passed, including 69 theme
  and accessibility assertions, static route checks, and existing site tests.
- `pnpm --filter @workspace/archon-site run typecheck` — passed.
- `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build` — passed.
- `pnpm --filter @workspace/archon-site run package:offline` — passed ZIP
  integrity; output SHA-256
  `4e4ce8f7a308e7bc730f9e28c9231fd5cbf1dded9e4cbe9de432a92b1793338e`.
- `pnpm --filter @workspace/archon-site run test:pwa` — four routes passed at
  390px and 1440px, with JavaScript and with JavaScript disabled. The Aa Access
  theme interaction and persistence checks passed. The later full run failed
  at an unrelated model-demo assertion: it expected exactly 16 generated
  tokens, but the model stopped after 8. The browser-generated output was not
  recorded in this report.
- A 390 × 844 workspace screenshot confirmed the header shows Aa Access without
  separate theme radios. The visible day accent contrast is 8.66:1 by the
  calculation above.
- `git diff --check` — passed.

## Identity and limits

At verification, the review-branch HEAD was
`d4636e85c97bad2173c1f5853b75535c6b8563f3`. The workspace build reported
identity `d4636e85c97b-dirty`, built at `2026-12-20T13:57:55.826Z`; the dirty
state included test edits. The exact source-file SHA-256 values are listed in
`artifacts/2026-12-20-day-mode-accessibility-manifest.json` (SHA-256
`8e7ea5ccb8cf16ac393abb4c6a6fab62849a4645f182f1a615b7d327c3273786`), whose
file entries bind the relevant source and test paths. No GitHub push, merge,
deployment, or physical iPhone test occurred. Human review should confirm the
visual preference on the owner's device.

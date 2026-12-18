# 18 December 2026 — Website fixes checkpoint

## Purpose and scope

The current website-fixes work needed a clear, accessible marker without
suggesting that the model, research results, or product capabilities had been
validated. The owner supplied the “Tuna Approved” checkpoint artwork.

This is a presentation-only change. A scientific or performance hypothesis,
equation, numerical example, and model input/output shape are not applicable:
the image is a status illustration, not experimental evidence. The only numeric
properties reported here are image dimensions and file size.

## Implementation

- The React Home status card is the interactive reference; the static
  `landing-page-template.html` preserves the same checkpoint in no-JavaScript
  mode. The public Evidence route records its scope and limitations.
- Changed paths: `artifacts/archon-site/src/App.tsx`,
  `artifacts/archon-site/src/index.css`,
  `artifacts/archon-site/scripts/landing-page-template.html`,
  `artifacts/archon-site/public/evidence/index.html`, and
  `artifacts/archon-site/public/assets/tuna-approved-website-checkpoint.png`.
- This is a display-only implementation: no equation, model input, output,
  or computation is changed. The worked-example requirement is not applicable.
- The unmodified 1,536 × 1,024 PNG appears beside the Home latest-status content.
- Alternative text describes the visible cat, flower, and “Tuna Approved” text.
- A visible caption identifies it as approval artwork for the website-fixes
  checkpoint. Adjacent text says full-site reviewed translations remain in
  progress; it does not claim the site is fully translated.
- The static no-JavaScript Home contains the same image, caption, and status.
- The public Evidence route records the scope and links this developer record.
- No model, benchmark, research data, training, route, or dependency changed.

The reference is the attached source image and existing Home status-card /
static-template pattern. The served copy is
`artifacts/archon-site/public/assets/tuna-approved-website-checkpoint.png`.
Its SHA-256 is
`cff6efa3c63547be471acbfb43cf830e6b16e34aaabd74a2fe1c8845371ee6cd`.
The source and served-copy hashes matched. The PNG is 1,763,547 bytes.

## Verification

Expected behavior: both JavaScript and no-JavaScript Home expose the same
checkpoint label, and the image loads as a PNG without horizontal overflow in a
phone-width layout.

Observed:

- `pnpm --filter @workspace/archon-site run typecheck` — passed.
- `cd artifacts/archon-site && node scripts/test-learn-journey.mjs` — passed;
  7 locales, 5 journey stages per locale, and 1 no-JavaScript rendering check.
- `cd artifacts/archon-site && node scripts/test-site-route-copy.mjs` — passed;
  7 locales and 24 required labels per locale.
- `cd artifacts/archon-site && node scripts/test-release-static.mjs` — failed
  at line 691 on the existing assertion “No-JS homepage must show dated
  evidence before the learning journey.” This change did not alter that order
  or the assertion.
- `git diff --check` — passed.
- The site workflow rebuilt and served the workspace preview. The asset returned
  HTTP 200 with `Content-Type: image/png` and `Content-Length: 1763547`.
- Screenshots at 390 × 844 and 1,440 × 900 showed the checkpoint artwork and
  caption in the Home status card. The narrow layout stacks the image and text.
- The built no-JavaScript page contains the same image, caption, and in-progress
  language status. The displayed image retains its source SHA-256.

No claim is made about translation completeness, model quality, scientific
validation, physical-device behavior, or public production deployment.

## Build identity

Workspace commit at build time:
`3ef29809d583c31f771f8ae00bc27dc001c4513d`.

Build identity: `3ef29809d583-dirty`, built at
`2026-12-18T20:14:32.649Z`. The working tree was dirty because of this
uncommitted website change. No push or deployment was performed.

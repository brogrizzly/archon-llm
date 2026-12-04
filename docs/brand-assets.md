# Brand assets

## Approved MSC Bigfoot decal

- **Local source asset:** `artifacts/archon-site/src/assets/brand/runway-msc-bigfoot-decal.png`
- **Purpose:** Approved Morgan Software & Systems Bigfoot decal source and
  reference for the website's small header mascot.
- **Image:** PNG, 1920 × 1088, RGBA with verified transparent pixels. This is
  the Bigfoot-and-surfboard decal; it contains no moth.
- **SHA-256:** `4ab35498d17b5a66d5ba877f8754f352a0f6b7655190c532a85ca08c5c0eb14e`
- **Provenance:** Owner-approved Runway asset, task
  `e6b36c00-cb85-4f45-a2c8-a55c3d3c7a06`, downloaded on 4 December 2026.
  The temporary signed download URL is intentionally not recorded.

The original is retained at full resolution. No 24-pixel derivative has been
created. The website uses the 144 × 82 transparent WebP display copy at
`artifacts/archon-site/src/assets/brand/runway-msc-bigfoot-decal-144.webp`
(9,358 bytes; SHA-256
`fbde3cd4cce8dae9caba71ba3722c6c918bc83c0d9e6456a9f2c087bb5604724`).
Vite bundles that smaller copy as a same-origin, hashed site asset; the original
PNG is not imported or included in the website build.

## Header behavior

- The small mascot appears beside the Archon wordmark, crosses its fixed-size
  header lane left to right once, and then stays hidden. It does not loop.
- The lane reserves its space before the animation starts, preventing movement
  of the header controls or page content.
- `prefers-reduced-motion: reduce` shows the mascot as a still and skips motion.
- The mascot is decorative and non-interactive; it has no external network
  dependency.

The original file is the reference asset. Do not overwrite it with a resized,
optimized, or animated derivative.

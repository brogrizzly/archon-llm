# Brand assets

## Approved MSC Bigfoot decal

- **Local source asset:** `artifacts/archon-site/src/assets/brand/runway-msc-bigfoot-decal.png`
- **Purpose:** Approved Morgan Software & Systems Bigfoot decal source for
  possible future header use. It is not currently used by the website.
- **Image:** PNG, 1920 × 1088, RGBA with verified transparent pixels. This is
  the Bigfoot-and-surfboard decal; it contains no moth.
- **SHA-256:** `4ab35498d17b5a66d5ba877f8754f352a0f6b7655190c532a85ca08c5c0eb14e`
- **Provenance:** Owner-approved Runway asset, task
  `e6b36c00-cb85-4f45-a2c8-a55c3d3c7a06`, downloaded on 4 December 2026.
  The temporary signed download URL is intentionally not recorded.

The original is retained at full resolution. No 24-pixel derivative has been
created; a small derivative can be prepared when the header treatment is
implemented and reviewed.
The source is outside `public/` and is not currently exposed as a served URL.

## Future one-shot header behavior

This is a design note only; no animation or UI change is implemented yet.

- Use the project-local asset so the mascot has no network dependency.
- If used in the header, render it at a small size and move it from left to
  right once, then remove or hide it. Do not loop it.
- Reserve its display area or position it without affecting document flow so
  its appearance and removal do not shift surrounding content.
- Respect `prefers-reduced-motion`: skip the crossing for reduced-motion users;
  use a static presentation or omit the transient mascot.
- Keep the mascot decorative and non-interactive unless a later design
  explicitly assigns it meaning or an action.

The original file is the reference asset. Do not overwrite it with a resized,
optimized, or animated derivative.

# Archon website: Morgan C64 palette

Updated 2026-11-08 on `replit-update/archon-public-inference-status`.

The public site uses Morgan’s Pepto 2001 PAL RGB palette: black, C64 blue,
cyan, soft yellow, white and grey. Palette values follow
`morgan-wizard-life/src/theatre/morganC64Palette.ts` at revision
`d7a5ad0588987cdac9d83dfc72e67c8fcbaa6bad`.
This is a selected RGB approximation, not a uniquely exact hardware palette.

The original Bigfoot/Morgan surfboard PNG is unchanged. It remains the hero
artwork, framed by a C64 blue panel and static moon and star details.
Controls and supporting text are larger, mobile actions span the available
width, and Escape closes mobile navigation and restores button focus.
Entrance animations and remote font dependencies were removed. Failed status
requests show a readable retry message rather than raw server error HTML.

## Validation

The full suite results below were recorded on baseline `78eddc0` plus the
website changes. The update was then rebased onto Replit's `498742a`, preserving
its new experimental-checkpoint fields. Library and website TypeScript checks
and the website production build passed again after that rebase. The expanded
training suite from the newer Replit commit was not rerun.

- Workspace TypeScript checks passed.
- All workspace package builds passed.
- Anchor tests: 14 passed; inference tests: 14 passed, using
  `node --import tsx --test test/*.test.ts` in each package.
- Candidate parameter validation passed; Python tests: 61 passed using
  the pinned PyTorch 2.15.0 CPU build in a local virtual environment.
- The standard root test/build wrapper hits an environment restriction on
  tsx IPC sockets (`EPERM`). The suites, typecheck and package builds were
  therefore run separately; the root wrapper is not claimed to pass.
- Desktop browser rendering checked. Human accessibility validation and
  real-device iPhone testing were not performed.

## Publication

This change updates the existing Replit website branch only. It does not
merge that branch into main or enable inference. The current connection has
no Replit deployment control or verified live site URL, so live publication
is not claimed. Pull this branch into the existing Replit project and publish
through its existing website deployment.

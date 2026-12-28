# Public Portal v0.3 — 24 December 2026

**Status:** Local review checkpoint; not pushed, published, or deployed
**Repository:** `brogrizzly/archon-llm`
**Review branch:** `review/public-portal-v0.3-2026-12-24`
**Verified website code commit:** `8fc836adc5ed5f00bced9874739ade4a95b2f0aa`
**Owner-confirmation preview build:** `8fc836adc5ed-dirty`, built `2026-12-24T22:32:01.289Z`
**Review scope:** Prerequisite tasks #72/#76, Public Portal Readability v0.3, December Research Review archive, and Morgan Founder’s Collection.

## Git history and preservation

- Workspace `origin` is `https://github.replit.internal/brogrizzly/archon-llm.git`.
- The active branch is the isolated review branch above. The initial v0.3
  website build was clean at `85be728...`. The owner-confirmation rebuild below
  reports a dirty tree because the root build regenerated one mockup-sandbox
  source index; that unrelated file remains unstaged and is not used by the
  Archon site.
- Read-only `git ls-remote origin refs/heads/main` returned
  `6db5e748c2baed794b738dbeba1bcf9eba3350df`. It is the merge base and ancestor
  of the review branch. At the verified code build commit,
  `git rev-list --left-right --count origin/main...HEAD` returned `0 11`.
  Local `main` remains at `f06278712e799b3d8735f16b60f631866570ad5c`.
- Local checkpoint refs preserve the pre-merge local history and the fetched
  GitHub `main`. No reset, stash, force push, remote write, or branch overwrite
  occurred. The user’s holiday Bigfoot GIF, December research blueprint, and
  original PDF remain present.
- The supplied historical live identity `afae5c20377d-clean` is retained as
  provenance for the source presentation, not represented as this preview’s
  build identity. This review did not redeploy or re-fetch the live site.

## Completed scope

### Prerequisites #72 and #76

The requested page-order prerequisite and stale PWA selector prerequisite were
already completed on the review history. The PWA assertions now use the actual
journey controls and retain the original navigation/offline acceptance intent.
The final PWA regression passed on this checkpoint.

### Public Portal Readability v0.3

- Kept the seven existing public routes and `/research/` alias; no replacement
  site, dependency, account flow, new runtime, or model feature was added.
- Corrected the remaining static Math navigation mismatch: inactive links are
  borderless like the shared navigation, and the active route keeps its visible
  theme-aware selection border. The Legal disclosure date now reflects the
  24 December update.
- Preserved Learn’s clean-visit Beginner default, saved choices, glossary
  disclosure, existing anchors, homepage actions, research qualifications,
  accessibility settings, and offline/static reading.
- The Evidence index places the 24 December archive before older dated records.
  No new score was assigned against the earlier 78/100: a reproducible scoring
  rubric was not found in the available records.

### December Research Review archive

- Added an accessible eight-slide archive on Evidence with the original PDF
  download, cover, viewer controls, text descriptions, and JavaScript-independent
  reading. Slide images load only when explicitly requested; they are not added
  to the eager offline shell.
- The original PDF remains **9,548,368 bytes**, SHA-256
  `a34a90547e29a46488fe5d60ff1ef87523d28877b3a9f0e92adb70b24f5a8988`.
  Generated slide dimensions, sizes, and SHA-256 values are in the built
  `artifacts/archon-site/dist/public/evidence/reviews/2026-12/manifest.json`.
- Its source presentation describes the historical `afae5c20377d-clean`
  cover build. The archive labels it historical; it is not the current preview
  identity.
- On 24 December, the owner stated that they created the embedded presentation
  artwork and approve its release. The archive records this owner-provided
  confirmation; it is not an independent provenance or legal review and does
  not extend to other artwork, research, data, or model artifacts.

### Morgan Founder’s Collection

- Added a separate Support section for the proposed Founder’s Edition Hoodie
  ($500) and Morgan Company Stickers ($5), both marked **Coming Soon**.
- The section uses existing owner-provided Bigfoot artwork and states that the
  planned Printify Pop-Up is not configured or linked. There are no product
  links, cart, account, payment fields, checkout, or store integration.
- Legal and static-reader disclosures preserve the distinction between
  research sponsorship and merchandise. No legal formation or fulfillment
  claim was added.

## Verification

### Commands and results

| Command | Result |
| --- | --- |
| `pnpm --filter @workspace/archon-site run test` | Passed the configured site chain: proposal (34 assertions), archive/content contracts, accessibility/static checks (174 assertions), 7-locale learning/copy checks, Founder’s Collection contract, efficiency-lab contract, math, and release checks. |
| `PORT=8081 BASE_PATH=/__mockup pnpm run build` | Passed after the final code change. The root command reran `pnpm run test`, `pnpm run typecheck`, and recursive workspace builds. |
| `pnpm --filter @workspace/archon-site run typecheck` | Passed. |
| `pnpm --filter @workspace/archon-site run test:release-routing` | Passed: routes, reload, manifest/build-info, PDF/model MIME and pinned bytes/hashes. |
| `pnpm --filter @workspace/archon-site run test:research-review-archive` | Passed: original PDF identity, eight 1344×756 slides, static reading, transcript, cache policy, and null physical-energy evidence. |
| `pnpm --filter @workspace/archon-site run test:theme-browser` | Passed: 2,328 sampled WCAG AA text pairs; minimum 6.95:1. Expanded Evidence links: 9.19:1 in Day and 10.26:1 in Low-glare. Also 72 overflow checks, 96 empty-heading checks, 48 no-JavaScript theme states, 16 mobile Aa/footer targets, 33 checkbox/radio labels, 8 deep-link/disclosure checks, 8 keyboard menu cycles, and 2 Labs skip-link activations. |
| `pnpm --filter @workspace/archon-site run test:header-branding` | Passed 124 assertions across 20 viewport states; the A mark is 44×44 CSS px and the Bigfoot header decal fits. |
| `pnpm --filter @workspace/archon-site run test:pwa` | Passed on Chrome 159.0.8154.58: 7 routes × JavaScript on/off × 390/1440 px = 28 route states; 844×390 landscape had no horizontal overflow. Offline relaunch used 63 cached assets, excluded model weights from automatic caching, completed local inference in a fresh offline tab, and observed no inference network requests. Corrupt saved weights were rejected; valid recovery worked; cancellation and hidden-page interruption did not auto-resume. |
| `git diff --check` | Passed; final code worktree clean at build time. |

The browser theme suite measured homepage document height at 5,027 px on the
390 px viewport and 3,385 px at 1280 px. Evidence measured 2,849 px at desktop
(3,294 px in its static/no-JavaScript reader); Math measured 1,807 px (2,769 px
static); Labs measured one viewport in the interactive view and 2,594 px in its
static reader. These are measurements, not a new content-removal target.

The PWA suite includes its existing bounded inference smoke paths. The offline
15-pair Efficiency Lab run scored **0/15 exact complete answers for both F32 and
INT8-stored**, with **15/15 raw completion agreement**. Agreement is not
correctness. Generation timings were observed only in the emulated browser and
are not device or energy evidence. No training, weight write, or new model
behavior change occurred.

Two interim browser runs did not pass on their first attempt: a parallel PWA
run timed out during a separate temporary-activation check, and a later run
caught a missing active-route border in the static Math header. The active
border was restored; the PWA passed afterward. A parallel theme run timed out
waiting for the Labs footer identity; its isolated rerun passed. Assertions
were not removed or weakened.

Build warnings: PyTorch reported that NumPy is not installed (no install was
attempted); Vite noted the existing 788.68 kB main JS chunk, two classic scripts
that are intentionally not bundled as modules, and CSS resolved at runtime.
The build succeeded.

### Visual capture set

Before and after screenshots are saved under:

- `generated-artifacts/archon-public-portal-v0.3/before/`
- `generated-artifacts/archon-public-portal-v0.3/after/`

Each directory contains 21 captures: `/`, `/learn/`, `/evidence/`, `/labs/`,
`/math/`, `/support/`, and `/legal/` at 390×844 portrait, 844×390 landscape,
and 1280×937 desktop. The after directory also contains focused 390×844 and
1280×937 captures of the `#founders-collection` and
`#december-2026-research-review` anchors. These are headless preview captures,
not physical-device photographs.

## Preserved artifact hashes

| Artifact | SHA-256 |
| --- | --- |
| Public BPE F32 weights | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| Public BPE INT8-stored weights | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |
| Public BPE manifest | `b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1` |
| December research blueprint | `76d29b2ecb345928314a0aafc6ecad33303f1ce9138a856fbe6071d854a2fa6b` |
| Original December Research Review PDF | `a34a90547e29a46488fe5d60ff1ef87523d28877b3a9f0e92adb70b24f5a8988` |

## Remaining limits

- No GitHub push, merge to `main`, publication, or deployment was performed.
- Owner authorship and release approval for the embedded presentation artwork
  are confirmed by the owner. No independent provenance or legal review was
  performed, and no broader rights claim is made.
- Printify remains unconfigured; products stay non-interactive and Coming Soon.
- Physical iPhone/Safari, VoiceOver, assistive-device, battery, energy, and
  thermal measurements remain unknown.
- The existing proposed research status and all historical measurements remain
  unchanged. No model-quality improvement is claimed.
- Hosting-injected scripts, provider retention, and all third-party collection
  or consent behavior were not audited in this pass; no no-tracking or
  zero-knowledge guarantee is made.

## Owner confirmation follow-up — 24 December 2026

The owner confirmed: “I made it it's fine to release.” The archive now says the
owner created the embedded presentation artwork and approves its release. It
also states that this is owner-provided confirmation, not an independent
provenance or legal review; the permission is not generalized to other assets.
The static archive renderer, content contract, build contract, and PWA wording
assertion now check this copy. The previous rights warning is no longer shown.

Verification after this update:

- `PORT=8081 BASE_PATH=/__mockup pnpm run build` passed at
  `8fc836adc5ed5f00bced9874739ade4a95b2f0aa`; the root run included the complete
  regression suite, typecheck, and recursive builds.
- `pnpm --filter @workspace/archon-site run test:research-review-archive`,
  `pnpm --filter @workspace/archon-site run test:release-routing`, and
  `pnpm --filter @workspace/archon-site run test:pwa` passed. PWA again checked
  all 28 route states and the offline flow; exact answers remained 0/15 per
  variant and raw completion agreement remained 15/15. No training or weight
  changes occurred.
- The PWA suite first failed because its copy assertion still expected the
  replaced rights warning. The assertion now checks for the owner-confirmed
  wording; it was not removed or relaxed. The final PWA rerun passed.
- The focused refreshed Evidence screenshots are
  `generated-artifacts/archon-public-portal-v0.3/after/evidence-review-390x844.jpg`
  and `generated-artifacts/archon-public-portal-v0.3/after/evidence-review-1280x937.jpg`.
- The preview metadata reports build `8fc836adc5ed-dirty` because of the
  unrelated generated mockup index change. No push, publication, or deployment
  occurred. The owner’s release confirmation clears the artwork-specific
  permission question only; it does not authorize deployment.

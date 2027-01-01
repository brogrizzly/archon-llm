# Archon LLM — January 1, 2027 Research and Portal Consolidation

**Date:** 2027-01-01 (Pacific)  
**Status:** Research review branch; this consolidation is not published
**Scope:** Existing Archon research portal and its dated research records. No model execution.

## Problem and implementation

The January 1 Boundaries & Governance checkpoint was not visible in the existing
portal. The review adds the approved C64 infographic and a text equivalent after
the primary local-demo action on Home, then links to the corresponding Research
and Evidence records. The December 31, December 30, and December 29 history
remains in place. January 1 evidence is explicitly English-only; existing
navigation, themes, accessibility controls, and the seven-locale interface stay
unchanged.

The exact proposed AMU-001 document is also available in Research and Math. Its
registration JSON is rendered from the same proposal data and checked against
the JSON block in the archived source document. AMU-001 remains proposed,
unexecuted, and unauthorized; it is not demonstrated machine unlearning and is
separate from deterministic rollback.

The research assimilation uses the exact GitHub source commit
`ef986ba93cf7e97b4e79ec3c160eca4613b414e6`, whose parent is
`e52b144f245ca53dc76a436f96b61ba662b395bd`. Eleven source files were added;
nine manifest-listed payloads matched their pinned byte counts and SHA-256
values, and four overlapping files were byte-identical. The AMU-001 source
remains exactly 8,356 bytes with its verified hash. No source weights, model
fixtures, or research results were rewritten.

## Research results shown

- The January 1 checkpoint summary reports 24/24 pinned artifacts verified.
  The portal update did not recalculate that inventory; the public R4 manifest
  below records 17 source-file pins.
- The four recorded model-free suites total 95/95: AMCA 29/29, governance
  reference 30/30, R4 governance and containment 26/26, and R4 adapter controls
  10/10. The separate transport reference is 18/18 and is not included in 95/95.
- The recorded disposable canary used a verified 2 GiB limit configuration and
  enforced a synthetic 64 MiB kernel cap, with zero swap, worker-tree
  accounting, wait4 observation, and cleanup. This does not establish
  escape-resistant production containment. The fresh exact `memory.peak` value
  was not serialized and remains null.
- The execution gate remains closed by design pending trusted owner
  authorization, independent replay-resistant attempt accounting with exact
  registration, and supervisor-controlled worker isolation.
- R4 has an implemented, model-free-tested adapter and verified frozen R3
  checkpoint integrity. Its registered schedule remains 0/32 actual model
  calls. Historical R3 remains 0/16 strict and 16/16 only on the
  separator-inclusive diagnostic. No model-accuracy improvement is claimed.
- Software verification is not model accuracy. Physical iPhone/Safari,
  VoiceOver, battery, energy, thermal, and WebGPU-device results remain
  unverified. Battery is truth. Assimilate before you accumulate.

Fresh Replit model-free run `20270101T185039Z-3711` independently reran the
four suites: AMCA 29/29, governance reference 30/30, R4 governance/containment
26/26, and R4 adapter controls 10/10, for 95/95 total. The separately imported
synthetic transport reference passed 18/18 and is not added to 95/95. Each suite
and the transport test exited 0; no model was imported, no R4 inference ran,
and actual model calls stayed 0/32. The normal model-evaluation preflight
exited 2 and kept the gate blocked. The exact raw run is preserved locally at
`generated-artifacts/research-consolidation/20270101T185039Z-3711/`, ignored by
Git. The 17-pin source manifest remains at
`docs/research/artifacts/2027-01-01-amca-r4/sha256-manifest.json` (SHA-256
`64824e4c5a29a43d650a02c9c44c06ed9310f93054f761c17b228cb6e9d11507`).

## Website verification

The **Website-only** workflow passed after the narrow-screen fixes. It ran
typecheck, the package's 23 individual static test scripts, and the portal
build. The build verified public bundle hashes without importing or loading a
model; it retained 24 reader-shell assets and excluded model weights and the
new infographic from automatic offline caching.

| Check | Command or evidence | Result |
| --- | --- | --- |
| TypeScript | `pnpm --filter @workspace/archon-site run typecheck` | exit 0 |
| Static site regression | `pnpm --filter @workspace/archon-site run test` | exit 0; 23 unique package test scripts passed |
| Portal build | `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build:portal` | exit 0 |
| Acceptance manifest plan | `node scripts/run-website-acceptance.mjs --plan` | 37 unique files discovered and registered; 0 inventory problems; plan-only, no suite execution |
| Focused January contract | `node scripts/test-january-01-portal.mjs` and `--built` | both passed; exact infographic and AMU-001 hashes, source manifest, generated fallbacks, and offline-cache exclusion verified |
| Safe website acceptance | 35 prior scripts plus two January-specific regression scripts | 34 unique scripts passed; 3 model-dependent scripts were not run by scope |
| Internal link integrity | `node scripts/test-link-integrity.mjs` | 9 pages, 614 internal links, 323 fragments passed |
| January 1 browser check | `node scripts/test-january-01-browser.mjs` | Run `20270101T191648Z-88d161-clean-preview`, exit 0 on clean preview `88d161abbd4a-clean`; 390px and 1280px, PNG HTTP 200/image/png at 1536×1024, correct primary-action order and links, no overflow, 0 automatic model requests |
| Localization browser check | `node scripts/test-localization-browser.mjs` | 112 locale/route/viewport states and 20 no-JavaScript states; no overflow or model requests |
| Theme/accessibility browser check | `node scripts/test-theme-contrast-browser.mjs` | 3,108 WCAG AA text pairs, 72 overflow states, 96 empty-heading checks, 48 no-JavaScript theme states, and 16 mobile control/footer hit-area checks |
| Offline shell | `node scripts/test-offline-shell.mjs` | 8 online and 8 offline routes, 24 shell assets, 0 offline network failures; no model bundle loaded |
| Research/bibliography browser check | `node scripts/test-research-questions-browser.mjs` | 7 locales, 6 no-JavaScript deep links, 50 source records, no overflow or model requests |
| Mobile header check | `node scripts/test-mobile-header-branding.mjs` | 124 assertions across 20 viewport states; mobile Research and static fallback had 0px overflow |
| Release routing | `node scripts/test-release-routing.mjs` | isolated server route, cache-manifest, build-info, manifest MIME, and read-only model-byte/hash checks passed |

The 2,889,023-byte PNG returned HTTP 200 as `image/png`, decoded at 1536×1024,
and retained SHA-256
`fa99e4e678e2af682646aba684ce20b8b34c45ea5d551ee2568288fb845c3638`. It is not
part of the automatic offline shell cache. The exact 8,356-byte AMU-001
document is served with SHA-256
`deaefe9d3882409492beabab9d5e9cabe57f32f042f989e84632e7fe51718fea`.

The acceptance inventory previously had 35 unique scripts. This update added and
registered the January 1 portal contract and browser regression scripts, making
37 unique files. The 34 passing files comprise the 23 package scripts, the 10
safe pre-existing additional scripts, and the January 1 browser script after its
cleanup retry. The three intentionally not-run files are
`test-demo-gaps-browser.mjs`, `test-pwa-preview.mjs`, and
`test-webgpu-forward-browser.mjs`; each requires model weights or model/WebGPU
execution, which this checkpoint forbids. The separate
`test-january-01-portal.mjs --built` invocation is an additional mode of an
already counted file, not another unique suite.
The December 31 35/35 acceptance result remains historical and is not reused as
a result for this January 1 build.

The first browser attempt caught an unwrapped source-hash string; after
wrapping it, the locale matrix caught a second unwrapped token-sequence
expression. Both are now wrapped and the complete localization matrix passes.
The final 12-invocation safe batch had 11 exit-0 results; the January browser
assertions all passed, but its initial temporary Chromium-profile cleanup exited
with `ENOTEMPTY`. The test now waits for Chromium shutdown before removing the
profile. A standalone retry and a second run against the clean preview both
exited 0. Earlier raw runs and both retries remain in ignored
`generated-artifacts/website-acceptance/` directories. No raw acceptance logs
were added to Git.

## Provenance and limits

- Review branch: `site/2027-01-01-full-research-consolidation`.
- Its verified ancestry includes GitHub main `38a51d26dcec3cbfa877742920f907396b219396`,
  the prior site review commit `606ca5f6c30de998c60b7e13bcf2f179974b5fba`,
  the 2026 checkpoint `730f1381e194be7a1f6a5df79e327a80e5d055ee`, and the
  January research branch at `e52b144f245ca53dc76a436f96b61ba662b395bd`.
- The January 1 research-source assimilation is commit
  `ef986ba93cf7e97b4e79ec3c160eca4613b414e6`, directly descended from `e52b144`.
- Clean portal source commit: `88d161abbd4a7ef7b1296a6d6b1d9d7ecfc4c8e5`;
  tree `e46afa953d11c7ce4413c4fad2e7d5405f3b9fad`. Its clean preview build
  identity is `88d161abbd4a-clean`, built at `2027-01-01T19:16:20.475Z`.
  The report and acceptance-manifest build pin were updated afterward without
  changing website source paths.
- Cache-busted public `build-info.json` still reports
  `326a985b0aede71f3ca407437a348302715c0b64` / `326a985b0aed-clean`, built at
  `2027-01-01T15:44:02.902Z`. The public Home already has the January 1 card,
  and public Research/Math already include the earlier AMU-001 section. The
  public PNG returns HTTP 200 as `image/png`, 2,889,023 bytes, and matches the
  exact SHA-256 above. Commit `326a985b0aed` is an ancestor of the current
  preview source; 21 portal/research paths changed after it, so the expanded
  evidence, source records, and corrections in this consolidation are not yet
  in that public build.
- This is an integration review branch, not a portal-only branch: its ancestry
  includes the prior December 31 site review and the existing R4 research-gate
  implementation. It contains 96 changed paths relative to public main; the
  January 1 portal/research changes since public build `326a985b0aed` are the
  21 paths listed by Git. No weight files, held-out records, credentials, or
  dependency lockfile changes are in that outgoing diff.
- AMU-001 source: `docs/research/2027-01-01-amu-001-euclidean-selective-unlearning-v0.1.md`.
- Infographic: `artifacts/archon-site/public/images/archon-2027-01-01-boundaries-governance.png`.

No dependencies were added; no training, model loading, inference, or held-out
access occurred. Existing public model-bundle bytes were read only for pinned
hash verification; no weights changed. No private G4LO implementation was
accessed or changed. This agent did not invoke a publish action during this
work. The January 1 image and earlier summary remain publicly served by the
older build; this full consolidation has not been published. The public main,
checkpoint, prior-site, and research refs were read without fetching; this work
does not alter them. Physical iPhone,
Safari, VoiceOver, battery, energy, thermal, WebGPU dispatch, model accuracy,
and escape-resistant production containment remain unverified or blocked as
stated above.

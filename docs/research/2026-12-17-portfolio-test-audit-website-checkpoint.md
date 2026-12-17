# 17 December 2026 — Portfolio Test Audit Website Checkpoint

## Purpose and hypothesis

**Problem:** The verified cross-repository test audit was not yet presented on
Archon's Evidence route or connected to the existing Support the Project section.

**Hypothesis:** A short aggregate card plus an expandable Evidence summary can
publish the audit's selected-run counts without implying unique coverage,
Archon-only totals, model accuracy, current production verification, or
commercial readiness.

**Scope:** This is a presentation and provenance change. It does not alter the
audited projects, tests, models, routes, funding terms, or runtime.

## Source integrity and reconciliation

The saved audit Markdown, structured JSON, and SHA-256 manifest were checked
before editing and again during final verification. Both listed source
artifacts match the saved manifest byte counts and SHA-256 digests:

| Source artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| `docs/research/2026-12-17-portfolio-test-count-audit.md` | 11,109 | `1df4a8db6d9335064df00123d24af947893782e714ab2a563f13c2cf7b993a2b` |
| `docs/research/artifacts/2026-12-17-portfolio-test-count-audit.json` | 9,746 | `452728330e85d421fc04bb6507dfda7ca3775d2e075c68fac4fc619d0623533e` |
| `docs/research/artifacts/2026-12-17-portfolio-test-count-audit-manifest.json` | 5,996 | `a41803c6e6d2c383c962bad0fe61930275dafe8a5514d6c73ddf4693419ac40d` |

The original report and JSON were not changed. The site serves a sanitized
aggregate derivative and omits private repository URLs, source paths, and CI
links.

## Counts, formula, and assumptions

Each count is an integer number of discovered or executed test cases in a
selected run; it is not a count of unique test logic or coverage.

| Project snapshot | Discovered | Executed | Passed | Failed | Skipped | Todo |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| G4LO | 880 | 880 | 878 | 2 | 0 | 0 |
| Morgan Wizard Life | 775 | 774 | 774 | 0 | 0 | 1 |
| Archon | 274 | 271 | 271 | 0 | 3 | 0 |
| **Portfolio** | **1,929** | **1,925** | **1,923** | **2** | **3** | **1** |

Worked aggregation:

- Passed: `878 + 774 + 271 = 1,923`.
- Executed: `1,923 passed + 2 failed = 1,925`.
- Discovered: `1,925 executed + 3 skipped + 1 todo = 1,929`.
- Executed pass rate: `1,923 / 1,925 × 100 = 99.8961…%`, rounded to
  `99.90%`.

The denominator excludes skipped and todo cases. The percentage describes these
selected executions only. It is not unique coverage, model accuracy, or
commercial readiness. The three-project portfolio total is explicitly not an
Archon-only count; Archon's selected workspace run contributed 271 passes.

## Audit snapshots and limits shown

- **G4LO:** `878 passed, 2 failed`. `npm test -- --passWithNoTests` stopped in
  dependency prechecks: 5/7 passed; `expo/package.json` and `xcode` were
  missing. The separate `npx vitest run -c vitest.web.config.ts
  --passWithNoTests` run passed 873/873. Local Node/npm were `v24.24.0` /
  `11.21.3`; CI used Node `20.x` and failed at Code Rot lint. The G4LO run
  timestamp was not recorded.
- **Morgan Wizard Life:** `774 passed, 1 todo`. `pnpm run verify` completed
  ESLint, TypeScript, Vitest, and Vite build. No CI workflow was found at the
  audited snapshot. Its run timestamp was not recorded.
- **Archon:** `271 passed, 3 skipped`. `pnpm run test` ran against dirty
  workspace snapshot
  `e6a55ef1559cc11f154dec30aaa811f5046958d3`; one inference case required
  manually exported public BPE files and two Python cases required private
  workspace model artifacts. At audit time GitHub `main` was
  `32a6939f550fa3fd534b783ce7c9dc12a63f3601`, 12 commits behind that workspace.
  The audit did not test that older GitHub snapshot or the published website.
  Archon run time was `2026-12-17T15:34:08Z`–`2026-12-17T15:34:53Z`.

This is a dated audit of selected snapshots, not a current production test
report. Related test suites may overlap. The total does not establish unique
coverage, model quality, safety, generalization, investment merit, or
commercial readiness.

## Website implementation

- Added the public, sanitized JSON derivative at
  `artifacts/archon-site/public/evidence/data/2026-12-17-portfolio-test-audit-summary.json`.
- Added a dated Evidence section before the existing “Show your work” section.
  It displays the aggregate, UTC timestamp availability, per-project run
  details, full snapshot commit IDs, selected commands, the arithmetic, source
  hash verification, and limitations. A native `<details>` disclosure keeps
  the technical run notes available without JavaScript.
- Added a compact supporting-evidence card beneath the existing
  “Complementing Intelligence, Not Competing With It” section. Its link opens
  the Evidence section; the existing sponsorship and strategic-partnership
  copy remains intact.
- Added regression coverage for source hashes, dates, status/count arithmetic,
  full commit IDs, commands, privacy exclusions, links, no-JavaScript reading,
  390 px card layout, keyboard disclosure, and route behavior.
- Preserved all routes and historical evidence. No dependencies, tests in the
  other repositories, models, data, or project claims were changed. No training,
  held-out access, push, or publication occurred.

## Inputs, outputs, and changed paths

Input: three audit snapshot records with integer case counts, exact commands,
full commit IDs, and timestamps where the source recorded them. Missing G4LO
and Morgan timestamps remain unrecorded rather than being filled with estimates.

Output: one public JSON aggregate and one Evidence summary with a homepage
support link. Count units are **test cases**; percentages are **percent of
executed cases**. No performance, model, energy, or device metrics were added.

Changed source paths:

- `artifacts/archon-site/src/App.tsx`
- `artifacts/archon-site/index.html`
- `artifacts/archon-site/scripts/landing-page-template.html`
- `artifacts/archon-site/public/evidence/index.html`
- `artifacts/archon-site/public/evidence/data/2026-12-17-portfolio-test-audit-summary.json`
- `artifacts/archon-site/scripts/test-release-static.mjs`
- `artifacts/archon-site/scripts/test-pwa-preview.mjs`

## Verification results

Run on 17 December 2026 UTC:

- `pnpm run build` — **passed**. The configured workflow ran the workspace
  tests, typechecks, and package builds. Python unittest reported **125 passed,
  0 failed**. The package test phase completed with the static release contract
  passing; the workflow did not provide a single deduplicated cross-package
  assertion count.
- `pnpm --filter @workspace/archon-site run typecheck` — **passed**.
- `cd artifacts/archon-site && node scripts/test-release-static.mjs` —
  **passed**; source audit hashes, aggregate math, public text, and no-JavaScript
  content checks matched.
- `pnpm --filter @workspace/archon-site run test:pwa` — **passed** after the
  final copy adjustment. The suite exercised Home, Evidence, Labs, and Math at
  390 px and 1440 px with JavaScript enabled and disabled (16 route/viewport/
  mode combinations), plus the local model and offline browser flows. The
  Evidence details keyboard check and mobile support-card width/link checks
  passed; the page console-error assertions passed.
- `python3 -m json.tool
  artifacts/archon-site/public/evidence/data/2026-12-17-portfolio-test-audit-summary.json`
  — **passed**.
- `git diff --check` — **passed**.
- Screenshots of the Evidence section and homepage support card at 390 px, and
  Evidence at 1440 px, showed the summary and disclosure without horizontal
  overflow. Final screenshots reported no browser-console errors.

An initial PWA run failed because the visible copy said “3 were skipped” and
“1 was marked todo,” while the regression expected the concise recorded status
labels “3 skipped” and “1 todo.” The copy was clarified and the complete PWA
suite passed on rerun. A later separate PWA run reached all route/viewport/
JavaScript combinations but timed out on the existing Journey-to-demo focus
check; the following full rerun passed that check and the suite. That journey
behavior was not changed by this task, so the intermittent timeout remains a
test limitation to monitor. The root build uses a different preview base path;
the Archon web workflow was restarted after it so final browser checks used the
actual site preview. A generated JavaScript chunk-size warning remains a build
warning, not a build failure.

## Build identity and limitations

- Git branch: `main`.
- Base commit before the website changes:
  `135af9c905bf531866b148682d48e9c571baa322`.
- The website changes were recorded in local commit
  `37ba7e563a6e4ed362e98218428adc8a86acfc02` and pushed to GitHub `main` as a
  fast-forward from `32a6939f550fa3fd534b783ce7c9dc12a63f3601`. `git ls-remote`
  and the GitHub branch API both confirmed `main` at `37ba7e5`. The push command
  returned a local remote-tracking-reference lock error after GitHub accepted
  the update; no force push was used.
- The preview build identity remains `135af9c905bf-dirty`, built at
  `2026-12-17T16:09:47.307Z`; its site source diff was subsequently recorded in
  commit `37ba7e5`. See `artifacts/archon-site/dist/public/build-info.json`.
- Artifact hashes for the public summary, built Evidence page, built Home page,
  application JavaScript, and CSS are recorded in the external manifest
  `docs/research/artifacts/2026-12-17-portfolio-audit-website-manifest.json`.
- Physical iPhone behavior, production publication, and current production test
  status were not verified.

The saved portfolio audit and website implementation checkpoint were pushed for
review. No website publication was performed; publishing remains a separate
user-initiated action.

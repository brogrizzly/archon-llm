# Cross-repository automated test-count audit

**Audit date:** 17 December 2026 (UTC)  
**Scope:** `brogrizzly/4lo` (G4LO), `brogrizzly/morgan-wizard-life` (Morgan Wizard Life), and `brogrizzly/archon-llm` (Archon).  
**Mode:** Read-only for the three source repositories. No training, held-out evaluation, locked queue, deployment, or push was run.

## Result at a glance

| Repository and tested snapshot | Discovered cases | Executed cases | Passed | Failed | Skipped | Todo |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| G4LO — `main`, `5cea67734f940779f40ed17fc298962d3c7210b7` | 880 | 880 | 878 | 2 | 0 | 0 |
| Morgan Wizard Life — `main`, `6fc97e52e682e434fbab475da0b8b89156a38e2e` | 775 | 774 | 774 | 0 | 0 | 1 |
| Archon — workspace `main`, `e6a55ef1559cc11f154dec30aaa811f5046958d3` | 274 | 271 | 271 | 0 | 3 | 0 |
| **Portfolio total for the selected runs** | **1,929** | **1,925** | **1,923** | **2** | **3** | **1** |

The portfolio total is a sum of **test-case executions**, not unique coverage. It includes one selected run of each distinct runner suite and does not add test-file counts, repeated runs, script-level assertions, parameter-count validation, lint, typecheck, or build steps. The 1,923 passing cases are across all three repositories; they are not an Archon-only metric.

“Discovered” includes skipped and todo cases. “Executed” means the test body ran; skipped and todo cases are not executed. A runner's test-file count is not a test-case count.

Formula: `portfolio_passes = 878 + 774 + 271 = 1,923`. For example, G4LO's 878 is `5` passing dependency-security tests plus `873` passing Vitest cases. The previous estimates of roughly 900, 771, and 278 were reconciliation references only and were not used as evidence.

## Repositories and source identity

### G4LO

- Exact repository: [brogrizzly/4lo](https://github.com/brogrizzly/4lo), private.
- GitHub default branch and isolated checkout: `main` at `5cea67734f940779f40ed17fc298962d3c7210b7`.
- Root scripts: `test` is `vitest run -c vitest.web.config.ts`; its `pretest` runs the dependency patch script and `npm run test:dependency-security`. CI also runs `lint`, `lint:types`, then `npm test -- --passWithNoTests`; its separate web-isolation job runs `npx vite build --emptyOutDir`.
- CI uses Node 20.x. The local isolated run used Node `v24.24.0` and npm `11.21.3`, so this does not reproduce the CI runtime exactly.
- The latest GitHub Actions run found for this exact commit, [run 48855676668](https://github.com/brogrizzly/4lo/actions/runs/48855676668), failed at **Scan for Code Rot (Linting)**. Typecheck, Vitest, and web-isolation steps were skipped. The Actions API provided the failing step status, not its detailed lint diagnostics.

### Morgan Wizard Life

- The requested name resolved to the exact private repository [brogrizzly/morgan-wizard-life](https://github.com/brogrizzly/morgan-wizard-life).
- GitHub default branch and isolated checkout: `main` at `6fc97e52e682e434fbab475da0b8b89156a38e2e`.
- The root `verify` script is `eslint . --max-warnings 0 && tsc -p tsconfig.json --noEmit && vitest run && vite build`. The repository pins `pnpm@10.26.0`; this run used pnpm `10.26.1` and Node `v24.24.0`.
- No GitHub Actions workflow or recent Actions run was found at this snapshot.
- The root Vitest run discovered 99 test files, including the two artifact packages' tests. Their separate `test` scripts were not run again, avoiding a duplicate count.

### Archon

- GitHub repository: [brogrizzly/archon-llm](https://github.com/brogrizzly/archon-llm), public.
- GitHub `main` was `32a6939f550fa3fd534b783ce7c9dc12a63f3601`. The active workspace was on local `main` at `e6a55ef1559cc11f154dec30aaa811f5046958d3`, 12 commits ahead and 0 behind that GitHub commit.
- The workspace was dirty at audit start (six paths). The isolated test snapshot reproduced that workspace commit and its six working-tree changes; it did not test GitHub's older `32a6939` snapshot. The package scripts and workspace manifest compared equal between those two commits.
- Those six paths were `artifacts/archon-site/public/evidence/index.html`, `artifacts/archon-site/scripts/test-release-static.mjs`, `artifacts/archon-site/src/App.tsx`, `docs/research/2026-12-16-show-your-work-standard.md`, `docs/research/artifacts/2026-12-16-show-your-work-record.json`, and `artifacts/archon-site/public/evidence/data/2026-12-16-show-your-work-manifest.json`.
- Root `test` runs workspace test scripts, candidate parameter-count validation, and Python `unittest`. Node was `v24.24.0`, pnpm `10.26.1`, and Python `3.13.11`.
- No GitHub Actions workflow or recent Actions run was found for the GitHub `main` snapshot.

## Exact runs and outcomes

### G4LO

Executed in an isolated temporary clone of the exact GitHub `main` commit:

1. `npm install --legacy-peer-deps` — completed. npm 11 rewrote the **temporary clone's** `package-lock.json`; the committed lockfile remained identifiable by its source commit and was not changed upstream.
2. `npm run lint` — passed.
3. `npm run lint:types` — passed.
4. `npm test -- --passWithNoTests` — **command failed** in `pretest`, before Vitest began. Node's built-in `node:test` dependency suite discovered and executed 7 cases: 5 passed and 2 failed. Both failures were missing installed modules: `expo/package.json` and `xcode`.
5. `npx vitest run -c vitest.web.config.ts --passWithNoTests` — passed once as the underlying configured web suite: Vitest 4.1.12, 145 files, 873 passed, 0 failed, 0 skipped, 0 todo.
6. `npx vite build --emptyOutDir` — passed; this is a build, not a test count.

The wrapper failure and its pretest cases are reported once; the Vitest suite is counted once because the wrapper stopped before invoking it. A Vitest mock-hoisting warning appeared but did not fail the suite.

### Morgan Wizard Life

Executed in an isolated temporary clone of the exact GitHub `main` commit:

1. `pnpm install --frozen-lockfile` — passed.
2. `pnpm run verify` — passed: ESLint, TypeScript, one Vitest run, and Vite build. Vitest 4.1.12 reported 99 files, 774 passed, 0 failed, 0 skipped, and 1 todo (not executed).
3. `pnpm exec vitest list` — enumeration only, not a test run; it confirmed artifact test paths are included in the root test discovery.

The build emitted a source-map location warning for `src/components/ui/tooltip.tsx` and a large-chunk warning; the build completed successfully.

### Archon

Executed in an isolated local clone of the active workspace snapshot. `pnpm install --offline --frozen-lockfile` completed before the test command.

1. `pnpm run test` — passed. TypeScript `node:test` suites: Anchor core, 21 passed; Archon inference, 128 discovered, 127 passed and 1 skipped. Python `unittest`: 125 discovered, 123 passed and 2 skipped. Combined runner result: 274 discovered, 271 passed, 0 failed, 3 skipped, 0 todo.
2. The one TypeScript skip requires manually exported public BPE files; the two Python skips require private workspace model artifacts absent from the isolated checkout.
3. Ten Archon-site script checks also passed inside the root command. Some print assertion totals (68 and 17), while others do not expose comparable case counts. They are recorded as script checks, not added to the portfolio test-case total because their coverage may overlap.
4. `python3 -m archon.validate_candidate` succeeded as part of the root script. It is parameter-count validation, not a test case, and is excluded from all counts.

An earlier run of `pnpm run test` in the active workspace reported 276 passes with local model artifacts present. It is not added to this audit's total: the isolated snapshot is the selected Archon run, and using both would repeat the same suites. The differing isolated result is due to the three explicitly skipped artifact-dependent cases and environment-conditional inference cases.

## Reconciliation, limits, and safety

- All three repository identities were resolved through authorized GitHub/workspace access. G4LO and Morgan test runs used isolated clones at the exact GitHub `main` commits. Archon used an isolated snapshot of the dirty local workspace because its active local branch was 12 commits ahead of GitHub `main`.
- The active Archon worktree remains dirty; no existing website or research changes were discarded. This audit adds only the dated report, its structured record, and checksum manifest.
- G4LO's temporary npm install changed only the scratch clone's lockfile. Morgan's frozen install left its temporary checkout clean. No source repository was pushed or modified.
- The earlier reported Archon estimate of 278 does not match the isolated run's 271 passes. The workspace-only 276-pass result is disclosed but excluded from the portfolio sum.
- No native-device, browser E2E, training, held-out, locked-queue, destructive, deployment, or publication actions were taken. G4LO's native and E2E scripts were not part of its canonical CI path and were not run.
- This is a count audit, not a coverage-quality comparison. Similar concepts may be tested in separate repositories; the total is not a count of unique behaviors or unique test logic.
- No portfolio metric was added to the public website.

## Show-your-work record

- **Problem:** prior repository test totals were estimates, with no verified reconciliation across current source snapshots.
- **Hypothesis:** canonical safe runner outputs can produce a reproducible case count when each selected suite is counted once and skipped/todo cases remain separate.
- **Method and units:** for each selected suite, record integer test cases discovered, executed, passed, failed, skipped, and todo. `Pass total = sum(passed cases)`; no weighting or composite score is used.
- **Worked example:** G4LO `5 + 873 = 878` passes; portfolio `878 + 774 + 271 = 1,923` passes.
- **Inputs and outputs:** pinned repository branch/commit, package scripts, CI metadata, runtime versions, and test-run summaries; output is a count of reported test cases, not a physical measurement or coverage estimate.
- **Reference and changed paths:** repository scripts and workflows are cited above and fingerprinted in the external SHA-256 manifest. No application source was changed by this audit.
- **Expected versus measured:** earlier estimates were not treated as acceptance criteria. The measured isolated runs produced 1,923 passes, 2 failures, 3 skips, and 1 todo across the selected distinct suites.
- **Failures and limitations:** two G4LO dependency-security cases failed due to missing modules; G4LO GitHub CI failed earlier at lint; Node versions differed from G4LO CI; Archon's isolated checkout lacked model artifacts and was 12 commits ahead of GitHub `main`.
- **Identity and artifact integrity:** Archon workspace commit `e6a55ef1559cc11f154dec30aaa811f5046958d3`; GitHub Archon `main` `32a6939f550fa3fd534b783ce7c9dc12a63f3601`; report and structured record hashes are listed in `docs/research/artifacts/2026-12-17-portfolio-test-count-audit-manifest.json`. The manifest intentionally does not hash itself.


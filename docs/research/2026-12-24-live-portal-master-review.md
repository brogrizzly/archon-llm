# Archon public portal — December 24 master review and follow-up

**Owner-supplied audit grade:** B (84/100). Substance was assessed as A-tier; remaining concerns are presentation, accessibility and consistency, not a new model-quality result.

**Audit baseline:** live `dd9b4d0c237e-clean`, source `dd9b4d0c237e50233026facbb24da530d0238901`, built 2026-12-24T18:28:54.434Z. Owner's supplied master list reports 1280 × 937 CSS pixels, desktop. This supersedes the earlier visual issue list, not the historical evidence record.

**Repository baseline:** GitHub main `d9ffc1e9952b62e96b51cc26d2d09a22d4ae4b61`. The newer live SHA was not available via GitHub's commit endpoint (422). Replit's read-only source inspection confirmed its shared portal CSS differs from GitHub main, including holiday-related styles. Work is isolated on a review branch; do not replace Replit source, merge, publish or reset production. Reconcile newer live/workspace work first.

## Master open list (supplied observations, not all independently reproduced)

| Route | Finding |
| --- | --- |
| Global | Header heights: 65px Home/Learn/Labs/Support, 86px Evidence, 107px Math, 48px Legal. Standardize structural shell and safe area without fixed-height clipping. |
| Global | H1 fonts: Home (70.4px) and Learn (60.8px) system-ui; Evidence/Labs/Support (60.8px), Math (64px), Legal (54.4px) Georgia. Use one sans display family and role-based scale; Home hero may remain larger intentionally. |
| Global | Math/Legal use stable un-hashed Bigfoot decal path instead of Vite hashed SPA asset. Verify identical bytes and cache/offline behavior; stable path is not inherently a defect. Preserve owner-provided Christmas art. |
| Global | SPA skip link reportedly 32×16px. Measure while visible/focused, not hidden screen-reader-only geometry. Maintain first keyboard stop and main target. |
| Learn | Reported Technical default, Words-only math preference, expanded glossary. Four 36px pill links and skip link smaller than 44px. |
| Math | Boxed inactive header links; reported x=338..911 vs SPA x=322..822; 44×44 A vs 48×48 SPA. Energy jump link sits high. Four small native inputs and inline links (34 reported small targets). |
| Labs | Notebook width 1118px at x=74..1192 vs 1024px content width x=121..1145; footer links left-aligned despite centered metadata. 26 native input controls and skip link reported small. |
| Home | Four CTA links wrap 3+1; card 03 pale lime #DCE5B8 border against #F2F0E8; checkpoint inline link and skip reported small. |
| Evidence | 28 reported small targets (collapsed details links plus skip). |
| Legal | Three radio inputs and two inline links reported small. |
| Support | Skip link reported small. |

## Independently observed during this follow-up

- The live build-info page returned the exact dd9b4d0c source and five unchanged pinned model artifact hashes.
- Live Learn in the inspection browser opened at **Beginner, Step 1 of 5, glossary collapsed**. The contrary observation is not reproduced; persisted reading preferences or deep links may explain it. Test a genuinely clean browser profile and returning visitor separately. Words-only is a separate accessibility preference, not proof of a Learn defect. Do not erase user choices.
- Live Math displayed all seven nav links but inactive links were outlined; its page title rendered serif while Home rendered sans. Math's footer followed content. Source shows `.portal-page-title` specifies an editorial serif fallback; legacy `html .site-header:not(.portal-header) nav a` includes Math's outer site-header even though its inner header is a portal header and applies important borders.
- Home and Math screenshots were visually inspected in the available cloud browser, not physically measured at 1280×937. Remaining reported dimensions are attributed to the supplied audit.

## Follow-up acceptance and non-goals

- One visual shell: same mark/wordmark, shared spacing, header controls and link states; retain desktop and accessible mobile menus, translated labels, full-width fallback when scripts are off.
- Normalize page-title type family; allow role-appropriate hero size. A 44×44 brand target already meets the project's stated target; consistency is the purpose of 48×48, not an accessibility failure.
- Verify actual interactive hit area: native controls can have larger associated clickable labels; inline prose links are not equivalent to standalone buttons. Avoid changing text wrapping or enlarging every inline link indiscriminately. Keep major standalone controls and skip link at least 44 CSS px when visible.
- At 390×844, 844×390, 1280×937 and large text, check all seven routes, JS on and off, no offset/clipping/overflow, keyboard skip/focus, themes, high contrast, reduced motion, localization, Learn fresh/returning states, Evidence disclosures, Labs tabs, Math anchors and calculator controls, footer alignment.
- Check hash pinning and cache behavior; keep offline service worker and local inference unchanged. Run project instructions: `pnpm run test`, `pnpm run typecheck`, `pnpm run build`, `pnpm --filter @workspace/archon-site run test:theme-browser`, `pnpm --filter @workspace/archon-site run test:pwa` on the reconciled branch. Use the actual preview URL required by the browser scripts.
- No model, math, results, frozen artifacts, claims, training, private G4LO, deps, login or deploy changes. No fabricated measurements.
- Not verified in follow-up: physical iPhone/Safari/VoiceOver, true mobile layout/hamburger, Evidence interactions, Labs tabs, full regression suites. No new energy or physical-device evidence.

## Candidate repair status

A narrowly scoped stylesheet-only candidate may be committed to the isolated branch after this checkpoint. It is not a verified production fix. Review only; apply after the newer source is reconciled, then run the matrix above. The existing December 24 consolidation report remains historical and unchanged.

### Isolated candidate changes (not merged)

- `7df209edf3aef32d4b939ba6096a5be52af9e13b`: `artifacts/archon-site/public/site-portal.css`. Shared sans page-heading font; exclude shared static nav from the legacy important border override; center shared footer nav; two-column CTA grid on wider screens (single column below 640 CSS px); use the theme accent for card 03 border; add 44px minimums only when the skip link is shown/focused.
- `6435126c630d695f203bc4d64142e6e2f8386134`: `artifacts/archon-site/public/math/index.html`. Reset margins on Math jump list items so inherited `li + li` margins do not displace later links. Preserve every anchor and all non-style document content.
- Changes are deliberately narrow; header geometry/mark consistency, Labs disclosure overhang, static decal asset handling, Learn standalone pill targets and other clickable label measurements remain open. No forced resetting of Learn preferences.
- Hypothesis: legacy CSS specificity and inconsistent type/spacing rules create the visible seams. Falsifiable acceptance: after reconciliation and build, inactive desktop Math links have transparent borders, page-title fonts match the shared sans family, all four CTAs have balanced rows, visible skip height is at least 44 CSS px and Math jump rows align. The HTML/content and protected research records must be unchanged. Equations and model measurements not applicable to presentation-only edits; no performance or contrast result claimed.
- Local source checks: all six CSS replacement anchors matched exactly once against both GitHub baseline CSS and the newer Replit CSS (so the individual edits can be applied without copying or discarding holiday work). Git diff --no-index --check for both changed files produced no whitespace diagnostics (exit 1 for differences). lxml HTML parse and equality of the documents after removing style elements passed, establishing that Math changed only its style. PostCSS was unavailable. Full checkout via git failed TLS certificate validation; no safety bypass was attempted. Full root, typecheck, build, responsive, browser and offline regressions were **not run** for this candidate.
- Candidate file SHA-256 from local copies: portal CSS `09424efb7ec4faa16ba2e5c1cedfe07b912fcc10fbe9860c298078569cc9363f`; Math HTML `2f9c2a1ba202098d438d67ad698845fba73ba7ff1df8a7a24505293eb7449e18`. These are candidate source hashes, not deployed-build artifact pins. No new evidence manifest or deployment.
- Next: safely reconcile all newer Replit commits onto main, review/cherry-pick these two code commits (not overwrite entire files with old versions), rerun complete suites, inspect all seven routes including screenshot metrics on mobile and desktop, then decide whether to publish.

# GC Equity release checklist

Use one row per unique change, not one row per draft. For each item below record PASS, FAIL, BLOCKED, or N/A with a reason. Record the proposal link, exact version (commit), page addresses and evidence. Use the latest signed main and keep prior verified evidence when the relevant files, sources and dependencies did not change.

## Intake and readiness (every change)
1. State the approved change, why it matters, the affected pages/files/datasets, and the owner.
2. Check the live site, current main, tracker and open proposals for the same work. Keep one active candidate; identify finished, duplicate, superseded or blocked work before moving it forward.
3. Check dependencies and release order. Verify the candidate still fits current main without conflicts, and that existing approved fixes remain present.
4. Read the exact diff. Check every changed file belongs to the request. Confirm no unapproved files, routes, settings, source data, or shared features were changed.
5. Record what is still missing before declaring the proposal ready. Do not repeatedly request review that already covers the exact work.

## Page content, design and navigation (when affected)
6. Check Canadian English and French headings, copy, labels, links, titles, control messages, disclosures, meaningful alternative text, credits and accessible names. Do not expose untranslated labels, stray codes or draft text.
7. Check the approved ARAN layout and colours, type, heading hierarchy, dividers, page order, responsive layout and top-left return to GC Equity where part of the shared layout. For department profiles, use ISC's reading order as the reference.
8. Verify a new visitor sees the purpose and relevant findings or guidance before optional tools, old tables and sources. Keep guidance pages focused on practical next steps.
9. Exercise changed routes and deep links, including language toggles, contracted old addresses, redirects, bookmarks, email links and companion-site links. Verify the destination content, language and section, not just an HTTP 200.
10. Test affected search, menus, disclosures, filters, charts, tables, clear/reset controls, empty states, language changes, keyboard focus and expected URL state. Keep the Site Assistant search-code freeze. Do not change Gemini's Hub from this assignment.
11. Check keyboard-only use, focus order and visibility, skip link, screen-reader names, table headers/captions, non-colour cues, text enlargement, high contrast, touch targets and phone reflow. Test in English and Canadian French at phone and desktop sizes.
12. Confirm before removing or consolidating anything that all unique evidence, functions, applicable source links and downloads remain available. Keep Duty to Accommodate and Recourse separate; keep Black employee results distinct from aggregate Racialized results.

## Evidence and files (when affected)
13. Verify the original publisher, exact file/edition, language, scope, dates, source link and placement. Cross-check new or changed figures against the original at the cell level for reconciled or held cases.
14. Check units, populations, denominators, weights, years, filters, labels, rounding and totals. Separate survey respondents, staffing actions, headcounts and other distinct measures. Compare only like with like; avoid double counting or implying causation. Describe discrepancies without choosing an unsupported figure.
15. Check scope and exclusions: federal public-service evidence only, no departmental equity or personnel spending, no disallowed salary index or general population benchmarks. Keep the GC-0096 quarantine and other applicable holds. Do not turn suppressed, unavailable or not-asked values into zero or infer unpublished headcounts.
16. Put evidence on its relevant page, with the correct scope; preserve eligible detail, distinct groups, source links and downloads. For a new Hub handoff, specify the canonical page, edition, filters and file without modifying the Hub.
17. Open affected downloads in both languages. Verify the file works, the displayed and downloaded values match, the filtered download matches the selection, and accents, headers, units and missing values survive export.
18. For generated files, run the supported builder/validator on the exact candidate, check generated results and checksums, and confirm the result does not overwrite other work. For Priority 18 bundles, run the named release validator and require zero errors.

## GitHub and publication (release owner)
19. Check the current version, destination branch, automatic checks and any review the repository or owner actually requires. Separate queued, cancelled, skipped, failed and passed. Resolve failures and missing required checks; never treat a Gemini review as a GitHub test result. Apply the documented waiver only within its approved scope.
20. Review any last-minute changes. Make ready and merge only the checked version, with prerequisites met. Confirm GitHub Pages successfully deployed that exact change, or a later release proven to contain it.
21. On the live site, repeat the changed user journey in English and French on phone and desktop. Check URLs, visual order, changed data and controls, sources and downloads. Record exact addresses, checks, and the deployed version, then update the tracker and report the result. Until this passes, use a status such as merged, awaiting publication, or published, still to verify.

## Administrative simplification
Use three routes: wording/link-only; data/content; shared code/layout/navigation. Apply the checklist sections that the change can affect and record the rest as N/A. Prefer one evidence packet and one decision, not a second AI replaying unchanged work. Keep essential and required checks. Treat broad jobs as candidates to narrow only after proving what is required and what they actually cover. First examine the visual report, website inventory, and full-directory outline, plus out-of-scope page checks. Use a wording-only example, a selected data change and a shared layout change to demonstrate that scoped rules still run the right checks, then review the exact proposed workflow change. Do not change branch protection, publishing settings or automatic job triggers mid-release.

## Homepage example: all 18 jobs observed on proposal #1406

These are jobs the project launched on the reconciled homepage version `3953e169015bf7faa9fd5615d660d2b9e1bca517`, not proof that GitHub makes all 18 mandatory. Recheck the current version and results rather than reusing a stale status.

1. [Homepage routes and accessible topic choices](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517650/job/154043863769)
2. [Retired route and redirect audit](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517629/job/154043863345)
3. [Site and data validation](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517572/job/154043863335)
4. [Separate workplace topic comparisons](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517486/job/154043863028)
5. [Basic preflight: changed files and syntax](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517488/job/154043862978)
6. [Equity group comparison and source parity](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517453/job/154043862960)
7. [Website inventory report](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517467/job/154043862951)
8. [Racialized page layout and chart language](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517519/job/154043862946)
9. [French executive labels and department-page preservation](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517371/job/154043862924)
10. [Shared navigation pre-merge verification](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517468/job/154043862910)
11. [Accessibility scan](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517390/job/154043862897)
12. [Rendered headings across all directory pages](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517477/job/154043862881)
13. [Basic desktop and phone browser tests](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517426/job/154043862838)
14. [Built-in equity tools regression tests](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517454/job/154043862774)
15. [Department directory alphabetical navigation](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517436/job/154043862702)
16. [Keyboard navigation and phone reflow](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517390/job/154043862627)
17. [Before-and-after screenshot report](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517400/job/154043862457)
18. [Site Assistant behavior](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC/actions/runs/49975517405/job/154043862407)

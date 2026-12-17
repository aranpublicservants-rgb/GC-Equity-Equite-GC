# W-DATA-REUSE-20261213: cross-placement of existing source views

Base: 83fb5fcfa39ea8c5fe29d6671caa0c6f27bbb3a7. Owner request: reuse every eligible federal public service dataset wherever relevant. This batch extends 12 placements across 11 HTML routes (15 view-route pairs). Source rows and CSVs unchanged. Focus is a starting filter/highlight only; other published groups remain selectable. Do not interpret First Nations respondents as all Indigenous respondents, or mental-health condition respondents as all disability respondents. Do not treat shares as conversion rates. No spending or general-population data.

- accessibility-inclusion/disability-data.html: 1 additional existing views
- career-development/index-fr.html: 1 additional existing views
- career-development/index.html: 1 additional existing views
- communities/black/index.html: 1 additional existing views
- communities/indigenous/fr.html: 1 additional existing views
- communities/indigenous/index.html: 1 additional existing views
- equity-history/index.html: 1 additional existing views
- equity.html: 4 additional existing views
- racialized-racises/index.html: 1 additional existing views
- reports.html: 1 additional existing views
- women-femmes/index.html: 2 additional existing views

Verification: each target and view fetched at the base; duplicate mounts rejected; existing generated blocks preserved; source references retained. Full placement regeneration, site check, browser checks in EN/FR, downloads and deployment remain to be verified by PR CI. Reconcile overlapping changes before release. No visual redesign. This is not a claim of full source-register coverage.

## December 15 UTC reconciliation

Rebuilt 14 placement blocks (15 view-route pairs) on base `02672efe009d7562e57d68b553dd5b95229c3cf1`; retained every existing mount and all content outside each generated block. Current view metadata supplied all fallback titles, publisher links and download paths. Rejected duplicate view keys and checked the existing block insertion point against the generator algorithm on all 11 routes. Incremental placement and source-page coverage regeneration from the current register and added mounts/links: 29 source records affected, 51 relationship updates; no source values or holds changed. Original historical queue files remain a dated baseline, not a current completion count. Full Python generator checks, site checks, rendered bilingual verification and deployment remain outstanding.

## December 16, 2026 reconciliation on current main

Reconciled on main `524b6b9fb5f83f7e9e6bd53e60b91e2bad3c1744` as a fresh candidate replacing stale draft PR 1036. The Black page now mounts `pses2022ee:pses2022_ee_orgs` outside the generated block with a Black employees scope, so the placement generator records `reuse-black-department-survey` as skipped already mounted and the Black page is unchanged. The candidate therefore places 13 generated sections and 14 view-route pairs on 10 HTML routes, from 12 registry placements naming 11 routes. Placements rise from 76 to 88. Source-page coverage changes touch 29 source records and 49 relationships, with eligible status totals unchanged. No source values, CSVs, holds or exclusions changed. This candidate sequences before the PR 918, PR 857 and PR 880 rebuilds, which overlap its Career, racialized, disability and Filipino readers. Exact-head checks, rendered English and French phone and desktop verification, download checks, deployment and live verification remain required before merge. Close PR 1036 as superseded only after this candidate merges and live-verifies.

# GC Equity automatic check inventory and release speed-up

Inventory on main `6bc6e79b665f277a14f868c5b982fd83cece5ae7`: 135 repository workflow definitions. 91 declare a pull-request trigger; 82 of those had no top-level concurrency setting. Definitions are not equivalent to checks required to merge. Several are scheduled source, maintenance or deployment tasks, not release checks at all.

## Changes in this candidate

- Apply the [release checklist](release-checklist.md) in proportion to the change: prose/link or a single layout, source/data, or shared code. Treat unaffected manual checks as not applicable, not as special waivers. Keep one evidence packet and one decision per candidate; reuse exact evidence. This is a process rule, not a change to branch protection.
- Add same-proposal, same-workflow concurrency to eight common workflows. A new revision replaces obsolete queued/running work in that same lane. Different proposals, workflows, and non-proposal events remain independent, so main publishing, scheduled work and manual runs are not cancelled by this change. Existing names, events, jobs and test steps stay intact. Previously queued runs are not retroactively placed in the new groups. [GitHub concurrency behavior](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency).
- Do not skip site validation, privacy/eligibility, affected bilingual accessibility and downloads, or deployment proof. Do not change existing branch protection or hosting settings. The connected read of legacy branch protection returned 403; the visible ruleset list was empty and is not conclusive. Confirm enforced contexts from repository settings before narrowing triggers. Keep broad advisory audits as scheduled or on demand **only if** they are shown not required and equivalent affected-route coverage remains.

## Next pass, without changing active releases

1. Compare screenshot report, project inventory and full-site outline cost and uncovered behaviors with the targeted jobs; choose one report to narrow if its required status and unique coverage are accounted for.
2. Use three real change examples: wording on one page, a bilingual dataset update, and a shared-layout change. Record which jobs are mandatory, relevant, and redundant. Keep any affected behavior and produce the expected required result on every relevant candidate.
3. Reconcile overlapping workflow proposals before opening a new one. Leave existing GitHub Pages verification/publishing workflows and deployment in progress alone. Prefer one unchanged proposal with one owner rather than feeding the queue replacement drafts.

## Repository workflow definitions

| File | Name | Events (declared) | Workflow concurrency |
| --- | --- | --- | --- |
| [accommodation-group-summary.yml](../.github/workflows/accommodation-group-summary.yml) | Accommodation group summary source cells | pull_request | No |
| [archive-pses-documentation.yml](../.github/workflows/archive-pses-documentation.yml) | Archive original PSES supporting workbooks | push, workflow_dispatch | Present |
| [archived-employer-evidence.yml](../.github/workflows/archived-employer-evidence.yml) | Verify employer source tables | pull_request, workflow_dispatch | No |
| [asian-public-servants.yml](../.github/workflows/asian-public-servants.yml) | Asian public servants page | pull_request | No |
| [automation-release-policy.yml](../.github/workflows/automation-release-policy.yml) | Automated release policy checks | pull_request | No |
| [black-direct-downloads.yml](../.github/workflows/black-direct-downloads.yml) | Direct Black employee table downloads | pull_request, workflow_dispatch | No |
| [black-evidence-flow.yml](../.github/workflows/black-evidence-flow.yml) | Black employee evidence-first page flow | pull_request, workflow_dispatch | No |
| [branch-anscount-states.yml](../.github/workflows/branch-anscount-states.yml) | Branch results show suppressed and no-respondent rows correctly | pull_request | No |
| [branch-equity-plain-local.yml](../.github/workflows/branch-equity-plain-local.yml) | Branch tools and department finder loopback | pull_request | No |
| [branch-equity-plain-public.yml](../.github/workflows/branch-equity-plain-public.yml) | Public branch tools and department finder verification | workflow_run | No |
| [branch-equity-ranked-public.yml](../.github/workflows/branch-equity-ranked-public.yml) | Public branch gap ranking verification | workflow_run | No |
| [branch-q65-gaps.yml](../.github/workflows/branch-q65-gaps.yml) | Refresh published Q65 branch comparisons | workflow_dispatch, push | Present |
| [browser-smoke.yml](../.github/workflows/browser-smoke.yml) | GC Equity desktop and mobile smoke | push, pull_request, workflow_run, workflow_dispatch | Present |
| [career-reading-flow.yml](../.github/workflows/career-reading-flow.yml) | Career guide reading flow | pull_request, workflow_dispatch | No |
| [chart-explorer.yml](../.github/workflows/chart-explorer.yml) | Consolidated chart explorer verification | workflow_dispatch, pull_request, push | Present |
| [chart-toolbar-focus.yml](../.github/workflows/chart-toolbar-focus.yml) | Chart toolbar focus after source refresh | pull_request | No |
| [companion-live-browser.yml](../.github/workflows/companion-live-browser.yml) | Companion sites live browser audit | push, workflow_dispatch | No |
| [consolidate-equity-sites.yml](../.github/workflows/consolidate-equity-sites.yml) | Consolidate equity sites | push, workflow_dispatch | Present |
| [consolidated-navigation-check.yml](../.github/workflows/consolidated-navigation-check.yml) | Consolidated navigation and branch browser checks | push, pull_request, workflow_dispatch | No |
| [data-assistant.yml](../.github/workflows/data-assistant.yml) | Guided dataset assistant | push, pull_request | Added in this candidate |
| [department-asian-staffing.yml](../.github/workflows/department-asian-staffing.yml) | Department Asian staffing survey placement | pull_request | No |
| [department-assistant-sources.yml](../.github/workflows/department-assistant-sources.yml) | Department assistants against original survey rows | push, schedule, workflow_dispatch | No |
| [department-black-staffing-wave1.yml](../.github/workflows/department-black-staffing-wave1.yml) | Exact Black staffing comparisons on three department profiles | pull_request | No |
| [department-black-staffing-wave2.yml](../.github/workflows/department-black-staffing-wave2.yml) | Exact Black staffing comparisons on six department profiles | pull_request | No |
| [department-black-staffing-wave3.yml](../.github/workflows/department-black-staffing-wave3.yml) | Exact Black staffing comparisons on eight department profiles | pull_request | No |
| [department-black-staffing-wave4.yml](../.github/workflows/department-black-staffing-wave4.yml) | Exact Black staffing comparisons on nine department profiles | pull_request | No |
| [department-builder-safety.yml](../.github/workflows/department-builder-safety.yml) | Department builder safety and preservation audit | pull_request, workflow_dispatch | No |
| [department-employer-files.yml](../.github/workflows/department-employer-files.yml) | Department employer files | push, workflow_dispatch | No |
| [department-presentation.yml](../.github/workflows/department-presentation.yml) | Preservation-first department presentation | pull_request, workflow_dispatch | No |
| [department-reader-pilot.yml](../.github/workflows/department-reader-pilot.yml) | Department evidence-first reader pilot | pull_request | No |
| [dfo-evidence-snapshot.yml](../.github/workflows/dfo-evidence-snapshot.yml) | Department evidence charts and reading flow | pull_request, workflow_dispatch | No |
| [disability-staffing-browser.yml](../.github/workflows/disability-staffing-browser.yml) | Disability staffing evidence and downloads | pull_request | No |
| [dnd-reader-flow.yml](../.github/workflows/dnd-reader-flow.yml) | Defence evidence-first reading flow | pull_request, workflow_dispatch | No |
| [equity-group-comparisons.yml](../.github/workflows/equity-group-comparisons.yml) | Equity group comparison and source parity | pull_request, push, workflow_dispatch | No |
| [equity-hub-palette.yml](../.github/workflows/equity-hub-palette.yml) | Black and Indigenous chart palette | pull_request | No |
| [evidence-navigation.yml](../.github/workflows/evidence-navigation.yml) | Evidence page navigation verification | pull_request, push | No |
| [explorer-direct-routes.yml](../.github/workflows/explorer-direct-routes.yml) | Direct Explorer routes and comparison navigation | pull_request | No |
| [explorer-q72-integration.yml](../.github/workflows/explorer-q72-integration.yml) | Exact racism complaint resolution comparison in Explorer | pull_request | No |
| [fetch-ee-annual-reports.yml](../.github/workflows/fetch-ee-annual-reports.yml) | Fetch Treasury Board employment equity annual reports | workflow_dispatch | Present |
| [fetch-large-sources.yml](../.github/workflows/fetch-large-sources.yml) | Fetch large open.canada.ca files | workflow_dispatch, push | Present |
| [fetch-register-gaps.yml](../.github/workflows/fetch-register-gaps.yml) | Fetch public source register gaps | push, workflow_dispatch | Present |
| [filipino-staffing-by-organization.yml](../.github/workflows/filipino-staffing-by-organization.yml) | Filipino published staffing results by organization | pull_request | No |
| [french-executive-labels.yml](../.github/workflows/french-executive-labels.yml) | French executive labels and page preservation | pull_request | Added in this candidate |
| [fswep-browser-check.yml](../.github/workflows/fswep-browser-check.yml) | GC Equity FSWEP browser verification | push, pull_request, workflow_dispatch | Present |
| [fswep-snapshot-comparison.yml](../.github/workflows/fswep-snapshot-comparison.yml) | Verify student referrals snapshot comparison | pull_request, workflow_dispatch | No |
| [group-hub-interaction.yml](../.github/workflows/group-hub-interaction.yml) | Group hub results and downloads | pull_request, workflow_dispatch | No |
| [group-hubs-verify.yml](../.github/workflows/group-hubs-verify.yml) | Group hubs recomputed from source files | pull_request, schedule, workflow_dispatch | No |
| [home-entry-navigation.yml](../.github/workflows/home-entry-navigation.yml) | Homepage routes and accessible topic choices | pull_request | Added in this candidate |
| [hourly-release-monitor.yml](../.github/workflows/hourly-release-monitor.yml) | Hourly verified release monitor | schedule, workflow_dispatch | Present |
| [independent-evidence.yml](../.github/workflows/independent-evidence.yml) | Independent evidence reproducibility | pull_request, push, workflow_dispatch | No |
| [indigenous-evidence-flow.yml](../.github/workflows/indigenous-evidence-flow.yml) | Indigenous evidence-first page flow | pull_request, workflow_dispatch | No |
| [indigenous-french-bookmark.yml](../.github/workflows/indigenous-french-bookmark.yml) | Indigenous French deep links reading flow | pull_request, workflow_dispatch | No |
| [inventory-large-sources.yml](../.github/workflows/inventory-large-sources.yml) | Inventory large open.canada.ca files | workflow_dispatch | Present |
| [isc-employee-groups.yml](../.github/workflows/isc-employee-groups.yml) | ISC employee-group evidence and navigation | pull_request | No |
| [isc-racialized-reading-flow.yml](../.github/workflows/isc-racialized-reading-flow.yml) | ISC racialized employees reading flow | pull_request | No |
| [isc-reader-flow.yml](../.github/workflows/isc-reader-flow.yml) | ISC evidence-first reading flow | pull_request, workflow_dispatch | No |
| [keyword-search-review.yml](../.github/workflows/keyword-search-review.yml) | Exact keyword search evaluation | pull_request, workflow_dispatch | No |
| [link-check.yml](../.github/workflows/link-check.yml) | Weekly link check | schedule, workflow_dispatch | No |
| [local-equity-ai-tests.yml](../.github/workflows/local-equity-ai-tests.yml) | Built-in equity tools regression tests | workflow_dispatch, push, pull_request | Present |
| [local-equity-ai.yml](../.github/workflows/local-equity-ai.yml) | Refresh built-in equity evidence | workflow_dispatch, push | Present |
| [open-government-links.yml](../.github/workflows/open-government-links.yml) | Open Government Portal links | schedule, workflow_dispatch, pull_request | No |
| [organization-alphabet-navigation.yml](../.github/workflows/organization-alphabet-navigation.yml) | Directory alphabetical navigation on phone and desktop | pull_request | Added in this candidate |
| [organization-typeahead-local.yml](../.github/workflows/organization-typeahead-local.yml) | Department type-ahead loopback | pull_request | No |
| [organization-typeahead-public.yml](../.github/workflows/organization-typeahead-public.yml) | Public department type-ahead verification | workflow_run | No |
| [p18-accommodation-indigenous-public.yml](../.github/workflows/p18-accommodation-indigenous-public.yml) | Priority 18 public accommodation and Indigenous staffing verification | workflow_run | No |
| [p18-dta-local.yml](../.github/workflows/p18-dta-local.yml) | Priority 18 Duty to Accommodate loopback proof | pull_request | No |
| [p18-executive-source-table-public.yml](../.github/workflows/p18-executive-source-table-public.yml) | Priority 18 source table, executive representation and Women survey verification | workflow_run | No |
| [p18-isc-indigenous-local.yml](../.github/workflows/p18-isc-indigenous-local.yml) | Priority 18 Indigenous employees at ISC loopback proof | pull_request | No |
| [p18-isc-indigenous-public.yml](../.github/workflows/p18-isc-indigenous-public.yml) | Priority 18 public Indigenous employees at ISC verification | workflow_run | No |
| [p18-occupation-local.yml](../.github/workflows/p18-occupation-local.yml) | Priority 18 occupational discrimination reader loopback | pull_request | No |
| [p18-occupation-public.yml](../.github/workflows/p18-occupation-public.yml) | Priority 18 public national occupation discrimination verification | workflow_run | No |
| [p18-public-browser.yml](../.github/workflows/p18-public-browser.yml) | Priority 18 public browser verification | workflow_run | No |
| [p18-serial-transport-local.yml](../.github/workflows/p18-serial-transport-local.yml) | Priority 18 local browser transport | pull_request | No |
| [p18-split-public.yml](../.github/workflows/p18-split-public.yml) | Priority 18 public rendered and CSV endpoint verification | workflow_run | No |
| [p18-staffing-age-local.yml](../.github/workflows/p18-staffing-age-local.yml) | Priority 18 staffing age reader loopback | pull_request | No |
| [p18-staffing-age-public.yml](../.github/workflows/p18-staffing-age-public.yml) | Priority 18 public national staffing barriers by age verification | workflow_run | No |
| [p18-staffing-survey-public.yml](../.github/workflows/p18-staffing-survey-public.yml) | Priority 18 staffing and survey public verification | workflow_run | No |
| [partition-large-sources.yml](../.github/workflows/partition-large-sources.yml) | Split large open.canada.ca files into small parts | workflow_dispatch | Present |
| [preflight.yml](../.github/workflows/preflight.yml) | Pull request preflight | pull_request | Present |
| [profile-publication-language.yml](../.github/workflows/profile-publication-language.yml) | Profile publication language and source routes | pull_request | No |
| [project-inventory.yml](../.github/workflows/project-inventory.yml) | Shared website inventory | workflow_dispatch, push, pull_request | Added in this candidate |
| [psc-annex4.yml](../.github/workflows/psc-annex4.yml) | Non-advertised staffing appointment figures | pull_request | No |
| [psc-annual-advertisements-local.yml](../.github/workflows/psc-annual-advertisements-local.yml) | Priority 18 annual advertisement reader loopback | pull_request | No |
| [psc-annual-advertisements-public.yml](../.github/workflows/psc-annual-advertisements-public.yml) | Priority 18 public annual advertisement verification | workflow_run | No |
| [psc-first-official-language-local.yml](../.github/workflows/psc-first-official-language-local.yml) | Staffing first official language loopback | pull_request | No |
| [psc-first-official-language-public.yml](../.github/workflows/psc-first-official-language-public.yml) | Public first official language staffing verification | workflow_run | No |
| [psc-region-annex3-local.yml](../.github/workflows/psc-region-annex3-local.yml) | Staffing regional and applicant data loopback | pull_request | No |
| [psc-region-annex3-public.yml](../.github/workflows/psc-region-annex3-public.yml) | Public regional and applicant data verification | workflow_run | No |
| [psc-staffing-evidence-local.yml](../.github/workflows/psc-staffing-evidence-local.yml) | Priority 18 Staffing evidence loopback | pull_request | No |
| [psc-staffing-evidence-public.yml](../.github/workflows/psc-staffing-evidence-public.yml) | Priority 18 public Staffing evidence verification | workflow_run | No |
| [pses-2018-workplace-local.yml](../.github/workflows/pses-2018-workplace-local.yml) | 2018 Survey Explorer loopback | pull_request | No |
| [pses-explorer.yml](../.github/workflows/pses-explorer.yml) | Department PSES explorer verification | workflow_dispatch, push | No |
| [pses-foldv-local.yml](../.github/workflows/pses-foldv-local.yml) | Survey first official language workplace loopback | pull_request | No |
| [pses-partition-integrity.yml](../.github/workflows/pses-partition-integrity.yml) | Verify large survey partitions | push, workflow_dispatch | No |
| [pses-publisher-checksums.yml](../.github/workflows/pses-publisher-checksums.yml) | Verify PSES originals against the publisher | schedule, workflow_dispatch, push | No |
| [pses-workload-local.yml](../.github/workflows/pses-workload-local.yml) | Survey workload comparisons loopback | pull_request | No |
| [pses-workload-public.yml](../.github/workflows/pses-workload-public.yml) | Public survey workload verification | workflow_run | No |
| [pwd-reader-flow.yml](../.github/workflows/pwd-reader-flow.yml) | Disability evidence-first reading flow | pull_request, workflow_dispatch | No |
| [racialized-reader-flow.yml](../.github/workflows/racialized-reader-flow.yml) | Racialized page layout and chart language | pull_request | Added in this candidate |
| [racialized-subgroups-2025.yml](../.github/workflows/racialized-subgroups-2025.yml) | Racialized subgroup table keeps published data and downloads | pull_request, workflow_dispatch | No |
| [reader-batch-qa.yml](../.github/workflows/reader-batch-qa.yml) | Bilingual reader-first evidence checks | pull_request | No |
| [recourse-french-legacy.yml](../.github/workflows/recourse-french-legacy.yml) | French Recourse legacy bookmarks | pull_request | No |
| [recover-historical-workbooks.yml](../.github/workflows/recover-historical-workbooks.yml) | Recover verified historical survey workbooks | push, workflow_dispatch | Present |
| [recover-october-sources.yml](../.github/workflows/recover-october-sources.yml) | Recover October public source documents | push, workflow_dispatch | Present |
| [recover-remaining-publisher-sources.yml](../.github/workflows/recover-remaining-publisher-sources.yml) | Recover remaining approved publisher source files | push, workflow_dispatch | Present |
| [refresh-fswep-2026-11.yml](../.github/workflows/refresh-fswep-2026-11.yml) | Refresh November 2026 public PSC FSWEP source | push, workflow_dispatch | Present |
| [refresh-profile-publications.yml](../.github/workflows/refresh-profile-publications.yml) | Refresh employer publication routes | push, workflow_dispatch | Present |
| [refresh-website-directory.yml](../.github/workflows/refresh-website-directory.yml) | Refresh master website directory | push, workflow_dispatch | Present |
| [ren-reader-flow.yml](../.github/workflows/ren-reader-flow.yml) | REN reader flow and evidence access | pull_request, workflow_dispatch | No |
| [restore-verified-source-files.yml](../.github/workflows/restore-verified-source-files.yml) | Restore verified GC Equity source tables | push, workflow_dispatch | No |
| [restored-publisher-copies.yml](../.github/workflows/restored-publisher-copies.yml) | Verify restored copies against the publisher | schedule, workflow_dispatch, push | No |
| [route-retirement-audit.yml](../.github/workflows/route-retirement-audit.yml) | Route retirement audit | pull_request | No |
| [semantic-search-evaluation.yml](../.github/workflows/semantic-search-evaluation.yml) | Evaluate existing optional meaning search | pull_request, workflow_dispatch | No |
| [shared-navigation-premerge.yml](../.github/workflows/shared-navigation-premerge.yml) | Shared navigation pre-merge verification | pull_request | Present |
| [shared-site-format.yml](../.github/workflows/shared-site-format.yml) | Standardize shared website format | workflow_dispatch, push | Present |
| [site-accessibility.yml](../.github/workflows/site-accessibility.yml) | Site-wide accessibility check | push, pull_request, schedule, workflow_dispatch | No |
| [site-chart-dividers.yml](../.github/workflows/site-chart-dividers.yml) | Visible chart dividers on shared and legacy layouts | pull_request, workflow_dispatch | No |
| [site-outline-all-routes.yml](../.github/workflows/site-outline-all-routes.yml) | All directory destinations - rendered outline audit | push, pull_request, workflow_dispatch | Present |
| [site-usability.yml](../.github/workflows/site-usability.yml) | Full-site desktop and mobile usability | push, pull_request, workflow_dispatch | Present |
| [site-validate.yml](../.github/workflows/site-validate.yml) | GC Equity site validation | push, pull_request, workflow_run, workflow_dispatch | Present |
| [source-catalogue-access.yml](../.github/workflows/source-catalogue-access.yml) | Source catalogue access tests | pull_request, push, workflow_run, workflow_dispatch | No |
| [source-check.yml](../.github/workflows/source-check.yml) | Weekly check of official sources | schedule, workflow_dispatch | No |
| [source-guidance.yml](../.github/workflows/source-guidance.yml) | Source-grounded guidance regression | pull_request, push | No |
| [ssc-publisher-equity.yml](../.github/workflows/ssc-publisher-equity.yml) | Separate Shared Services Canada publisher representation series | pull_request | No |
| [staffing-source-cuts.yml](../.github/workflows/staffing-source-cuts.yml) | Staffing survey source partitions | pull_request, workflow_dispatch | No |
| [survey-options.yml](../.github/workflows/survey-options.yml) | Clear survey questions and staffing explorer | workflow_dispatch, pull_request, push | No |
| [t19-dta-downloads.yml](../.github/workflows/t19-dta-downloads.yml) | T19-001 Duty to Accommodate downloads | pull_request | No |
| [t19-survey-file-browser-downloads.yml](../.github/workflows/t19-survey-file-browser-downloads.yml) | T19-001 survey file browser downloads | pull_request | No |
| [t19-workbook-browser-downloads.yml](../.github/workflows/t19-workbook-browser-downloads.yml) | T19-001 workbook browser downloads | pull_request | No |
| [update-source-checksums.yml](../.github/workflows/update-source-checksums.yml) | Refresh hosted source checksums | push, workflow_dispatch | Present |
| [verify-public-deployment.yml](../.github/workflows/verify-public-deployment.yml) | Verify public website deployment | pull_request, workflow_dispatch, deployment_status | No |
| [visual-changes.yml](../.github/workflows/visual-changes.yml) | Visual change report | pull_request, workflow_dispatch | Added in this candidate |
| [where-data-agree-displayed-gaps.yml](../.github/workflows/where-data-agree-displayed-gaps.yml) | Where the data agree downloads the displayed gaps | pull_request, workflow_dispatch | No |
| [women-branch-response-guard.yml](../.github/workflows/women-branch-response-guard.yml) | Women branch selector keeps the selected organization | pull_request, workflow_dispatch | No |
| [workplace-topic-comparisons.yml](../.github/workflows/workplace-topic-comparisons.yml) | Separate workplace topic comparisons | pull_request, workflow_dispatch | Added in this candidate |

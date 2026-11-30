# Site inventory

**Read this before proposing work. Update `docs/site-work-register.json` and re-run
`python3 scripts/build-site-inventory.py` after changing the site.** Sections marked *generated* come from the
repository itself; the capability and work sections are maintained by hand and checked by the script.

## Rules for proposing work

A proposed improvement must name: (1) the existing page, tool or data it changes, from this inventory;
(2) the specific deficiency, with evidence a reviewer can check; (3) the measurable benefit; (4) how it will be
tested. If it is not in this inventory, check the repository before assuming it is missing: a dataset listed
as not searchable or not used in analysis in the source register may still be shown on a page.

## Capabilities (maintained by hand)

| ID | Capability | Status | Where | Last verified |
|---|---|---|---|---|
| C01 | Hiring pipeline: applicants vs appointments by group; appointments by sex, region and organization; students | in place | `staffing.html`, `staffing.js` | Claude Code, files inspected, 2026-11-30 |
| C02 | Hires, promotions and separations by group and Black employees, 2016-17 to 2024-25 | in place | `explorer.html`, `women-femmes/index.html` | Claude Code, values checked against the publisher (216 values, 0 differences), 2026-11-30 |
| C03 | Women in the public service: representation, salary, executives, intersectional promotion rates, departments and branches | in place | `women-femmes/index.html` | Claude Code, files inspected, 2026-11-30 |
| C04 | Department profiles (canonical organization pages, branch sections and survey trends where published) | in place, needs review | `organizations.html`, `assets/department-page.js` | Claude Code, files inspected; builder reconciliation is open (W02), 2026-11-30 |
| C05 | Departmental representation by group vs workforce availability, 2017-2025, and subgroup tables | in place | `explorer.html` | Claude Code, values checked against saved Treasury Board pages (9,676 values, 0 mismatches), 2026-11-30 |
| C06 | Public Service Employee Survey explorer, nine cycles 2008-2024 with matched questions | in place | `explorer.html`, `assets/pses-explorer.js` | Claude Code, files inspected; 37 large originals match canada.ca, 2026-11-30 |
| C07 | Duty to accommodate: departmental comparisons, racialized, Black and racialized women employees, audits, privacy | in place, needs review | `duty-to-accommodate/index.html`, `duty-to-accommodate/evidence.html` | Claude Code, files inspected, 2026-11-30 |
| C08 | Accessibility and inclusion: disability evidence, accessibility audits, plans and progress reports | in place | `accessibility-inclusion/index.html`, `accessibility-inclusion/disability-data.html` | Claude Code, files inspected, 2026-11-30 |
| C09 | Call to action and commitments: organizational commitments compared with outcome evidence | in place | `call-to-action.html`, `systemic-change/commitments-tracker/index.html` | Claude Code, files inspected, 2026-11-30 |
| C10 | Employee recourse: choosing a route, collective agreements, deadlines, case law, remedies | in place, needs review | `recourse/index.html`, `recourse/app.js` | Claude Code, files inspected; independent legal review open (W05), 2026-11-30 |
| C11 | Built-in search and data assistant (bilingual) | partial | `gc-built-in-ai.js`, `gc-data-assistant.js` | Claude Code, probe sets run; accuracy work open (W01), 2026-11-30 |
| C12 | Youth and students: age profile and student hiring | in place | `youth-and-students/index.html` | Claude Code, built this session, 2026-11-30 |
| C13 | Where the data agree: comparisons across surveys and administrative data | in place | `where-data-agree.html`, `where-data-agree.js` | Claude Code, files inspected, 2026-11-30 |
| C14 | Systemic change tools (barrier comparisons, staffing lab, pay gap atlas and others) | in place | `systemic-change/index.html` | Claude Code, files inspected, 2026-11-30 |
| C15 | Sources, data catalogue, coverage and register copies | in place | `sources.html`, `data-catalogue.html`, `data-coverage.html`, `register-copies.html` | Claude Code, files inspected, 2026-11-30 |
| C16 | Monthly check of the large PSES originals against canada.ca | in place | `.github/workflows/pses-publisher-checksums.yml`, `scripts/verify-pses-publisher-checksums.py` | Claude Code, first run: 37 of 37 match, 2026-11-30 |

## Known defects and outstanding work (maintained by hand)

| ID | Item | Owner | Status | Evidence | Test |
|---|---|---|---|---|---|
| W03 | Data assistant improvements (draft pull request #38) | other-ai | in progress | Draft PR #38 | data-assistant workflow |
| W13 | Keep this inventory current: re-run scripts/build-site-inventory.py after changes and update this register | claude-code | in progress | `scripts/build-site-inventory.py`; `MAINTAINING.md` | python3 scripts/build-site-inventory.py --check |
| W01 | Improve bilingual search accuracy, measured on a pre-registered query set it was not tuned on | other-ai | open | `scripts/probe-keyword-search.cjs` | Misses on an unseen query set fall; no rise on existing browser tests |
| W02 | Reconcile the department page builder with the published department pages | other-ai | open | `scripts/build-department-pages.py` | Builder output equals the committed pages; department browser tests pass |
| W04 | Independent review of statistical methods and interpretations | human | open | `duty-to-accommodate/METHODOLOGY.md` | Written review with findings resolved or recorded |
| W05 | Independent legal review of the recourse guidance | human | open | `recourse/index.html` | Written review by a qualified person |
| W06 | Manual accessibility and usability testing (screen reader, keyboard, zoom) | human | open | `duty-to-accommodate/ACCESSIBILITY-REVIEW.md`; `.github/workflows/site-accessibility.yml` | Test notes per page; automated axe checks stay green |
| W07 | Send the figure-error reports to NRC and Treasury Board | human | open | `docs/publisher-error-reports-draft-2026-11-30.md` | Publisher reply recorded |
| W08 | Correct the source register flags. Generated comparison: 142 entries flagged 'not used in analysis' are used or built from by the site; 50 flagged 'used' have hosted copies no page or build script reads (leads to check). GC-0331 to GC-0339 and GC-0341 point to the report index, not the reports | claude-code | open | `docs/register-integration-blockers.md`; `data/register-gaps-manifest.json`; `docs/site-inventory.json` | Register entries that a page uses (per site-inventory.json) are marked used; annual-report entries point to report pages |
| W12 | 2025 staffing survey by Indigenous subgroup and by type of disability (GC-0166, GC-0167): the register says used in analysis, but no build script reads them (build-call-to-action-data.py reads the 2025 visible minority subgroup file only). Decide whether to add them | claude-code | open | `scripts/build-call-to-action-data.py`; `docs/site-inventory.json` | Values shown match the published files; English and French labels checked |
| W09 | Recover the 2014-15 to 2020-21 Treasury Board annual report tables | claude-code | blocked | `docs/ee-annual-report-flows-findings-2026-11-30.md`; `data/tbs-ee-annual-reports/sources.json` | Tables stored and checked English against French |
| W10 | Publisher-level verification of GC-0129 (staffing survey workbook) | claude-code | blocked | `docs/gc-0129-workbook-comparison-2026-11-30.md` | Checksum or row match against a file obtained from the publisher |
| W11 | 2023 staffing survey results by equity group (GC-0122 to GC-0125): only offered for download (register-copies.html); no page or build script uses them. The 2025 equivalents feed scripts/build-call-to-action-data.py | claude-code | done | `data/source-register-status.json`; `docs/site-inventory.json` | docs/site-inventory.json registerVsSite |
| W20 | Verify Treasury Board representation and subgroup pages against the site's data | claude-code | done | `docs/tbs-page-verification-findings-2026-11-30.md` | scripts/verify-tbs-pages.py |
| W21 | Verify the hires, promotions and separations series against the annual reports | claude-code | done | `docs/ee-annual-report-flows-findings-2026-11-30.md` | scripts/verify-ee-annual-report-flows.py |
| W22 | Archive and check the NRC employment equity report pages (GC-0420) | claude-code | done | `docs/nrc-report-findings-2026-11-30.md` | scripts/archive-user-saved-page.py |
| W23 | Check the large PSES originals against canada.ca every month | claude-code | done | `.github/workflows/pses-publisher-checksums.yml` | Workflow run: 37 of 37 match |

## Totals (generated)

- Pages: 341 (233 department profile, 83 page, 25 tool).
- Data files: 5166 (2785 feeds a build script, 2096 used by the site, 259 offered for download only, 23 held for fetching or checks, 3 unclear: a build script names a file of the same name).
- GitHub Actions workflows: 36.
- Source register (2026-11-29): 383 eligible entries; 382 hosted, 206 searchable, 117 used in analysis, 380 fully verified. "Searchable" and "used in analysis" are narrow technical flags (in the assistant catalogue; named by a build script); the per-file table below is the better guide to what the site actually uses.

## Source register vs what the site does (generated)

- The register says **not used in analysis**, but the site uses or builds from the files: 142 entries.
- The register says **used in analysis**, but no page or build script reads the entry's own hosted copies: 50 entries: GC-0027, GC-0034, GC-0042, GC-0043, GC-0044, GC-0045, GC-0046, GC-0055, GC-0067, GC-0068, GC-0069, GC-0071, GC-0072, GC-0073, GC-0076, GC-0077, GC-0079, GC-0084, GC-0148, GC-0149, GC-0150, GC-0152, GC-0153, GC-0154, GC-0155, GC-0156, GC-0157, GC-0158, GC-0159, GC-0160, GC-0161, GC-0162, GC-0163, GC-0164, GC-0165, GC-0166, GC-0167, GC-0267, GC-0268, GC-0275, GC-0276, GC-0280, GC-0282, GC-0346, GC-0347, GC-0348, GC-0350, GC-0351, GC-0354, GC-0355. This is a lead, not a defect: the code the register names (`registerAnalysisBy` in the JSON) may read another copy of the same data. Check that code before treating any of these as unused.

| What the site does with the entry's files | Entries |
|---|---|
| used by the site | 158 |
| offered for download only | 111 |
| large file on the pses-data branch | 60 |
| feeds a build script | 51 |
| unclear: a build script names a file of the same name | 2 |
| no hosted copy | 1 |

Per-entry detail: `registerVsSite` in `docs/site-inventory.json`.

## Section pages and tools (generated)

| Page | Kind | Title | Data files read |
|---|---|---|---|
| `404.html` | page | Page not found / Page introuvable / GC Equity · Équité-GC | 0 |
| `accessibility-inclusion/disability-data.html` | page | People with Disabilities in the Federal Public Service / Personnes en  | 0 |
| `accessibility-inclusion/duty-to-accommodate/accessibility.html` | page | New address / Nouvelle adresse | 0 |
| `accessibility-inclusion/duty-to-accommodate/evidence.html` | page | New address / Nouvelle adresse | 0 |
| `accessibility-inclusion/duty-to-accommodate/get-help.html` | page | New address / Nouvelle adresse | 0 |
| `accessibility-inclusion/duty-to-accommodate/index.html` | page | New address / Nouvelle adresse | 0 |
| `accessibility-inclusion/index.html` | page | Accessibility and inclusion / Accessibilité et inclusion / GC Equity | 2 |
| `auditor-general-of-canada-office-of-the/index.html` | page | Office of the Auditor General of Canada | 0 |
| `barrier-comparisons/index.html` | page | Compare workplace barriers / GC Equity | 0 |
| `branch-equity.html` | page | 2024 employee survey results by branch / GC Equity | 13 |
| `call-to-action.html` | page | Call to Action: commitments and results by organization / GC Equity | 12 |
| `canada-economic-development-quebec-regions/index.html` | page | Canada Economic Development for Quebec Regions | 0 |
| `career-development/index-fr.html` | page | Développement de carrière dans la fonction publique | 0 |
| `career-development/index.html` | page | Career Development in the Public Service | 0 |
| `civilian-review-and-complaints-commission-for-the-rcmp-royal-canadian-mounted-police/index.html` | page | Civilian Review and Complaints Commission for the RCMP (Royal Canadian | 0 |
| `commissioner-for-federal-judicial-affairs-canada-office-of-the/index.html` | page | Commissioner for Federal Judicial Affairs Canada (Office of the) / GC  | 0 |
| `commissioner-of-lobbying-of-canada-office-of-the/index.html` | page | Commissioner of Lobbying of Canada (Office of the) / GC Equity | 0 |
| `commissioner-of-official-languages-office-of-the/index.html` | page | Commissioner of Official Languages (Office of the) / GC Equity | 0 |
| `communities/black/index.html` | page | Black employees in the federal public service | 0 |
| `communities/filipino/index.html` | page | Filipino public servants in the federal public service / Fonctionnaire | 0 |
| `communities/indigenous/fr.html` | page | Fonctionnaires autochtones : données et obstacles | 0 |
| `communities/indigenous/index.html` | page | Indigenous Federal Public Servants: Representation and Workplace Exper | 0 |
| `companion-sites/index.html` | page | Websites and tools / GC Equity | 0 |
| `correctional-investigator-canada-the/index.html` | page | Correctional Investigator Canada (The) / GC Equity | 0 |
| `correctional-investigator-office-of-the/index.html` | page | Correctional Investigator (Office of the) / GC Equity | 0 |
| `data-catalogue.html` | page | Find and download public equity data / GC Equity | 75 |
| `data-coverage.html` | page | Data coverage and limitations / GC Equity | 4 |
| `departmental-plans-2026-27/index.html` | page | Term mentions in departmental plans, 2026–27 / GC Equity | 11 |
| `dfo-equity.html` | page | Equity at DFO / Équité au MPO | 0 |
| `dfo/index.html` | page | Equity at DFO / Équité au MPO | 35 |
| `dnd/index.html` | page | Equity at National Defence / Équité au MDN | 15 |
| `duty-to-accommodate/accessibility.html` | page | Accessibility and plain-language statement / Duty to Accommodate | 0 |
| `duty-to-accommodate/evidence.html` | page | DTA Evidence Library / Bibliothèque des données sur l'obligation d'ada | 0 |
| `duty-to-accommodate/get-help.html` | page | Workplace accommodation guidance has moved | 0 |
| `duty-to-accommodate/index.html` | page | Workplace accommodation: evidence and employee guidance | 0 |
| `equity-history/employee-networks/historical-research/index.html` | page | History of Employee Advocacy / GC Equity | 0 |
| `equity-history/employee-networks/index.html` | page | History of Employee Advocacy in the Federal Public Service / GC Equity | 0 |
| `equity-history/employee-networks/support-tracker/index.html` | page | Employee Network Support and Accountability Tracker, 2024 to 2026 / Su | 0 |
| `equity-history/index.html` | page | From Exclusion to Accountability / De l'exclusion à la responsabilisat | 0 |
| `equity.html` | page | Equity across the public service / GC Equity | 11 |
| `evidence-review.html` | page | Evidence quality review: 50 checks / GC Equity | 1 |
| `explorer.html` | page | Public Service Equity Data Explorer · GC-Equity / Équité-GC | 11 |
| `finance-canada-department-of/index.html` | page | Department of Finance Canada | 0 |
| `fswep-browser.html` | page | FSWEP public referral requests / GC Equity | 12 |
| `index.html` | page | GC Equity / Federal public service equity data | 33 |
| `information-commissioner-office-of-the/index.html` | page | Office of the Information Commissioner of Canada | 0 |
| `intelligence-commissioner-office-of-the/index.html` | page | Intelligence Commissioner (Office of the) / GC Equity | 0 |
| `international-joint-commission-canadian-section/index.html` | page | International Joint Commission | 0 |
| `isc/equity-explorer/index.html` | page | Equity at Indigenous Services Canada / Équité à SAC | 4 |
| `isc/index.html` | page | Equity at ISC / Équité à SAC | 11 |
| `isc/racialized-employees/index.html` | page | Racialized employees at ISC / ARAN | 0 |
| `justice-canada-department-of/index.html` | page | Department of Justice Canada | 0 |
| `national-battlefields-commission/index.html` | page | National Battlefields Commission / GC Equity | 0 |
| `natural-sciences-and-engineering-research-canada/index.html` | page | Natural Sciences and Engineering Research Council of Canada | 0 |
| `official-employer-publications/index.html` | page | Official employer publications / Publications officielles des employeu | 2 |
| `organizations.html` | page | Federal organization directory / GC Equity · Équité-GC | 13 |
| `privacy-commissioner-of-canada-office-of-the/index.html` | page | Office of the Privacy Commissioner of Canada | 0 |
| `procurement-ombud-office-of-the/index.html` | page | Procurement Ombud (Office of the) / GC Equity | 0 |
| `public-sector-integrity-commissioner-of-canada-office-of-the/index.html` | page | Public Sector Integrity Commissioner of Canada (Office of the) / GC Eq | 0 |
| `racialized-executives/index.html` | page | Racialized Executives Network / Réseau des cadres racialisés | 0 |
| `racism-hazard-prevention/index-fr.html` | page | Le racisme et la discrimination comme risques professionnels / GC Equi | 0 |
| `racism-hazard-prevention/index.html` | page | Racism and discrimination as workplace hazards / GC Equity | 0 |
| `recourse/cases/index.html` | page | Decision library / Public service recourse | 1 |
| `recourse/cases/static.html` | page | Static decision library / Bibliothèque des décisions | 0 |
| `recourse/companion/index.html` | page | Recourse Assistant / Assistant aux recours | 1 |
| `recourse/fr/index.html` | page | Recours dans la fonction publique / Trouver de l’aide | 0 |
| `recourse/index.html` | page | Public service recourse / Know your options | 4 |
| `register-copies.html` | page | Copies of public source register entries / GC Equity | 269 |
| `reports.html` | page | Employment equity reports / GC Equity | 128 |
| `resource-library/index.html` | page | Resource library / GC Equity | 0 |
| `source-access.html` | page | Download full public data files / GC Equity | 17 |
| `source-table.html` | page | Public source table / GC Equity | 4 |
| `sources.html` | page | GC Equity: data sources / Équité-GC : sources des données | 16 |
| `staffing.html` | page | Hiring and staffing data from the Public Service Commission / GC Equit | 13 |
| `superintendent-of-financial-institutions-canada-office-of-the/index.html` | page | Superintendent of Financial Institutions Canada (Office of the) / GC E | 0 |
| `survey-file-browser.html` | page | Read and search data files / GC Equity | 41 |
| `systemic-change/accommodation-delivery-observatory/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/barrier-breaker/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/commitments-tracker/index.html` | tool | Commitments and accountability tracker / GC Equity | 2 |
| `systemic-change/decision-equity-check/index.html` | tool | Decision equity check / GC Equity | 2 |
| `systemic-change/department-evidence-explorer/index.html` | tool | Department evidence explorer / GC Equity | 19 |
| `systemic-change/discretion-navigator/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/equitable-staffing-lab/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/equity-impact-simulator/index.html` | tool | Equity impact simulator / GC Equity | 2 |
| `systemic-change/equity-under-austerity/index.html` | tool | Equity under austerity / GC Equity | 19 |
| `systemic-change/federal-equity-audit/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/federal-glass-ceiling/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/follow-equity-money/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/from-commitment-to-action/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/global-public-service-equity/index.html` | tool | Global public service equity observatory / GC Equity | 2 |
| `systemic-change/hr-process-toolkit/index.html` | tool | HR process review toolkit / GC Equity | 2 |
| `systemic-change/index.html` | page | Systemic change tools / GC Equity | 2 |
| `systemic-change/intersectionality-without-guesswork/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/invisible-work-project/index.html` | tool | The Invisible Work Project / GC Equity | 2 |
| `systemic-change/job-posting-barrier-scanner/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/managers-equity-toolkit/index.html` | tool | The Manager’s Equity Toolkit / GC Equity | 2 |
| `systemic-change/official-languages-equity/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/public-service-pay-gap-atlas/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/regional-career-opportunity-atlas/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/what-worked/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/who-gets-heard/index.html` | tool | Moved / GC Equity | 0 |
| `systemic-change/why-public-servants-leave/index.html` | tool | Moved / GC Equity | 0 |
| `website-directory/index.html` | page | Find equity information and tools / GC Equity | 0 |
| `where-data-agree-guide.html` | page | How to use Where the data agree / GC Equity | 11 |
| `where-data-agree.html` | page | Where the data agree / GC Equity | 13 |
| `women-femmes/index.html` | page | Women in the federal public service: intersectional barriers / Women p | 38 |
| `workbook-browser.html` | page | Archived source workbook / GC Equity | 2 |
| `youth-and-students/index.html` | page | Youth and students / GC Equity | 1 |

Department profiles: 233 pages built by `scripts/build-department-pages.py`; listed individually in `docs/site-inventory.json`.

## Data files by folder (generated)

| Folder | Files | Used by the site | Feeds a build script | Unclear (same file name) | Offered for download only | Held for fetching or checks | Not referenced |
|---|---|---|---|---|---|---|---|
| `assets` | 25 | 25 | 0 | 0 | 0 | 0 | 0 |
| `assets/branch-q65-gaps` | 7 | 7 | 0 | 0 | 0 | 0 | 0 |
| `assets/department-group-trends` | 70 | 70 | 0 | 0 | 0 | 0 | 0 |
| `assets/department-key-findings` | 10 | 0 | 10 | 0 | 0 | 0 | 0 |
| `assets/department-survey-trends` | 70 | 70 | 0 | 0 | 0 | 0 | 0 |
| `data` | 29 | 29 | 0 | 0 | 0 | 0 | 0 |
| `data/department-profiles` | 92 | 89 | 3 | 0 | 0 | 0 | 0 |
| `data/ee-reports` | 12 | 10 | 2 | 0 | 0 | 0 | 0 |
| `data/employer-equity-sources-2026-11` | 44 | 44 | 0 | 0 | 0 | 0 | 0 |
| `data/october-2026` | 12 | 11 | 1 | 0 | 0 | 0 | 0 |
| `data/october-source-recovery` | 6 | 0 | 6 | 0 | 0 | 0 | 0 |
| `data/open-canada-2026-11` | 208 | 153 | 55 | 0 | 0 | 0 | 0 |
| `data/psc` | 57 | 57 | 0 | 0 | 0 | 0 | 0 |
| `data/pses-2024-branches` | 67 | 67 | 0 | 0 | 0 | 0 | 0 |
| `data/public-source-archive-2026-11-24` | 20 | 0 | 20 | 0 | 0 | 0 | 0 |
| `data/qa` | 1 | 0 | 0 | 0 | 0 | 1 | 0 |
| `data/register-gaps-2026-11` | 268 | 0 | 7 | 2 | 259 | 0 | 0 |
| `data/restored` | 2957 | 276 | 2681 | 0 | 0 | 0 | 0 |
| `data/tbs-ee-annual-reports` | 10 | 0 | 0 | 1 | 0 | 9 | 0 |
| `data/tbs-source-pages-2026-11-30` | 13 | 0 | 0 | 0 | 0 | 13 | 0 |
| `dfo/data` | 100 | 100 | 0 | 0 | 0 | 0 | 0 |
| `dnd/data` | 813 | 813 | 0 | 0 | 0 | 0 | 0 |
| `isc/data` | 54 | 54 | 0 | 0 | 0 | 0 | 0 |
| `isc/equity-explorer` | 121 | 121 | 0 | 0 | 0 | 0 | 0 |
| `recourse/data` | 5 | 5 | 0 | 0 | 0 | 0 | 0 |
| `women-femmes/data` | 95 | 95 | 0 | 0 | 0 | 0 | 0 |

"Not referenced" means no page, shared script, build script or workflow names the file or its folder. That is
a lead, not a verdict: check the file before treating it as unused.

## Workflows (generated)

| Workflow | Started by |
|---|---|
| `.github/workflows/archive-pses-documentation.yml` Archive original PSES supporting workbooks | workflow_dispatch |
| `.github/workflows/branch-q65-gaps.yml` Refresh published Q65 branch comparisons | push |
| `.github/workflows/browser-smoke.yml` GC Equity desktop and mobile smoke | pull_request, workflow_dispatch, workflow_run |
| `.github/workflows/chart-explorer.yml` Consolidated chart explorer verification | push |
| `.github/workflows/companion-live-browser.yml` Companion sites live browser audit | workflow_dispatch |
| `.github/workflows/consolidate-equity-sites.yml` Consolidate equity sites | workflow_dispatch |
| `.github/workflows/consolidated-navigation-check.yml` Consolidated navigation and branch browser checks | workflow_dispatch |
| `.github/workflows/data-assistant.yml` Guided dataset assistant | pull_request |
| `.github/workflows/department-assistant-sources.yml` Department assistants against original survey rows | schedule, workflow_dispatch |
| `.github/workflows/fetch-ee-annual-reports.yml` Fetch Treasury Board employment equity annual reports | workflow_dispatch |
| `.github/workflows/fetch-large-sources.yml` Fetch large open.canada.ca files | push |
| `.github/workflows/fetch-register-gaps.yml` Fetch public source register gaps | workflow_dispatch |
| `.github/workflows/fswep-browser-check.yml` GC Equity FSWEP browser verification | workflow_dispatch |
| `.github/workflows/inventory-large-sources.yml` Inventory large open.canada.ca files | workflow_dispatch |
| `.github/workflows/link-check.yml` Weekly link check | workflow_dispatch |
| `.github/workflows/local-equity-ai-tests.yml` Built-in equity tools regression tests | pull_request, push |
| `.github/workflows/local-equity-ai.yml` Refresh built-in equity evidence | push |
| `.github/workflows/partition-large-sources.yml` Split large open.canada.ca files into small parts | workflow_dispatch |
| `.github/workflows/pses-explorer.yml` Department PSES explorer verification | push |
| `.github/workflows/pses-partition-integrity.yml` Verify large survey partitions | workflow_dispatch |
| `.github/workflows/pses-publisher-checksums.yml` Verify PSES originals against the publisher | push, workflow_dispatch |
| `.github/workflows/recover-historical-workbooks.yml` Recover verified historical survey workbooks | workflow_dispatch |
| `.github/workflows/recover-october-sources.yml` Recover October public source documents | workflow_dispatch |
| `.github/workflows/recover-remaining-publisher-sources.yml` Recover remaining approved publisher source files | workflow_dispatch |
| `.github/workflows/refresh-fswep-2026-11.yml` Refresh November 2026 public PSC FSWEP source | workflow_dispatch |
| `.github/workflows/refresh-profile-publications.yml` Refresh employer publication routes | workflow_dispatch |
| `.github/workflows/refresh-website-directory.yml` Refresh master website directory | workflow_dispatch |
| `.github/workflows/restore-verified-source-files.yml` Restore verified GC Equity source tables | workflow_dispatch |
| `.github/workflows/shared-site-format.yml` Standardize shared website format | push |
| `.github/workflows/site-accessibility.yml` Site-wide accessibility check | pull_request, schedule, workflow_dispatch |
| `.github/workflows/site-validate.yml` GC Equity site validation | pull_request, workflow_dispatch, workflow_run |
| `.github/workflows/source-catalogue-access.yml` Source catalogue access tests | workflow_dispatch, workflow_run |
| `.github/workflows/source-check.yml` Weekly check of official sources | workflow_dispatch |
| `.github/workflows/survey-options.yml` Clear survey questions and staffing explorer | push |
| `.github/workflows/update-source-checksums.yml` Refresh hosted source checksums | workflow_dispatch |
| `.github/workflows/verify-public-deployment.yml` Verify public website deployment | workflow_dispatch |

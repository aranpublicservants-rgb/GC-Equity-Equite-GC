# Route and capability consolidation plan

Snapshot `7787ca149f83bb0f556045c8e2c0a4740626c987`, 2026-11-30. [Static inventory](route-consolidation-inventory-2026-11-30.json) lists all 345 tracked HTML paths in main, all 309 current directory entries, all 247 organization registry rows, 129 literal GitHub Pages link occurrences on the home page, companion guide, resource library and website directory, and exact duplicate blob IDs. It is not a live crawl or a full inventory of dynamic/external publisher links or subpages in other repositories. Use the existing project scanner, baseline repository manifest and link checks for those.

Link references were extracted from `5e6af47b7d9161eb97ae7e784dea8e6c10246b90`. 26 normalized destinations recur among these pages (exact repeated links and intentional entry points are both included). Review labels and context before removing any occurrence.

## Current counts

- 345 tracked HTML files, including legacy and nonvisitor pages.
- 309 listed routes (239 department-category entries and 15 direct views).
- 247 organization registry rows, not distinct websites.
- Ten visible repositories: GC Equity, two independent sites (ARAN and professional profile), seven verified legacy root redirects.
- 4 groups of identical HTML blobs. Equal bytes do not authorize deletion.

## Consolidation candidates — investigate before retiring any page

| ID | Existing paths | Proposed canonical organization and safeguards |
|---|---|---|
| C-01 | Home; equity.html; website-directory/; companion-sites/; resource-library/ | Home = three entry points; directory = searchable index; guide = descriptions; resources secondary. equity.html already redirects to index.html#equity-data but remains listed. |
| C-02 | sources.html; data-catalogue.html; source-access.html; reports.html; official-employer-publications/; data-coverage.html; register-copies.html; source-table.html; survey-file-browser.html; workbook-browser.html; evidence-review.html | One sources/downloads entry with subviews. Preserve methodology, metadata, file search, employer reports, raw/workbook access and QA separately within it. |
| C-03 | organizations.html; organization profiles; systemic-change/department-evidence-explorer/ and six lens URLs; branch-equity.html; isc/equity-explorer/; isc/racialized-employees/ | One employer profile; cross-employer tools remain distinct, preserve specialized ISC evidence. Compare actual controls/coverage. W-003 owner must coordinate; no regeneration or retirement before parity. |
| C-04 | explorer.html; homepage public data; barrier-comparisons/; where-data-agree.html; where-data-agree-guide.html; staffing.html | One comparisons pathway. Preserve distinct survey, conditional-question, cross-source and staffing analyses. Contextual guide rather than redundant entry. |
| C-05 | call-to-action.html; systemic-change/commitments-tracker/; departmental-plans-2026-27/; official-employer-publications/; equity-history/employee-networks/support-tracker/ | Accountability pathway with distinct commitments, plans, reports and network support. Do not equate promises with results. |
| C-06 | accessibility-inclusion/; accessibility-inclusion/disability-data.html; duty-to-accommodate/; duty-to-accommodate/evidence.html; duty-to-accommodate/accessibility.html; nested legacy DTA URLs | Disability group evidence vs systemic accessibility vs employee accommodation guidance. Avoid copying data; preserve audit findings, legal guidance and legacy paths. **Done 2026-12-02 (W-022):** overview and statement merged into duty-to-accommodate/ (#accessibility, #about-page); old URLs redirect. Disability data unchanged. |
| C-07 | recourse/; recourse/companion/; recourse/cases/; recourse/cases/static.html; recourse/fr/; ARAN legacy links | Single recourse pathway with assistant and decision search. Static fallback and language routes preserved. W-004 independent review required. |
| C-08 | equity-history/; equity-history/employee-networks/; equity-history/employee-networks/support-tracker/; equity-history/employee-networks/historical-research/ | History parent, advocacy history nested, tracker distinct. Historical research already redirects with anchor mapping. |
| C-09 | youth-and-students/; youth/; fswep-browser.html | Youth canonical; referral browser nested, student referrals not hires. youth/ already redirects. |
| C-10 | systemic-change/barrier-breaker/; discretion-navigator/; follow-equity-money/; from-commitment-to-action/; accommodation-delivery-observatory/ (under systemic-change/) | Verified redirects to HR toolkit #barriers, commitments tracker and accommodation lens. Already consolidated; keep bookmarks, remove active duplicate listings. |
| C-11 | Seven legacy repository roots; ARAN; independent professional profile; Filipino and Racialized Executive Network retained routes | Seven verified redirects, not seven active sites. Preserve independent sites and intentionally excluded routes. New group hubs assigned to other AI. |
| C-12 | French variants; #anchor links; ?lens= and other filtered views | One logical capability with language variants and direct views. Keep bilingual and accessible fallback, bookmarks and filters. |

## Verified legacy roots

| Legacy address | Destination |
|---|---|
| https://aranpublicservants-rgb.github.io/isc-sac-equity-equite/ | https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/isc/equity-explorer/ |
| https://aranpublicservants-rgb.github.io/Indigenous-GC---GC-Autochtone/ | https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/communities/indigenous/ |
| https://aranpublicservants-rgb.github.io/Black-Public-Servants---Fonctionnaires-noirs/ | https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/communities/black/ |
| https://aranpublicservants-rgb.github.io/GC-Equity-History-Histoire-de-l-equite-au-GC/ | https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/equity-history/ |
| https://aranpublicservants-rgb.github.io/Accessibility-and-Inclusion-Accessibilit-et-inclusion/ | https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/accessibility-inclusion/disability-data.html |
| https://aranpublicservants-rgb.github.io/Filipino-Public-Servants-Fonctionnaires-Philippins/ | https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/communities/filipino/ |
| https://aranpublicservants-rgb.github.io/pses-2024-branch.html/ | https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/organizations.html |

## Work instructions

Claim one C-ID at a time. Confirm each current page, unique controls, outputs, language variants, source populations, downloads, accessibility and inbound links. Integrate unique features before reducing duplicate entry points. Keep old URLs with valid language, filter and fragment redirects; update menus, assistants, directory and sitemap. Verify actual functionality and deployment before marking complete. Do not delete underlying evidence, legal guidance, accessible fallbacks or independent sites. Existing W-003/W-004/W-009 owners remain unchanged. Candidate descriptions are proposals, not proof of feature equivalence.

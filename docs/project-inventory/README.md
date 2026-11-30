# Shared project inventory — GC Equity and related sites

Baseline: **14e3fce3a181f765fde99fc4bf03f558f1b5aae3**, observed 2026-11-30. This is the maintenance inventory, not visitor-facing content. Its facts are scoped to that commit (and recorded external repository tree IDs). It is not a live-browser certification.

## Start here before changing anything

- [Machine-readable baseline](snapshot.json): all 341 tracked HTML files, 310 directory routes, 247 registered organization profiles, source-register entries, repository inventory, capability map and work queue.
- [All tracked main files](main-files.tsv): paths, sizes and Git blob IDs at the baseline. For historical PSES partitions, use the separate `pses-data` branch and `docs/historical-pses-partition-inventory-2026-11-29.json`; do not count them twice.
- [Capability and work queue](work-queue.md): existing tools and only evidenced outstanding issues.
- [Current scan](../../scripts/scan-project-inventory.py): produces a new detailed HTML heading, control, script, link, route and source inventory for the checkout; the [inventory workflow](../../.github/workflows/project-inventory.yml) attaches the output to Actions runs. The baseline is never silently described as current after new changes.

## Repository scope

| Repository | Role |
|---|---|
| [GC Equity](https://github.com/aranpublicservants-rgb/GC-Equity-Equite-GC) | Primary platform; all department profiles and most tools integrated here |
| [aran-raar](https://github.com/aranpublicservants-rgb/aran-raar) | Independent employee network |
| [https-aranpublicservants-rgb.github.io-nadia-ferrara-ombuds-ombud-](https://github.com/aranpublicservants-rgb/https-aranpublicservants-rgb.github.io-nadia-ferrara-ombuds-ombud-) | Independent professional profile (not an official Ombuds service) |
| [isc-sac-equity-equite](https://github.com/aranpublicservants-rgb/isc-sac-equity-equite) | Legacy ISC Equity Explorer → https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/isc/equity-explorer/ |
| [Indigenous-GC---GC-Autochtone](https://github.com/aranpublicservants-rgb/Indigenous-GC---GC-Autochtone) | Legacy Indigenous public servants → https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/communities/indigenous/ |
| [Black-Public-Servants---Fonctionnaires-noirs](https://github.com/aranpublicservants-rgb/Black-Public-Servants---Fonctionnaires-noirs) | Legacy Black public servants → https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/communities/black/ |
| [GC-Equity-History-Histoire-de-l-equite-au-GC](https://github.com/aranpublicservants-rgb/GC-Equity-History-Histoire-de-l-equite-au-GC) | Legacy equity history → https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/equity-history/ |
| [Accessibility-and-Inclusion-Accessibilit-et-inclusion](https://github.com/aranpublicservants-rgb/Accessibility-and-Inclusion-Accessibilit-et-inclusion) | Legacy accessibility and accommodation → https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/accessibility-inclusion/disability-data.html |
| [Filipino-Public-Servants-Fonctionnaires-Philippins](https://github.com/aranpublicservants-rgb/Filipino-Public-Servants-Fonctionnaires-Philippins) | Legacy Filipino employee resource; destination excluded from active navigation → https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/communities/filipino/ |
| [pses-2024-branch.html](https://github.com/aranpublicservants-rgb/pses-2024-branch.html) | Legacy branch explorer → https://aranpublicservants-rgb.github.io/GC-Equity-Equite-GC/organizations.html |

The Racialized Executive Network resource is retained at a separate route inside the GC Equity repository and intentionally excluded from its shared navigation; this is not a separate repository. Filipino resource remains at its legacy destination, excluded from active navigation. ARAN has its own bilingual network homepages, bilingual lessons-learned working documents and seven legacy redirect pages; see snapshot.

## Baseline counts

| Measure | Count |
|---|---:|
| Accessible repositories | 10 |
| Main tracked files | 5949 |
| Main tracked HTML files | 341 |
| Directory route entries | 310 |
| Registered organization routes | 247 |
| Canonical organization profiles | 236 |
| Organization redirects | 11 |
| Historical survey organizations | 70 |
| Branch data index organizations | 66 |
| Source-register entries | 538 |

These categories overlap. A route is not a distinct website, a file is not proof of integration, and a declared section is not evidence completeness. Verify current counts from the source files, not this historical baseline. Source-register classifications are heuristic and can miss existing analyses.

## Rules for both maintenance sessions

1. Read this inventory, the current `main` commit, open pull requests, and the relevant page/build/test files before starting. Check the current source register and search results; do not infer missing functionality from labels.
2. Claim an unassigned work item in this queue or open a scoped PR; record its owner, capability ID, exact defect, existing implementation, intended files, and acceptance tests. Do not start work another session owns without explicit coordination.
3. Prefer adding missing evidence to an existing interface over new pages. Preserve both languages, source populations, reporting periods and suppression. No paid services.
4. Verify actual behavior and data. Report code presence, static checks, browser checks, publisher verification and human review separately. Do not mark a task complete based solely on a queued job or unmerged PR.
5. After each completed change, update the capability or work record in the same PR with commit, test links, deployment status, and what still remains. Refresh the current scan; do not overwrite the baseline or a concurrent session’s work.
6. A new proposed capability must cite the existing nearest capability and the demonstrated gap. “More data”, “improve UX”, or an unintegrated register flag alone is not a work item.

## Limits

All tracked HTML paths and repository trees were inventoried, but not all dynamic controls or datasets have been manually reviewed. The structured capability map identifies major existing functions; the scan exposes static headings, controls and dependencies to facilitate incremental inspection. Unknown and unlisted paths must be inspected rather than declared broken or retired. No live browser certification or data/legal audit is implied. Missing referenced paths in the curated map at baseline: none. Separate source-data branch tree was observed as 4fb600a96c8985976cb3630b7fc86be3ed9ece2e with 2,455 blobs; it is not part of the main file manifest.

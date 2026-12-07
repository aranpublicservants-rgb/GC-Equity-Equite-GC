# Priority PR integration, December 7, 2026

Current base: `6caae173cedef24030d4cb093f2ac0f5b789b211`, including the verified #224, #290 and #293 merges. PR #254 carries the remaining overlapping changes. Merge only after the exact combined candidate passes its required checks and main is unchanged. Record the candidate tree and check links in the PR. Verify public deployment separately.

| Original PR | Preserved work |
|---|---|
| #254 | Department overview with separate representation, PSES and staffing measures; branch context and CSV; plain source-field labels; indexed trend requests |
| #255 | One shared header, with the workspace's search and evidence tools retained |
| #225 | Group links, phone table wrapping, displayed-cell CSVs with separate source notes, descriptive source links |
| #219 | Exact acronym search and Enter selection, phone survey columns, history route and query-preserving DFO redirect |
| #220 | ISC group captions, open charts, 2021 staffing extracts, separate Black, not-Black and all-respondent comparisons |
| #221 | Black hub comparison labels, chart dividers, downloads and shared controls |
| #222 | Group hub displayed-results downloads, shareable selections, optional-source handling and existing search scoring |
| #226 | French Indigenous interactive tools and exports using the English data objects; current French static evidence retained |

## Source verification

The new ISC extracts contain 1,344 visible-minority rows and 1,352 disability rows. An independent row-by-row comparison checked question code, official English and French wording, both group labels, both response labels, weighted share, weighted number and publication status against the retained source files. Both files identify only Indigenous Services Canada / Services aux Autochtones Canada. All nonblank weighted shares are in [0, 1]. Whitespace-only published cells remain blank in the extracts. No Black subgroup is fabricated.

| Retained file | SHA-256 |
|---|---|
| isc/data/source-f5061dc91470.csv.gz | 21382111646fcab7ea130430474621242c04fe54452605959699fa0209ece366 |
| isc/data/source-d42ff91ccded.csv.gz | c84f2f9c92412773bafeca084e591189dc308a7dd78b81f056758e6f1f43ae30 |

The [2021 staffing survey dataset](https://open.canada.ca/data/en/dataset/9f9501f3-8188-4386-87ba-50730a979044) is linked beside the added tables. Original weighted shares remain in the full CSV; displayed percentages are rounded to one decimal.

Acronyms were checked against the [English department directory](https://www.canada.ca/en/government/dept.html), [French department directory](https://www.canada.ca/fr/gouvernement/min.html) and [institution list](https://design.canada.ca/specifications/usage-canadaca-design/institutions-list.html). Name variants for the National Film Board, NSERC, OAG, OPC and RCMP were matched to their official directory rows. Supplementary publisher sources confirm [CST](https://www.cse-cst.gc.ca/fr/carrieres), [CSE](https://www.cse-cst.gc.ca/en), [REC](https://cer-rec.gc.ca/fr/regie/coordonnees/), [PCA](https://www.canada.ca/en/environment-climate-change/corporate/transparency/briefing-materials/departmental-overview/chapter-2.html), [APC](https://parcs.canada.ca/agence-agency/dp-pd/infosource/appendice-1-appendix) and [RCM](https://www.mint.ca/en-us/masters-club/terms-and-conditions). CAF was removed from the proposed DND acronym list because it names a different population.

The official French strategy is [Unis dans la diversité : une voie vers la réconciliation](https://www.canada.ca/fr/gouvernement/fonctionpublique/mieux-etre-inclusion-diversite-fonction-publique/diversite-equite-matiere-emploi/cercle-savoir/unis-diversite.html). The site groups survey questions into its own five workplace experience themes. Their figures and assignments are unchanged; those themes are not presented as the official strategy's published objectives.

## Preservation and checks

Keep the organization registry and disabled legacy builder identical to the current base. The separate acronym file avoids rebuilding department pages. Department labels use the scoped, idempotent comparison-link updater.

Keep source values, suppressions, specialized controls, old routes and current-source links. French fallback content comes from current main, including its newer survey workbook links. Keep the original public-history fragment as an alias. The Black hub's removed local theme and text buttons have equivalent shared controls; unique language handlers remain available to the shared switch.

Local source, syntax, department, bilingual and idempotence checks have passed during integration. Full site validation passed on the combined tree; hosted combined browser checks are pending. Local Chromium is unavailable; do not describe hosted renders as local tests. No human screen-reader certification is claimed.

## Combined browser findings under repair

The first combined hosted run exposed interactions between otherwise separate changes. Keep the original workforce table before the added multi-source overview. Respect specialist profile tools and the ISC Black page menu when placing the chart explorer. Keep the introductory scope paragraph before the explorer. Restore the French staffing bookmark after dynamic tables exist. Keep the homepage assistant pinned on phones. Wrap shared header controls at narrow widths and enlarged text. Make Indigenous survey table scroll regions keyboard reachable and keep the static fallback links separate from the single interactive page menu.

The ISC reading-flow preservation test compares every pre-existing table, control, source link and section with the baseline, while separately requiring the new 2021 section and retaining the existing seven exact CSV comparisons. The Black divider test requires exactly one red 2px chart edge across the figure and its parent; the strict existing palette check is retained. These adjustments account for the additive source section and equivalent divider ownership. The remaining layout, keyboard, outline and accessibility assertions are unchanged. Fresh hosted checks are required after these repairs.

## Current-main verification follow-up

The reconciled candidate retains the original release and current-main catalogue work. The remaining four hosted failures were reviewed against their exact logs. The executive-table check now selects the original caption rather than also selecting the added overview tables. The branch test checks the new default comparison before selecting the original detailed source view for its unchanged cell and suppression checks. French fallback links are checked in their retained non-menu group. Initial bookmark restoration uses instant scrolling to avoid a smooth animation while the page assembles; the existing viewport requirement remains unchanged.

PR #291 is included with its history preserved. It accepts an already consolidated REN baseline only when the candidate page is byte-identical, and retains all rendered menu, section, divider and download checks. Its original five hosted checks passed; the combined candidate must pass fresh checks.

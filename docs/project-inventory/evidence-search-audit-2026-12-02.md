# Evidence and search audit, December 2, 2026

Baseline: `714a2a31d90f99b22c76067f4b99ffa7db9fad2d`. The [page inventory](evidence-search-audit-2026-12-02.csv) has one record per tracked HTML file. A source reference, a button, or a catalogue label does not prove that the right table or breakdown appears on the page.

## Coverage

- GC Equity: 347 HTML files. The scan classified 295 as visitor pages, 50 as redirects, one as an error page and one as independently managed. The navigation directory has 307 entries because it includes links to sections and filtered views.
- Catalogue: 463 datasets and extracts indexed. Of 236 visitor pages matched to the department registry, 118 had at least one catalogue entry with an explicit organization field and an exact organization-name match. Of those 236 profiles, 97 had an employee-experience candidate and 71 had a representation candidate. The remainder require reconciliation against additional source manifests, embedded records and verified aliases. These are candidate counts, not findings that data are absent.
- [Companion repository inventory](companion-evidence-search-audit-2026-12-02.csv): the GitHub connection returned nine repositories besides GC Equity. Their 25 tracked HTML files include 20 redirects, four ARAN pages over two languages, and one professional profile. Redirects retain their canonical destinations. The professional profile does not need survey tables or an equity finder.

## Changes in this pass

- A bilingual site guide in the shared header opens the existing GC Equity search from shell-linked pages. Search results link to original site pages. The assisted search option remains optional and runs in the browser. The homepage retains one pinned guide.
- Career development, duty to accommodate, racism and discrimination hazard prevention, and recourse now link to relevant published evidence inside the section where readers need it. The notes distinguish survey experiences, administrative results and findings from individual cases. These links do not replace source tables or change reporting populations.
- The Filipino page shows seven 2025 staffing survey measures and links to the full 844-row federal Filipino extract, retaining published response codes and question denominators.
- The Indigenous and disability pages now show eight 2025 staffing survey questions on staffing experiences. Filters preserve published organization and subgroup labels, with 2,188 Indigenous and 10,676 disability source rows for those questions. The original full source files remain linked.
- Youth and students links to the 2023 and 2025 staffing surveys by age group. Both links open the matching federal files. The age bands do not identify students.
- The four active ARAN pages use the same GC Equity guide rather than starting another search tool. The working draft links to published survey evidence separately from the contributions in that draft.

## Confirmed group evidence gaps

- Filipino employees: the published 2025 Staffing and Non-Partisanship Survey has a federal Filipino breakdown in GC-0165. It measures staffing experiences; it does not give a workforce representation denominator.
- Indigenous employees: GC-0166 publishes First Nations, Métis and Inuit staffing survey rows. These are separate from the aggregated Indigenous results. The new page tool covers eight relevant questions; the original download has the rest.
- Employees with disabilities: GC-0167 publishes staffing survey results by disability type. The new page tool places eight relevant questions beside the staffing evidence and links to the rest. It retains suppression as published.
- Youth and students: GC-0151 provides age breakdowns. Use published respondent age bands as labelled. Age is not a proxy for student employment status.

## Remaining evidence review

1. Group pages: reconcile PR #72 before claiming full parity. Check Women, Indigenous, Black, Racialized, Disability and Pride separately, and check the Filipino and student pages against their actual populations. Start with employee survey and staffing survey question coverage. Where a group has no published representation denominator, state that clearly and keep the survey data available. Do not use one identity grouping as a substitute for another.
2. Department pages: reconcile the exact catalogue matches with the original survey extracts, representation table, employer publications and the existing department selector. Check whether sources are visible through the current page controls and section links in both languages. Retain missing and suppressed cells as such.
3. Issue pages: map an evidence link to the reader’s question and the measure it can answer. Keep geography, organization, year, denominator and survey question intact. Do not add unrelated material to short pages, process guidance, redirects or archival records.
4. Search: preserve organization, survey, chronology and table filters, which operate on displayed results. Check which older standalone entry points duplicate the shared guide and redirect them only when the replacement covers their existing tasks in both languages.

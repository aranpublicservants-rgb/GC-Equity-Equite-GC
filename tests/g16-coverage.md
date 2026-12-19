# G16 statistical regression coverage
All 22 original specifications remain verbatim in fixtures/g16-base-cases.json. This candidate adds source/static-reader assertions. TC-23 through TC-30 are a separate assignment. No change to production or holds.

| Case | Executable coverage | Remaining |
| --- | --- | --- |
| 01, 03, 05 | Real pinned branch rows through production homepage helper in EN/FR | Live rendering and exports |
| 02 | Original workbook CSV, exact 72/72/0 fixture | Display and export |
| 04, 12 | Existing branch-anscount-states workflow has all-row gate and bilingual phone/desktop tests; reused, not duplicated | Additional downstream charts and live checks |
| 07, 21 | CBSA exact CSV 2024-25 and missing 2025-26 | Rendered FTE and download, other departments |
| 08, 20 | Original Black/Indigenous workbook rows, blanks; Indigenous bilingual variance note | Black authoritative page and companion provenance, no lift of H05 |
| 10 | WAGE bilingual note: two distinct series and denominator | Rendered page |
| 11 | Indigenous bilingual source variance and response-count note | All four authoritative rendered values including Q87 |
| 13, 17 | HICC bilingual headcount note, original embedded WFA series | DRR comparison, HICC census-vintage annotation and live checks |
| 15 | Bilingual advertisement source-note assertions | Staffing rendered UI |
| 18 | Health Canada reporting-break and IAAC population notes in both languages | Rendered page |
| 19 | CBSA bilingual benchmark and count-gap notes plus exact arithmetic | Rendered page |
| 06 | Q86 ANSWER1/Q87 POSITIVE mappings and exact national/suppressed accommodation download rows | Original national partition and actual rendered checks |
| 09 | Canonical SNPS18 builder, alternative extracts excluded from department-profile integration | Raw national count comparisons, live checks |
| 14 | Recompute both FTE editions and exact three-organization bridge from source CSVs | Rendered edition notes |
| 16 | Reconciled all 60 AR4D percentage rows against the 1,616-row, six-series Drive package; 20 French labels corrected, full keys unique, 30 key collisions without sex | Actual staffing/history display and download checks; do not label this series as counts |
| 22 | Current Black reader source, authoritative matching accommodation CSV and unchanged workbook difference | Full H05 companion PR #1189 and actual browser downloads; no hold lift |

The G16 job executes only new source/static-reader checks; the existing H04 browser workflow stays unchanged. Do not duplicate the browser job. A passing static check is not live publication certification or a substitute for rendered checks. If official source editions change, update fixtures with provenance rather than weakening assertions.

TC-16 clarification: the original test specification is preserved verbatim but its count-unit and 1,616-AR4D-row assumptions are contradicted by the archived publisher CSV and the derived P12-02 v2 sheet. The 60 AR4D percentage rows are a subset of the 1,616 total rows; the remaining 1,556 are other series. The exact comparison fixture records the corrected French labels and the scope. No source or reader values changed.

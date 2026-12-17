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
| 06, 09, 14, 16, 22 | Specifications retained only | Targeted executable coverage |

The G16 job executes only new source/static-reader checks; the existing H04 browser workflow stays unchanged. Do not duplicate the browser job. A passing static check is not live publication certification or a substitute for rendered checks. If official source editions change, update fixtures with provenance rather than weakening assertions.

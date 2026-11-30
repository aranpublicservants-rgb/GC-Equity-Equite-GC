# Treasury Board representation pages: verification findings (2026-11-30)

Source: ten canada.ca pages that a person saved from their browser (representation by department for
designated groups i/d/v, and the subgroup pages for Black employees and persons with disabilities; English and
French). Stored under `data/tbs-source-pages-2026-11-30/` as the page the browser rebuilt, not the server's bytes.
Reproduce with `python3 scripts/verify-tbs-pages.py` (writes `docs/tbs-page-verification-2026-11-30.json`).

## What matched (register GC-0342, GC-0343)

- Site JSON `data/tbs-departmental-representation-2017-2025.json` against the saved pages: 2,400 values each for
  the three representation groups and 1,740 for the Black subgroup, all equal (8,940 compared, 0 mismatches).
- Persons-with-disabilities subgroup page, 2024, against `docs/drive-originals/TBS_disability_subgroups_by_department_2024-original.csv`:
  944 of 944 cells equal.
- Indigenous subgroup page, 2025, against `docs/drive-originals/TBS_Indigenous_subgroups_by_department_2025-original.csv`:
  792 of 792 cells equal; every organization on the page is in the CSV and vice versa.
- English and French representation pages are identical in every table (27 of 27). Subgroup pages: 7 of 9 (Black)
  5 of 9 (disability) and 8 of 9 (Indigenous) tables identical.

## Differences between the English and French subgroup pages

| Page | Year | Organization | English | French | Reading |
|---|---|---|---|---|---|
| disability subgroups | 2025 | Veterans Affairs Canada, column 7 | 0.2 | 0,0 | 6 of 3,164 is 0.19%: English is right, French looks like a slip |
| disability subgroups | 2024 | Canadian Northern Economic Development Agency | 175 | footnote marker | the English page shows a number where French and the verified CSV have a suppression note |
| Black subgroups | 2023 | Patented Medicine Prices Review Board | footnote marker | 0 and 0,0 | suppressed in English, zero in French |
| disability subgroups | 2018 | Office of the Commissioner for Federal Judicial Affairs | footnote marker | 0 / 0,0 | same pattern |
| disability subgroups | 2019 | Office of the Commissioner of Lobbying | 0 / 0.0 | footnote marker | reverse pattern |
| Indigenous subgroups | 2023 | Canada Economic Development for Quebec Regions; Canadian Transportation Agency | footnote marker | 0 / 0,0 | suppressed in English, zero in French |
| Black subgroups | 2017 | (empty row) | empty English row | none | rendering artifact, no data |

Interpretation is limited: the site does not publish any of these cells, and the verified CSV already records the
175 as an annotated anomaly. These are publisher inconsistencies to report, not site errors. Nothing was corrected.

## Not covered

- A browser save is not server bytes, so this is not a checksum match against the publisher.

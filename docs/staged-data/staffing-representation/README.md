# Staffing and representation draft imports

Original staging base: `bc711f786837772816b67fa91a40fd82fb6341fd`. Reconciled December 6, 2026, against current main `35a0613a0c08cb6d05965824e44e292f7b5d57d1` after PR #257 landed. Source checks passed again.

## Batch 01

Five Drive CSVs are staged in `batch-01/`. Four contain the 2013-2014 representation, hiring, promotion and separation rows for women, Indigenous employees, racialized employees and employees with disabilities. The fifth contains the four designated groups in the 2019 executive table. There are 20 rows in total.

These files are draft inputs. No page renders them yet, and no source-register entry is changed to claim integration. The manifest supplies English and Canadian French titles, periods, populations, units, source notes and proposed existing page anchors. It records exact original Drive, staged-output and retained-source hashes. The verification record is limited to this batch. The five supplied CSVs use CRLF record endings, which Git's default whitespace check flags. They are stored with LF record endings. Direct parsed comparisons confirmed every header and data cell is unchanged; the checker verifies the canonical cell hash recorded from each original Drive CSV.

| File | Source | Proposed group-page placement |
| --- | --- | --- |
| ee13a-women-20261204.csv | GC-0330, Tables 5 and 7 | Women, careers and leadership |
| ee13a-indigenous-20261204.csv | GC-0330, Tables 5 and 7 | Indigenous employees, representation |
| ee13a-racialized-20261204.csv | GC-0330, Tables 5 and 7 | Racialized employees, representation |
| ee13a-disabilities-20261204.csv | GC-0330, Tables 5 and 7 | Disability data, representation |
| ee13d-executives-wfa-2019-20261204.csv | GC-0344, Sheet1 | Executive sections of those four group pages |

The four flow extracts also have a proposed placement in the existing Staffing volume section. All anchors have been checked for existence. This verifies the destinations, not their rendered integration. A department-page placement for the national executive comparator must say that it is national context.

Run `python scripts/check-staged-staffing-batch.py`. It compares 64 numerical output values with retained publisher workbooks, including eight explicitly calculated gaps; checks 45 corresponding source cells in the English and French 2013-2014 workbooks; and checks five source hashes, five output hashes, group labels, dates and destination anchors. Two temporary mutations confirmed that a changed headcount or calculated gap is rejected even after the output checksum is updated.

Local checks passed: `python scripts/check-staged-staffing-batch.py`, `python scripts/check-site.py` and `git diff --check`. The draft PR workflow repeats the source-cell check. No browser verification is claimed for table rendering because this batch does not implement page rendering.

## Scope corrections found during this import

The 2019 executive table is for the core public administration. The workbook has no printed date. The official resource filename identifies 2019; the PCO table independently identifies March 31, 2019 and the same group counts and percentages. The manifest records both sources. Do not label this as all federal employers or a particular department's result.

- [TBS executive dataset](https://open.canada.ca/data/en/dataset/73fe0c0f-cdf8-4932-b8a6-c32f4edd3cea)
- [PCO 28th annual report, executive representation table and notes 14-15](https://www.canada.ca/en/privy-council/corporate/transparency/annual-report-prime-minister-public-service/28th.html)
- [TBS 2013-2014 source](https://open.canada.ca/data/en/dataset/896e90b8-5e4e-4a90-8655-91ba53e1709a)

The supplied disability CSV has an accommodation route in its `destination_page` column. That cell is retained for provenance; the manifest overrides that route with `accessibility-inclusion/disability-data.html#representation`. Employment-equity data belong on the disability data page. Neither source has a Black or 2SLGBTQIA+ breakdown.

Historical source labels remain in the CSVs. The French visible-minority label comes from Table 7; its English label comes from Table 5. Those tables use different wording for the same designated group. The historical workforce availability estimates must remain distinct from later benchmarks. Table 5 provides its own promotion-coverage note. The executive gap is calculated from full source decimals, so it need not equal subtraction of the displayed rounded percentages.

## PSES branch discrepancy resolved

The current `pses-data` head is `4fb600a96c8985976cb3630b7fc86be3ed9ece2e`. A complete GitHub tree read and comparison with `data/pses-large-manifest.json` found all 2,405 listed CSV gzip partitions with matching stored sizes. There are no missing paths or size mismatches for those listed partitions.

| Collection | Manifest sources | CSV gzip partitions |
| --- | ---: | ---: |
| 2018 | 4 | 260 |
| 2019 | 5 | 334 |
| 2020 | 7 | 474 |
| 2022-2023 | 10 | 621 |
| 2024 | 11 | 716 |

See `pses-branch-check.json`. This check establishes repository presence against the existing manifest. It does not establish that every Drive source is included, re-download and hash all partitions, compare a separate Drive copy, or prove that every page uses them. Earlier decompression and hash audits are recorded separately in `docs/pses-partition-integrity-*.json`. Do not import duplicate PSES originals solely because the main branch lacks the large unsplit filenames.

## HRINFO finding

The retained `data/open-canada-2026-11/pses-2024/HRINFO.csv.gz` decodes as Windows-1252. It contains 90,045 rows for SURVEYR 2024 and 27 distinct BYCOND values. They describe executive and management categories, core administration or separate-agency coverage, organization size, mandate and three organization categories labelled RCP in the source. No BYCOND value identifies race, visible-minority status, sexual orientation or gender identity.

HRINFO is already used on `explorer.html`: its organization-size table offers the 18-row extract and the compressed original in both languages. Its absence as a group-specific table on Racialized or 2SLGBTQIA+ pages is not evidence of a missing group cut. Those pages could link to the general context, but HRINFO cannot supply group-specific or intersectional estimates. That would require another published source. The December 4 inspection note that described HRINFO as inaccessible is superseded by this actual file read.

## Remaining work

The user-reported 109 missing derived tables and 323 of 623 confirmed source files remain audit findings with their original scope. This batch does not independently certify those whole-inventory counts. The handoff folder contains CSV and HTML versions as well as other source families, so counting filenames alone would be misleading.

The women and disability 2023 staffing-survey placements still need their own source-cell and page checks. Current main already contains the relevant 2023 source cuts in the Staffing interface; that presence does not prove the two group pages use them. Later import batches cover the remaining TBS cuts, population counts, DRF, priority entitlements, job advertisements, applicants, staffing audits, specialized agencies, FSWEP and survey cuts. Preserve the Group 8 chart hold, suppression, separate response bases and existing spending exclusions.

Before publication, finish the page audits, reconcile overlapping pull requests against current main, render verified rows inline with direct downloads, and run the applicable bilingual desktop and mobile checks. PDFs and publications remain a separate review. No general-population datasets or spending tables are added by this import.

# Hires, promotions and separations: checked against Treasury Board's annual reports (2026-11-30)

The site already shows each employment equity group's share of hires, promotions and separations from 2016-17
to 2024-25 (the "Hiring, promotion and separation" view in `explorer.html`, and the women's series in
`women-femmes/data/csv/women-hires-promotions-separations.csv`). This note records where those numbers come from
and whether they match the publisher. Reproduce with `python3 scripts/verify-ee-annual-report-flows.py`.

## Source

*Employment Equity in the Public Service of Canada*, Treasury Board of Canada Secretariat, fetched from canada.ca
by `.github/workflows/fetch-ee-annual-reports.yml` into `data/tbs-ee-annual-reports/` (pages as served, with
SHA-256 in `sources.json`):

- 2024-25 report, tables 5-7: hires, promotions and separations for all employees, women, Indigenous Peoples,
  persons with disabilities, members of visible minorities and Black employees, 2016-17 to 2024-25.
- 2022-23 report: the same series to 2022-23.
- 2021-22 and 2023-24 reports were also stored; they do not carry these tables.

## Results

| Check | Values compared | Differences |
|---|---|---|
| Explorer series vs the 2024-25 report | 162 | 0 |
| Women's CSV vs the 2024-25 report | 54 | 0 |
| 2024-25 report, English vs French | 297 | 0 |

## Revisions by the publisher

Between the 2022-23 and the 2024-25 reports, Treasury Board revised only the Black employees' figures for 2016-17:

| | 2022-23 report | 2024-25 report |
|---|---|---|
| Hires | 456 (2.8%) | 433 (2.7%) |
| Promotions | 470 (2.7%) | 460 (2.6%) |
| Separations | 357 (2.9%) | 344 (2.8%) |

The site uses the later figures. No other value from 2016-17 to 2022-23 changed.

## Not covered

- Reports for 2014-15 to 2020-21 are no longer linked from canada.ca, and the Library and Archives Canada copy of
  the index did not link them either. The 2013-14 tables are held separately
  (`data/open-canada-2026-11/tbs-ee-annual-report-2013-2014/`) but cover a different population (Financial
  Administration Act), so they are not joined to the 2016-17 series.

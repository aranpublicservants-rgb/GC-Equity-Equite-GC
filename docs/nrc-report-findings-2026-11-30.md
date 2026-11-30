# NRC employment equity annual reports: findings from the saved pages (2026-11-30)

Source: the ten report pages (2020-21 to 2024-25, English and French) that a person saved from their browser,
because the publisher's security check blocks automated retrieval. They are archived as page snapshots for
register entry GC-0420 (see `data/register-gaps-manifest.json` and `docs/user-saved-snapshots-GC-0420.json`).
Each stored page is the page as the browser rebuilt it, not the server's original bytes.

Method: every table was compared between the English and the French page, and each percentage was checked
against its own counts (percentage = count / total, rounded half up to one decimal). Nothing was changed or
corrected in the stored pages.

## Result in one line

All 22 tables agree between languages for 2023-24 and 2024-25 and all 15 for 2021-22. Three English figures
disagree with the French page and with the arithmetic of their own counts; the French figure is right each time.

## Three English figures that conflict with their own counts

| Report | Table | Row | English page | French page | Counts | Arithmetic |
|---|---|---|---|---|---|---|
| 2020-21 | 15 (salary bands) | $60,000-$69,999, women % | 69.9 | 66,9 | 275 of 411 | 66.9 |
| 2022-23 | 10 (racialized persons, separations) | NRC representation % | 13.7 | 23,7 | 99 of 418 | 23.7 |
| 2022-23 | 15 (salary bands) | $80,000-$89,999, racialized persons % | 23.0 | 22,3 | 138 of 619 | 22.3 |

Each looks like a digit slip on the English page. Worth reporting to NRC; the French page should be used for
these three values until they respond.

## One typographical glitch on a French page

- 2022-23, table 3, "Personnel intermediaire de la vente et des services": the French page prints `60,.0`
  where the English page prints `60.0`. Same value, malformed text.

## One observation that is not explained

- 2024-25, table 22 (salary bands): the Indigenous Peoples counts and percentages do not reconcile in six
  salary bands (for example 16 of 405 is published as 7.1%, not 4.0%). It is identical in the English and French
  pages, so it is either how NRC computes that column or an error in NRC's source data. No conclusion is drawn.
  The other groups in the same table reconcile.

## Limits

- The check covers tables shaped as label, total, then count and percentage pairs, plus the English/French
  comparison of every table. It cannot find an error that is the same in both languages and not a percentage of
  its own counts.
- Two further percentages differ from their counts by 0.1 or less (consistent with the publisher's rounding);
  they are counted in the report and not listed.
- Reporting to NRC has not been done.

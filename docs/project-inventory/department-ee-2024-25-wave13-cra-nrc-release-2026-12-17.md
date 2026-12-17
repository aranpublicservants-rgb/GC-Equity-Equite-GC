# Wave 13, part A: 2024-2025 employment equity tables for CRA and NRC

Baseline: `9432c1f930451e63e1fd4148c1707121cf7e70dc`. Source package: Wave 13 manifest and folder prepared by Gemini (Drive). No research was repeated. Both reports are added to the same builder and manifest as Wave 12 (`data/department-ee-2024-25/`).

| Employer | Register | Tables (EN and FR) | Page sections | Tables on page before / after |
| --- | --- | --- | --- | --- |
| Canada Revenue Agency | none | 17 | Who works: 1.1 to 1.5, 2.1 to 2.5, 3.1, 4.1, 4.2, 6. Hiring: 5.1, 5.2, 5.3 | 26 / 60 |
| National Research Council Canada | GC-0420 | 22 | Who works: 1a to 1d, 2, 10, 11. Hiring: 3 to 9 (with 3a to 6b) | 22 / 66 |

What changed:

- CRA: English and French CSVs from Appendix A of the Employment Equity, Diversity and Inclusion annual report 2024-2025. The English original is the copy already stored in `data/ee-reports/` (no duplicate). The French PDF was not stored before and is now in `data/department-ee-2024-25/cra/original/`.
- NRC: English and French CSVs taken directly from the stored GC-0420 web page snapshots in `data/register-gaps-2026-11/` (no new copies). The plain-text extracts separate table cells so each published number can be checked on its own.
- The package had replaced the CRA report's "Suppressed" with "Not published", its dashes with "Not applicable", and NRC's "SUPP" with "Not published". The CSVs now show what the reports print. NRC's en dash (negative numbers) and em dash (no data) are shown as hyphens, with a note.
- NRC: the "Reports and original files" list in All datasets no longer repeats the two 2024-2025 snapshot links, because the new block now links them (the list builder skips files already linked on the page). Both files are still downloadable from the page.
- NRC rounding notes: the English report writes "one decimal place" and the French "1re décimale"; GC Equity added [1] to the English note, and the block's introduction says so.
- Percent signs appear only where the CRA report prints them (Tables 3.1 and 6); elsewhere the column heading carries the (%).
- `canada-energy-regulator/index.html` and the manifest: the French name of the site is now written Équité GC in the CER note, as on the rest of the site.

Source differences kept as published:

- CRA Table 1.3 prints 1,099 employees for Newfoundland and Labrador and 1,206 for Nova Scotia; Tables 1.2, 1.4 and 1.5 print 2,575 and 1,099. Noted under the table; nothing changed.
- CRA French Table 2.4 prints one value with a decimal point (30.9) instead of a comma. Shown as the package gave it, in French form.
- CRA hiring, separation and promotion tables list later fiscal years with no figures; only the 2024-2025 row is shown, with a note.

Holds respected: no Site Assistant search or routing change, `assets/search-index.json`, `workspace-manifest.json` and `data/ee-reports/manifest.csv` not regenerated, suppressed cells stay suppressed and are not shown as zero.

Checks: every number in every CSV cell was matched to the report text in its own language (CRA 619 English and 766 French numbers, NRC 870 and 902, none missing); each CSV row's numbers appear in the same order on one line of the report (CRA 103 rows, NRC 157 rows, per language); English and French files have the same shape and the same numbers (39 pairs, 0 differences). `python3 scripts/build-department-ee-2024-25.py --check`, `check-site.py`, `check-dedicated-departments.py`, `check-bilingual.py` and `update-data-checksums.py --check` pass. Each page is identical to the baseline once the new marked blocks are removed.

Limitations: no browser was available in this session, so phone and computer layouts are checked by the repository's browser, axe, outline and keyboard-reflow jobs, not viewed directly. The source files came from the Wave 13 package and the stored snapshots, not a fresh download from the publishers.

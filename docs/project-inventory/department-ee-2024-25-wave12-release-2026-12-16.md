# Wave 12: 2024-2025 employment equity tables for four separate employers

Baseline: `7916b89019327b3e7d1ab433922903071b751a7e`. Source package: Wave 12 manifest and ZIP prepared by Gemini (Drive), 2024-2025 reports only. No research was repeated.

| Employer | Register | Tables (EN and FR) | Page sections | Tables on page before / after |
| --- | --- | --- | --- | --- |
| Canada Energy Regulator | GC-0421 | 8 | Who works: 1, 2, 3, 4, 8. Hiring: 5, 6, 7 | 26 / 42 |
| Parks Canada | GC-0419 | 6 | Who works: 1, 2, 6. Hiring: 3, 4, 5 | 20 / 32 |
| Financial Consumer Agency of Canada | none | 10 | Who works: 1 to 9. Hiring: 10 | 26 / 46 |
| Polar Knowledge Canada | none | 8 | Who works: 1, 2, 3a, 3b, 4. Hiring: 5, 6, 7 | 24 / 40 |

What changed:

- `data/department-ee-2024-25/` holds one English and one French CSV per table, the stored original reports (PDFs unchanged; HTML pages gzip-compressed), plain-text extracts of each original, and `manifest.json` with captions, publisher notes, source addresses and the size and SHA-256 of each original.
- `scripts/build-department-ee-2024-25.py` writes marked blocks at the end of the Who works and Hiring sections of each profile, in English and French. Each table has a caption, column and row headers, a keyboard-scrollable region, the publisher notes, the publisher page, the stored original and both CSVs. `--check` (run by `check-site.py`) confirms the originals match the manifest, both languages have the same table shape, every number in every CSV cell appears in that language's original text, no new visitor text has an em or en dash, and the pages are current.
- Register: GC-0419 and GC-0421 now point to the stored originals (`source-register-overrides-2026-11-27.json`) and are no longer on `source-page-holds.json`. Coverage moved them from Held to Download only. Register totals did not change otherwise.
- `scripts/check-bilingual.py` now reads an English fiscal year written with an FY prefix (FY2024-25) as a year. It found no other difference after the change.

- `tests/department-survey-first.cjs`: the CER and Parks Canada pages used to show only an executive headcount table, so the department script led them with survey results and relabelled the workforce section as executive headcounts. With whole-workforce tables now published, that layout no longer applies (the script's own check sees more than one table and leaves the standard order). The test now checks that both pages keep the standard order and show the new report tables and downloads in English and French, the same way it already checks the National Research Council page. The Office of the Correctional Investigator case is unchanged.

Source differences kept as published:

- CER: the English report gives 39 and the French report gives 31 for the same cell. Both are shown, each in its own language, with a note; no figure was chosen.
- FCAC: Table 3 merges a persons with disabilities cell that Table 6 reports separately (6, 14.0%). Noted.
- Parks: Table 1 and Table 2 totals differ (380 and 385). Noted. The Table 5 total column is labelled as the publisher labelled it, with a note, and the French "par province" wording is noted.
- Polar: Table 2 suppresses totals that Table 1 shows. Noted.
- Where the English and French captions or notes differ in a year or write a number in words, GC Equity added the missing text in square brackets, and the block's introduction says so.

Holds respected: no TBS demographic snapshot tables, no Indigenous age or tenure figures, no personnel spending, departmental EDI spending or Salary Disproportionality Index, no Site Assistant search or routing change, `assets/search-index.json` and `workspace-manifest.json` not regenerated. Suppressed cells stay suppressed and are not shown as zero.

Verification: `python3 scripts/check-site.py` and `python3 scripts/check-dedicated-departments.py` pass; `python3 scripts/check-bilingual.py` reports 0 differences; `python3 scripts/update-data-checksums.py --check` passes. Each page is identical to the baseline once the new marked blocks are removed, so no existing table, chart or download was lost.

Limitations: no browser was available in this session, so phone and computer layouts were not viewed; the markup reuses the site's existing `table-scroll` pattern. The source files came from the Wave 12 package, not from a fresh download from the publishers, so the stored copies are not an independent check of the publishers' current files. Inline tables count as Download only in the coverage file because they have no reader view.

# Wave 13, part B: Public Service Commission studies on the PSC profile

Baseline: `fe53db4ff5ff85e323559df61e59c7df9a70ab23`. Source package: Wave 13 manifest and folder prepared by Gemini (Drive). No research was repeated. The tables are built by a new builder, `scripts/build-psc-evidence.py`, from `data/psc-evidence/manifest.json`, and `check-site.py` now runs its `--check`.

| Publication | Register | Tables (EN and FR) | Themes |
| --- | --- | --- | --- |
| PSC Annual Report 2025 to 2026 | none | 16 of 19 | Recruitment (3 to 12), appointments (13 to 16, 19), representation (2) |
| Audit on Access in the Pre-Assessment Process (2025) | none | 17 | Assessment |
| Employment Equity Promotion Rate Study: Five-Year Update (2024) | none | 17 | Promotion |
| Audit of Employment Equity Representation in Recruitment | GC-0305 | 5 | Assessment (2 to 5), representation (1) |

55 tables in each language. Page counts for `public-service-commission-of-canada/index.html`: tables 48 to 158, CSV links 54 to 274, collapsible groups 4 to 18. The page is identical to the baseline once the two marked blocks (`psc-evidence:hiring-en` and `psc-evidence:hiring-fr`) are removed.

Placement: the block is in the PSC profile's Hiring and advancement section, grouped by recruitment, assessment, appointments, promotion and representation, as the assignment asked. Its introduction says the tables describe hiring across the public service, not PSC's own workforce. Annual report tables 1, 17 and 18 are not repeated because `staffing.html` already shows them; the block links there.

What changed:

- New files under `data/psc-evidence/`: 110 CSVs, the manifest, the annual report PDFs and the pre-assessment audit pages (both were not stored in the repository before), and plain-text extracts used by the checks. The five-year update and GC-0305 originals are the copies already stored (`data/ee-reports/` and `data/register-gaps-2026-11/`); no duplicates.
- Clean-ups to the package text: French apostrophes and "Tableau N :" spacing, "1er", English "Métis", curly apostrophes in English captions, and trailing periods in captions. Annual report Table 4 keeps the report's asterisk on its appointment heading, with the report's note.
- Pre-assessment captions name the annex and figure they come from (Annex B, Annex C Figure 3, Annex D by group, Figures 6 and 7), because the package captions repeated the same title.
- The French caption of five-year Table 15 writes "EX moins 1" where the report writes "EX moins 01", so both languages use the same numeral.
- French note on relative promotion rates: "[0]" and "[2]" follow "zéro" and "deux", the site's convention for number words. The builder ignores these brackets when it matches notes to the source text.
- The English GC-0305 text extract has the running page footer (page number and report title) removed so definitions that cross a page break can be matched whole. Nothing else in the extracts is edited.
- Notes under each table are quoted from the report. Notes marked "GC Equity note" explain empty cells (pre-assessment Annex D tables), cells printed as "." and "Not available" (annual report Tables 6, 8, 10 and 12).
- Generated files refreshed in order: checksums, source register status (GC-0305 now counts as placed on a department page: 205 to 206), source-to-page coverage, data coverage page.

Source differences kept as published:

- GC-0305 Table 1 prints 1 318 in the package where the report prints 1318; the package value is kept (same number).
- The pre-assessment audit leaves some Annex D cells empty; they stay empty and are explained, not shown as zero.

Holds respected: no Site Assistant search or routing change; `assets/search-index.json`, `workspace-manifest.json` and `data/ee-reports/manifest.csv` not regenerated; suppressed and unavailable values are not shown as zero; no government-wide result is attributed to a department.

Checks: every number in every CSV was matched to the report text in its language (annual report 243, pre-assessment 199, five-year update 1,473, GC-0305 169, none missing); each CSV row's numbers appear in order on one line of the source (annual report 60, pre-assessment 24, five-year 201, GC-0305 16 rows); English and French files have the same shape and the same numbers (0 differences). `build-psc-evidence.py --check` also verifies the originals' sizes and SHA-256, every quoted note, and that no visible text has an em or en dash. `check-site.py`, `check-bilingual.py`, `check-dedicated-departments.py`, `update-data-checksums.py --check` and `reconcile-source-register.py --check` pass.

Limitations: no browser was available in this session, so phone and computer layouts are checked by the repository's browser, axe, outline and keyboard-reflow jobs, not viewed directly. The page grows from about 170 KB to about 550 KB, below the largest department pages (3 to 4 MB). Source files came from the Wave 13 package, not a fresh download from PSC.

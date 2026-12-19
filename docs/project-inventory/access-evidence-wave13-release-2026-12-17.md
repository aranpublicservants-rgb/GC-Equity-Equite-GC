# Wave 13 part C: OAG accessibility audit and TBS accessibility plan on department pages (2026-12-17)

Baseline: `fe53db4ff5ff85e323559df61e59c7df9a70ab23` (main). Builder: `scripts/build-accessibility-evidence.py` (`--check` runs in `scripts/check-site.py`). Data: `data/accessibility-evidence/`.

## What was placed

GC-0461, Office of the Auditor General, Accessibility in the Public Service (2026). The audit covered 7 organizations. Each one's page shows only its own figures, in the accommodation section, as one table of 15 rows:

- Exhibit 1: representation of persons with disabilities in 2019-20 and 2024-25, and workforce availability for 2019-20 and 2023-24 (the report states that 2024-25 estimates were not public).
- Exhibit 2: promotion rates for persons with and without disabilities (average of 2023-24 and 2024-25) and the report's comparison.
- Exhibit 3: accommodation requests active during the audit period, closed, and percentage closed.
- Exhibit 4: whether the organization tracked timeliness or had informal goals, and the average calendar days to close a request.
- About the Audit: supervisors as of September 30, 2025, survey sample and respondents with response rate.

Pages: Canada Revenue Agency, Canada School of Public Service, Employment and Social Development Canada, Public Service Commission of Canada, Public Services and Procurement Canada, Shared Services Canada, Treasury Board of Canada Secretariat. Audit-wide totals and findings about the public service as a whole are not shown on department pages. The full exhibits for all 7 organizations are download links only (5 CSVs per language).

GC-0462, TBS Accessibility Plan 2022 to 2025, Appendix B (90 Elgin built environment action plan, 29 rows) on the TBS page, accessibility plan section.

GC-0463 stays held: the hosted copy is the web archive notice page, not the report (`data/source-page-holds.json`).

## Checks

- Every value in each organization table was matched to that organization's own line in the report text, in English and French, for all five parts. Exhibit 4 tracking groups match the report's two lists in both languages.
- The builder's `--check` confirms original file hashes and sizes, English and French table shapes, every number in every CSV present in the report text, every quoted note present in the report text, no dashes in visitor text, and pages current.
- 7 pages: identical to the baseline outside the marked blocks. Tables: CSPS 60 to 62, CRA 60 to 62, ESDC 60 to 62, PSC 48 to 50, PSPC 66 to 68, SSC 38 to 40, TBS 66 to 70. Every table has a caption.
- `check-site.py` pass, `check-bilingual.py` 0 differences, `check-dedicated-departments.py` pass, employer files current.
- Register: GC-0461 departmental 0 to 7, GC-0462 0 to 1, total 205 to 207.

## Differences from the prepared package

- Column headers taken from the report's own exhibit headings.
- The "approximate" footnote for CRA and PSC (Exhibits 3 and 4) is kept, as a Note column in the full exhibit CSVs and as a note under those two organizations' tables.
- French source links: the open.canada.ca record uses the repository's ouvert.canada.ca pattern; TBS French link is the snapshot's own hreflang link. No address was guessed.
- In the TBS plan, dashes are shown as hyphens and superscripts are flattened ("1er"). Empty Responsibility cells are empty in the plan.

## Register reconciler fix

`scripts/reconcile-source-register.py` assigned a hosted file to a register entry when it was the only file with the entry's recorded byte count. The new Exhibit 1 CSV happened to be 560 bytes, the size of GC-0390 (CSIS age table, 2017-2018), so the reconciler listed it as a GC-0390 copy. The fallback now applies only to entries without their own stored copy. Run on the baseline, the patched reconciler gives a register identical to the committed one.

## Limitations

Phone and computer views not checked in a browser here; the CI browser and accessibility jobs run on the pull request.

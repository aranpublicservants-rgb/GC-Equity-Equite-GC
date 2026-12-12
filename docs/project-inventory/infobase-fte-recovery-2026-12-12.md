# W-003 / CAP-002 and W-005 / CAP-033 — InfoBase historical workforce recovery

2026-12-12. Stacked on PSES recovery #968, base `43b7634afcc98b69310f633a3aad34329ec75c6b`. Reviewed source #897, head `a09fd85c3cbea83d3e080dd6b0a92ca48f935708`.

All 46 missing workforce profile placements and their original CSVs are now staged; CBSA is excluded because the earlier review found its annual FTE evidence already present. This round added 42 profiles and 42 CSVs (278 data rows); the initial four staged profiles had 24 rows, for a total of 302 data rows. Both languages' exact source blocks were inserted ahead of the original workforce section tools. Every new insertion was reversed in memory to prove exact preservation of the prior page text. The compare from the PSES base to content head `b919a092bc6f6db7b538414b623e3f7bcd5e9cad` shows 46 HTML files and 46 CSV files only; no unrelated files.

FTEs are workforce size, not employee headcounts or equity group measures. Keep the original source periods and definitions separate; no spending data added. Prior publisher-cell verification in #897 is not a newly executed source audit.

Remaining release gates: regenerate and verify coverage, source-register status and relevant checksums on this exact tree; execute full site, source and browser checks; sequence after #968, reconcile with main and obtain review. Not published or ready to merge. Do not close #897/#408 until deployment and replacement coverage are confirmed.
